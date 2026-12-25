import type { ProbeResult, RouteResult } from "../../src/engine/run-engine.ts"
import { buildReport, type ReportInput } from "../../src/report/build-report.ts"
import { createDiscovered, createRules } from "./engine.ts"

export function createProbe(changes: Partial<ProbeResult> = {}): ProbeResult {
  return {
    kind: "tenant",
    role: "viewer",
    verdict: "VIOLATION",
    reason: "200 with the marker of the forbidden record",
    status: 200,
    exposed: true,
    effect: "none",
    ...changes,
  }
}

export function createResult(text: string, changes: Partial<RouteResult> = {}): RouteResult {
  const [route] = createDiscovered(text)
  const [rule] = createRules({ [text]: { allow: ["admin"] } }).routes
  if (route === undefined || rule === undefined) {
    throw new Error(`Invalid route in the test: ${text}`)
  }
  const { method, path, location } = route
  return {
    method,
    path,
    location,
    state: "tested",
    rule: { ...rule, line: 12 },
    probes: [],
    ...changes,
  }
}

export function createUndeclared(text: string): RouteResult {
  const { rule: _, ...result } = createResult(text, { state: "undeclared" })
  return result
}

export function createReport(results: RouteResult[], changes: Partial<ReportInput> = {}) {
  return buildReport({
    results,
    rules: createRules({}),
    rulesFile: "askada.rules.yml",
    discovery: { routes: [], unresolved: [], warnings: [] },
    ...changes,
  })
}
