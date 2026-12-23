export const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const

export type Method = (typeof METHODS)[number]
export type Route = { method: Method; path: string; key: string }

export const ROUTE_FORMAT = `expected ${METHODS.join(", ")}, one space and a path that starts with /`

const ROUTE_TEXT = /^(\S+) (\/\S*)$/
const PARAMETER_NAME = /:([\p{ID_Start}$_][\p{ID_Continue}$]*)/gu

export function createRoute(method: Method, path: string, prefix = ""): Route {
  const normalized = normalizePath(`${prefix}/${path}`)
  return {
    method,
    path: normalized,
    key: `${method} ${normalized.replace(PARAMETER_NAME, ":")}`,
  }
}

export function parseRoute(text: string): Route | undefined {
  const [, method, path] = ROUTE_TEXT.exec(text) ?? []
  return path !== undefined && isMethod(method) ? createRoute(method, path) : undefined
}

export function normalizePath(path: string): string {
  return `/${path.split("/").filter(Boolean).join("/")}`
}

export function readParameterNames(path: string): string[] {
  return [...path.matchAll(PARAMETER_NAME)].map(([, name = ""]) => name)
}

export function replaceParameters(path: string, replace: (name: string) => string): string {
  return path.replace(PARAMETER_NAME, (_, name: string) => replace(name))
}

function isMethod(value: string | undefined): value is Method {
  return METHODS.some((method) => method === value)
}
