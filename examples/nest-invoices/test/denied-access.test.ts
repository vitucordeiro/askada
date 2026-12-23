import { describe, expect, test } from "vitest"
import type { Role } from "../src/auth/users.ts"
import { useApi } from "./support/api.ts"
import { createItem, RESOURCES, type ResourceName } from "./support/resources.ts"

type Request = {
  resource: ResourceName
  method: string
  suffix?: string
  body?: Record<string, unknown>
  allowed: Role
  denied: Role[]
}

const requests: Request[] = [
  { resource: "invoices", method: "GET", allowed: "viewer", denied: [] },
  { resource: "invoices", method: "GET", suffix: "/summary", allowed: "viewer", denied: [] },
  {
    resource: "invoices",
    method: "PATCH",
    body: { description: "changed" },
    allowed: "editor",
    denied: ["viewer"],
  },
  {
    resource: "invoices",
    method: "POST",
    suffix: "/pay",
    allowed: "admin",
    denied: ["editor", "viewer"],
  },
  { resource: "invoices", method: "DELETE", allowed: "admin", denied: ["editor", "viewer"] },
  { resource: "customers", method: "GET", allowed: "viewer", denied: [] },
  {
    resource: "customers",
    method: "PATCH",
    body: { name: "changed" },
    allowed: "editor",
    denied: ["viewer"],
  },
  { resource: "customers", method: "DELETE", allowed: "admin", denied: ["editor", "viewer"] },
]

const itemRequests = requests.map((request) => ({
  ...request,
  route: `${request.method} /${request.resource}/:id${request.suffix ?? ""}`,
}))
const roleRequests = itemRequests.flatMap((request) =>
  request.denied.map((role) => ({ ...request, role })),
)
const names = Object.keys(RESOURCES) as ResourceName[]

describe.each(["fixed"] as const)("%s mode", (mode) => {
  const { login } = useApi(mode)

  test.each(itemRequests)(
    "$route hides the other tenant",
    async ({ resource, method, suffix = "", body, allowed }) => {
      const owner = await login("B", "admin")
      const item = await createItem(owner, resource, "private")
      const path = `${RESOURCES[resource].path}/${item.id}`

      const reply = await (await login("A", allowed))(method, `${path}${suffix}`, body)

      expect(reply.status).toBe(404)
      expect(JSON.stringify(reply.body)).not.toContain("private")
      expect((await owner("GET", path)).body).toEqual(item)
    },
  )

  test.each(roleRequests)(
    "$route refuses $role",
    async ({ resource, method, suffix = "", body, role }) => {
      const owner = await login("A", "admin")
      const item = await createItem(owner, resource, "protected")
      const path = `${RESOURCES[resource].path}/${item.id}`

      const reply = await (await login("A", role))(method, `${path}${suffix}`, body)

      expect(reply.status).toBe(403)
      expect((await owner("GET", path)).body).toEqual(item)
    },
  )

  test.each(names)("GET /%s lists only the own tenant", async (name) => {
    const item = await createItem(await login("B", "admin"), name, "private")

    const reply = await (await login("A", "viewer"))("GET", RESOURCES[name].path)

    expect(reply.status).toBe(200)
    expect(reply.body).not.toContainEqual(item)
    expect(reply.body).toContainEqual(expect.objectContaining({ tenant: "A" }))
  })

  test.each(names)("POST /%s refuses viewer", async (name) => {
    const { path, fields } = RESOURCES[name]
    const viewer = await login("A", "viewer")

    expect((await viewer("POST", path, fields("refused"))).status).toBe(403)
    expect((await viewer("GET", path)).body).not.toContainEqual(
      expect.objectContaining(fields("refused")),
    )
  })
})
