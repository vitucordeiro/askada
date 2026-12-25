import { fileURLToPath } from "node:url"
import type { INestApplication } from "@nestjs/common"
import { afterAll, beforeAll, describe, expect, test } from "vitest"
import type { Finding, Report } from "../../../src/report/report.ts"
import { runAskada } from "../../../test/support/askada.ts"
import answerKey from "../answer-key.json" with { type: "json" }
import type { SampleMode } from "../src/mode.ts"
import { startServer } from "../src/server.ts"

const cwd = fileURLToPath(new URL("..", import.meta.url))

let app: INestApplication

function useSampleApi(mode: SampleMode) {
  beforeAll(async () => {
    app = await startServer(mode, 0)
  })
  afterAll(() => app.close())
}

async function askadaTest(...args: string[]) {
  const { port } = new URL(await app.getUrl())
  return runAskada(["test", ...args], { cwd, env: { PORT: port } })
}

const summarize = ({ code, route, roles }: Pick<Finding, "code" | "route" | "roles">) =>
  `${code} ${route} ${roles.join(",")}`

describe("the vulnerable sample api", { timeout: 30_000 }, () => {
  useSampleApi("vulnerable")

  test("has exactly the findings of the answer key", async () => {
    const { stdout, status } = await askadaTest("--json")
    const report: Report = JSON.parse(stdout)
    const expected = answerKey.map((flaw) =>
      summarize({ ...flaw, code: flaw.code as Finding["code"] }),
    )

    expect(report.findings.map(summarize).sort()).toEqual(expected.sort())
    expect(report.status).toBe("fix_code")
    expect(status).toBe(1)
  })

  test("the text report has the same findings", async () => {
    const { stdout, status } = await askadaTest()

    for (const { code, route } of answerKey) {
      expect(stdout).toContain(`  ${code}   ${route}\n`)
    }
    expect(stdout).toContain("12 of 15 routes tested, 1 undeclared, 2 public\n")
    expect(status).toBe(1)
  })

  test("--route limits the run to one route", async () => {
    const { stdout, status } = await askadaTest("--json", "--route", "GET /invoices/:invoiceId")
    const report: Report = JSON.parse(stdout)

    expect(report.onlyRoute).toBe("GET /invoices/:invoiceId")
    expect(report.routes.map(({ route }) => route)).toEqual(["GET /invoices/:id"])
    expect(report.findings.map(summarize)).toEqual([
      "CROSS_TENANT_ACCESS GET /invoices/:id admin,editor,viewer",
    ])
    expect(status).toBe(1)
  })
})

describe("the fixed sample api", { timeout: 30_000 }, () => {
  useSampleApi("fixed")

  test("still has the undeclared route", async () => {
    const { stdout, status } = await askadaTest("--json")

    expect(JSON.parse(stdout).findings.map(summarize)).toEqual([
      "UNDECLARED_ROUTE GET /reports/export ",
    ])
    expect(status).toBe(1)
  })

  test("exits with 0 when every route has a rule and a setup", async () => {
    const files = ["--rules", "complete/askada.rules.yml", "--setup", "complete/askada.setup.ts"]
    const { stdout, status } = await askadaTest("--strict", ...files)

    expect(stdout).toContain("✓ Ada found no violations.")
    expect(stdout).toContain("13 of 15 routes tested, 2 public\n")
    expect(status).toBe(0)
  })
})
