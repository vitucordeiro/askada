import { appendFileSync } from "node:fs"
import { type Command, Option } from "commander"
import { formatAnnotations, type Mode } from "../ci/annotations.ts"
import { readBaseRules } from "../ci/base-rules.ts"
import { compareRules } from "../ci/compare-rules.ts"
import { type ChangedRules, formatSummary } from "../ci/format-summary.ts"
import { findExitCode } from "../report/build-report.ts"
import { describeCoverage, describeStatus } from "../report/format-text.ts"
import type { FileOptions } from "../report/verify-command.ts"
import { reserveStdout } from "../reserve-stdout.ts"
import type { Rules } from "../rules/load-rules.ts"
import { addProjectOptions, addSetupOptions, DEFAULT_FILES, readProject } from "./project-files.ts"
import { testAccess } from "./test-access.ts"

type CiOptions = FileOptions & { base?: string; mode: Mode; strict?: boolean }

export function addCiCommand(program: Command): void {
  addSetupOptions(
    addProjectOptions(program.command("ci").description("Test access on a pull request")),
  )
    .option("--base <ref>", "list the rules that differ from this branch or commit")
    .addOption(
      new Option("--mode <mode>", "warn reports findings, block also fails")
        .choices(["warn", "block"])
        .default("warn"),
    )
    .option("--strict", "fail in block mode when a route was not proved")
    .action(runCiCommand)
}

async function runCiCommand({ base, mode, strict = false, ...files }: CiOptions): Promise<void> {
  const print = reserveStdout()
  const project = readProject(files)
  const changedRules =
    base === undefined
      ? undefined
      : findChangedRules(base, files.rules ?? DEFAULT_FILES.rules, project.rules)
  const report = await testAccess({ project, options: files })
  const summary = formatSummary({ report, mode, changedRules })
  const { GITHUB_ACTIONS, GITHUB_STEP_SUMMARY, GITHUB_WORKSPACE } = process.env

  if (GITHUB_ACTIONS === "true") {
    print(formatAnnotations(report.findings, mode, GITHUB_WORKSPACE || process.cwd()))
  }
  if (GITHUB_STEP_SUMMARY) {
    appendFileSync(GITHUB_STEP_SUMMARY, summary)
    print(
      `${describeStatus(report.status)} ${describeCoverage(report.summary)}. See the summary.\n`,
    )
  } else {
    print(summary)
  }
  process.exitCode = mode === "warn" ? 0 : findExitCode(report.status, strict)
}

function findChangedRules(ref: string, rulesFile: string, current: Rules): ChangedRules {
  const base = readBaseRules(ref, rulesFile, process.cwd())
  const earlier = base.state === "found" ? base.rules : undefined
  return { state: base.state, changes: compareRules(earlier, current) }
}
