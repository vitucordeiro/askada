import { execFileSync } from "node:child_process"
import { mkdirSync, readFileSync, symlinkSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { expect, test } from "vitest"
import { runAskada } from "./support/askada.ts"
import { findCommentLines } from "./support/comments.ts"
import { createFolder, readFolder } from "./support/files.ts"

const repository = fileURLToPath(new URL("..", import.meta.url))
const loader = join(repository, "test/support/load-setup.ts")
const typescript = join(repository, "node_modules/typescript/bin/tsc")

const manifest = JSON.stringify({ dependencies: { "@nestjs/core": "^12.0.0" } })
const controller = `import { Controller, Get } from "@nestjs/common"

@Controller("notes")
export class NotesController {
  @Get()
  list() {}
}
`
const accept = ["init", "--yes", "--skip-install"]
const createdFiles = [
  ".claude/settings.json",
  ".claude/skills/askada/SKILL.md",
  "askada.rules.yml",
  "askada.setup.ts",
  "package.json",
]

test("creates the files and changes nothing the second time", async () => {
  const cwd = createFolder({ "package.json": manifest })
  const first = await runAskada(accept, { cwd })
  const files = readFolder(cwd)
  const second = await runAskada(accept, { cwd })

  expect(first).toMatchObject({ stderr: "", status: 0 })
  expect(first.stdout).toContain("runs this command on this machine")
  expect(first.stdout).toContain("Install askada with: npm install --save-dev askada@")
  expect(Object.keys(files)).toEqual(createdFiles)
  expect(files["package.json"]).toBe(manifest)
  expect(second).toMatchObject({ stderr: "", status: 0 })
  expect(second.stdout).toContain("Nothing to change.")
  expect(readFolder(cwd)).toEqual(files)
})

test("writes nothing without a terminal and without --yes", async () => {
  const cwd = createFolder({ "package.json": manifest })
  const { stdout, stderr, status } = await runAskada(["init"], { cwd })

  expect(stdout).toContain("create askada.rules.yml")
  expect(stderr).toContain("use --yes")
  expect(status).toBe(2)
  expect(readFolder(cwd)).toEqual({ "package.json": manifest })
})

test("the generated files are accepted by askada and contain no comments", async () => {
  const cwd = createFolder({ "package.json": manifest, "src/notes.controller.ts": controller })
  await runAskada(accept, { cwd })
  const files = readFolder(cwd)
  const setup = execFileSync(process.execPath, [loader, join(cwd, "askada.setup.ts")], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  })

  expect(JSON.parse(setup)).toEqual({ baseUrl: "http://127.0.0.1:3000", resources: [] })
  expect(findCommentLines("askada.setup.ts", files["askada.setup.ts"] ?? "")).toEqual([])
  expect(files["askada.rules.yml"]).not.toContain("#")
  expect(files[".claude/skills/askada/SKILL.md"]).not.toContain("<!--")
  expect(await runAskada(["diff"], { cwd })).toMatchObject({
    stdout: expect.stringContaining("UNDECLARED_ROUTE   GET /notes"),
    status: 1,
  })
})

test("the generated setup file passes a type check", { timeout: 30_000 }, async () => {
  const cwd = createFolder({ "package.json": manifest })
  await runAskada(accept, { cwd })
  mkdirSync(join(cwd, "node_modules"))
  symlinkSync(repository, join(cwd, "node_modules/askada"))
  const options =
    "--ignoreConfig --noEmit --strict --skipLibCheck --module nodenext --target es2023"

  expect(() =>
    execFileSync(process.execPath, [typescript, ...options.split(" "), "askada.setup.ts"], { cwd }),
  ).not.toThrow()
})

test("a CommonJS project gets a setup file that askada finds", async () => {
  const cwd = createFolder({
    "package.json": JSON.stringify({ type: "commonjs", ...JSON.parse(manifest) }),
  })
  await runAskada(accept, { cwd })
  const { stderr } = await runAskada(["test"], { cwd })

  expect(readFolder(cwd)).toHaveProperty(["askada.setup.mts"])
  expect(stderr).not.toContain("file not found")
})

test("the skill has a name and a description", () => {
  const skill = readFileSync(join(repository, "src/init/skill-template.ts"), "utf8")

  expect(skill).toMatch(/---\nname: askada\ndescription: .+\n---/)
})
