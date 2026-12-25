import { describe, expect, test } from "vitest"
import { findExitCode } from "../src/report/build-report.ts"
import { createDiscovered, createRules } from "./support/engine.ts"
import { createProbe, createReport, createResult, createUndeclared } from "./support/report.ts"

const route = "GET /notes/:id"
const leak = createResult(route, { probes: [createProbe()] })
const undeclared = createUndeclared("GET /export")
const inconclusive = createResult("GET /a", { state: "inconclusive", reason: "timed out" })
const notCovered = createResult("GET /b", { state: "not_covered", reason: "no setup" })
const tested = createResult("GET /c")
const open = createResult("GET /d", { state: "public" })

test.each([
  { results: [undeclared, leak, inconclusive], status: "fix_code", exit: 1, strict: 1 },
  { results: [inconclusive, undeclared], status: "needs_human", exit: 1, strict: 1 },
  { results: [tested, inconclusive], status: "incomplete", exit: 0, strict: 1 },
  { results: [tested, notCovered], status: "incomplete", exit: 0, strict: 1 },
  { results: [tested, open], status: "ok", exit: 0, strict: 0 },
])("the status $status exits with $exit, or $strict when strict", (row) => {
  const { status } = createReport(row.results)

  expect(status).toBe(row.status)
  expect(findExitCode(status, false)).toBe(row.exit)
  expect(findExitCode(status, true)).toBe(row.strict)
})

test("counts every state and keeps the reasons", () => {
  const report = createReport([leak, undeclared, inconclusive, notCovered, tested, open])

  expect(report.summary).toEqual({
    routes: 6,
    tested: 2,
    inconclusive: 1,
    notCovered: 1,
    undeclared: 1,
    public: 1,
  })
  expect(report.routes[2]).toEqual({
    route: "GET /a",
    state: "inconclusive",
    reason: "timed out",
    location: { file: "src/notes.controller.ts", line: 1 },
  })
  expect(report.routes[4]?.reason).toBeNull()
})

test("describes a complete access finding", () => {
  expect(createReport([leak]).findings).toEqual([
    {
      code: "CROSS_TENANT_ACCESS",
      route,
      roles: ["viewer"],
      happened: "viewer from tenant A read a record from tenant B",
      expected: "denied",
      received: "200 with tenant B data",
      location: { file: "src/notes.controller.ts", line: 1 },
      ruleLocation: { file: "askada.rules.yml", line: 12 },
      guidance: "Filter the lookup by the tenant of the logged-in user",
      verify: 'npx askada test --route "GET /notes/:id"',
    },
  ])
})

test("describes an undeclared route without inventing a rule location", () => {
  expect(createReport([undeclared]).findings).toEqual([
    expect.objectContaining({
      code: "UNDECLARED_ROUTE",
      roles: [],
      ruleLocation: null,
      received: "no rule",
      guidance:
        "Ask a person who may use this route, then complete this entry under routes in askada.rules.yml: GET /export: { allow: }",
    }),
  ])
})

test("joins the roles of one code and separates the codes", () => {
  const probes = [
    createProbe({ kind: "role", role: "viewer", status: 403, exposed: false, effect: "deleted" }),
    createProbe({ role: "admin", effect: "deleted" }),
    createProbe({ role: "editor", status: 500, exposed: false, effect: "deleted" }),
    createProbe({ kind: "control", role: "admin", verdict: "PASS" }),
    createProbe({ role: "owner", verdict: "INCONCLUSIVE" }),
  ]
  const { findings } = createReport([createResult("DELETE /notes/:id", { probes })])

  expect(findings).toMatchObject([
    {
      code: "CROSS_TENANT_ACCESS",
      roles: ["admin", "editor"],
      happened: "admin and editor from tenant A read and deleted a record from tenant B",
      received: "200 with tenant B data, record deleted; 500, record deleted",
    },
    {
      code: "ROLE_VIOLATION",
      roles: ["viewer"],
      happened: "viewer from tenant A deleted a record of the same tenant without permission",
      received: "403, record deleted",
    },
  ])
})

test("warns about rules without a route and keeps the discovery warnings", () => {
  const unsupported = {
    code: "UNSUPPORTED_ROUTING" as const,
    message: "not read",
    location: { file: "src/main.ts", line: 3 },
  }
  const { warnings, status } = createReport([tested], {
    rules: createRules({ "GET /notes/:id": { allow: "public" }, "GET /old": { allow: "public" } }),
    discovery: {
      routes: createDiscovered("GET /notes/:noteId"),
      unresolved: [],
      warnings: [unsupported],
    },
  })

  expect(warnings).toEqual([
    {
      code: "STALE_RULE",
      message: "no route was found for the rule GET /old",
      location: { file: "askada.rules.yml", line: 1 },
    },
    unsupported,
  ])
  expect(status).toBe("ok")
})

describe("the verify command", () => {
  const verify = (text: string, options = {}) =>
    createReport([createUndeclared(text)], { options }).findings[0]?.verify

  test("repeats the options that the run needs", () => {
    const options = { rules: "a b.yml", setup: "s.mts", source: "app", allowHost: ["api.test"] }

    expect(verify("GET /a", options)).toBe(
      'npx askada test --route "GET /a" --rules "a b.yml" --setup "s.mts" --source "app" --allow-host "api.test"',
    )
  })

  test("does not let a route run shell code", () => {
    expect(verify("GET /$(id)")).toBe("npx askada test --route 'GET /$(id)'")
    expect(verify("GET /'`id`")).toBe("npx askada test --route 'GET /'\\''`id`'")
  })
})

test("removes terminal control characters from project values", () => {
  const text = "\u001b[31mred\u001b[0m\u0007\u009b\u202e\nnext"
  const { routes } = createReport([createResult("GET /a", { reason: text })])

  expect(routes[0]?.reason).toBe("red next")
})
