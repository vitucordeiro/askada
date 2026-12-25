import { expect, test } from "vitest"
import { formatJson } from "../src/report/format-json.ts"
import { createProbe, createReport, createResult } from "./support/report.ts"

test("writes the complete report as one JSON document", () => {
  const report = createReport([createResult("GET /notes/:id", { probes: [createProbe()] })])
  const output = formatJson(report)

  expect(JSON.parse(output)).toEqual(report)
  expect(Object.keys(JSON.parse(output))).toEqual([
    "schemaVersion",
    "status",
    "onlyRoute",
    "summary",
    "findings",
    "routes",
    "warnings",
  ])
  expect(output.endsWith("}\n")).toBe(true)
})
