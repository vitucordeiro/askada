import { execFileSync } from "node:child_process"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { expect, test } from "vitest"
import { createFolder } from "./support/files.ts"

const loader = fileURLToPath(new URL("support/load-setup.ts", import.meta.url))

const VALID_SETUP = `type Marker = { marker: string }

export default {
  baseUrl: "http://127.0.0.1:3000",
  login: async () => ({ headers: {} }),
  resources: { invoices: { create: async () => ({ id: "1" }), read: async () => null } },
  routes: { "POST /invoices": { resource: "invoices", body: ({ marker }: Marker) => ({ marker }) } },
}
`

function load(content: string, manifest: object = { type: "module" }, name = "askada.setup.ts") {
  const folder = createFolder({ "package.json": JSON.stringify(manifest), [name]: content })
  const output = execFileSync(process.execPath, [loader, join(folder, name)], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  })
  return JSON.parse(output)
}

const loaded = { baseUrl: "http://127.0.0.1:3000", resources: ["invoices"] }

test.each([
  { name: "an ES module package", manifest: { type: "module" } },
  { name: "a package without a type", manifest: {} },
])("Node.js loads a typed setup file in $name", ({ manifest }) => {
  expect(load(VALID_SETUP, manifest)).toEqual(loaded)
})

test("a CommonJS package is told to use the .mts extension, which works", () => {
  const manifest = { type: "commonjs" }

  expect(load(VALID_SETUP, manifest).message).toContain("Rename it to end in .mts")
  expect(load(VALID_SETUP, manifest, "askada.setup.mts")).toEqual(loaded)
})

test.each([
  { name: "an enum", content: "enum Role { Admin }\nexport default Role" },
  {
    name: "a decorator",
    content: "const mark = () => {}\n@mark\nclass Login {}\nexport default Login",
  },
  { name: "a path alias", content: 'import app from "@app/module"\nexport default app' },
  { name: "a compiled import", content: 'import app from "./app"\nexport default app' },
])("$name is refused with an explanation", ({ content }) => {
  const result = load(content)

  expect(result.error).toBe("ConfigurationError")
  expect(result.message).toContain("Node.js runs this file without compiling it")
})

test("an error thrown by the setup file is shown without unrelated advice", () => {
  const result = load('throw new Error("start the database first")')

  expect(result.error).toBe("ConfigurationError")
  expect(result.message).toMatch(/could not be loaded: start the database first$/)
})

test("a setup without a default export explains what is missing", () => {
  expect(load("export const setup = {}").message).toContain(
    "expected a default export with the fields baseUrl, login, resources and routes",
  )
})

test("a missing file is a configuration error", () => {
  const path = join(createFolder({}), "askada.setup.ts")
  const output = execFileSync(process.execPath, [loader, path], { encoding: "utf8" })

  expect(JSON.parse(output)).toEqual({
    error: "ConfigurationError",
    message: `${path}: file not found`,
  })
})
