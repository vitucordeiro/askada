import { cpSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { expect, test } from "vitest"
import type { DiffReport, Report } from "../../../src/report/report.ts"
import { runAskada } from "../../../test/support/askada.ts"
import { createFolder } from "../../../test/support/files.ts"
import { startServer } from "../src/server.ts"

const sample = fileURLToPath(new URL("..", import.meta.url))

function copySample() {
  const cwd = createFolder({})
  cpSync(join(sample, "src"), join(cwd, "src"), { recursive: true })
  cpSync(join(sample, "askada.rules.yml"), join(cwd, "askada.rules.yml"))
  return cwd
}

function edit(file: string, change: (content: string) => string) {
  const content = readFileSync(file, "utf8")
  const changed = change(content)
  expect(changed).not.toBe(content)
  writeFileSync(file, changed)
}

test("finds the undeclared route without a setup file or an api, in less than 3 seconds", async () => {
  const cwd = copySample()
  const start = performance.now()
  const { stdout, status } = await runAskada(["diff", "--json"], { cwd })
  const duration = performance.now() - start
  const report: DiffReport = JSON.parse(stdout)

  expect(report.findings.map(({ route }) => route)).toEqual(["GET /reports/export"])
  expect(report.summary).toEqual({ routes: 15, undeclared: 1, unresolved: 0 })
  expect(status).toBe(1)
  expect(duration).toBeLessThan(3000)
})

test("removing a controller method gives one stale rule and exit code 0", async () => {
  const cwd = copySample()
  edit(join(cwd, "src/health/health.controller.ts"), (content) => content.replace("@Get()", ""))
  edit(
    join(cwd, "askada.rules.yml"),
    (content) => `${content}  GET /reports/export: { allow: [] }\n`,
  )
  const { stdout, status } = await runAskada(["diff", "--json"], { cwd })
  const report: DiffReport = JSON.parse(stdout)

  expect(report.warnings).toEqual([
    {
      code: "STALE_RULE",
      message: "no route was found for the rule GET /health",
      location: { file: "askada.rules.yml", line: 4 },
    },
  ])
  expect(report.findings).toEqual([])
  expect(status).toBe(0)
})

test("diff and test list the same undeclared routes", { timeout: 30_000 }, async () => {
  const app = await startServer("fixed", 0)
  try {
    const env = { PORT: new URL(await app.getUrl()).port }
    const listUndeclared = async (command: string) => {
      const { stdout } = await runAskada([command, "--json"], { cwd: sample, env })
      const { findings }: Report | DiffReport = JSON.parse(stdout)
      return findings
        .filter(({ code }) => code === "UNDECLARED_ROUTE")
        .map(({ verify: _, ...finding }) => finding)
    }
    const undeclared = await listUndeclared("diff")

    expect(undeclared).toHaveLength(1)
    expect(await listUndeclared("test")).toEqual(undeclared)
  } finally {
    await app.close()
  }
})
