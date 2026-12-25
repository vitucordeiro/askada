import { compareRoutes } from "../compare-routes.ts"
import type { Discovery } from "../discovery/discover-routes.ts"
import type { RouteResult } from "../engine/run-engine.ts"
import type { Rules } from "../rules/load-rules.ts"
import { cleanValues } from "./clean-text.ts"
import { findFindings } from "./find-findings.ts"
import type { Finding, Report, ReportedRoute, Status, Summary } from "./report.ts"
import type { FileOptions } from "./verify-command.ts"

export type ReportInput = {
  results: RouteResult[]
  rules: Rules
  rulesFile: string
  discovery: Discovery
  options?: FileOptions
  onlyRoute?: string
}

export function buildReport(input: ReportInput): Report {
  const { results, rules, rulesFile, discovery, options = {}, onlyRoute = null } = input
  const findings = findFindings(results, { rulesFile, options })
  const summary = summarize(results)
  return cleanValues<Report>({
    schemaVersion: 1,
    status: findStatus(findings, summary),
    onlyRoute,
    summary,
    findings,
    routes: results.map(describeRoute),
    warnings: compareRoutes(rules, rulesFile, discovery).warnings,
  })
}

export function findExitCode(status: Status, strict: boolean): 0 | 1 {
  return status === "ok" || (status === "incomplete" && !strict) ? 0 : 1
}

function findStatus(findings: Finding[], summary: Summary): Status {
  if (findings.some(({ code }) => code !== "UNDECLARED_ROUTE")) {
    return "fix_code"
  }
  if (findings.length > 0) {
    return "needs_human"
  }
  return summary.inconclusive + summary.notCovered > 0 ? "incomplete" : "ok"
}

function summarize(results: RouteResult[]): Summary {
  const count = (state: RouteResult["state"]) =>
    results.filter((result) => result.state === state).length
  return {
    routes: results.length,
    tested: count("tested"),
    inconclusive: count("inconclusive"),
    notCovered: count("not_covered"),
    undeclared: count("undeclared"),
    public: count("public"),
  }
}

function describeRoute({ method, path, state, reason, location }: RouteResult): ReportedRoute {
  return { route: `${method} ${path}`, state, reason: reason ?? null, location }
}
