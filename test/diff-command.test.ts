import { expect, test } from "vitest"
import { runAskada } from "./support/askada.ts"
import { createFolder } from "./support/files.ts"

const controller = `import { Controller, Get } from "@nestjs/common"
import { PATHS } from "./paths.ts"

@Controller("notes")
export class NotesController {
  @Get(":id")
  read() {}

  @Get(PATHS.export)
  export() {}
}
`
const rules = "roles: [viewer]\nroutes:\n  GET /notes/:id: { allow: [viewer] }\n"

function createProject(files: Record<string, string> = {}) {
  return createFolder({
    "src/notes.controller.ts": controller,
    "askada.rules.yml": rules,
    ...files,
  })
}

test.each([
  { args: [], exit: 0 },
  { args: ["--strict"], exit: 1 },
])("an unresolved route exits with $exit for $args", async ({ args, exit }) => {
  const result = await runAskada(["diff", ...args], { cwd: createProject() })

  expect(result.stdout).toContain('GET "notes" PATHS.export   src/notes.controller.ts:9')
  expect(result.status).toBe(exit)
})

test("an undeclared route exits with 1", async () => {
  const cwd = createProject({ "askada.rules.yml": "roles: [viewer]\nroutes: {}\n" })
  const { stdout, stderr, status } = await runAskada(["diff", "--json"], { cwd })

  expect(JSON.parse(stdout).status).toBe("needs_human")
  expect(stderr).toBe("")
  expect(status).toBe(1)
})

test("a missing rules file exits with 2", async () => {
  const { stdout, stderr, status } = await runAskada(["diff", "--rules", "no.yml"], {
    cwd: createProject(),
  })

  expect(stderr).toBe("no.yml: file not found\n")
  expect(stdout).toBe("")
  expect(status).toBe(2)
})
