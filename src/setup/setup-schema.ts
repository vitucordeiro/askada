import { z } from "zod"
import { parseRoute, ROUTE_FORMAT } from "../route.ts"
import { findBaseUrlProblem } from "./base-url.ts"

const callable = z.custom((value) => typeof value === "function", {
  error: "expected a function",
})

const resource = z.strictObject(
  { create: callable, read: callable, find: callable.optional() },
  { error: "expected an object with the functions create and read" },
)

export type SetupContext = { allowedHosts: string[]; resources: string[] | undefined }

export function createSetupSchema({ allowedHosts, resources }: SetupContext) {
  const route = z.strictObject(
    {
      resource: z
        .string({ error: "expected the name of a resource" })
        .superRefine((name, context) => {
          if (resources !== undefined && !resources.includes(name)) {
            context.addIssue({ code: "custom", message: `unknown resource "${name}"` })
          }
        }),
      params: callable.optional(),
      body: callable.optional(),
    },
    { error: "expected an object with the field resource" },
  )

  return z.strictObject(
    {
      baseUrl: z.string({ error: "expected a text" }).superRefine((value, context) => {
        const message = findBaseUrlProblem(value, allowedHosts)
        if (message !== undefined) {
          context.addIssue({ code: "custom", message })
        }
      }),
      login: callable,
      resources: z.record(z.string(), resource, { error: "expected an object with resources" }),
      routes: z
        .record(z.string(), route, { error: "expected an object with routes" })
        .superRefine(refuseInvalidRoutes, {
          when: ({ value }) => z.looseObject({}).safeParse(value).success,
        }),
    },
    { error: "expected a default export with the fields baseUrl, login, resources and routes" },
  )
}

function refuseInvalidRoutes(routes: Record<string, unknown>, context: z.RefinementCtx): void {
  const seen = new Map<string, string>()
  for (const text of Object.keys(routes)) {
    const key = parseRoute(text)?.key
    const first = key === undefined ? undefined : seen.get(key)
    if (key === undefined) {
      context.addIssue({ code: "custom", path: [text], message: `invalid route, ${ROUTE_FORMAT}` })
    } else if (first !== undefined) {
      context.addIssue({ code: "custom", path: [text], message: `is the same route as "${first}"` })
    } else {
      seen.set(key, text)
    }
  }
}
