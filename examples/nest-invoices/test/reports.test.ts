import { describe, expect, test } from "vitest"
import { ROLES } from "../src/auth/users.ts"
import { useApi } from "./support/api.ts"
import { createItem } from "./support/resources.ts"

describe.each(["vulnerable", "fixed"] as const)("%s mode", (mode) => {
  const { anonymous, login } = useApi(mode)

  test.each(ROLES)("the undeclared export answers %s with its own tenant", async (role) => {
    const own = await createItem(await login("A", "admin"), "customers", "own")
    await createItem(await login("B", "admin"), "customers", "private")

    const reply = await (await login("A", role))("GET", "/reports/export")

    expect(reply).toMatchObject({ status: 200, body: { tenant: "A" } })
    expect((reply.body as { customers: unknown[] }).customers).toContainEqual(own)
    expect(JSON.stringify(reply.body)).not.toContain("private")
  })

  test("the undeclared export refuses requests without a token", async () => {
    expect((await anonymous("GET", "/reports/export")).status).toBe(401)
  })
})
