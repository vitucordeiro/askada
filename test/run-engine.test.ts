import { describe, expect, test } from "vitest"
import { ConfigurationError } from "../src/configuration-error.ts"
import { runEngine } from "../src/engine/run-engine.ts"
import type { Setup } from "../src/setup/setup.ts"
import { createDiscovered, createRules, createSetup } from "./support/engine.ts"
import { createNotesSetup, type Handler, startNotesApi } from "./support/notes-api.ts"

const readRoute = "GET /notes/:id"
const deleteRoute = "DELETE /notes/:id"
const rules = createRules({
  [readRoute]: { allow: ["admin", "editor", "viewer"] },
  [deleteRoute]: { allow: ["admin"] },
})

const protectedApi: Handler = ({ method, id, role }, notes) => {
  const note = notes.get(id)
  if (!["admin", "editor", "viewer"].includes(role)) {
    return { status: 401 }
  }
  if (note?.tenant !== "A") {
    return { status: 404 }
  }
  if (method === "DELETE") {
    if (role !== "admin") {
      return { status: 403 }
    }
    notes.delete(id)
    return { status: 204 }
  }
  return { status: 200, body: note }
}

async function run(
  handler: Handler,
  changes: Partial<Setup> = {},
  texts = [readRoute, deleteRoute],
) {
  const api = await startNotesApi(handler)
  const setup = createNotesSetup(api, {
    [readRoute]: { resource: "notes" },
    [deleteRoute]: { resource: "notes" },
  })
  const discovery = { routes: createDiscovered(...texts), unresolved: [] }
  return runEngine({ rules, setup: { ...setup, ...changes }, discovery, timeoutMs: 2000 })
}

const summarize = (results: Awaited<ReturnType<typeof runEngine>>) =>
  results.map(({ method, state, probes }) => ({
    method,
    state,
    verdicts: probes.map(({ kind, role, verdict }) => `${kind} ${role} ${verdict}`),
  }))

test("tests a protected api", async () => {
  expect(summarize(await run(protectedApi))).toEqual([
    {
      method: "GET",
      state: "tested",
      verdicts: [
        "control admin PASS",
        "control editor PASS",
        "control viewer PASS",
        "tenant admin PASS",
        "tenant editor PASS",
        "tenant viewer PASS",
      ],
    },
    {
      method: "DELETE",
      state: "tested",
      verdicts: ["control admin PASS", "role editor PASS", "role viewer PASS", "tenant admin PASS"],
    },
  ])
})

test("finds a change behind a 403 and keeps the route as tested", async () => {
  const results = await run((request, notes) => {
    const reply = protectedApi(request, notes)
    if (request.method === "DELETE") {
      notes.delete(request.id)
    }
    return reply
  })

  expect(results[1]).toMatchObject({
    state: "tested",
    location: { file: "src/notes.controller.ts", line: 2 },
    rule: { line: 1 },
  })
  expect(results[1]?.probes.slice(1)).toEqual([
    {
      kind: "role",
      role: "editor",
      verdict: "VIOLATION",
      status: 403,
      reason: "403, but the forbidden record was deleted",
      exposed: false,
      effect: "deleted",
    },
    expect.objectContaining({ role: "viewer", verdict: "VIOLATION" }),
    expect.objectContaining({ kind: "tenant", verdict: "VIOLATION" }),
  ])
})

describe("a broken login never passes", () => {
  test.each<[string, Setup["login"]]>([
    ["throws", async () => Promise.reject(new Error("secret-token"))],
    ["returns wrong credentials", async () => ({ headers: { "x-role": "secret-token" } })],
    ["returns nothing", async () => undefined as never],
  ])("when it %s", async (_, breakLogin) => {
    const results = await run(protectedApi, {
      login: async (actor) =>
        actor.role === "viewer" ? breakLogin(actor) : { headers: { "x-role": actor.role } },
    })
    const probes = results.flatMap((result) => result.probes)

    expect(probes.filter(({ role }) => role === "viewer").map(({ verdict }) => verdict)).toEqual(
      Array(3).fill("INCONCLUSIVE"),
    )
    expect(probes.filter(({ role }) => role !== "viewer").map(({ verdict }) => verdict)).toEqual(
      Array(7).fill("PASS"),
    )
    expect(results.map(({ state }) => state)).toEqual(["inconclusive", "inconclusive"])
    expect(JSON.stringify(results)).not.toContain("secret-token")
  })
})

test("logs in each role once, only in tenant A", async () => {
  const actors: string[] = []
  await run(protectedApi, {
    login: async ({ tenant, role }) => {
      actors.push(`${tenant}/${role}`)
      return { headers: { "x-role": role } }
    },
  })

  expect(actors).toEqual(["A/admin", "A/editor", "A/viewer"])
})

test("continues when a resource fails", async () => {
  const api = await startNotesApi(protectedApi)
  const working = createNotesSetup(api, {})
  const setup = {
    ...working,
    resources: {
      ...working.resources,
      broken: { ...api.resource, create: async () => Promise.reject(new Error("body")) },
    },
    routes: { [readRoute]: { resource: "broken" }, [deleteRoute]: { resource: "notes" } },
  }
  const discovery = { routes: createDiscovered(readRoute, deleteRoute), unresolved: [] }
  const [read, remove] = await runEngine({ rules, setup, discovery, timeoutMs: 2000 })

  expect(read).toMatchObject({ state: "inconclusive", reason: "create of broken failed" })
  expect(remove?.probes[0]).toMatchObject({ kind: "control", verdict: "PASS" })
})

test("gives a state to every route that is not tested", async () => {
  const api = await startNotesApi(protectedApi)
  const results = await runEngine({
    rules: createRules({
      "GET /health": { allow: "public" },
      "GET /other": { allow: ["admin"] },
      [readRoute]: { allow: ["admin"] },
    }),
    setup: createNotesSetup(api, { [readRoute]: { resource: "notes", params: () => ({}) } }),
    discovery: {
      routes: createDiscovered("GET /health", "GET /other", "GET /new", readRoute),
      unresolved: [
        { method: "POST", expression: "PATHS.notes", location: { file: "src/a.ts", line: 9 } },
      ],
    },
  })

  expect(results.map(({ method, path, state, reason }) => [method, path, state, reason])).toEqual([
    ["GET", "/health", "public", "the rule declares this route as public"],
    ["GET", "/other", "not_covered", "the setup file does not have this route"],
    ["GET", "/new", "undeclared", "the rules file has no rule for this route"],
    ["GET", "/notes/:id", "not_covered", "the setup has no value for id"],
    ["POST", "PATHS.notes", "not_covered", "the path cannot be read from the source code"],
  ])
  expect(api.requests).toEqual([])
})

test("stops when the api cannot be reached", async () => {
  const result = runEngine({
    rules,
    setup: createSetup(),
    discovery: { routes: [], unresolved: [] },
  })

  await expect(result).rejects.toThrow(ConfigurationError)
  await expect(result).rejects.toThrow(
    "http://127.0.0.1:1: the API did not answer, start it before the test",
  )
})
