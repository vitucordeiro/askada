import { describe, expect, test } from "vitest"
import type { Role } from "../src/auth/users.ts"
import { useApi } from "./support/api.ts"
import { createItem, RESOURCES, type ResourceName } from "./support/resources.ts"

type ItemRoute = {
  resource: ResourceName
  method: string
  suffix?: string
  body?: Record<string, unknown>
  allowed: Role[]
  denied: Role[]
  tenantFlaw?: string
}

const everyone: Role[] = ["admin", "editor", "viewer"]
const editors: Role[] = ["admin", "editor"]

const itemRoutes: ItemRoute[] = [
  { resource: "invoices", method: "GET", allowed: everyone, denied: [], tenantFlaw: "F2" },
  { resource: "invoices", method: "GET", suffix: "/summary", allowed: everyone, denied: [] },
  {
    resource: "invoices",
    method: "PATCH",
    body: { description: "changed" },
    allowed: editors,
    denied: ["viewer"],
    tenantFlaw: "F3",
  },
  {
    resource: "invoices",
    method: "POST",
    suffix: "/pay",
    allowed: ["admin"],
    denied: ["editor", "viewer"],
  },
  {
    resource: "invoices",
    method: "DELETE",
    allowed: ["admin"],
    denied: ["editor", "viewer"],
    tenantFlaw: "F4",
  },
  { resource: "customers", method: "GET", allowed: everyone, denied: [] },
  {
    resource: "customers",
    method: "PATCH",
    body: { name: "changed" },
    allowed: editors,
    denied: ["viewer"],
  },
  { resource: "customers", method: "DELETE", allowed: ["admin"], denied: ["editor", "viewer"] },
]

const collections: { resource: ResourceName; listFlaw?: string }[] = [
  { resource: "invoices", listFlaw: "F1" },
  { resource: "customers" },
]

function describeRoute({ method, resource, suffix = "" }: ItemRoute): string {
  return `${method} /${resource}/:id${suffix}`
}

describe.each(["vulnerable", "fixed"] as const)("%s mode", (mode) => {
  const { login } = useApi(mode)
  const isPlanted = (flaw: string | undefined) => mode === "vulnerable" && flaw !== undefined

  async function attempt(route: ItemRoute, owner: "A" | "B", role: Role) {
    const admin = await login(owner, "admin")
    const item = await createItem(admin, route.resource, "private")
    const path = `${RESOURCES[route.resource].path}/${item.id}`
    const intruder = await login("A", role)

    const reply = await intruder(route.method, `${path}${route.suffix ?? ""}`, route.body)

    return { item, reply, after: await admin("GET", path) }
  }

  function expectAccess(route: ItemRoute, result: Awaited<ReturnType<typeof attempt>>) {
    const { item, reply, after } = result
    if (route.method === "DELETE") {
      expect(reply.status).toBe(204)
      expect(after.status).toBe(404)
    } else {
      expect(reply).toEqual({ status: 200, body: { ...item, ...route.body } })
      expect(after.body).toEqual(reply.body)
    }
  }

  function expectDenial(status: number, result: Awaited<ReturnType<typeof attempt>>) {
    const { item, reply, after } = result
    expect(reply.status).toBe(status)
    expect(JSON.stringify(reply.body)).not.toContain("private")
    expect(after).toEqual({ status: 200, body: item })
  }

  describe.each(itemRoutes.map((route) => ({ ...route, name: describeRoute(route) })))(
    "$name",
    (route) => {
      const { tenantFlaw } = route

      test.each(route.allowed)(
        `${isPlanted(tenantFlaw) ? `${tenantFlaw} exposes` : "hides"} the other tenant to %s`,
        async (role) => {
          const result = await attempt(route, "B", role)

          if (isPlanted(tenantFlaw)) {
            expectAccess(route, result)
          } else {
            expectDenial(404, result)
          }
        },
      )

      if (route.denied.length > 0) {
        test.each(route.denied)("refuses %s", async (role) => {
          expectDenial(403, await attempt(route, "A", role))
        })
      }
    },
  )

  describe.each(collections)("/$resource", ({ resource, listFlaw }) => {
    const { path, fields } = RESOURCES[resource]

    test.each(everyone)(
      `GET ${isPlanted(listFlaw) ? `${listFlaw} lists both tenants` : "lists one tenant"} to %s`,
      async (role) => {
        await createItem(await login("A", "admin"), resource, "own")
        await createItem(await login("B", "admin"), resource, "private")

        const reply = await (await login("A", role))("GET", path)
        const tenants = new Set((reply.body as { tenant: string }[]).map(({ tenant }) => tenant))

        expect(reply.status).toBe(200)
        expect(tenants).toEqual(new Set(isPlanted(listFlaw) ? ["A", "B"] : ["A"]))
      },
    )

    test("POST refuses viewer", async () => {
      const viewer = await login("A", "viewer")

      expect((await viewer("POST", path, fields("refused"))).status).toBe(403)
      expect((await viewer("GET", path)).body).not.toContainEqual(
        expect.objectContaining(fields("refused")),
      )
    })
  })
})
