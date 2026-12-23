import type { DiscoveredRoute } from "../discovery/discover-routes.ts"
import type { Rule } from "../rules/load-rules.ts"
import type { Actor, RouteSetup, Tenant } from "../setup/setup.ts"

export type ProbeKind = "control" | "role" | "tenant"
export type Action = "list" | "read" | "change" | "create"

export type TestableRoute = {
  route: DiscoveredRoute
  rule: Rule
  path: string
  setup: RouteSetup
}

export type Probe = {
  kind: ProbeKind
  action: Action
  actor: Actor
  owner: Tenant
  target: TestableRoute
}

export type Effect = "none" | "changed" | "deleted" | "created" | "unknown"

export type Observations = {
  status?: number
  markers: { own: boolean; forbidden: boolean }
  effect: Effect
  problem?: string
}
