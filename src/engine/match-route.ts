import { findRule } from "../compare-routes.ts"
import type { DiscoveredRoute } from "../discovery/discover-routes.ts"
import { parseRoute } from "../route.ts"
import type { Rule, Rules } from "../rules/load-rules.ts"
import type { Setup } from "../setup/setup.ts"
import { findPathProblem } from "./path-parameters.ts"
import type { TestableRoute } from "./probe.ts"

export type SkippedState = "undeclared" | "public" | "not_covered"
export type SkippedRoute = { state: SkippedState; reason: string; rule?: Rule }

export function matchRoute(
  route: DiscoveredRoute,
  rules: Rules,
  setup: Setup,
): TestableRoute | SkippedRoute {
  const rule = findRule(rules, route)
  if (rule === undefined) {
    return { state: "undeclared", reason: "the rules file has no rule for this route" }
  }
  if (rule.allow === "public") {
    return { state: "public", reason: "the rule declares this route as public", rule }
  }
  const prepared = findRouteSetup(route.key, setup)
  if (prepared === undefined) {
    return { state: "not_covered", reason: "the setup file does not have this route", rule }
  }
  const problem = findPathProblem(prepared.path, prepared.setup)
  return problem === undefined
    ? { route, rule, ...prepared }
    : { state: "not_covered", reason: problem, rule }
}

export function isTestable(match: TestableRoute | SkippedRoute): match is TestableRoute {
  return "setup" in match
}

function findRouteSetup(key: string, setup: Setup) {
  for (const [text, routeSetup] of Object.entries(setup.routes)) {
    const parsed = parseRoute(text)
    if (parsed?.key === key) {
      return { path: parsed.path, setup: routeSetup }
    }
  }
  return undefined
}
