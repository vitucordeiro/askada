import { ConfigurationError } from "../configuration-error.ts"
import type {
  DiscoveredRoute,
  Discovery,
  Location,
  UnresolvedRoute,
} from "../discovery/discover-routes.ts"
import type { Method } from "../route.ts"
import type { Rule, Rules } from "../rules/load-rules.ts"
import type { Actor, Credentials, Setup } from "../setup/setup.ts"
import { type Judgement, judge } from "./judge.ts"
import { isTestable, matchRoute, type SkippedState } from "./match-route.ts"
import { planProbes } from "./plan-probes.ts"
import type { Effect, Observations, Probe, ProbeKind } from "./probe.ts"
import { attempt, ProbeProblem } from "./probe-problem.ts"
import { runProbe } from "./run-probe.ts"

export type CoverageState = SkippedState | "tested" | "inconclusive"
export type ProbeResult = Judgement & {
  kind: ProbeKind
  role: string
  status?: number
  exposed: boolean
  effect: Effect
}
export type RouteResult = {
  method: Method
  path: string
  location: Location
  state: CoverageState
  reason?: string
  rule?: Rule
  probes: ProbeResult[]
}
export type EngineOptions = {
  rules: Rules
  setup: Setup
  discovery: Pick<Discovery, "routes" | "unresolved">
  timeoutMs?: number
}

type Session = Credentials | ProbeProblem
type Outcome = { probe: Probe; result: ProbeResult; isUncovered: boolean }

const REQUEST_TIMEOUT_MS = 10_000

export async function runEngine(options: EngineOptions): Promise<RouteResult[]> {
  const { rules, setup, discovery, timeoutMs = REQUEST_TIMEOUT_MS } = options
  await requireApi(setup.baseUrl, timeoutMs)

  const probes = planProbes(rules, setup, discovery.routes)
  const sessions = await logIn(probes, setup, timeoutMs)
  const outcomes = await runProbes(probes, sessions, setup, timeoutMs)

  return [
    ...discovery.routes.map((route) => reportRoute(route, options, outcomes)),
    ...discovery.unresolved.map(reportUnresolved),
  ]
}

async function requireApi(baseUrl: string, timeoutMs: number): Promise<void> {
  try {
    const response = await fetch(baseUrl, {
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
    })
    await response.body?.cancel()
  } catch {
    throw new ConfigurationError(new URL(baseUrl).origin, [
      { message: "the API did not answer, start it before the test" },
    ])
  }
}

async function logIn(
  probes: Probe[],
  setup: Setup,
  timeoutMs: number,
): Promise<Map<string, Session>> {
  const sessions = new Map<string, Session>()
  for (const { actor } of probes) {
    if (!sessions.has(actor.role)) {
      sessions.set(actor.role, await openSession(actor, setup, timeoutMs))
    }
  }
  return sessions
}

async function openSession(actor: Actor, setup: Setup, timeoutMs: number): Promise<Session> {
  const description = `login of ${actor.role}`
  try {
    const credentials = await attempt(description, timeoutMs, () => setup.login(actor))
    return typeof credentials?.headers === "object" && credentials.headers !== null
      ? credentials
      : new ProbeProblem(`${description} returned no headers`)
  } catch (error) {
    return asProbeProblem(error)
  }
}

async function runProbes(
  probes: Probe[],
  sessions: Map<string, Session>,
  setup: Setup,
  timeoutMs: number,
): Promise<Outcome[]> {
  const succeededControls: Probe[] = []
  const outcomes: Outcome[] = []

  for (const probe of probes) {
    const session = sessions.get(probe.actor.role) as Session
    const observed = await observe(probe, session, setup, timeoutMs)
    const judgement = judge(probe, observed.observations, { succeededControls })
    if (probe.kind === "control" && judgement.verdict === "PASS") {
      succeededControls.push(probe)
    }
    outcomes.push({
      probe,
      isUncovered: observed.isUncovered,
      result: describeResult(probe, judgement, observed.observations),
    })
  }
  return outcomes
}

async function observe(
  probe: Probe,
  session: Session,
  setup: Setup,
  timeoutMs: number,
): Promise<{ observations: Observations; isUncovered: boolean }> {
  try {
    if (session instanceof ProbeProblem) {
      throw session
    }
    const observations = await runProbe(probe, { setup, credentials: session, timeoutMs })
    return { observations, isUncovered: false }
  } catch (error) {
    const { message, isUncovered } = asProbeProblem(error)
    const markers = { own: false, forbidden: false }
    return { observations: { markers, effect: "unknown", problem: message }, isUncovered }
  }
}

function describeResult(
  { kind, actor }: Probe,
  judgement: Judgement,
  { status, markers, effect }: Observations,
): ProbeResult {
  return {
    kind,
    role: actor.role,
    ...judgement,
    ...(status === undefined ? {} : { status }),
    exposed: markers.forbidden,
    effect,
  }
}

function reportRoute(
  route: DiscoveredRoute,
  { rules, setup }: EngineOptions,
  outcomes: Outcome[],
): RouteResult {
  const { method, path, location } = route
  const match = matchRoute(route, rules, setup)
  if (!isTestable(match)) {
    return { method, path, location, ...match, probes: [] }
  }
  const ofRoute = outcomes.filter(({ probe }) => probe.target.route === route)
  const probes = ofRoute.map(({ result }) => result)
  return { method, path, location, rule: match.rule, ...findCoverage(ofRoute), probes }
}

function findCoverage(outcomes: Outcome[]): { state: CoverageState; reason?: string } {
  const uncovered = outcomes.find(({ isUncovered }) => isUncovered)
  if (uncovered !== undefined) {
    return { state: "not_covered", reason: uncovered.result.reason }
  }
  const unproved = outcomes.find(({ result }) => result.verdict === "INCONCLUSIVE")
  return unproved === undefined
    ? { state: "tested" }
    : { state: "inconclusive", reason: unproved.result.reason }
}

function reportUnresolved({ method, expression, location }: UnresolvedRoute): RouteResult {
  return {
    method,
    path: expression,
    location,
    state: "not_covered",
    reason: "the path cannot be read from the source code",
    probes: [],
  }
}

function asProbeProblem(error: unknown): ProbeProblem {
  if (error instanceof ProbeProblem) {
    return error
  }
  throw error
}
