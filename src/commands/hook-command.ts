import { text } from "node:stream/consumers"
import type { Command } from "commander"
import { z } from "zod"
import { buildDiffReport } from "../report/build-diff-report.ts"
import { cleanText } from "../report/clean-text.ts"
import type { Finding } from "../report/report.ts"
import { readProject } from "./project-files.ts"

const BLOCKED = 2
const FAILED = 1

const stopEvent = z.looseObject({ stop_hook_active: z.boolean() })

export function addHookCommand(program: Command): void {
  program
    .command("hook", { hidden: true })
    .description("Entry points for coding agents")
    .command("claude-stop")
    .description("Check routes when Claude Code is about to finish")
    .action(async () => {
      process.exitCode = await checkBeforeStop(await text(process.stdin))
    })
}

async function checkBeforeStop(input: string): Promise<number> {
  try {
    if (readEvent(input).stop_hook_active) {
      return 0
    }
    const { findings } = buildDiffReport(readProject({}))
    if (findings.length === 0) {
      return 0
    }
    console.error(createMessage(findings))
    return BLOCKED
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error(`askada could not check the routes: ${cleanText(message)}`)
    return FAILED
  }
}

function readEvent(input: string) {
  try {
    return stopEvent.parse(JSON.parse(input))
  } catch {
    throw new Error("the input is not a Stop event of Claude Code")
  }
}

function createMessage(findings: Finding[]): string {
  return [
    "askada found routes without an access rule:",
    ...findings.map(({ route, location }) => `  ${route}   ${location.file}:${location.line}`),
    "Do not decide who gets access. Propose a rule for each route, show who gains access, and ask the person to approve it. If nobody can answer now, finish and say which routes need a decision.",
  ].join("\n")
}
