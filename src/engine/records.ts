import { randomBytes } from "node:crypto"
import { isDeepStrictEqual } from "node:util"
import type { Fixture, Resource, Tenant } from "../setup/setup.ts"
import type { Effect } from "./probe.ts"
import { attempt, ProbeProblem } from "./probe-problem.ts"

export type TestRecord = { fixture: Fixture; marker: string; tenant: Tenant }
export type EffectCheck = () => Promise<Effect>
export type Records = ReturnType<typeof createRecords>

export function createMarker(): string {
  return `askada-${randomBytes(8).toString("hex")}`
}

export function createRecords(name: string, resource: Resource, timeoutMs: number) {
  const { find } = resource

  async function create(tenant: Tenant): Promise<TestRecord> {
    const marker = createMarker()
    const fixture = await attempt(`create of ${name}`, timeoutMs, () =>
      resource.create({ tenant, marker }),
    )
    if (fixture?.id === undefined || fixture.id === null) {
      throw new ProbeProblem(`create of ${name} returned no id`)
    }
    const record = { fixture, marker, tenant }
    if (isMissing(await read(record))) {
      throw new ProbeProblem(`read of ${name} did not find the record that create returned`)
    }
    return record
  }

  function read({ tenant, fixture }: TestRecord): Promise<unknown> {
    return attempt(`read of ${name}`, timeoutMs, () => resource.read({ tenant, id: fixture.id }))
  }

  async function watchChange(record: TestRecord): Promise<EffectCheck> {
    const before = await read(record)
    const isStable = isDeepStrictEqual(before, await read(record))

    return async () => {
      const after = await read(record)
      if (isMissing(after)) {
        return "deleted"
      }
      if (!isStable) {
        throw new ProbeProblem(`read of ${name} returns different values for the same record`)
      }
      return isDeepStrictEqual(before, after) ? "none" : "changed"
    }
  }

  async function watchCreation(tenant: Tenant, marker: string): Promise<EffectCheck> {
    if (find === undefined) {
      return async () => {
        throw new ProbeProblem(`${name} has no find, so a created record cannot be proved`)
      }
    }
    const search = () =>
      attempt(`find of ${name}`, timeoutMs, () => find.call(resource, { tenant, marker }))

    if (!isMissing(await search())) {
      throw new ProbeProblem(`find of ${name} returns a record for a marker that was never used`)
    }
    return async () => (isMissing(await search()) ? "none" : "created")
  }

  return { create, watchChange, watchCreation }
}

function isMissing(value: unknown): boolean {
  return value === null || value === undefined
}
