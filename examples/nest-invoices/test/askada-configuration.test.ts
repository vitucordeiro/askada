import { fileURLToPath } from "node:url"
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest"
import { loadRules } from "../../../src/rules/load-rules.ts"
import { loadSetup } from "../../../src/setup/load-setup.ts"
import type { Setup } from "../../../src/setup/setup.ts"
import { ROLES, TENANTS } from "../src/auth/users.ts"
import { startServer } from "../src/server.ts"

const rulesFile = fileURLToPath(new URL("../askada.rules.yml", import.meta.url))
const setupFile = fileURLToPath(new URL("../askada.setup.ts", import.meta.url))

const everyone = ["admin", "editor", "viewer"]
const writers = ["admin", "editor"]

test("the rules match the access table of the specification", () => {
  const rules = loadRules(rulesFile)

  expect(rules.roles).toEqual([...ROLES])
  expect(rules.routes.every(({ scope }) => scope === "same_tenant")).toBe(true)
  expect(
    Object.fromEntries(rules.routes.map(({ method, path, allow }) => [`${method} ${path}`, allow])),
  ).toEqual({
    "GET /health": "public",
    "POST /auth/login": "public",
    "GET /invoices": everyone,
    "GET /invoices/:id": everyone,
    "GET /invoices/:id/summary": everyone,
    "POST /invoices": writers,
    "PATCH /invoices/:id": writers,
    "POST /invoices/:id/pay": ["admin"],
    "DELETE /invoices/:id": ["admin"],
    "GET /customers": everyone,
    "GET /customers/:id": everyone,
    "POST /customers": writers,
    "PATCH /customers/:id": writers,
    "DELETE /customers/:id": ["admin"],
  })
})

describe("the setup file", () => {
  let app: Awaited<ReturnType<typeof startServer>>
  let setup: Setup

  beforeAll(async () => {
    app = await startServer("fixed", 0)
    vi.stubEnv("PORT", new URL(await app.getUrl()).port)
    setup = await loadSetup(setupFile, { allowedHosts: [] })
  })
  afterAll(async () => {
    vi.unstubAllEnvs()
    await app.close()
  })

  test("prepares every route that is not public", () => {
    const protectedRoutes = loadRules(rulesFile).routes.filter(({ allow }) => allow !== "public")

    expect(Object.keys(setup.routes)).toEqual(
      protectedRoutes.map(({ method, path }) => `${method} ${path}`),
    )
  })

  test.each(TENANTS.flatMap((tenant) => ROLES.map((role) => ({ tenant, role }))))(
    "logs in the $role of tenant $tenant",
    async (actor) => {
      const { headers } = await setup.login(actor)
      const response = await fetch(`${setup.baseUrl}/reports/export`, { headers })

      expect(await response.json()).toMatchObject({ tenant: actor.tenant })
    },
  )

  test.each(["invoices", "customers"])("creates, reads and finds %s by marker", async (name) => {
    const resource = setup.resources[name]
    const { id } = (await resource?.create({ tenant: "A", marker: "marker-1" })) ?? {}

    expect(id).toEqual(expect.any(String))
    expect(JSON.stringify(await resource?.read({ tenant: "A", id: String(id) }))).toContain(
      "marker-1",
    )
    expect(await resource?.find?.({ tenant: "A", marker: "marker-1" })).toMatchObject({ id })
    expect(await resource?.find?.({ tenant: "A", marker: "marker-2" })).toBeNull()
    expect(await resource?.read({ tenant: "A", id: "missing" })).toBeNull()
  })
})
