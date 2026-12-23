import { describe, expect, test } from "vitest"
import { planProbes } from "../src/engine/plan-probes.ts"
import type { Probe, ProbeKind } from "../src/engine/probe.ts"
import { runProbe } from "../src/engine/run-probe.ts"
import type { Resource, RouteSetup, Tenant } from "../src/setup/setup.ts"
import { createDiscovered, createRules } from "./support/engine.ts"
import { createNotesSetup, type Handler, startNotesApi } from "./support/notes-api.ts"

type Options = {
  kind?: ProbeKind
  route?: Partial<RouteSetup>
  resource?: Partial<Resource>
  headers?: Record<string, string>
  timeoutMs?: number
  basePath?: string
}

const patchText = { body: ({ marker }: { marker: string }) => ({ text: marker }) }
const none = { own: false, forbidden: false }

async function probe(text: string, handler: Handler, options: Options = {}) {
  const { kind = "control", timeoutMs = 2000, headers = { "x-role": "admin" } } = options
  const api = await startNotesApi(handler)
  const setup = createNotesSetup(
    {
      baseUrl: `${api.baseUrl}${options.basePath ?? ""}`,
      resource: { ...api.resource, ...options.resource },
    },
    { [text]: { resource: "notes", ...options.route } },
  )
  const rules = createRules({ [text]: { allow: ["admin"] } })
  const planned = planProbes(rules, setup, createDiscovered(text)).find(
    (candidate) => candidate.kind === kind,
  ) as Probe
  const run = () => runProbe(planned, { setup, credentials: { headers }, timeoutMs })
  return { run, ...api }
}

async function observe(...parameters: Parameters<typeof probe>) {
  return (await probe(...parameters)).run()
}

describe("a request that reads", () => {
  test("finds the marker of its own record", async () => {
    const observations = await observe("GET /notes/:id", ({ id }, notes) => ({
      status: 200,
      body: { data: [notes.get(id)] },
    }))

    expect(observations).toEqual({
      status: 200,
      markers: { own: true, forbidden: false },
      effect: "none",
    })
  })

  test.each<[ProbeKind, Tenant]>([
    ["role", "A"],
    ["tenant", "B"],
  ])("of a %s probe uses a record of tenant %s", async (kind, tenant) => {
    const { run, notes } = await probe(
      "GET /notes/:id",
      ({ id }, saved) => ({ status: 403, body: saved.get(id) }),
      { kind },
    )

    expect(await run()).toMatchObject({ status: 403, markers: { own: false, forbidden: true } })
    expect([...notes.values()].map((note) => note.tenant)).toEqual([tenant])
  })

  test.each([
    ["every tenant", () => true, { own: true, forbidden: true }],
    ["its own tenant", (tenant: Tenant) => tenant === "A", { own: true, forbidden: false }],
    ["nobody", () => false, none],
  ])("a list tells apart records of %s", async (_, isVisible, markers) => {
    const observations = await observe(
      "GET /notes",
      (_request, notes) => ({
        status: 200,
        body: [...notes.values()].filter(({ tenant }) => isVisible(tenant)),
      }),
      { kind: "tenant" },
    )

    expect(observations.markers).toEqual(markers)
  })

  test("does not count a marker that the address already had", async () => {
    const observations = await observe(
      "GET /notes/:id",
      ({ path }) => ({ status: 404, body: `Cannot GET ${path}` }),
      {
        kind: "tenant",
        resource: { create: async ({ marker }) => ({ id: marker }), read: async () => ({}) },
      },
    )

    expect(observations).toMatchObject({ status: 404, markers: none })
  })

  test("does not follow a redirect", async () => {
    const { run, requests } = await probe("GET /notes/:id", () => ({
      status: 302,
      headers: { location: "/elsewhere" },
    }))

    expect((await run()).status).toBe(302)
    expect(requests).toHaveLength(1)
  })

  test("sends the credentials and no body", async () => {
    const { run, requests } = await probe("GET /notes/:id", () => ({ status: 200 }), {
      route: patchText,
    })
    await run()

    expect(requests[0]).toMatchObject({ role: "admin", body: undefined })
  })
})

describe("the address", () => {
  test("encodes the parameters", async () => {
    const { run, requests } = await probe("GET /teams/:team/notes/:id", () => ({ status: 200 }), {
      basePath: "/api/",
      route: { params: ({ id }) => ({ id, team: "a/b ?#" }) },
    })
    await run()

    expect(requests[0]?.path).toBe("/api/teams/a%2Fb%20%3F%23/notes/1")
  })

  test.each([{}, { id: "" }, { id: undefined as unknown as string }])(
    "is not requested when params returns %j",
    async (values) => {
      const { run, requests } = await probe("GET /notes/:id", () => ({ status: 200 }), {
        route: { params: () => values },
      })

      await expect(run()).rejects.toMatchObject({
        message: "the setup has no value for id",
        isUncovered: true,
      })
      expect(requests).toEqual([])
    },
  )
})

