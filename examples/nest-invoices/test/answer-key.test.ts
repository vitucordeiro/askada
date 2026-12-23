import { expect, test } from "vitest"
import answerKey from "../answer-key.json" with { type: "json" }

test("the answer key lists the flaws of the specification", () => {
  const entries = answerKey.map(({ flaw, code, route, roles }) =>
    [flaw, code, route, ...roles].join(" "),
  )

  expect(entries).toEqual([
    "F1 CROSS_TENANT_ACCESS GET /invoices admin editor viewer",
    "F2 CROSS_TENANT_ACCESS GET /invoices/:id admin editor viewer",
    "F3 CROSS_TENANT_ACCESS PATCH /invoices/:id admin editor",
    "F4 CROSS_TENANT_ACCESS DELETE /invoices/:id admin",
    "F5 ROLE_VIOLATION POST /invoices viewer",
    "F6 ROLE_VIOLATION PATCH /customers/:id viewer",
    "F7 ROLE_VIOLATION DELETE /customers/:id editor",
    "F8 UNDECLARED_ROUTE GET /reports/export",
  ])
})
