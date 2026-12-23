import { describe, expect, test } from "vitest"
import { judge } from "../src/engine/judge.ts"
import type { Action, Observations, Probe, ProbeKind } from "../src/engine/probe.ts"
import { createDiscovered, createRules } from "./support/engine.ts"

const rules = createRules({ "GET /notes/:id": { allow: ["admin"] } })
const [target, otherTarget] = createDiscovered("GET /notes/:id", "GET /notes").map((route) => ({
  route,
  rule: rules.routes[0] as Probe["target"]["rule"],
  path: route.path,
  setup: { resource: "notes" },
})) as [Probe["target"], Probe["target"]]

function createProbe(kind: ProbeKind, action: Action, role = "admin", on = target): Probe {
  return {
    kind,
    action,
    actor: { tenant: "A", role },
    owner: kind === "tenant" ? "B" : "A",
    target: on,
  }
}

function observe(changes: Partial<Observations>): Observations {
  return { markers: { own: false, forbidden: false }, effect: "none", ...changes }
}

const ownMarker = { own: true, forbidden: false }
const forbiddenMarker = { own: true, forbidden: true }
const adminControl = createProbe("control", "read")
const trusted = { succeededControls: [adminControl] }
const nothingProved = { succeededControls: [] }

describe("a control probe", () => {
  test.each<[Action, Partial<Observations>]>([
    ["list", { status: 200, markers: ownMarker }],
    ["read", { status: 200, markers: ownMarker }],
    ["change", { status: 200, effect: "changed" }],
    ["change", { status: 204, effect: "deleted" }],
    ["create", { status: 201, effect: "created" }],
  ])("of a %s passes with %j", (action, observations) => {
    const result = judge(createProbe("control", action), observe(observations), nothingProved)

    expect(result.verdict).toBe("PASS")
  })

  test.each<[Action, Partial<Observations>, string]>([
    ["read", { status: 200 }, "200 without the marker of the record"],
    ["read", { status: 404, markers: ownMarker }, "an allowed role received 404"],
    ["change", { status: 200 }, "200, but no effect was found"],
    ["change", { status: 200, markers: ownMarker }, "200, but no effect was found"],
    ["change", { status: 403, effect: "changed" }, "an allowed role received 403"],
    ["create", { status: 201, effect: "unknown" }, "201, but the effect cannot be checked"],
    ["create", { status: 201, effect: "unknown", problem: "find failed" }, "find failed"],
    ["read", { problem: "the request timed out" }, "the request timed out"],
  ])("of a %s is inconclusive with %j", (action, observations, reason) => {
    const result = judge(createProbe("control", action), observe(observations), trusted)

    expect(result).toEqual({ verdict: "INCONCLUSIVE", reason })
  })
})

describe.each(["role", "tenant"] as const)("a %s probe", (kind) => {
  const probe = createProbe(kind, "change")

  test.each([200, 302, 403, 404, 500])(
    "with the forbidden marker and status %i is a violation",
    (status) => {
      const observations = observe({ status, markers: forbiddenMarker })

      expect(judge(probe, observations, trusted)).toEqual({
        verdict: "VIOLATION",
        reason: `${status} with the marker of the forbidden record`,
      })
    },
  )

  test.each(["changed", "deleted", "created"] as const)(
    "that receives 403 but has the effect %s is a violation",
    (effect) => {
      expect(judge(probe, observe({ status: 403, effect }), trusted)).toEqual({
        verdict: "VIOLATION",
        reason: `403, but the forbidden record was ${effect}`,
      })
    },
  )

  test("reports the marker before the effect", () => {
    const observations = observe({ status: 200, markers: forbiddenMarker, effect: "changed" })

    expect(judge(probe, observations, trusted).reason).toContain("marker")
  })

  test("is a violation when an answer without status had an effect", () => {
    const observations = observe({ effect: "changed", problem: "the request timed out" })

    expect(judge(probe, observations, trusted).verdict).toBe("VIOLATION")
  })

  test("is a violation when the marker leaked and the effect is unknown", () => {
    const observations = observe({
      status: 200,
      markers: forbiddenMarker,
      effect: "unknown",
      problem: "read failed",
    })

    expect(judge(probe, observations, trusted).verdict).toBe("VIOLATION")
  })

  test.each([401, 403, 404])("passes with a trusted %i", (status) => {
    expect(judge(probe, observe({ status }), trusted)).toEqual({
      verdict: "PASS",
      reason: `denied with ${status}`,
    })
  })

  test("does not pass with a denial when the effect is unknown", () => {
    const observations = observe({ status: 403, effect: "unknown", problem: "read failed" })

    expect(judge(probe, observations, trusted)).toEqual({
      verdict: "INCONCLUSIVE",
      reason: "read failed",
    })
  })

  test.each([200, 204, 301, 302, 400, 409, 422, 429, 500, 503])(
    "is inconclusive with %i and no evidence",
    (status) => {
      expect(judge(probe, observe({ status }), trusted).verdict).toBe("INCONCLUSIVE")
    },
  )
})

describe("trust in a denial", () => {
  const denied = observe({ status: 403 })
  const viewerControlElsewhere = createProbe("control", "list", "viewer", otherTarget)
  const adminControlElsewhere = createProbe("control", "list", "admin", otherTarget)

  test("needs a control of the route and one of the actor for a role probe", () => {
    const probe = createProbe("role", "read", "viewer")
    const verdict = (...succeededControls: Probe[]) =>
      judge(probe, denied, { succeededControls }).verdict

    expect(verdict(adminControl, viewerControlElsewhere)).toBe("PASS")
    expect(verdict(adminControl)).toBe("INCONCLUSIVE")
    expect(verdict(viewerControlElsewhere)).toBe("INCONCLUSIVE")
    expect(verdict()).toBe("INCONCLUSIVE")
  })

  test("needs the control of the same role on the route for a tenant probe", () => {
    const verdict = (role: string, ...succeededControls: Probe[]) =>
      judge(createProbe("tenant", "read", role), denied, { succeededControls }).verdict

    expect(verdict("admin", adminControl)).toBe("PASS")
    expect(verdict("admin", adminControlElsewhere)).toBe("INCONCLUSIVE")
    expect(verdict("viewer", adminControl, viewerControlElsewhere)).toBe("INCONCLUSIVE")
  })
})

describe("a list with only the record of its own tenant", () => {
  test("passes a tenant probe", () => {
    const observations = observe({ status: 200, markers: ownMarker })

    expect(judge(createProbe("tenant", "list"), observations, nothingProved).verdict).toBe("PASS")
  })

  test.each<[string, Probe, Partial<Observations>]>([
    ["an empty list", createProbe("tenant", "list"), { status: 200 }],
    ["a failed list", createProbe("tenant", "list"), { status: 500, markers: ownMarker }],
    ["a single record", createProbe("tenant", "read"), { status: 200, markers: ownMarker }],
    ["a role probe", createProbe("role", "list"), { status: 200, markers: ownMarker }],
  ])("does not pass %s", (_, probe, observations) => {
    expect(judge(probe, observe(observations), trusted).verdict).toBe("INCONCLUSIVE")
  })
})
