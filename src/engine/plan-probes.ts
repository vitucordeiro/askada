import type { DiscoveredRoute } from "../discovery/discover-routes.ts"
import { readParameterNames } from "../route.ts"
import type { Rules } from "../rules/load-rules.ts"
import type { Setup, Tenant } from "../setup/setup.ts"
import { isTestable, matchRoute } from "./match-route.ts"
import type { Action, Probe, ProbeKind, TestableRoute } from "./probe.ts"

export function planProbes(rules: Rules, setup: Setup, routes: DiscoveredRoute[]): Probe[] {
  const targets = routes.map((route) => matchRoute(route, rules, setup)).filter(isTestable)
  return [
    ...targets.flatMap((target) => plan("control", target, allowedRoles(target, rules), "A")),
    ...targets.flatMap((target) => plan("role", target, deniedRoles(target, rules), "A")),
    ...targets
      .filter(isolatesTenants)
      .flatMap((target) => plan("tenant", target, allowedRoles(target, rules), "B")),
  ]
}

function plan(kind: ProbeKind, target: TestableRoute, roles: string[], owner: Tenant): Probe[] {
  const action = readAction(target)
  return roles.map((role) => ({ kind, action, actor: { tenant: "A", role }, owner, target }))
}

function allowedRoles({ rule }: TestableRoute, { roles }: Rules): string[] {
  return roles.filter((role) => rule.allow.includes(role))
}

function deniedRoles({ rule }: TestableRoute, { roles }: Rules): string[] {
  return roles.filter((role) => !rule.allow.includes(role))
}

function isolatesTenants(target: TestableRoute): boolean {
  return target.rule.scope === "same_tenant" && readAction(target) !== "create"
}

function readAction({ route, path }: TestableRoute): Action {
  const hasParameters = readParameterNames(path).length > 0
  if (route.method === "GET") {
    return hasParameters ? "read" : "list"
  }
  return hasParameters ? "change" : "create"
}
