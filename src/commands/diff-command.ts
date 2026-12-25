import type { Command } from "commander"
import { buildDiffReport } from "../report/build-diff-report.ts"
import { findExitCode } from "../report/build-report.ts"
import { formatJson } from "../report/format-json.ts"
import { formatDiffText, usesColor } from "../report/format-text.ts"
import type { FileOptions } from "../report/verify-command.ts"
import { addProjectOptions, readProject } from "./project-files.ts"

type DiffOptions = Pick<FileOptions, "rules" | "source"> & { strict?: boolean; json?: boolean }

export function addDiffCommand(program: Command): void {
  addProjectOptions(program.command("diff").description("List routes that have no rule"))
    .option("--strict", "fail when a route cannot be resolved")
    .option("--json", "print the report as JSON")
    .action(runDiffCommand)
}

function runDiffCommand({ strict = false, json = false, ...options }: DiffOptions): void {
  const report = buildDiffReport({ ...readProject(options), options })
  const color = usesColor(process.stdout, process.env)
  process.stdout.write(json ? formatJson(report) : formatDiffText(report, { color }))
  process.exitCode = findExitCode(report.status, strict)
}
