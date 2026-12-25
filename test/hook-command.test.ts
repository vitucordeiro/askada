import { expect, test } from "vitest"
import { runAskada } from "./support/askada.ts"
import { createFolder } from "./support/files.ts"

const controller = `import { Controller, Get } from "@nestjs/common"

@Controller("notes")
export class NotesController {
  @Get()
  list() {}
}
`
const declared = "roles: [viewer]\nroutes:\n  GET /notes: { allow: [viewer] }\n"
const undeclared = "roles: [viewer]\nroutes: {}\n"

function runHook(rules: string, input: string) {
  const cwd = createFolder({ "src/notes.controller.ts": controller, "askada.rules.yml": rules })
  return runAskada(["hook", "claude-stop"], { cwd, input })
}

function createEvent(active: boolean) {
  return JSON.stringify({ hook_event_name: "Stop", stop_hook_active: active, cwd: "/project" })
}

test.each([
  { name: "a second attempt", rules: undeclared, active: true },
  { name: "a second attempt with invalid rules", rules: "roles: 1", active: true },
  { name: "declared routes", rules: declared, active: false },
])("$name lets the agent stop", async ({ rules, active }) => {
  expect(await runHook(rules, createEvent(active))).toEqual({ stdout: "", stderr: "", status: 0 })
})

test("an undeclared route sends the agent back with instructions", async () => {
  const { stdout, stderr, status } = await runHook(undeclared, createEvent(false))

  expect(status).toBe(2)
  expect(stdout).toBe("")
  expect(stderr).toContain("GET /notes   src/notes.controller.ts:5")
  expect(stderr).toContain("ask the person to approve it")
})

test.each([
  { name: "invalid rules", rules: "roles: 1", input: createEvent(false), message: "roles" },
  { name: "empty input", rules: declared, input: "", message: "not a Stop event" },
  { name: "another event", rules: declared, input: "{}", message: "not a Stop event" },
])("$name is a visible error that does not block", async ({ rules, input, message }) => {
  const { stderr, status } = await runHook(rules, input)

  expect(status).toBe(1)
  expect(stderr).toContain("askada could not check the routes")
  expect(stderr).toContain(message)
})
