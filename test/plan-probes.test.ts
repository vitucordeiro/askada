import { describe, expect, test } from "vitest"
import { planProbes } from "../src/engine/plan-probes.ts"
import { createDiscovered, createRules, createSetup } from "./support/engine.ts"

const writers = { allow: ["admin", "editor"] }
const notes = { resource: "notes" }

function plan(
  rules: Record<string, object>,
  routes: Parameters<typeof createSetup>[0] = {},
  discovered = Object.keys(rules),
) {
  return planProbes(createRules(rules), createSetup(routes), createDiscovered(...discovered)).map(
    ({ kind, action, actor, owner, target }) =>
      `${kind} ${action} ${actor.tenant}/${actor.role} on ${owner}: ${target.route.key}`,
  )
}

test("runs all controls, then all role probes, then all tenant probes", () => {
  const rules = { "GET /notes/:id": writers, "DELETE /notes/:id": { allow: ["admin"] } }
  const routes = { "GET /notes/:id": notes, "DELETE /notes/:id": notes }

  expect(plan(rules, { routes })).toEqual([
    "control read A/admin on A: GET /notes/:",
    "control read A/editor on A: GET /notes/:",
    "control change A/admin on A: DELETE /notes/:",
    "role read A/viewer on A: GET /notes/:",
    "role change A/editor on A: DELETE /notes/:",
    "role change A/viewer on A: DELETE /notes/:",
    "tenant read A/admin on B: GET /notes/:",
    "tenant read A/editor on B: GET /notes/:",
    "tenant change A/admin on B: DELETE /notes/:",
  ])
})

test("tests the tenants of a list", () => {
  expect(plan({ "GET /notes": { allow: ["admin"] } }, { routes: { "GET /notes": notes } })).toEqual(
    [
      "control list A/admin on A: GET /notes",
      "role list A/editor on A: GET /notes",
      "role list A/viewer on A: GET /notes",
      "tenant list A/admin on B: GET /notes",
    ],
  )
})

test.each([
  ["a route that creates records", "POST /notes", { allow: ["admin"] }],
  ["a route shared by all tenants", "GET /notes/:id", { allow: ["admin"], scope: "global" }],
])("has no tenant probe for %s", (_, route, rule) => {
  const probes = plan({ [route]: rule }, { routes: { [route]: notes } })

  expect(probes).toHaveLength(3)
  expect(probes.filter((probe) => probe.startsWith("tenant"))).toEqual([])
})

describe("has no probe for", () => {
  test("a public route", () => {
    expect(
      plan({ "GET /notes": { allow: "public" } }, { routes: { "GET /notes": notes } }),
    ).toEqual([])
  })

  test("a route without a rule", () => {
    expect(plan({}, { routes: { "GET /notes": notes } }, ["GET /notes"])).toEqual([])
  })

  test("a route without setup", () => {
    expect(plan({ "GET /notes": writers })).toEqual([])
  })

  test("several path parameters without params", () => {
    const route = "GET /teams/:team/notes/:id"

    expect(plan({ [route]: writers }, { routes: { [route]: notes } })).toEqual([])
    expect(
      plan({ [route]: writers }, { routes: { [route]: { ...notes, params: () => ({}) } } }),
    ).not.toEqual([])
  })

  test.each(["GET /files/*path", "GET /notes{/:id}"])("the unsupported path %s", (route) => {
    expect(plan({ [route]: writers }, { routes: { [route]: notes } })).toEqual([])
  })
})

test("matches the setup by route, whatever the parameter names are", () => {
  const probes = plan(
    { "GET /notes/:id": { allow: ["admin"] } },
    { routes: { "GET /notes/:noteId": notes } },
    ["GET /notes/:key"],
  )

  expect(probes).toHaveLength(4)
})
