import { join } from "node:path"
import { expect, test } from "vitest"
import { ConfigurationError } from "../src/configuration-error.ts"
import { loadRules, parseRules } from "../src/rules/load-rules.ts"
import { createFolder } from "./support/files.ts"

const GENERAL_SPEC_EXAMPLE = `prefix: ""
roles: [admin, editor, viewer]

routes:
  GET /health:
    allow: public
  GET /invoices/:id:
    allow: [admin, editor, viewer]
    scope: same_tenant
  GET /plans:
    allow: [admin, editor, viewer]
    scope: global
`

function problemsOf(text: string) {
  try {
    parseRules("rules.yml", text)
  } catch (error) {
    if (error instanceof ConfigurationError) {
      return error.problems
    }
    throw error
  }
  return []
}

function withRoutes(routes: string): string {
  return `roles: [admin, viewer]\nroutes:\n${routes}`
}

test("the example of the general spec loads as written", () => {
  const folder = createFolder({ "askada.rules.yml": GENERAL_SPEC_EXAMPLE })

  expect(loadRules(join(folder, "askada.rules.yml"))).toEqual({
    prefix: "",
    roles: ["admin", "editor", "viewer"],
    routes: [
      {
        method: "GET",
        path: "/health",
        key: "GET /health",
        allow: "public",
        scope: "same_tenant",
        line: 5,
      },
      {
        method: "GET",
        path: "/invoices/:id",
        key: "GET /invoices/:",
        allow: ["admin", "editor", "viewer"],
        scope: "same_tenant",
        line: 7,
      },
      {
        method: "GET",
        path: "/plans",
        key: "GET /plans",
        allow: ["admin", "editor", "viewer"],
        scope: "global",
        line: 10,
      },
    ],
  })
})

test("the scope defaults to same_tenant and the prefix to nothing", () => {
  const rules = parseRules("rules.yml", withRoutes("  GET /a:\n    allow: [admin]\n"))

  expect(rules.prefix).toBe("")
  expect(rules.routes[0]?.scope).toBe("same_tenant")
})

test.each([
  { written: "/", prefix: "" },
  { written: "api/", prefix: "/api" },
  { written: "/api//v1", prefix: "/api/v1" },
])("the prefix $written is normalized", ({ written, prefix }) => {
  expect(parseRules("rules.yml", `prefix: ${written}\nroles: [a]\nroutes: {}`).prefix).toBe(prefix)
})

test("a list of roles can be shared with an alias", () => {
  const text = "roles: &all [admin, viewer]\nroutes:\n  GET /a:\n    allow: *all\n"

  expect(parseRules("rules.yml", text).routes[0]?.allow).toEqual(["admin", "viewer"])
})

