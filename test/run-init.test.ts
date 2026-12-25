import { expect, test, vi } from "vitest"
import { HOOK_COMMAND } from "../src/init/claude-settings.ts"
import { type InitOptions, runInit } from "../src/init/run-init.ts"
import { createFolder, readFolder } from "./support/files.ts"

const manifest = JSON.stringify({ dependencies: { "@nestjs/common": "^12.0.0" } })
const settingsFile = ".claude/settings.json"
const hook = { type: "command", command: HOOK_COMMAND, timeout: 60 }

function createOptions(
  files: Record<string, string>,
  changes: Partial<Omit<InitOptions, "print">> = {},
) {
  const print = vi.fn<(text: string) => void>()
  const root = createFolder({ "package.json": manifest, ...files })
  const install = vi.fn(() => true)
  const confirm = async () => true
  return { root, version: "1.2.3", skipInstall: false, confirm, install, print, ...changes }
}

function readSettings(root: string) {
  return JSON.parse(readFolder(root)[settingsFile] ?? "")
}

test("refusing writes nothing and installs nothing", async () => {
  const options = createOptions({}, { confirm: async () => false })

  expect(await runInit(options)).toBe("refused")
  expect(readFolder(options.root)).toEqual({ "package.json": manifest })
  expect(options.install).not.toHaveBeenCalled()
})

test("the person sees every change before the question", async () => {
  const confirm = async () => {
    const shown = String(options.print.mock.calls)
    expect(shown).toContain("create askada.rules.yml")
    expect(shown).toContain("create askada.setup.ts")
    expect(shown).toContain("create .claude/skills/askada/SKILL.md")
    expect(shown).toContain(`on this machine when Claude Code finishes: ${HOOK_COMMAND}`)
    expect(shown).toContain("npm install --save-dev askada@^1.2.3")
    return false
  }
  const options = createOptions({}, { confirm })

  expect(await runInit(options)).toBe("refused")
})

test("keeps existing files", async () => {
  const files = {
    "askada.rules.yml": "roles: [owner]\nroutes: {}\n",
    "askada.setup.ts": "export default {}\n",
    ".claude/skills/askada/SKILL.md": "Our own steps\n",
  }
  const options = createOptions(files)

  expect(await runInit(options)).toBe("done")
  expect(readFolder(options.root)).toMatchObject(files)
})

test("adds the hook and preserves the other settings", async () => {
  const other = { hooks: [{ type: "command", command: "npm test" }] }
  const settings = {
    model: "opus",
    hooks: { PreToolUse: [{ matcher: "Bash", ...other }], Stop: [other] },
  }
  const options = createOptions({ [settingsFile]: JSON.stringify(settings, null, 4) })
  await runInit(options)

  expect(readSettings(options.root)).toEqual({
    model: "opus",
    hooks: { PreToolUse: [{ matcher: "Bash", ...other }], Stop: [other, { hooks: [hook] }] },
  })
  expect(readFolder(options.root)[settingsFile]).toContain('\n    "model"')
})

test("does not add a hook that a person changed", async () => {
  const content = JSON.stringify({
    hooks: { Stop: [{ hooks: [{ type: "command", command: "pnpm askada hook claude-stop" }] }] },
  })
  const options = createOptions({ [settingsFile]: content })
  await runInit(options)

  expect(readFolder(options.root)[settingsFile]).toBe(content)
})

test.each([
  {
    name: "invalid settings",
    files: { [settingsFile]: "{ // note\n}" },
    message: "not valid JSON",
  },
  { name: "unexpected hooks", files: { [settingsFile]: '{"hooks":{"Stop":{}}}' }, message: "Stop" },
  { name: "a list as settings", files: { [settingsFile]: "[]" }, message: "expected an object" },
  { name: "a project without NestJS", files: { "package.json": "{}" }, message: "NestJS" },
  { name: "an invalid package.json", files: { "package.json": "{" }, message: "not valid JSON" },
])("$name stops before any change", async ({ files, message }) => {
  const options = createOptions(files)
  const before = readFolder(options.root)

  await expect(runInit(options)).rejects.toThrow(message)
  expect(readFolder(options.root)).toEqual(before)
  expect(options.install).not.toHaveBeenCalled()
})

test.each([
  { lockFile: "package-lock.json", program: "npm", args: ["install", "--save-dev"] },
  { lockFile: "pnpm-lock.yaml", program: "pnpm", args: ["add", "--save-dev"] },
  { lockFile: "yarn.lock", program: "yarn", args: ["add", "--dev"] },
  { lockFile: "bun.lock", program: "bun", args: ["add", "--dev"] },
])("$lockFile installs with $program", async ({ lockFile, program, args }) => {
  const options = createOptions({ [lockFile]: "" })
  await runInit(options)

  expect(options.install).toHaveBeenCalledExactlyOnceWith({
    program,
    args: [...args, "askada@^1.2.3"],
  })
})

test("an installed askada is not installed again", async () => {
  const installed = JSON.stringify({
    dependencies: { "@nestjs/core": "1" },
    devDependencies: { askada: "1" },
  })
  const options = createOptions({ "package.json": installed })
  await runInit(options)

  expect(options.install).not.toHaveBeenCalled()
})

test("a failed installation is reported with the command to repeat", async () => {
  const options = createOptions({}, { install: () => false })

  expect(await runInit(options)).toBe("install_failed")
  expect(options.print).toHaveBeenLastCalledWith(
    expect.stringContaining("Run: npm install --save-dev askada@^1.2.3"),
  )
})

test.each([
  { content: "{}", shown: true },
  { content: '{ "exclude": ["askada.setup.ts"] }', shown: false },
])("warns about a build that includes the setup file: $shown", async ({ content, shown }) => {
  const options = createOptions({ "tsconfig.build.json": content })
  await runInit(options)

  expect(String(options.print.mock.calls).includes("to exclude in tsconfig.build.json")).toBe(shown)
})
