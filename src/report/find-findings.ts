import type { ProbeResult, RouteResult } from "../engine/run-engine.ts"
import type { AccessCode, Finding, FindingCode } from "./report.ts"
import { createVerifyCommand, type FileOptions } from "./verify-command.ts"

export type FindingContext = { rulesFile: string; options: FileOptions }

const GUIDANCE: Record<FindingCode, string> = {
  CROSS_TENANT_ACCESS: "Filter the lookup by the tenant of the logged-in user",
  ROLE_VIOLATION: "Check the role of the logged-in user before the action, as the rule requires",
  UNDECLARED_ROUTE:
    "Ask a person who may use this route, then add the approved rule to the rules file",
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
    .map((result) => describeUndeclared(result, context))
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
    ...createFinding(result, code, context),
    roles,
    happened: `${joinWords(roles)} from tenant A ${joinWords(actions)} a record ${target}`,
    expected: "denied",
    received: [...new Set(probes.map((probe) => describeAnswer(probe, owner)))].join("; "),
  }
}

function describeUndeclared(result: RouteResult, context: FindingContext): Finding {
  return {
    ...createFinding(result, "UNDECLARED_ROUTE", context),
    roles: [],
    happened: "The route exists without an access rule",
    expected: "a rule",
    received: "no rule",
  }
}

function createFinding(
  { method, path, location, rule }: RouteResult,
  code: FindingCode,
  { rulesFile, options }: FindingContext,
) {
  const route = `${method} ${path}`
  return {
    code,
    route,
    location,
    ruleLocation: rule === undefined ? null : { file: rulesFile, line: rule.line },
    guidance: GUIDANCE[code],
    verify: createVerifyCommand(route, options),
  }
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
