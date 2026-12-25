import { styleText } from "node:util"
import type { Location } from "../discovery/discover-routes.ts"
import type {
  DiffReport,
  Finding,
  Report,
  ReportedRoute,
  Status,
  Summary,
  Warning,
} from "./report.ts"

export type TextOptions = { color: boolean }

type Color = "red" | "green" | "yellow" | "bold"
type Paint = (color: Color, text: string) => string

export const STATE_NAMES: Record<ReportedRoute["state"], string> = {
  tested: "tested",
  inconclusive: "inconclusive",
  not_covered: "not covered",
  undeclared: "undeclared",
  public: "public",
}

export function usesColor(stream: { isTTY?: boolean }, env: NodeJS.ProcessEnv): boolean {
  return stream.isTTY === true && !env.NO_COLOR
}

export function formatText(report: Report, { color }: TextOptions): string {
  const paint = createPaint(color)
  return joinSections([
    describeStatus(report.status, paint),
    ...(report.onlyRoute === null ? [] : [`Partial run: only ${report.onlyRoute} was selected`]),
    ...report.findings.map((finding) => describeFinding(finding, paint)),
    ...describeUntested(report.routes, paint),
    ...describeWarnings(report.warnings, paint),
    describeCoverage(report.summary),
  ])
}

export function formatDiffText(report: DiffReport, { color }: TextOptions): string {
  const paint = createPaint(color)
  const { routes, undeclared, unresolved } = report.summary
  return joinSections([
    describeStatus(report.status, paint),
    ...report.findings.map((finding) => describeFinding(finding, paint)),
    ...describeUnresolved(report.routes, paint),
    ...describeWarnings(report.warnings, paint),
    `${routes} routes found, ${undeclared} undeclared, ${unresolved} unresolved. Access was not tested.`,
  ])
}

function createPaint(color: boolean): Paint {
  return (name, text) => (color ? styleText(name, text, { validateStream: false }) : text)
}

function joinSections(sections: string[]): string {
  return `${sections.join("\n\n")}\n`
}

export function describeStatus(status: Status, paint: Paint = createPaint(false)): string {
  if (status === "fix_code" || status === "needs_human") {
    return paint("red", "✗ Ada says no.")
  }
  return status === "ok"
    ? paint("green", "✓ Ada found no violations.")
    : paint("yellow", "! Ada found no violations. Some routes were not proved.")
}

function describeFinding(finding: Finding, paint: Paint): string {
  const { code, route, happened, expected, received, location, ruleLocation } = finding
  return [
    `  ${paint("bold", code)}   ${route}`,
    describePart("What happened", [happened, `Expected: ${expected}    Received: ${received}`]),
    describePart("Where", [
      `Route   ${describeLocation(location)}`,
      ...(ruleLocation === null ? [] : [`Rule    ${describeLocation(ruleLocation)}`]),
    ]),
    describePart("How to fix", [finding.guidance]),
    describePart("Verify", [finding.verify]),
  ].join("\n\n")
}

function describePart(title: string, lines: string[]): string {
  return [`  ${title}`, ...lines.map((line) => `    ${line}`)].join("\n")
}

function describeUntested(routes: ReportedRoute[], paint: Paint): string[] {
  const untested = routes.filter(({ state }) => state !== "tested")
  const lines = untested.map(
    ({ route, state, reason, location }) =>
      `    ${route}   ${STATE_NAMES[state]}: ${reason}   ${describeLocation(location)}`,
  )
  return lines.length === 0 ? [] : [[`  ${paint("bold", "Not proved")}`, ...lines].join("\n")]
}

function describeUnresolved(routes: DiffReport["routes"], paint: Paint): string[] {
  const lines = routes
    .filter(({ state }) => state === "unresolved")
    .map(({ route, location }) => `    ${route}   ${describeLocation(location)}`)
  return lines.length === 0 ? [] : [[`  ${paint("bold", "Unresolved")}`, ...lines].join("\n")]
}

function describeWarnings(warnings: Warning[], paint: Paint): string[] {
  const lines = warnings.map(
    ({ code, message, location }) => `    ${code}   ${message}   ${describeLocation(location)}`,
  )
  return lines.length === 0 ? [] : [[`  ${paint("bold", "Warnings")}`, ...lines].join("\n")]
}

export function describeCoverage(summary: Summary): string {
  const others = [
    [summary.inconclusive, "inconclusive"],
    [summary.notCovered, "not covered"],
    [summary.undeclared, "undeclared"],
    [summary.public, "public"],
  ] as const
  return [
    `${summary.tested} of ${summary.routes} routes tested`,
    ...others.filter(([count]) => count > 0).map(([count, name]) => `${count} ${name}`),
  ].join(", ")
}

function describeLocation({ file, line }: Location): string {
  return `${file}:${line}`
}
