import { join } from "node:path"
import { expect, test } from "vitest"
import { formatAnnotations } from "../src/ci/annotations.ts"
import { formatSummary } from "../src/ci/format-summary.ts"
import type { Finding, Report } from "../src/report/report.ts"
import { createProbe, createReport, createResult, createUndeclared } from "./support/report.ts"

const hostile = "x\n::error file=a::owned\r\n%0A::error::owned"

function createFinding(changes: Partial<Finding> = {}): Finding {
  const [finding] = createReport([
    createResult("GET /notes/:id", { probes: [createProbe()] }),
  ]).findings
  if (finding === undefined) {
    throw new Error("The test needs a finding")
  }
  return { ...finding, ...changes }
}

function summarize(report: Report, changes: Partial<Parameters<typeof formatSummary>[0]> = {}) {
  return formatSummary({ report, mode: "warn", changedRules: undefined, ...changes })
}

test.each([
  { mode: "warn", level: "warning" },
  { mode: "block", level: "error" },
] as const)("$mode writes one $level for each finding", ({ mode, level }) => {
  const finding = createFinding({ location: { file: "src/notes.ts", line: 7 } })
  const lines = formatAnnotations([finding, finding], mode, process.cwd()).trimEnd().split("\n")

  expect(lines).toHaveLength(2)
  expect(lines[0]).toMatch(
    new RegExp(`^::${level} file=src/notes.ts,line=7,title=CROSS_TENANT_ACCESS GET /notes/%3Aid::`),
  )
})

test("the file is relative to the repository", () => {
  const finding = createFinding({ location: { file: "src/notes.ts", line: 7 } })
  const root = join(process.cwd(), "..")

  expect(formatAnnotations([finding], "warn", root)).toMatch(/file=[^/]+\/src\/notes\.ts,/)
})

test("a value cannot create another annotation or property", () => {
  const finding = createFinding({
    route: `${hostile},line=1`,
    happened: hostile,
    guidance: hostile,
    location: { file: hostile, line: 7 },
  })
  const output = formatAnnotations([finding], "warn", process.cwd())

  expect(output.trimEnd().split(/[\r\n]/)).toHaveLength(1)
  expect(output.match(/line=/g)).toHaveLength(2)
  expect(output).toContain("%2Cline=1::")
  expect(output).toContain("%250A")
})

test("the summary has coverage, findings and routes that were not proved", () => {
  const summary = summarize(
    createReport([
      createResult("GET /notes/:id", { probes: [createProbe()] }),
      createUndeclared("GET /export"),
    ]),
  )

  expect(summary).toContain("✗ Ada says no. 1 of 2 routes tested, 1 undeclared.")
  expect(summary).toContain("does not block")
  expect(summary).toContain("| CROSS\\_TENANT\\_ACCESS | GET /notes/:id |")
  expect(summary).toContain("| GET /export | undeclared |")
  expect(summary).not.toContain("Changed rules")
})

test("a widened rule shows the earlier and the new roles", () => {
  const change = {
    route: "DELETE /notes/:id",
    change: "changed",
    before: "admin (same_tenant)",
    after: "admin, viewer (global)",
  } as const
  const summary = summarize(createReport([]), {
    changedRules: { state: "found", changes: [change] },
  })

  expect(summary).toContain(
    "| DELETE /notes/:id | changed | admin \\(same\\_tenant\\) | admin, viewer \\(global\\) |",
  )
  expect(summary).toContain("A person must approve")
})

test.each([
  { state: "found", message: "No rule changed." },
  { state: "missing", message: "No rule changed." },
] as const)("no changes with a $state base", ({ state, message }) => {
  expect(summarize(createReport([]), { changedRules: { state, changes: [] } })).toContain(message)
})

test("a value cannot add Markdown, HTML or rows to the summary", () => {
  const route = "GET /a|b\n| x |<img src=x>[link](https://example.com)`code`##[error]"
  const change = { route, change: "added", before: null, after: "public" } as const
  const summary = summarize(createReport([]), {
    changedRules: { state: "invalid", changes: [change] },
  })
  const row = summary.split("\n").find((line) => line.includes("GET /a")) ?? ""

  expect(row.match(/(?<!\\)\|/g)).toHaveLength(5)
  expect(row).toContain(
    "\\<img src=x\\>\\[link\\]\\(https\\://example.com\\)\\`code\\`\\#\\#\\[error\\]",
  )
  expect(summary).toContain("The rules file of the base branch is not valid")
})
