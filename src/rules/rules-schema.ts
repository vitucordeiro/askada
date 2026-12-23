import { z } from "zod"

const WHEN_LIST = { when: ({ value }: { value: unknown }) => Array.isArray(value) }
const TEXT = "expected a text that is not empty"

const text = z.string({ error: TEXT }).min(1, { error: TEXT })

export const rulesSchema = z.strictObject(
  {
    prefix: z.string({ error: "expected a text" }).default(""),
    roles: z
      .array(text, { error: "expected a list of role names" })
      .min(1, { error: "expected at least one role" })
      .superRefine(refuseRepeatedRoles, WHEN_LIST),
    routes: z.record(z.string(), z.unknown(), {
      error: "expected a map of routes, such as GET /invoices/:id",
    }),
  },
  { error: "expected a map with the fields prefix, roles and routes" },
)

export type RuleFields = { allow: "public" | string[]; scope: "same_tenant" | "global" }

export function createRuleSchema(declaredRoles: string[] | undefined): z.ZodType<RuleFields> {
  const allow = z
    .union([z.literal("public"), z.array(text)], { error: "expected public or a list of roles" })
    .superRefine((roles, context) => {
      if (roles === "public") {
        return
      }
      refuseRepeatedRoles(roles, context)
      if (declaredRoles !== undefined) {
        refuseUnknownRoles(roles, declaredRoles, context)
      }
    }, WHEN_LIST)

  return z.strictObject(
    {
      allow,
      scope: z
        .enum(["same_tenant", "global"], { error: "expected same_tenant or global" })
        .default("same_tenant"),
    },
    { error: "expected a map with the fields allow and scope" },
  )
}

function refuseRepeatedRoles(roles: string[], context: z.RefinementCtx): void {
  for (const [index, role] of roles.entries()) {
    if (roles.indexOf(role) !== index) {
      context.addIssue({ code: "custom", path: [index], message: `repeated role "${role}"` })
    }
  }
}

function refuseUnknownRoles(roles: string[], declared: string[], context: z.RefinementCtx): void {
  for (const [index, role] of roles.entries()) {
    if (typeof role === "string" && !declared.includes(role)) {
      context.addIssue({
        code: "custom",
        path: [index],
        message: `unknown role "${role}", expected one of: ${declared.join(", ")}`,
      })
    }
  }
}
