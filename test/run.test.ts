import { Command } from "commander"
import { expect, test, vi } from "vitest"
import { ConfigurationError } from "../src/configuration-error.ts"
import { run } from "../src/run.ts"

function commandThatThrows(error: Error): Command {
  return new Command().action(() => {
    throw error
  })
}

test("a configuration error is printed and exits with 2", async () => {
  const print = vi.spyOn(console, "error").mockImplementation(() => {})
  const error = new ConfigurationError("askada.rules.yml", [{ line: 3, message: "unknown field" }])

  expect(await run(commandThatThrows(error), [])).toBe(2)
  expect(print.mock.calls).toEqual([["askada.rules.yml:3: unknown field"]])
})

test("an unexpected error is not hidden", async () => {
  await expect(run(commandThatThrows(new Error("unexpected")), [])).rejects.toThrow("unexpected")
})
