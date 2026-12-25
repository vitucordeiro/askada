import type { Command } from "commander"
import { findExitCode } from "../report/build-report.ts"
import { formatJson } from "../report/format-json.ts"
import { formatText, usesColor } from "../report/format-text.ts"
import { reserveStdout } from "../reserve-stdout.ts"
import { addProjectOptions, readProject } from "./project-files.ts"
import { type AccessOptions, addAccessOptions, testAccess } from "./test-access.ts"

type TestOptions = AccessOptions & { strict?: boolean; json?: boolean }

export function addTestCommand(program: Command): void {
  addAccessOptions(
    addProjectOptions(program.command("test").description("Test access with the API running")),
  )
    .option("--strict", "fail when a route was not proved")
    .option("--json", "print the report as JSON")
    .action(runTestCommand)
}

async function runTestCommand(
  { strict = false, json = false, ...options }: TestOptions,
  command: Command,
): Promise<void> {
  const print = reserveStdout()
  const report = await testAccess(readProject(options), options, command)
  const color = usesColor(process.stdout, process.env)
  print(json ? formatJson(report) : formatText(report, { color }))
  process.exitCode = findExitCode(report.status, strict)
}
