import type { ProbeResult, RouteResult } from "../engine/run-engine.ts"
import type { AccessCode, Finding } from "./report.ts"
import { createVerifyCommand, type FileOptions } from "./verify-command.ts"

type NamedRoute = Pick<RouteResult, "method" | "path" | "location">
export type FindingContext = { rulesFile: string; options: FileOptions }

const GUIDANCE: Record<AccessCode, string> = {
  CROSS_TENANT_ACCESS: "Filter the lookup by the tenant of the logged-in user",
  ROLE_VIOLATION: "Check the role of the logged-in user before the action, as the rule requires",
}

const ACCESS_CHECKS = [
  { kind: "tenant", code: "CROSS_TENANT_ACCESS", owner: "B" },
  { kind: "role", code: "ROLE_VIOLATION", owner: "A" },
] as const

export function findFindings(results: RouteResult[], context: FindingContext): Finding[] {
  const access = ACCESS_CHECKS.flatMap(({ kind, code, owner }) =>
    results.flatMap((result) => {
      const probes = result.probes.filter(
        (probe) => probe.kind === kind && probe.verdict === "VIOLATION",
      )
      return probes.length === 0 ? [] : [describeAccess(result, probes, code, owner, context)]
    }),
  )
  const undeclared = results
    .filter(({ state }) => state === "undeclared")
    .map((result) =>
      describeUndeclared(result, context.rulesFile, verifyRoute(result, context.options)),
    )
  return [...access, ...undeclared]
}

function describeAccess(
  result: RouteResult,
  probes: ProbeResult[],
  code: AccessCode,
  owner: string,
  context: FindingContext,
): Finding {
  const roles = probes.map(({ role }) => role)
  const actions = [...new Set(probes.flatMap(readActions))]
  const target =
    code === "ROLE_VIOLATION" ? "of the same tenant without permission" : `from tenant ${owner}`
  return {
    code,
    route: nameRoute(result),
    roles,
    happened: `${joinWords(roles)} from tenant A ${joinWords(actions)} a record ${target}`,
    expected: "denied",
    received: [...new Set(probes.map((probe) => describeAnswer(probe, owner)))].join("; "),
    location: result.location,
    ruleLocation:
      result.rule === undefined ? null : { file: context.rulesFile, line: result.rule.line },
    guidance: GUIDANCE[code],
    verify: verifyRoute(result, context.options),
  }
}

export function describeUndeclared(route: NamedRoute, rulesFile: string, verify: string): Finding {
  const name = nameRoute(route)
  return {
    code: "UNDECLARED_ROUTE",
    route: name,
    roles: [],
    happened: "The route exists without an access rule",
    expected: "a rule",
    received: "no rule",
    location: route.location,
    ruleLocation: null,
    guidance: `Ask a person who may use this route, then complete this entry under routes in ${rulesFile}: ${name}: { allow: }`,
    verify,
  }
}

function verifyRoute(route: NamedRoute, options: FileOptions): string {
  return createVerifyCommand("test", { ...options, route: nameRoute(route) })
}

function nameRoute({ method, path }: NamedRoute): string {
  return `${method} ${path}`
}

function readActions(probe: ProbeResult): string[] {
  const effect = readEffect(probe)
  return [...(probe.exposed ? ["read"] : []), ...(effect === undefined ? [] : [effect])]
}

function describeAnswer(probe: ProbeResult, owner: string): string {
  const effect = readEffect(probe)
  const status = probe.status ?? "no complete answer"
  const data = probe.exposed ? ` with tenant ${owner} data` : ""
  return `${status}${data}${effect === undefined ? "" : `, record ${effect}`}`
}

function readEffect({ effect }: ProbeResult): string | undefined {
  return effect === "none" || effect === "unknown" ? undefined : effect
}

function joinWords(words: string[]): string {
  return words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`
}