test.each([
  {
    name: "an unknown field",
    text: "roles: [admin]\nrols: [x]\nroutes: {}",
    line: 2,
    message: "rols: unknown field",
  },
  {
    name: "an unknown field in a route",
    text: withRoutes("  GET /a:\n    allow: [admin]\n    scoped: global"),
    line: 5,
    message: "GET /a > scoped: unknown field",
  },
  {
    name: "an unknown role",
    text: withRoutes("  GET /a:\n    allow: [admin, amdin]"),
    line: 4,
    message: 'GET /a > allow > 1: unknown role "amdin", expected one of: admin, viewer',
  },
  {
    name: "an unknown role in a list with one role per line",
    text: withRoutes("  GET /a:\n    allow:\n      - admin\n      - amdin"),
    line: 6,
    message: "unknown role",
  },
  {
    name: "a repeated role",
    text: "roles:\n  - admin\n  - viewer\n  - admin\nroutes: {}",
    line: 4,
    message: 'roles > 2: repeated role "admin"',
  },
  {
    name: "a repeated role in a route",
    text: withRoutes("  GET /a:\n    allow: [admin, admin]"),
    line: 4,
    message: "repeated role",
  },
  {
    name: "a duplicate route",
    text: withRoutes("  GET /a:\n    allow: public\n  GET /a:\n    allow: [admin]"),
    line: 5,
    message: "declared twice",
  },
  {
    name: "a route that differs only in parameter names",
    text: withRoutes("  GET /a/:id:\n    allow: public\n  GET /a/:key:\n    allow: public"),
    line: 5,
    message: '"GET /a/:key" is the same route as line 3',
  },
  {
    name: "a field declared twice",
    text: withRoutes("  GET /a:\n    allow: public\n    allow: [admin]"),
    line: 5,
    message: "declared twice",
  },
  {
    name: "an invalid method",
    text: withRoutes("  FETCH /a:\n    allow: public"),
    line: 3,
    message: 'invalid route "FETCH /a", expected GET, POST, PUT, PATCH, DELETE',
  },
  {
    name: "an invalid scope",
    text: withRoutes("  GET /a:\n    allow: public\n    scope: tenant"),
    line: 5,
    message: "expected same_tenant or global",
  },
  {
    name: "a role outside a list",
    text: withRoutes("  GET /a:\n    allow: admin"),
    line: 4,
    message: "expected public or a list of roles",
  },
  {
    name: "a route without allow",
    text: withRoutes("  GET /a:\n    scope: global"),
    line: 3,
    message: "GET /a > allow: expected public or a list of roles",
  },
  {
    name: "a route without fields",
    text: withRoutes("  GET /a:"),
    line: 3,
    message: "expected a map with the fields allow and scope",
  },
  { name: "missing roles", text: "routes: {}", line: 1, message: "roles: expected a list" },
  { name: "no roles", text: "routes: {}\nroles: []", line: 2, message: "at least one role" },
  { name: "missing routes", text: "roles: [a]", line: 1, message: "routes: expected a map" },
  { name: "routes in a list", text: "roles: [a]\nroutes: [b]", line: 2, message: "expected a map" },
  { name: "an empty file", text: "", line: 1, message: "expected a map with the fields" },
  {
    name: "an unknown alias",
    text: withRoutes("  GET /a:\n    allow: *all"),
    line: 4,
    message: 'unknown alias "all"',
  },
])("$name is rejected with its line", ({ text, line, message }) => {
  expect(problemsOf(text)).toEqual([{ line, message: expect.stringContaining(message) }])
})

test("invalid YAML is rejected with its line", () => {
  expect(problemsOf("roles: [admin\nroutes: {}")[0]?.line).toBe(2)
})

test("a file with several problems reports all of them in order", () => {
  const text = `colour: red
roles: [admin, admin]
routes:
  GET /a:
    allow: [amdin]
    scope: tenant
  GET /b:
    allow: nobody
  GET /b:
    allow: [admin]
  fetch /c:
    allow: public
`

  expect(problemsOf(text).map(({ line }) => line)).toEqual([1, 2, 5, 6, 8, 9, 11])
})

test("an invalid role does not hide the other problems of its list", () => {
  const text = "roles:\n  - 1\n  - viewer\n  - viewer\nroutes:\n  GET /a:\n    allow: [2, amdin]"

  expect(problemsOf(text).map(({ message }) => message)).toEqual([
    "roles > 0: expected a text that is not empty",
    'roles > 2: repeated role "viewer"',
    "GET /a > allow: expected public or a list of roles",
    'GET /a > allow > 1: unknown role "amdin", expected one of: viewer',
  ])
})

test("the error shows the file and the line of each problem", () => {
  expect(() => parseRules("askada.rules.yml", "roles: [a]\nroutes: {}\nother: 1")).toThrow(
    "askada.rules.yml:3: other: unknown field",
  )
})

test("a missing file is a configuration error", () => {
  const path = join(createFolder({}), "askada.rules.yml")

  expect(() => loadRules(path)).toThrow(
    new ConfigurationError(path, [{ message: "file not found" }]),
  )
})
