import type { DiscoveredRoute } from "../../src/discovery/discover-routes.ts"
import { parseRoute } from "../../src/route.ts"
import { parseRules, type Rules } from "../../src/rules/load-rules.ts"
import type { Setup } from "../../src/setup/setup.ts"

export function createRules(routes: Record<string, object>): Rules {
  const content = { roles: ["admin", "editor", "viewer"], routes }
  return parseRules("askada.rules.yml", JSON.stringify(content))
}

export function createDiscovered(...texts: string[]): DiscoveredRoute[] {
  return texts.map((text, index) => {
    const route = parseRoute(text)
    if (route === undefined) {
      throw new Error(`Invalid route in the test: ${text}`)
    }
    return { ...route, location: { file: "src/notes.controller.ts", line: index + 1 } }
  })
}

export function createSetup(changes: Partial<Setup> = {}): Setup {
  return {
    baseUrl: "http://127.0.0.1:1",
    login: async () => ({ headers: {} }),
    resources: { notes: { create: async () => ({ id: "1" }), read: async () => null } },
    routes: {},
    ...changes,
  }
}
