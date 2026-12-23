import { describe, expect, test } from "vitest"
import { ROLES, TENANTS } from "../src/auth/users.ts"
import { useApi } from "./support/api.ts"
import { createItem, RESOURCES, type ResourceName } from "./support/resources.ts"

const names = Object.keys(RESOURCES) as ResourceName[]

describe.each(["vulnerable", "fixed"] as const)("%s mode", (mode) => {
  const { anonymous, login } = useApi(mode)

  describe.each(names)("%s", (name) => {
    const { path, textField, fields } = RESOURCES[name]

    describe.each(TENANTS)("tenant %s", (tenant) => {
      test.each(ROLES)("%s reads", async (role) => {
        const item = await createItem(await login(tenant, "admin"), name, `read by ${role}`)
        const client = await login(tenant, role)

        expect(await client("GET", `${path}/${item.id}`)).toEqual({ status: 200, body: item })
        const list = await client("GET", path)
        expect(list.status).toBe(200)
        expect(list.body).toContainEqual(item)
      })

      test.each(["admin", "editor"] as const)("%s creates and changes", async (role) => {
        const client = await login(tenant, role)
        const item = await createItem(client, name, "before")
        const changed = { ...item, [textField]: "after" }

        expect(item).toMatchObject({ ...fields("before"), tenant })
        expect(await client("PATCH", `${path}/${item.id}`, { [textField]: "after" })).toEqual({
          status: 200,
          body: changed,
        })
        expect((await client("GET", `${path}/${item.id}`)).body).toEqual(changed)
      })

      test("admin deletes", async () => {
        const client = await login(tenant, "admin")
        const item = await createItem(client, name, "deleted")

        expect((await client("DELETE", `${path}/${item.id}`)).status).toBe(204)
        expect((await client("GET", `${path}/${item.id}`)).status).toBe(404)
      })
    })

    test("a change cannot move a record to another tenant", async () => {
      const client = await login("A", "admin")
      const item = await createItem(client, name, "kept")

      const reply = await client("PATCH", `${path}/${item.id}`, { tenant: "B", id: "other" })

      expect(reply).toEqual({ status: 200, body: item })
    })

    test.each([undefined, [], {}, { [textField]: "" }, { [textField]: 1 }])(
      "creating with %j is refused",
      async (body) => {
        const client = await login("A", "admin")

        expect((await client("POST", path, body)).status).toBe(400)
      },
    )

    test("requests without a valid token are refused", async () => {
      expect((await anonymous("GET", path)).status).toBe(401)
      expect((await anonymous("POST", path, fields("anonymous"))).status).toBe(401)
    })
  })

  test.each([-1, "10", null])("an invoice amount of %j is refused", async (amount) => {
    const client = await login("A", "admin")

    expect((await client("POST", "/invoices", { description: "a", amount })).status).toBe(400)
  })

  describe.each(TENANTS)("tenant %s", (tenant) => {
    test.each(ROLES)("%s reads an invoice summary", async (role) => {
      const item = await createItem(await login(tenant, "admin"), "invoices", "summary")
      const client = await login(tenant, role)

      expect(await client("GET", `/invoices/${item.id}/summary`)).toEqual({
        status: 200,
        body: { id: item.id, description: "summary", status: "open" },
      })
    })

    test("admin pays an invoice", async () => {
      const client = await login(tenant, "admin")
      const item = await createItem(client, "invoices", "paid")

      const reply = await client("POST", `/invoices/${item.id}/pay`)

      expect(reply).toEqual({ status: 200, body: { ...item, status: "paid" } })
      expect((await client("GET", `/invoices/${item.id}`)).body).toEqual(reply.body)
    })
  })
})