describe("the effect", () => {
  test("is changed when the record is different", async () => {
    const { run, requests } = await probe(
      "PATCH /notes/:id",
      ({ id, body }, notes) => {
        notes.set(id, { id, tenant: "A", text: String(body?.text) })
        return { status: 403 }
      },
      { route: patchText },
    )

    expect(await run()).toEqual({ status: 403, markers: none, effect: "changed" })
    expect(requests[0]?.body?.text).toMatch(/^askada-[0-9a-f]{16}$/)
  })

  test("is deleted when the record no longer exists", async () => {
    const observations = await observe("DELETE /notes/:id", ({ id }, notes) => {
      notes.delete(id)
      return { status: 500 }
    })

    expect(observations).toMatchObject({ status: 500, effect: "deleted" })
  })

  test("is none when an equal record is saved again", async () => {
    const observations = await observe("PUT /notes/:id", ({ id }, notes) => {
      notes.set(id, { ...(notes.get(id) as NonNullable<ReturnType<typeof notes.get>>) })
      return { status: 200 }
    })

    expect(observations.effect).toBe("none")
  })

  test("is created when find returns the new record", async () => {
    const observations = await observe(
      "POST /notes",
      ({ body }, notes) => {
        notes.set("new", { id: "new", tenant: "A", text: String(body?.text) })
        return { status: 403 }
      },
      { kind: "role", route: patchText },
    )

    expect(observations).toEqual({ status: 403, markers: none, effect: "created" })
  })

  test("is none when the answer repeats the text but nothing was created", async () => {
    const observations = await observe("POST /notes", ({ body }) => ({ status: 201, body }), {
      kind: "role",
      route: patchText,
    })

    expect(observations).toEqual({ status: 201, markers: none, effect: "none" })
  })

  test("is still checked after a timeout", async () => {
    const observations = await observe(
      "DELETE /notes/:id",
      ({ id }, notes) => {
        notes.delete(id)
        return undefined
      },
      { timeoutMs: 200 },
    )

    expect(observations).toEqual({
      problem: "the request timed out",
      markers: none,
      effect: "deleted",
    })
  })

  test("is unknown when find does not exist", async () => {
    const { run, resource } = await probe("POST /notes", () => ({ status: 201 }), {
      resource: { find: undefined } as unknown as Partial<Resource>,
    })

    expect(resource.find).toBeDefined()
    expect(await run()).toMatchObject({
      effect: "unknown",
      problem: "notes has no find, so a created record cannot be proved",
    })
  })

  describe("when read returns a different value each time", () => {
    const createReader = () => {
      let reads = 0
      let isDeleted = false
      return {
        remove: () => {
          isDeleted = true
        },
        read: async () => (isDeleted ? null : { reads: reads++ }),
      }
    }

    test("is unknown", async () => {
      const observations = await observe("PATCH /notes/:id", () => ({ status: 403 }), {
        resource: { read: createReader().read },
      })

      expect(observations).toMatchObject({
        effect: "unknown",
        problem: "read of notes returns different values for the same record",
      })
    })

    test("still proves a deletion", async () => {
      const { read, remove } = createReader()
      const observations = await observe(
        "DELETE /notes/:id",
        () => {
          remove()
          return { status: 403 }
        },
        { resource: { read } },
      )

      expect(observations.effect).toBe("deleted")
    })
  })
})

describe("a setup that fails", () => {
  const secret = "secret-token"
  const fail = async () => {
    throw new Error(secret)
  }

  test.each<[string, string, Options]>([
    ["create of notes failed", "GET /notes/:id", { resource: { create: fail } }],
    ["read of notes failed", "GET /notes/:id", { resource: { read: fail } }],
    ["find of notes failed", "POST /notes", { resource: { find: fail } }],
    [
      "create of notes returned no id",
      "GET /notes/:id",
      { resource: { create: async () => undefined as never } },
    ],
    [
      "read of notes did not find the record that create returned",
      "GET /notes/:id",
      { resource: { read: async () => null } },
    ],
    [
      "find of notes returns a record for a marker that was never used",
      "POST /notes",
      { resource: { find: async () => ({ id: "1" }) } },
    ],
    [
      "create of notes did not finish in time",
      "GET /notes/:id",
      { timeoutMs: 50, resource: { create: () => new Promise<never>(() => undefined) } },
    ],
    [
      "params of the route failed",
      "GET /notes/:id",
      {
        route: {
          params: () => {
            throw new Error(secret)
          },
        },
      },
    ],
    [
      "body of the route failed",
      "PATCH /notes/:id",
      {
        route: {
          body: () => {
            throw new Error(secret)
          },
        },
      },
    ],
  ])("is reported as: %s", async (message, text, options) => {
    const { run, requests } = await probe(text, () => ({ status: 200 }), options)

    await expect(run()).rejects.toMatchObject({ message, isUncovered: false })
    expect(requests).toEqual([])
  })

  test("keeps the status when read fails after the request", async () => {
    let isAnswered = false
    const observations = await observe(
      "PATCH /notes/:id",
      () => {
        isAnswered = true
        return { status: 403 }
      },
      { resource: { read: async () => (isAnswered ? fail() : { text: "same" }) } },
    )

    expect(observations).toEqual({
      status: 403,
      markers: none,
      effect: "unknown",
      problem: "read of notes failed",
    })
  })

  test("does not show an invalid header", async () => {
    const observations = await observe("GET /notes/:id", () => ({ status: 200 }), {
      headers: { authorization: `${secret}\nx` },
    })

    expect(observations).toMatchObject({ problem: "the request failed" })
    expect(JSON.stringify(observations)).not.toContain(secret)
  })
})
