import { ConfigurationError, type LocatedProblem } from "../configuration-error.ts"
import { readIssues } from "../issues.ts"
import { readConfigurationFile } from "../read-configuration-file.ts"
import { normalizePath, parseRoute, ROUTE_FORMAT, type Route } from "../route.ts"
import { createRuleSchema, type RuleFields, rulesSchema } from "./rules-schema.ts"
import { parseYaml, type YamlEntry } from "./yaml-source.ts"

export type Rule = Route & RuleFields & { line: number }
export type Rules = { prefix: string; roles: string[]; routes: Rule[] }

export function loadRules(path: string): Rules {
  return parseRules(path, readConfigurationFile(path))
}

export function parseRules(file: string, text: string): Rules {
  const source = parseYaml(file, text)
  const fields = rulesSchema.safeParse(source.content)
  const routes = readRoutes(source.entries("routes"), readDeclaredRoles(source.content))
  const problems = [
    ...source.repeatedKeys,
    ...readIssues(fields).map(({ path, message }) => ({ message, line: source.lineOf(path) })),
    ...routes.problems,
  ]

  if (!fields.success || problems.length > 0) {
    throw new ConfigurationError(
      file,
      problems.sort((first, second) => first.line - second.line),
    )
  }
  const { prefix, roles } = fields.data
  return { prefix: normalizePrefix(prefix), roles, routes: routes.rules }
}

function readRoutes(entries: YamlEntry[], declaredRoles: string[] | undefined) {
  const schema = createRuleSchema(declaredRoles)
  const rules: Rule[] = []
  const problems: LocatedProblem[] = []
  const seen = new Map<string, YamlEntry>()

  for (const entry of entries) {
    const { key, value, line, lineOf } = entry
    const route = parseRoute(key)
    const fields = schema.safeParse(value)

    if (route === undefined) {
      problems.push({ line, message: `invalid route "${key}", ${ROUTE_FORMAT}` })
    } else {
      const first = seen.get(route.key)
      if (first !== undefined && first.key !== key) {
        problems.push({ line, message: `"${key}" is the same route as line ${first.line}` })
      }
      seen.set(route.key, first ?? entry)
    }
    for (const issue of readIssues(fields)) {
      problems.push({ line: lineOf(issue.path), message: `${key} > ${issue.message}` })
    }
    if (route !== undefined && fields.success) {
      rules.push({ ...route, ...fields.data, line })
    }
  }
  return { rules, problems }
}

function readDeclaredRoles(content: unknown): string[] | undefined {
  if (typeof content !== "object" || content === null || !("roles" in content)) {
    return undefined
  }
  const { roles } = content
  return Array.isArray(roles) ? [...new Set(roles.filter(isText))] : undefined
}

function isText(value: unknown): value is string {
  return typeof value === "string"
}

function normalizePrefix(prefix: string): string {
  const path = normalizePath(prefix)
  return path === "/" ? "" : path
}
