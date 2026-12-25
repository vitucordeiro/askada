import { execFileSync } from "node:child_process"
import { writeFileSync } from "node:fs"
import { join } from "node:path"
import { expect, test } from "vitest"
import { readBaseRules } from "../src/ci/base-rules.ts"
import { compareRules } from "../src/ci/compare-rules.ts"
import { parseRules } from "../src/rules/load-rules.ts"
import { createFolder } from "./support/files.ts"

const FILE = "askada.rules.yml"
const rules = "roles: [admin, viewer]\nroutes:\n  GET /notes: { allow: [admin] }\n"

function parse(...routes: string[]) {
  const lines = routes.map((route) => `  ${route}\n`).join("")
  return parseRules(FILE, `roles: [admin, viewer]\nroutes:\n${lines}`)
}

function createRepository(files: Record<string, string>) {
  const root = createFolder(files)
  const git = (...args: string[]) => execFileSync("git", args, { cwd: root, stdio: "ignore" })
  git("init", "--initial-branch", "base")
  git("add", ".")
  const author = ["-c", "user.name=Test", "-c", "user.email=test@example.com"]
  git(...author, "-c", "commit.gpgsign=false", "commit", "--message", "Add files")
  return root
}

test("lists added, removed and changed rules with the earlier and the new access", () => {
  const base = parse(
    "GET /notes: { allow: [admin] }",
    "GET /notes/:id: { allow: [admin] }",
    "DELETE /notes/:id: { allow: [admin] }",
    "GET /same/:id: { allow: [admin, viewer] }",
  )
  const current = parse(
    "GET /notes: { allow: [admin, viewer] }",
    "GET /notes/:noteId: { allow: [admin], scope: global }",
    "GET /same/:other: { allow: [viewer, admin] }",
    "GET /health: { allow: public }",
    "GET /closed: { allow: [] }",
  )

  expect(compareRules(base, current)).toEqual([
    {
      route: "GET /notes",
      change: "changed",
      before: "admin (same_tenant)",
      after: "admin, viewer (same_tenant)",
    },
    {
      route: "GET /notes/:noteId",
      change: "changed",
      before: "admin (same_tenant)",
      after: "admin (global)",
    },
    { route: "GET /health", change: "added", before: null, after: "public" },
    { route: "GET /closed", change: "added", before: null, after: "nobody" },
    {
      route: "DELETE /notes/:id",
      change: "removed",
      before: "admin (same_tenant)",
      after: null,
    },
  ])
})

test("without base rules every rule is new", () => {
  expect(compareRules(undefined, parse("GET /notes: { allow: [admin] }"))).toMatchObject([
    { route: "GET /notes", change: "added" },
  ])
})

test("reads the committed file, not the changed one", () => {
  const root = createRepository({ [`api/${FILE}`]: rules })
  writeFileSync(join(root, "api", FILE), "roles: 1")

  expect(readBaseRules("base", FILE, join(root, "api"))).toMatchObject({
    state: "found",
    rules: { routes: [{ path: "/notes", allow: ["admin"] }] },
  })
  expect(readBaseRules("base", join(root, "api", FILE), root).state).toBe("found")
})

test("a base without the file or with an invalid file is not an error", () => {
  const root = createRepository({ "invalid.yml": "roles: 1" })

  expect(readBaseRules("base", FILE, root)).toEqual({ state: "missing" })
  expect(readBaseRules("base", "invalid.yml", root)).toEqual({ state: "invalid" })
})

test.each(["origin/none", "--output=stolen", "base; touch stolen", ""])(
  "the unknown reference %j is a configuration error",
  (ref) => {
    const root = createRepository({ [FILE]: rules })

    expect(() => readBaseRules(ref, FILE, root)).toThrow("unknown reference")
  },
)

test("a rules file outside the repository is a configuration error", () => {
  const root = createRepository({ [FILE]: rules })

  expect(() => readBaseRules("base", "../other.yml", root)).toThrow("outside the repository")
})
