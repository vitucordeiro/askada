import { expect, test } from "vitest"
import { createRoute, parseRoute } from "../src/route.ts"

test.each([
  { path: "", expected: "/" },
  { path: "/", expected: "/" },
  { path: "invoices", expected: "/invoices" },
  { path: "/invoices/", expected: "/invoices" },
  { path: "//invoices///:id//", expected: "/invoices/:id" },
])("the path $path becomes $expected", ({ path, expected }) => {
  expect(createRoute("GET", path).path).toBe(expected)
})

test.each([
  { prefix: "", expected: "/invoices" },
  { prefix: "/", expected: "/invoices" },
  { prefix: "api", expected: "/api/invoices" },
  { prefix: "/api/v1/", expected: "/api/v1/invoices" },
])("the prefix $prefix gives $expected", ({ prefix, expected }) => {
  expect(createRoute("GET", "/invoices", prefix).path).toBe(expected)
})

test("a prefix applies to an empty path", () => {
  expect(createRoute("GET", "", "api").path).toBe("/api")
})

test.each([
  ["GET /invoices/:id", "GET /invoices/:invoiceId"],
  ["GET /:a/items/:b", "GET /:tenant/items/:item_id"],
  ["GET /files/:from-:to", "GET /files/:start-:end"],
  ["GET /invoices/:id/", "GET //invoices/:other"],
])("%s and %s are the same route", (first, second) => {
  expect(parseRoute(first)?.key).toBe(parseRoute(second)?.key)
})

test.each([
  ["GET /invoices/:id", "PATCH /invoices/:id"],
  ["GET /invoices/:id", "GET /invoices/id"],
  ["GET /invoices/:id", "GET /invoices/:id/summary"],
  ["GET /files/:from-:to", "GET /files/:name"],
])("%s and %s are different routes", (first, second) => {
  expect(parseRoute(first)?.key).not.toBe(parseRoute(second)?.key)
})

test("the path keeps the parameter names for people to read", () => {
  expect(parseRoute("GET /invoices/:invoiceId/")).toMatchObject({
    method: "GET",
    path: "/invoices/:invoiceId",
  })
})

test.each([
  "",
  "GET",
  "/invoices",
  "GET invoices",
  "GET  /invoices",
  " GET /invoices",
  "GET /invoices ",
  "get /invoices",
  "FETCH /invoices",
  "ALL /invoices",
])("%j is not a route", (text) => {
  expect(parseRoute(text)).toBeUndefined()
})
