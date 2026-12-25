import type { DiscoveredRoute, Discovery } from "./discovery/discover-routes.ts"
import type { Warning } from "./report/report.ts"
import type { Route } from "./route.ts"
import type { Rule, Rules } from "./rules/load-rules.ts"

export type Comparison = { undeclared: DiscoveredRoute[]; warnings: Warning[] }

export function compareRoutes(rules: Rules, rulesFile: string, discovery: Discovery): Comparison {
  const discovered = new Set(discovery.routes.map(({ key }) => key))
  const stale = rules.routes
    .filter(({ key }) => !discovered.has(key))
    .map(({ method, path, line }) => ({
      code: "STALE_RULE" as const,
      message: `no route was found for the rule ${method} ${path}`,
      location: { file: rulesFile, line },
    }))
  return {
    undeclared: discovery.routes.filter((route) => findRule(rules, route) === undefined),
    warnings: [...stale, ...discovery.warnings],
  }
}

export function findRule({ routes }: Rules, { key }: Pick<Route, "key">): Rule | undefined {
  return routes.find((rule) => rule.key === key)
}
