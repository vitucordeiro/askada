import type { Discovery } from "../discovery/discover-routes.ts"
import type { RouteResult } from "../engine/run-engine.ts"
import type { Rules } from "../rules/load-rules.ts"
import { cleanValues } from "./clean-text.ts"
import { findFindings } from "./find-findings.ts"
import type { Finding, Report, ReportedRoute, Status, Summary, Warning } from "./report.ts"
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
  const { results, rulesFile, options = {}, onlyRoute = null } = input
  const findings = findFindings(results, { rulesFile, options })
  const summary = summarize(results)
  return cleanValues<Report>({
    schemaVersion: 1,
    status: findStatus(findings, summary),
    onlyRoute,
    summary,
    findings,
    routes: results.map(describeRoute),
    warnings: findWarnings(input),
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

function findWarnings({ rules, rulesFile, discovery }: ReportInput): Warning[] {
  const discovered = new Set(discovery.routes.map(({ key }) => key))
  const stale = rules.routes
    .filter(({ key }) => !discovered.has(key))
    .map(({ method, path, line }) => ({
      code: "STALE_RULE" as const,
      message: `no route was found for the rule ${method} ${path}`,
      location: { file: rulesFile, line },
    }))
  return [...stale, ...discovery.warnings]
}
