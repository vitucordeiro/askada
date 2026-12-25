import type { Location } from "../discovery/discover-routes.ts"
import type { CoverageState } from "../engine/run-engine.ts"

export type AccessCode = "CROSS_TENANT_ACCESS" | "ROLE_VIOLATION"
export type FindingCode = AccessCode | "UNDECLARED_ROUTE"
export type Status = "fix_code" | "needs_human" | "incomplete" | "ok"

export type Finding = {
  code: FindingCode
  route: string
  roles: string[]
  happened: string
  expected: string
  received: string
  location: Location
  ruleLocation: Location | null
  guidance: string
  verify: string
}

export type ReportedRoute = {
  route: string
  state: CoverageState
  reason: string | null
  location: Location
}

export type Warning = {
  code: "STALE_RULE" | "UNSUPPORTED_ROUTING"
  message: string
  location: Location
}

export type Summary = {
  routes: number
  tested: number
  inconclusive: number
  notCovered: number
  undeclared: number
  public: number
}

export type DiffState = "declared" | "undeclared" | "unresolved"

export type DiffReport = {
  schemaVersion: 1
  status: Exclude<Status, "fix_code">
  summary: { routes: number; undeclared: number; unresolved: number }
  findings: Finding[]
  routes: { route: string; state: DiffState; location: Location }[]
  warnings: Warning[]
}

export type Report = {
  schemaVersion: 1
  status: Status
  onlyRoute: string | null
  summary: Summary
  findings: Finding[]
  routes: ReportedRoute[]
  warnings: Warning[]
}
