import { compareRoutes } from "../compare-routes.ts"
import type { Discovery } from "../discovery/discover-routes.ts"
import type { Rules } from "../rules/load-rules.ts"
import { cleanValues } from "./clean-text.ts"
import { describeUndeclared } from "./find-findings.ts"
import type { DiffReport } from "./report.ts"
import { createVerifyCommand, type FileOptions } from "./verify-command.ts"

export type DiffInput = {
  rules: Rules
  rulesFile: string
  discovery: Discovery
  options?: FileOptions
}

export function buildDiffReport(input: DiffInput): DiffReport {
  const { rules, rulesFile, discovery, options = {} } = input
  const { routes, unresolved } = discovery
  const { undeclared, warnings } = compareRoutes(rules, rulesFile, discovery)
  const verify = createVerifyCommand("diff", options)

  return cleanValues<DiffReport>({
    schemaVersion: 1,
    status: undeclared.length > 0 ? "needs_human" : unresolved.length > 0 ? "incomplete" : "ok",
    summary: {
      routes: routes.length + unresolved.length,
      undeclared: undeclared.length,
      unresolved: unresolved.length,
    },
    findings: undeclared.map((route) => describeUndeclared(route, rulesFile, verify)),
    routes: [
      ...routes.map((route) => ({
        route: `${route.method} ${route.path}`,
        state: undeclared.includes(route) ? ("undeclared" as const) : ("declared" as const),
        location: route.location,
      })),
      ...unresolved.map(({ method, expression, location }) => ({
        route: `${method} ${expression}`,
        state: "unresolved" as const,
        location,
      })),
    ],
    warnings,
  })
}
