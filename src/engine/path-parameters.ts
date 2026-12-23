import { readParameterNames, replaceParameters } from "../route.ts"
import type { Fixture, RouteSetup } from "../setup/setup.ts"

const UNSUPPORTED_SYNTAX = /[*{}()?]/

export function findPathProblem(path: string, setup: RouteSetup): string | undefined {
  const [first, ...others] = readParameterNames(path)
  if (UNSUPPORTED_SYNTAX.test(path)) {
    return "the path has a wildcard or an optional part, which is not supported"
  }
  if (setup.params === undefined && others.length > 0) {
    return `the path has more than one parameter, so the setup needs params for ${[first, ...others].join(", ")}`
  }
  return undefined
}

export function readParameterValues(
  path: string,
  setup: RouteSetup,
  fixture: Fixture,
): Record<string, unknown> {
  const values =
    setup.params === undefined
      ? readParameterNames(path).map((name) => [name, fixture.id])
      : Object.entries(setup.params(fixture))
  return Object.fromEntries(values)
}

export function findUnfilledParameters(path: string, values: Record<string, unknown>): string[] {
  return readParameterNames(path).filter((name) => toText(values[name]) === "")
}

export function fillPath(path: string, values: Record<string, unknown>): string {
  return replaceParameters(path, (name) => encodeURIComponent(toText(values[name])))
}

function toText(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value) : ""
}
