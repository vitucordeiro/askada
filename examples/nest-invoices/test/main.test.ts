import { spawn, spawnSync } from "node:child_process"
import { once } from "node:events"
import { fileURLToPath } from "node:url"
import { expect, onTestFinished, test } from "vitest"
import { parsePort } from "../src/port.ts"

const executable = fileURLToPath(new URL("../dist/main.js", import.meta.url))

test.each(["vulnerable", "fixed"])("the built server runs in %s mode on loopback", async (mode) => {
  const server = spawn(process.execPath, [executable], {
    env: { ...process.env, SAMPLE_MODE: mode, PORT: "0" },
    stdio: ["ignore", "pipe", "inherit"],
  })
  onTestFinished(() => void server.kill())
  const [output] = await once(server.stdout, "data")
  const url = String(output).match(/http:\S+/)?.[0]

  expect(String(output)).toContain(`in ${mode} mode at http://127.0.0.1:`)
  expect((await fetch(`${url}/health`)).status).toBe(200)
})

test.each([
  { name: "an unknown mode", env: { SAMPLE_MODE: "safe" }, message: "SAMPLE_MODE must be" },
  { name: "a missing mode", env: { SAMPLE_MODE: undefined }, message: "SAMPLE_MODE must be" },
  { name: "an invalid port", env: { SAMPLE_MODE: "fixed", PORT: "x" }, message: "PORT must be" },
])("the built server refuses $name", ({ env, message }) => {
  const result = spawnSync(process.execPath, [executable], {
    env: { ...process.env, ...env },
    encoding: "utf8",
  })

  expect(result.status).not.toBe(0)
  expect(result.stderr).toContain(message)
})

test("the port defaults to 3000", () => {
  expect(parsePort(undefined)).toBe(3000)
})

test.each(["", "-1", "1.5", "65536"])("the port %j is refused", (value) => {
  expect(() => parsePort(value)).toThrow("PORT must be")
})
