import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"
import { expect, test } from "vitest"
import manifest from "../package.json" with { type: "json" }

const executable = fileURLToPath(new URL(`../${manifest.bin.askada}`, import.meta.url))

function askada(...args: string[]) {
  return spawnSync(process.execPath, [executable, ...args], { encoding: "utf8" })
}

test("--version prints the package version", () => {
  const result = askada("--version")

  expect(result.stdout).toBe(`${manifest.version}\n`)
  expect(result.status).toBe(0)
})

test("--help prints the usage", () => {
  const result = askada("--help")

  expect(result.stdout).toContain("Usage: askada")
  expect(result.status).toBe(0)
})

test.each([
  { name: "an unknown command", args: ["unknown"], message: "unknown command 'unknown'" },
  { name: "an unknown option", args: ["--unknown"], message: "unknown option '--unknown'" },
  { name: "no command", args: [], message: "Usage: askada" },
])("$name is a usage error", ({ args, message }) => {
  const result = askada(...args)

  expect(result.stderr).toContain(message)
  expect(result.stdout).toBe("")
  expect(result.status).toBe(2)
})
