import { expect, test } from "vitest"
import { runAskada } from "./support/askada.ts"
import { createFolder } from "./support/files.ts"
import { type Handler, startNotesApi } from "./support/notes-api.ts"

const TOKEN = "token-that-must-stay-private"

const controller = `import { Controller, Get } from "@nestjs/common"

@Controller("notes")
export class NotesController {
  @Get(":id")
  read() {}
}
`
const rules = `roles: [viewer]
routes:
  GET /notes/:id:
    allow: [viewer]
`
const createSetupFile = (baseUrl: string) => `const records = "${baseUrl}/records"
console.log("a message of the setup")
process.stdout.write("another message of the setup")

export default {
  baseUrl: "${baseUrl}",
  login: async ({ role }) => ({ headers: { "x-role": role, authorization: "${TOKEN}" } }),
  resources: {
    notes: {
      create: async (input) => {
        const query = new URLSearchParams(input)
        return (await fetch(records + "/new?" + query)).json()
      },
      read: async ({ id }) => (await fetch(records + "/" + id)).json(),
    },
  },
  routes: { "GET /notes/:id": { resource: "notes" } },
}
`

const respondWith =
  (respond: Handler): Handler =>
  (request, notes) => {
    const url = new URL(request.path, "http://127.0.0.1")
    if (url.pathname === "/records/new") {
      const id = String(notes.size + 1)
      const tenant = url.searchParams.get("tenant") === "A" ? "A" : "B"
      notes.set(id, { id, tenant, text: url.searchParams.get("marker") ?? "" })
      return { status: 200, body: { id } }
    }
    return url.pathname.startsWith("/records/")
      ? { status: 200, body: notes.get(request.id) ?? null }
      : respond(request, notes)
  }

const protectedApi = respondWith(({ id }, notes) => {
  const note = notes.get(id)
  return note?.tenant === "A" ? { status: 200, body: note } : { status: 404 }
})
const leakingApi = respondWith(({ id, headers }, notes) => ({
  status: 200,
  body: { ...notes.get(id), received: headers.authorization },
}))
const brokenApi = respondWith(({ headers }) => ({
  status: 500,
  body: { received: headers.authorization },
}))

async function askadaTest(handler: Handler, args: string[] = [], files = {}) {
  const { baseUrl } = await startNotesApi(handler)
  const cwd = createFolder({
    "src/notes.controller.ts": controller,
    "askada.rules.yml": rules,
    "askada.setup.ts": createSetupFile(baseUrl),
    ...files,
  })
  return runAskada(["test", ...args], { cwd })
}

const undeclared = { "askada.rules.yml": "roles: [viewer]\nroutes: {}\n" }

test.each([
  { status: "ok", handler: protectedApi, files: {}, exit: 0, strict: 0 },
  { status: "incomplete", handler: brokenApi, files: {}, exit: 0, strict: 1 },
  { status: "needs_human", handler: protectedApi, files: undeclared, exit: 1, strict: 1 },
  { status: "fix_code", handler: leakingApi, files: {}, exit: 1, strict: 1 },
])("the status $status exits with $exit, or $strict with --strict", async (row) => {
  const normal = await askadaTest(row.handler, ["--json"], row.files)
  const strict = await askadaTest(row.handler, ["--json", "--strict"], row.files)

  expect(JSON.parse(normal.stdout).status).toBe(row.status)
  expect(normal.status).toBe(row.exit)
  expect(JSON.parse(strict.stdout).status).toBe(row.status)
  expect(strict.status).toBe(row.strict)
})

test("messages of the setup go to standard error", async () => {
  const { stdout, stderr } = await askadaTest(protectedApi, ["--json"])

  expect(JSON.parse(stdout).schemaVersion).toBe(1)
  expect(stderr).toContain("a message of the setup")
  expect(stderr).toContain("another message of the setup")
})

test.each([
  ["text", leakingApi, []],
  ["json", leakingApi, ["--json"]],
  ["text", brokenApi, []],
  ["json", brokenApi, ["--json"]],
])("a token never appears in the %s report", async (_, handler, args) => {
  const { stdout, stderr } = await askadaTest(handler, args)

  expect(stdout).toContain("GET /notes/:id")
  expect(`${stdout}${stderr}`).not.toContain(TOKEN)
})

test("a piped report has no color codes, even with FORCE_COLOR", async () => {
  const { baseUrl } = await startNotesApi(leakingApi)
  const cwd = createFolder({
    "src/notes.controller.ts": controller,
    "askada.rules.yml": rules,
    "askada.setup.ts": createSetupFile(baseUrl),
  })
  for (const args of [["test"], ["test", "--json"]]) {
    const { stdout } = await runAskada(args, { cwd, env: { FORCE_COLOR: "1" } })
    expect(stdout).not.toContain("\u001b")
  }
})

test("the files can have other names, and the verify command repeats them", async () => {
  const { baseUrl } = await startNotesApi(leakingApi)
  const cwd = createFolder({
    "app/notes.controller.ts": controller,
    "rules.yml": rules,
    "setup.mts": createSetupFile(baseUrl),
  })
  const files = ["--rules", "rules.yml", "--setup", "setup.mts", "--source", "app"]
  const { stdout, status } = await runAskada(["test", "--json", ...files], { cwd })
  const [finding] = JSON.parse(stdout).findings

  expect(status).toBe(1)
  expect(finding).toMatchObject({
    location: { file: "app/notes.controller.ts", line: 5 },
    ruleLocation: { file: "rules.yml", line: 3 },
    verify:
      'npx askada test --route "GET /notes/:id" --rules "rules.yml" --setup "setup.mts" --source "app"',
  })
})

test.each([
  { name: "a missing rules file", args: ["--rules", "no.yml"], message: "no.yml: file not found" },
  { name: "a missing setup file", args: ["--setup", "no.ts"], message: "no.ts: file not found" },
  { name: "a missing source", args: ["--source", "no"], message: "no: directory not found" },
  { name: "an unknown route", args: ["--route", "GET /no"], message: "unknown route 'GET /no'" },
  { name: "an invalid route", args: ["--route", "no"], message: "expected GET, POST" },
  { name: "an unknown option", args: ["--no"], message: "unknown option '--no'" },
])("$name exits with 2 and prints no report", async ({ args, message }) => {
  const { stdout, stderr, status } = await askadaTest(protectedApi, ["--json", ...args])

  expect(stderr).toContain(message)
  expect(stdout).toBe("")
  expect(status).toBe(2)
})

test("an unreachable API exits with 2", async () => {
  const files = { "askada.setup.ts": createSetupFile("http://127.0.0.1:1") }
  const { stdout, stderr, status } = await askadaTest(protectedApi, [], files)

  expect(stderr).toContain("the API did not answer")
  expect(stdout).toBe("")
  expect(status).toBe(2)
})

test("another host is refused until it is allowed", async () => {
  const files = { "askada.setup.ts": createSetupFile("http://askada.invalid") }
  const refused = await askadaTest(protectedApi, [], files)
  const allowed = await askadaTest(protectedApi, ["--allow-host", "askada.invalid"], files)

  expect(refused.stderr).toContain("--allow-host askada.invalid")
  expect(allowed.stderr).toContain("the API did not answer")
  expect([refused.status, allowed.status]).toEqual([2, 2])
})
