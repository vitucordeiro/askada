import { cleanText } from "../report/clean-text.ts"
import { describeCoverage, describeStatus, STATE_NAMES } from "../report/format-text.ts"
import type { Report } from "../report/report.ts"
import type { Mode } from "./annotations.ts"
import type { BaseRules } from "./base-rules.ts"
import type { RuleChange } from "./compare-rules.ts"

export type ChangedRules = { state: BaseRules["state"]; changes: RuleChange[] }

type SummaryInput = { report: Report; mode: Mode; changedRules: ChangedRules | undefined }

const SPECIAL_CHARACTERS = /[\\`*_{}[\]<>()#|~&!@]|:(?=\/\/)/g

const BASE_NOTES: Record<BaseRules["state"], string[]> = {
  found: [],
  missing: ["The base branch has no rules file, so every rule is new."],
  invalid: ["The rules file of the base branch is not valid, so every rule is listed as new."],
}

export function formatSummary({ report, mode, changedRules }: SummaryInput): string {
  const { status, onlyRoute, summary, findings, routes, warnings } = report
  const failing = status === "fix_code" || status === "needs_human"
  return `${[
    "## askada",
    `${describeStatus(status)} ${describeCoverage(summary)}.`,
    ...(onlyRoute === null ? [] : [`Partial run: only ${escapeMarkdown(onlyRoute)} was selected.`]),
    ...(failing && mode === "warn"
      ? ["This check does not block, because the mode is `warn`."]
      : []),
    ...createTable(
      "Findings",
      ["Finding", "Route", "What happened", "Expected", "Where", "How to fix"],
      findings.map(({ code, route, happened, expected, location, guidance }) => [
        code,
        route,
        happened,
        expected,
        `${location.file}:${location.line}`,
        guidance,
      ]),
    ),
    ...createTable(
      "Not proved",
      ["Route", "State", "Reason"],
      routes
        .filter(({ state }) => state !== "tested")
        .map(({ route, state, reason }) => [route, STATE_NAMES[state], reason ?? ""]),
    ),
    ...createTable(
      "Warnings",
      ["Warning", "Message", "Where"],
      warnings.map(({ code, message, location }) => [
        code,
        message,
        `${location.file}:${location.line}`,
      ]),
    ),
    ...(changedRules === undefined ? [] : describeChangedRules(changedRules)),
  ].join("\n\n")}\n`
}

function describeChangedRules({ state, changes }: ChangedRules): string[] {
  if (changes.length === 0) {
    return ["### Changed rules", "No rule changed."]
  }
  const table = createTable(
    "Changed rules",
    ["Route", "Change", "Before", "After"],
    changes.map(({ route, change, before, after }) => [
      route,
      change,
      before ?? "no rule",
      after ?? "no rule",
    ]),
  )
  return [...table, ...BASE_NOTES[state], "A person must approve every change in this list."]
}

function createTable(title: string, columns: string[], rows: string[][]): string[] {
  if (rows.length === 0) {
    return []
  }
  const lines = [columns, columns.map(() => "---"), ...rows.map((row) => row.map(escapeMarkdown))]
  return [`### ${title}`, lines.map((cells) => `| ${cells.join(" | ")} |`).join("\n")]
}

function escapeMarkdown(text: string): string {
  return cleanText(text).replace(SPECIAL_CHARACTERS, "\\$&")
}
