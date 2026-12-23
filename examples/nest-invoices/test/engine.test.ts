import { fileURLToPath } from "node:url"
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest"
import { discoverRoutes } from "../../../src/discovery/discover-routes.ts"
import { type RouteResult, runEngine } from "../../../src/engine/run-engine.ts"
import { loadRules } from "../../../src/rules/load-rules.ts"
import { validateSetup } from "../../../src/setup/load-setup.ts"
import answerKey from "../answer-key.json" with { type: "json" }
import type { SampleMode } from "../src/mode.ts"
import { startServer } from "../src/server.ts"

const locate = (path: string) => fileURLToPath(new URL(path, import.meta.url))

const CODES = { control: undefined, role: "ROLE_VIOLATION", tenant: "CROSS_TENANT_ACCESS" }

async function runTwice(mode: SampleMode) {
  const app = await startServer(mode, 0)
  try {
    vi.resetModules()
    vi.stubEnv("PORT", new URL(await app.getUrl()).port)
    const module = await import("../askada.setup.ts")
    const options = {
      rules: loadRules(locate("../askada.rules.yml")),
      setup: validateSetup("askada.setup.ts", module.default, { allowedHosts: [] }),
      discovery: discoverRoutes({ sourceDir: locate("../src"), prefix: "" }),
    }
    return [await runEngine(options), await runEngine(options)] as const
  } finally {
    vi.unstubAllEnvs()
    await app.close()
  }
}

function listViolations(results: RouteResult[]) {
  return results.flatMap(({ method, path, probes }) =>
    probes
      .filter(({ verdict }) => verdict === "VIOLATION")
      .map(({ kind, role }) => `${CODES[kind]} ${method} ${path} ${role}`),
  )
}

function countStates(results: RouteResult[]) {
  const states = results.map(({ state }) => state)
  return Object.fromEntries(
    [...new Set(states)].map((state) => [state, states.filter((other) => other === state).length]),
  )
}

const expectedStates = { tested: 12, public: 2, undeclared: 1 }

describe.each<[SampleMode, string[]]>([
  [
    "vulnerable",
    answerKey
      .filter(({ code }) => code !== "UNDECLARED_ROUTE")
      .flatMap(({ code, route, roles }) => roles.map((role) => `${code} ${route} ${role}`)),
  ],
  ["fixed", []],
])("the sample api in %s mode", (mode, violations) => {
  let first: RouteResult[]
  let second: RouteResult[]

  beforeAll(async () => {
    ;[first, second] = await runTwice(mode)
  })
  afterAll(() => vi.resetModules())

  test("has exactly the violations of the answer key", () => {
    expect(listViolations(first).sort()).toEqual([...violations].sort())
  })

  test("has a complete result for every declared route", () => {
    expect(countStates(first)).toEqual(expectedStates)
  })

  test("gives the same results in a second run", () => {
    expect(second).toEqual(first)
  })
})
