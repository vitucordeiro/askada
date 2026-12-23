import type { Observations, Probe } from "./probe.ts"

export type Verdict = "PASS" | "VIOLATION" | "INCONCLUSIVE"
export type Judgement = { verdict: Verdict; reason: string }
export type JudgeContext = { succeededControls: Probe[] }

const DENIED = [401, 403, 404]

export function judge(probe: Probe, observations: Observations, context: JudgeContext): Judgement {
  return probe.kind === "control"
    ? judgeControl(probe, observations)
    : judgeForbidden(probe, observations, context)
}

function judgeControl(probe: Probe, observations: Observations): Judgement {
  const { status, markers, effect, problem } = observations
  const isReading = probe.action === "list" || probe.action === "read"
  const hasEvidence = isReading ? markers.own : hasEffect(observations)

  if (isSuccess(status) && hasEvidence) {
    return { verdict: "PASS", reason: `${status} with the expected evidence` }
  }
  if (problem !== undefined) {
    return inconclusive(problem)
  }
  if (!isSuccess(status)) {
    return inconclusive(`an allowed role received ${status}`)
  }
  if (isReading) {
    return inconclusive(`${status} without the marker of the record`)
  }
  return inconclusive(
    effect === "unknown"
      ? `${status}, but the effect cannot be checked`
      : `${status}, but no effect was found`,
  )
}

function judgeForbidden(
  probe: Probe,
  observations: Observations,
  { succeededControls }: JudgeContext,
): Judgement {
  const { status, markers, effect, problem } = observations
  const answer = status === undefined ? "no complete answer" : String(status)

  if (markers.forbidden) {
    return { verdict: "VIOLATION", reason: `${answer} with the marker of the forbidden record` }
  }
  if (hasEffect(observations)) {
    return { verdict: "VIOLATION", reason: `${answer}, but the forbidden record was ${effect}` }
  }
  if (problem !== undefined) {
    return inconclusive(problem)
  }
  if (status !== undefined && DENIED.includes(status)) {
    return judgeDenial(probe, status, succeededControls)
  }
  if (probe.kind === "tenant" && probe.action === "list" && isSuccess(status)) {
    return markers.own
      ? { verdict: "PASS", reason: `${answer} with only the record of its own tenant` }
      : inconclusive(`${answer} without the marker of any test record`)
  }
  return inconclusive(
    isSuccess(status) ? `${answer} without evidence` : `${answer} does not prove a denial`,
  )
}

function judgeDenial(probe: Probe, status: number, succeededControls: Probe[]): Judgement {
  const { role } = probe.actor
  const controlsOfRole = succeededControls.filter(({ actor }) => actor.role === role)
  const controls = probe.kind === "tenant" ? controlsOfRole : succeededControls

  if (!controls.some(({ target }) => target.route === probe.target.route)) {
    return inconclusive(`${status}, but no control proved that this route works`)
  }
  if (controlsOfRole.length === 0) {
    return inconclusive(`${status}, but no control proved that the login of ${role} works`)
  }
  return { verdict: "PASS", reason: `denied with ${status}` }
}

function hasEffect({ effect }: Observations): boolean {
  return effect === "changed" || effect === "deleted" || effect === "created"
}

function isSuccess(status: number | undefined): boolean {
  return status !== undefined && status >= 200 && status < 300
}

function inconclusive(reason: string): Judgement {
  return { verdict: "INCONCLUSIVE", reason }
}
