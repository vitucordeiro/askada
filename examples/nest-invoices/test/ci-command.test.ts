import { readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import type { INestApplication } from "@nestjs/common"
import { afterAll, beforeAll, describe, expect, test } from "vitest"
import { runAskada } from "../../../test/support/askada.ts"
import { createFolder } from "../../../test/support/files.ts"
import type { SampleMode } from "../src/mode.ts"
import { startServer } from "../src/server.ts"

const cwd = fileURLToPath(new URL("..", import.meta.url))
const repository = fileURLToPath(new URL("../../..", import.meta.url))
const completeRules = ["--rules", "complete/askada.rules.yml"]
const completeSetup = ["--setup", "complete/askada.setup.ts"]
const outsideGithub = { GITHUB_ACTIONS: "", GITHUB_STEP_SUMMARY: "", GITHUB_WORKSPACE: "" }

const apps: Partial<Record<SampleMode, INestApplication>> = {}

async function askadaCi(mode: SampleMode, args: string[], env: NodeJS.ProcessEnv = {}) {
  const { port } = new URL((await apps[mode]?.getUrl()) ?? "")
  return runAskada(["ci", ...args], { cwd, env: { ...outsideGithub, PORT: port, ...env } })
}

describe("askada ci with the sample api", { timeout: 30_000 }, () => {
  beforeAll(async () => {
    apps.vulnerable = await startServer("vulnerable", 0)
    apps.fixed = await startServer("fixed", 0)
  })
  afterAll(() => Promise.all(Object.values(apps).map((app) => app.close())))

  test.each([
    { status: "fix_code", api: "vulnerable", files: [], block: 1, strict: 1 },
    { status: "needs_human", api: "fixed", files: [], block: 1, strict: 1 },
    { status: "incomplete", api: "fixed", files: completeRules, block: 0, strict: 1 },
    {
      status: "ok",
      api: "fixed",
      files: [...completeRules, ...completeSetup],
      block: 0,
      strict: 0,
    },
  ] as const)("exit codes for $status", async ({ api, files, block, strict }) => {
    const runs = await Promise.all([
      askadaCi(api, [...files]),
      askadaCi(api, [...files, "--strict"]),
      askadaCi(api, [...files, "--mode", "block"]),
      askadaCi(api, [...files, "--mode", "block", "--strict"]),
    ])

    expect(runs.map(({ status }) => status)).toEqual([0, 0, block, strict])
    expect(runs[0]?.stdout).toContain("## askada")
  })

  test("writes annotations and the summary file on GitHub", async () => {
    const summaryFile = join(createFolder({}), "summary.md")
    const { stdout } = await askadaCi("vulnerable", ["--mode", "block"], {
      GITHUB_ACTIONS: "true",
      GITHUB_STEP_SUMMARY: summaryFile,
      GITHUB_WORKSPACE: repository,
    })
    const annotations = stdout.split("\n").filter((line) => line.startsWith("::error "))

    expect(annotations).toHaveLength(8)
    expect(stdout).toContain(
      "file=examples/nest-invoices/src/reports/reports.controller.ts,line=14",
    )
    expect(stdout).not.toContain("## askada")
    expect(readFileSync(summaryFile, "utf8")).toContain("### Findings")
  })

  test.each([
    { name: "an unknown base", args: ["--base", "no-such-branch"], message: "unknown reference" },
    { name: "a missing rules file", args: ["--rules", "no.yml"], message: "file not found" },
    { name: "an unknown mode", args: ["--mode", "quiet"], message: "Allowed choices" },
  ])("$name exits with 2 in warn mode", async ({ args, message }) => {
    const { stderr, status } = await askadaCi("fixed", args)

    expect(stderr).toContain(message)
    expect(status).toBe(2)
  })

  test("--route limits the run and the summary says so", async () => {
    const { stdout } = await askadaCi("vulnerable", ["--route", "GET /invoices/:id"])

    expect(stdout).toContain("1 of 1 routes tested")
    expect(stdout).toContain("Partial run: only GET /invoices/:id was selected.")
  })

  test("an unreachable api exits with 2 in warn mode", async () => {
    const { stdout, status } = await askadaCi("fixed", [], { PORT: "1" })

    expect(stdout).toBe("")
    expect(status).toBe(2)
  })

  test("the complete rules only add the undeclared route", () => {
    const read = (file: string) => readFileSync(join(cwd, file), "utf8")
    const added = read("complete/askada.rules.yml").replace(read("askada.rules.yml"), "")

    expect(added).toBe("\n  GET /reports/export:\n    allow: [admin, editor, viewer]\n")
  })
})
