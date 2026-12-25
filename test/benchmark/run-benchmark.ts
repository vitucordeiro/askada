import { spawn } from "node:child_process"
import { once } from "node:events"
import { createInterface } from "node:readline"
import { fileURLToPath } from "node:url"
import answerKey from "../../examples/nest-invoices/answer-key.json" with { type: "json" }
import type { Report } from "../../src/report/report.ts"
import { runAskada } from "../support/askada.ts"
import { type Counts, compareFindings, isExact } from "./compare-findings.ts"

const sample = fileURLToPath(new URL("../../examples/nest-invoices", import.meta.url))

const EXPECTED = {
  vulnerable: answerKey,
  fixed: answerKey.filter(({ code }) => code === "UNDECLARED_ROUTE"),
}

const results = await Promise.all([measure("vulnerable"), measure("fixed")])

for (const { mode, routes, counts } of results) {
  const { planted, found, missed, falseAlarms, noConclusion } = counts
  console.log(`Sample API in ${mode} mode, ${routes} routes`)
  console.log(`  Found          ${found} of ${planted}`)
  printList("Missed", missed)
  printList("False alarms", falseAlarms)
  printList("No conclusion", noConclusion)
}
process.exitCode = results.every(({ counts }) => isExact(counts)) ? 0 : 1

async function measure(
  mode: keyof typeof EXPECTED,
): Promise<{ mode: string; routes: number; counts: Counts }> {
  const api = spawn(process.execPath, ["dist/main.js"], {
    cwd: sample,
    env: { ...process.env, SAMPLE_MODE: mode, PORT: "0" },
    stdio: ["ignore", "pipe", "inherit"],
  })
  try {
    const port = await Promise.race([readPort(api.stdout), failOnExit(api)])
    const { stdout, stderr } = await runAskada(["test", "--json"], {
      cwd: sample,
      env: { PORT: port },
    })
    if (stdout === "") {
      throw new Error(`askada returned no report: ${stderr}`)
    }
    const report: Report = JSON.parse(stdout)
    return { mode, routes: report.summary.routes, counts: compareFindings(EXPECTED[mode], report) }
  } finally {
    api.kill()
  }
}

async function readPort(output: NodeJS.ReadableStream): Promise<string> {
  for await (const line of createInterface(output)) {
    const [address] = /http:\S+/.exec(line) ?? []
    if (address !== undefined) {
      return new URL(address).port
    }
  }
  throw new Error("The sample API did not print its address")
}

async function failOnExit(api: ReturnType<typeof spawn>): Promise<never> {
  await once(api, "exit")
  throw new Error("The sample API stopped before the benchmark")
}

function printList(title: string, values: string[]): void {
  console.log(`  ${title.padEnd(14)} ${values.length}`)
  for (const value of values) {
    console.log(`    ${value}`)
  }
}
