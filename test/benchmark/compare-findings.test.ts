import { expect, test } from "vitest"
import { createProbe, createReport, createResult, createUndeclared } from "../support/report.ts"
import { compareFindings, isExact } from "./compare-findings.ts"

const report = createReport([
  createResult("GET /notes/:id", { probes: [createProbe()] }),
  createUndeclared("GET /export"),
])
const expected = [
  { flaw: "F1", code: "CROSS_TENANT_ACCESS", route: "GET /notes/:id", roles: ["viewer"] },
  { flaw: "F2", code: "UNDECLARED_ROUTE", route: "GET /export", roles: [] },
]

test("an exact report has every flaw and nothing else", () => {
  const counts = compareFindings(expected, report)

  expect(counts).toEqual({ planted: 2, found: 2, missed: [], falseAlarms: [], noConclusion: [] })
  expect(isExact(counts)).toBe(true)
})

test("a missed flaw fails", () => {
  const flaw = { flaw: "F3", code: "ROLE_VIOLATION", route: "POST /notes", roles: ["viewer"] }
  const counts = compareFindings([...expected, flaw], report)

  expect(counts).toMatchObject({ found: 2, missed: ["ROLE_VIOLATION POST /notes viewer"] })
  expect(isExact(counts)).toBe(false)
})

test("a false alarm fails", () => {
  const counts = compareFindings(expected.slice(0, 1), report)

  expect(counts.falseAlarms).toEqual(["UNDECLARED_ROUTE GET /export"])
  expect(isExact(counts)).toBe(false)
})

test("a finding with other roles is both missed and a false alarm", () => {
  const [flaw, ...others] = expected
  const counts = compareFindings(
    [{ ...flaw, roles: ["admin"] } as typeof flaw & object, ...others],
    report,
  )

  expect(counts.missed).toHaveLength(1)
  expect(counts.falseAlarms).toHaveLength(1)
})

test("a route without a conclusion fails", () => {
  const counts = compareFindings(
    [],
    createReport([createResult("GET /notes", { state: "inconclusive", reason: "timeout" })]),
  )

  expect(counts.noConclusion).toEqual(["GET /notes: timeout"])
  expect(isExact(counts)).toBe(false)
})
