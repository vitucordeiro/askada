import { describe, expect, test } from "vitest"
import { ROLES, TENANTS } from "../src/auth/users.ts"
import { useApi } from "./support/api.ts"

describe.each(["vulnerable", "fixed"] as const)("%s mode", (mode) => {
  const { anonymous } = useApi(mode)

  test("health is public", async () => {
    expect(await anonymous("GET", "/health")).toEqual({ status: 200, body: { status: "ok" } })
  })

  test.each(TENANTS.flatMap((tenant) => ROLES.map((role) => ({ tenant, role }))))(
    "$role of tenant $tenant receives a new token at each login",
    async ({ tenant, role }) => {
      const email = `${role}@${tenant.toLowerCase()}.example`
      const first = await anonymous("POST", "/auth/login", { email })
      const second = await anonymous("POST", "/auth/login", { email })

      expect(first).toEqual({ status: 200, body: { token: expect.any(String) } })
      expect(second.body).not.toEqual(first.body)
    },
  )

  test.each([undefined, {}, { email: "nobody@a.example" }, { email: 1 }])(
    "login refuses %j",
    async (body) => {
      expect((await anonymous("POST", "/auth/login", body)).status).toBe(401)
    },
  )
})
