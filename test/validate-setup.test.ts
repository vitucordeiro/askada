import { expect, test } from "vitest"
import type { Setup } from "../src/index.ts"
import { validateSetup } from "../src/setup/load-setup.ts"

const valid = {
  baseUrl: "http://localhost:3000",
  login: async () => ({ headers: {} }),
  resources: { invoices: { create: async () => ({ id: "1" }), read: async () => null } },
  routes: { "GET /invoices/:id": { resource: "invoices" } },
} satisfies Setup

function validate(content: unknown, allowedHosts: string[] = []) {
  return validateSetup("askada.setup.ts", content, { allowedHosts })
}

test("a valid setup is returned as it is", () => {
  expect(validate(valid)).toBe(valid)
})

test("the optional functions are accepted", () => {
  const { create, read } = valid.resources.invoices
  const setup = {
    ...valid,
    resources: { invoices: { create, read, find: async () => null } },
    routes: { "POST /invoices": { resource: "invoices", params: () => ({}), body: () => ({}) } },
  } satisfies Setup

  expect(validate(setup)).toBe(setup)
})

test.each([
  { name: "login", content: { ...valid, login: undefined }, message: "login: expected a function" },
  {
    name: "create",
    content: { ...valid, resources: { invoices: { read: async () => null } } },
    message: "resources > invoices > create: expected a function",
  },
  {
    name: "read",
    content: { ...valid, resources: { invoices: { create: async () => ({ id: "1" }) } } },
    message: "resources > invoices > read: expected a function",
  },
  {
    name: "resources",
    content: { ...valid, resources: undefined },
    message: "resources: expected an object with resources",
  },
  {
    name: "routes",
    content: { ...valid, routes: undefined },
    message: "routes: expected an object with routes",
  },
  {
    name: "baseUrl",
    content: { ...valid, baseUrl: undefined },
    message: "baseUrl: expected a text",
  },
])("a missing $name is explained", ({ content, message }) => {
  expect(() => validate(content)).toThrow(`askada.setup.ts: ${message}`)
})

test.each([
  { name: "an unknown field", content: { ...valid, url: "" }, message: "url: unknown field" },
  {
    name: "an unknown resource",
    content: { ...valid, routes: { "GET /a": { resource: "invoice" } } },
    message: 'routes > GET /a > resource: unknown resource "invoice"',
  },
  {
    name: "an invalid route",
    content: { ...valid, routes: { "FETCH /a": { resource: "invoices" } } },
    message: "routes > FETCH /a: invalid route, expected GET, POST, PUT, PATCH, DELETE",
  },
  {
    name: "a route that differs only in parameter names",
    content: {
      ...valid,
      routes: { "GET /a/:id": { resource: "invoices" }, "GET /a/:key": { resource: "invoices" } },
    },
    message: 'routes > GET /a/:key: is the same route as "GET /a/:id"',
  },
])("$name is refused", ({ content, message }) => {
  expect(() => validate(content)).toThrow(message)
})

test("all problems are reported together", () => {
  const content = { baseUrl: "http://example.com", login: 1, resources: {}, routes: { a: {} } }

  expect(() => validate(content)).toThrow(
    expect.objectContaining({
      problems: [
        { message: expect.stringContaining("baseUrl: the host example.com") },
        { message: "login: expected a function" },
        { message: "routes > a > resource: expected the name of a resource" },
        { message: expect.stringContaining("routes > a: invalid route") },
      ],
    }),
  )
})

test("a host is accepted only when it is allowed", () => {
  const content = { ...valid, baseUrl: "https://staging.example.com" }

  expect(() => validate(content)).toThrow(
    "baseUrl: the host staging.example.com is not this machine",
  )
  expect(validate(content, ["staging.example.com"])).toBe(content)
})

test("a password in the address is not repeated in the error", () => {
  const content = { ...valid, baseUrl: "http://user:hunter2@example.com" }

  expect(() => validate(content)).toThrow(
    expect.objectContaining({ message: expect.not.stringContaining("hunter2") }),
  )
})
