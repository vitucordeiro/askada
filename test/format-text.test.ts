import { stripVTControlCharacters } from "node:util"
import { expect, test } from "vitest"
import { formatText, usesColor } from "../src/report/format-text.ts"
import { createRules } from "./support/engine.ts"
import { createProbe, createReport, createResult, createUndeclared } from "./support/report.ts"

const plain = { color: false }
const leak = createResult("GET /notes/:id", { probes: [createProbe()] })
const open = createResult("GET /health", { state: "public", reason: "declared as public" })
const tested = createResult("GET /notes")

test("writes a finding with its place, fix and verification", () => {
  expect(formatText(createReport([leak, open]), plain)).toBe(`✗ Ada says no.

  CROSS_TENANT_ACCESS   GET /notes/:id

  What happened
    viewer from tenant A read a record from tenant B
    Expected: denied    Received: 200 with tenant B data

  Where
    Route   src/notes.controller.ts:1
    Rule    askada.rules.yml:12

  How to fix
    Filter the lookup by the tenant of the logged-in user

  Verify
    npx askada test --route "GET /notes/:id"

  Not proved
    GET /health   public: declared as public   src/notes.controller.ts:1

1 of 2 routes tested, 1 public
`)
})

test("an undeclared route has no rule location", () => {
  const text = formatText(createReport([createUndeclared("GET /export")]), plain)

  expect(text).toContain("✗ Ada says no.")
  expect(text).toContain("Route   src/notes.controller.ts:1")
  expect(text).not.toContain("Rule    ")
})

test("a complete run without findings", () => {
  expect(formatText(createReport([tested]), plain)).toBe(
    "✓ Ada found no violations.\n\n1 of 1 routes tested\n",
  )
})

test("an incomplete run says what was not proved", () => {
  const results = [
    tested,
    createResult("GET /a", { state: "inconclusive", reason: "the request timed out" }),
    createResult("GET /b", { state: "not_covered", reason: "no setup" }),
  ]
  const text = formatText(createReport(results), plain)

  expect(text).toContain("! Ada found no violations. Some routes were not proved.")
  expect(text).toContain("GET /a   inconclusive: the request timed out")
  expect(text).toContain("GET /b   not covered: no setup")
  expect(text).toContain("1 of 3 routes tested, 1 inconclusive, 1 not covered\n")
})

test("states a partial run and the warnings", () => {
  const rules = createRules({ "GET /old": { allow: "public" } })
  const text = formatText(createReport([tested], { onlyRoute: "GET /notes", rules }), plain)

  expect(text).toContain("Partial run: only GET /notes was selected")
  expect(text).toContain(
    "STALE_RULE   no route was found for the rule GET /old   askada.rules.yml:1",
  )
})

test("colors change only the appearance", () => {
  const report = createReport([leak, open])
  const colored = formatText(report, { color: true })

  expect(colored).toContain("\u001b[31m")
  expect(stripVTControlCharacters(colored)).toBe(formatText(report, plain))
})

test.each([
  { name: "a terminal", stream: { isTTY: true }, env: {}, color: true },
  {
    name: "a terminal with NO_COLOR",
    stream: { isTTY: true },
    env: { NO_COLOR: "1" },
    color: false,
  },
  { name: "a pipe", stream: {}, env: {}, color: false },
  { name: "a pipe with FORCE_COLOR", stream: {}, env: { FORCE_COLOR: "1" }, color: false },
])("$name uses color: $color", ({ stream, env, color }) => {
  expect(usesColor(stream, env)).toBe(color)
})

test("no report says that the api is secure", () => {
  for (const results of [[leak], [createUndeclared("GET /export")], [open], [tested]]) {
    const report = createReport(results)
    expect(`${formatText(report, plain)}${JSON.stringify(report)}`).not.toMatch(/secure/i)
  }
})
