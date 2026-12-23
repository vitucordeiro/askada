import type { Credentials, Resource, Setup } from "../setup/setup.ts"
import { fillPath, findUnfilledParameters, readParameterValues } from "./path-parameters.ts"
import type { Observations, Probe } from "./probe.ts"
import { ProbeProblem } from "./probe-problem.ts"
import {
  createMarker,
  createRecords,
  type EffectCheck,
  type Records,
  type TestRecord,
} from "./records.ts"
import { type Answer, type ProbeRequest, sendRequest } from "./send-request.ts"

export type ProbeContext = { setup: Setup; credentials: Credentials; timeoutMs: number }

type Evidence = { own?: TestRecord; forbidden?: TestRecord }

export async function runProbe(probe: Probe, context: ProbeContext): Promise<Observations> {
  const { setup, timeoutMs } = context
  const name = probe.target.setup.resource
  const records = createRecords(name, setup.resources[name] as Resource, timeoutMs)
  const evidence = await createEvidence(probe, records)
  const marker = createMarker()
  const request = createRequest(probe, context, evidence.forbidden ?? evidence.own, marker)
  const checkEffect = await watchEffect(probe, records, evidence, marker)
  const answer = await sendRequest(request, timeoutMs)

  return {
    ...("status" in answer ? { status: answer.status } : { problem: answer.problem }),
    markers: {
      own: hasMarker(answer, request, evidence.own),
      forbidden: hasMarker(answer, request, evidence.forbidden),
    },
    ...(await observeEffect(checkEffect)),
  }
}

async function createEvidence({ kind, action }: Probe, records: Records): Promise<Evidence> {
  if (action === "create") {
    return {}
  }
  if (kind === "control") {
    return { own: await records.create("A") }
  }
  if (kind === "role") {
    return { forbidden: await records.create("A") }
  }
  return action === "list"
    ? { own: await records.create("A"), forbidden: await records.create("B") }
    : { forbidden: await records.create("B") }
}

function createRequest(
  { target, action }: Probe,
  { setup, credentials }: ProbeContext,
  record: TestRecord | undefined,
  marker: string,
): ProbeRequest {
  const { route, path, setup: routeSetup } = target
  const values =
    record === undefined || action === "list"
      ? {}
      : callSetup("params", () => readParameterValues(path, routeSetup, record.fixture))
  const unfilled = findUnfilledParameters(path, values)
  if (unfilled.length > 0) {
    throw new ProbeProblem(`the setup has no value for ${unfilled.join(", ")}`, {
      isUncovered: true,
    })
  }
  const body =
    route.method === "GET" ? undefined : callSetup("body", () => routeSetup.body?.({ marker }))
  const url = `${setup.baseUrl.replace(/\/+$/, "")}${fillPath(path, values)}`
  return { method: route.method, url, credentials, body }
}

function callSetup<T>(name: string, action: () => T): T {
  try {
    return action()
  } catch {
    throw new ProbeProblem(`${name} of the route failed`)
  }
}

async function watchEffect(
  { action, owner }: Probe,
  records: Records,
  { own, forbidden }: Evidence,
  marker: string,
): Promise<EffectCheck> {
  const record = forbidden ?? own
  if (action === "create") {
    return records.watchCreation(owner, marker)
  }
  return action === "change" && record !== undefined
    ? records.watchChange(record)
    : async () => "none"
}

async function observeEffect(
  checkEffect: EffectCheck,
): Promise<Pick<Observations, "effect" | "problem">> {
  try {
    return { effect: await checkEffect() }
  } catch (error) {
    if (error instanceof ProbeProblem) {
      return { effect: "unknown", problem: error.message }
    }
    throw error
  }
}

function hasMarker(answer: Answer, request: ProbeRequest, record: TestRecord | undefined): boolean {
  return (
    record !== undefined &&
    "text" in answer &&
    answer.text.includes(record.marker) &&
    !request.url.includes(record.marker)
  )
}
