import { expect, test } from "vitest"
import type { Discovery } from "../src/discovery/discover-routes.ts"
import { buildDiffReport } from "../src/report/build-diff-report.ts"
import { formatDiffText } from "../src/report/format-text.ts"
import { parseRules } from "../src/rules/load-rules.ts"
import { createDiscovered, createRules } from "./support/engine.ts"

const rules = createRules({ "GET /notes/:id": { allow: ["admin"] } })
const declared = createDiscovered("GET /notes/:noteId")
const unresolved = [
  {
    method: "GET" as const,
    expression: "PATHS.export",
    location: { file: "src/export.controller.ts", line: 7 },
  },
]

function diff(discovery: Partial<Discovery>, options = {}) {
  return buildDiffReport({
    rules,
    rulesFile: "askada.rules.yml",
    discovery: { routes: declared, unresolved: [], warnings: [], ...discovery },
    options,
  })
}

test("a declared route is ok, whatever its parameter names", () => {
  expect(diff({})).toEqual({
    schemaVersion: 1,
    status: "ok",
    summary: { routes: 1, undeclared: 0, unresolved: 0 },
    findings: [],
    routes: [
      {
        route: "GET /notes/:noteId",
        state: "declared",
        location: { file: "src/notes.controller.ts", line: 1 },
      },
    ],
    warnings: [],
  })
})

test("an undeclared route needs a person, also with unresolved routes", () => {
  const routes = createDiscovered("GET /notes/:id", "GET /export")
  const report = diff({ routes, unresolved }, { rules: "a.yml", source: "app" })

  expect(report.status).toBe("needs_human")
  expect(report.summary).toEqual({ routes: 3, undeclared: 1, unresolved: 1 })
  expect(report.findings).toMatchObject([
    {
      code: "UNDECLARED_ROUTE",
      route: "GET /export",
      location: { file: "src/notes.controller.ts", line: 2 },
      verify: 'npx askada diff --rules "a.yml" --source "app"',
    },
  ])
})

test("an unresolved route is listed and is not undeclared", () => {
  const report = diff({ unresolved })

  expect(report.status).toBe("incomplete")
  expect(report.findings).toEqual([])
  expect(report.routes[1]).toEqual({
    route: "GET PATHS.export",
    state: "unresolved",
    location: { file: "src/export.controller.ts", line: 7 },
  })
  expect(formatDiffText(report, { color: false })).toBe(
    [
      "! Ada found no violations. Some routes were not proved.",
      "  Unresolved\n    GET PATHS.export   src/export.controller.ts:7",
      "2 routes found, 0 undeclared, 1 unresolved. Access was not tested.\n",
    ].join("\n\n"),
  )
})

test("a rule without a route is a warning", () => {
  const report = diff({ routes: [] })

  expect(report.status).toBe("ok")
  expect(report.warnings).toEqual([
    {
      code: "STALE_RULE",
      message: "no route was found for the rule GET /notes/:id",
      location: { file: "askada.rules.yml", line: 1 },
    },
  ])
})

test("the suggested entry is refused until a person completes it", () => {
  const { findings } = diff({ routes: createDiscovered("GET /export/:id") })
  const entry = findings[0]?.guidance.split("askada.rules.yml: ")[1]

  expect(entry).toBe("GET /export/:id: { allow: }")
  expect(() => parseRules("r.yml", `roles: [admin]\nroutes:\n  ${entry}\n`)).toThrow(
    "r.yml:3: GET /export/:id > allow: expected public or a list of roles",
  )
})
