import type { Rule, Rules } from "../rules/load-rules.ts"

export type RuleChange = {
  route: string
  change: "added" | "removed" | "changed"
  before: string | null
  after: string | null
}

export function compareRules(base: Rules | undefined, current: Rules): RuleChange[] {
  const earlier = new Map(base?.routes.map((rule) => [rule.key, rule]))
  const present = new Set(current.routes.map(({ key }) => key))
  return [
    ...current.routes.flatMap((rule) => compareRule(earlier.get(rule.key), rule)),
    ...[...earlier.values()]
      .filter(({ key }) => !present.has(key))
      .map((rule) => createChange("removed", rule, describeAccess(rule), null)),
  ]
}

function compareRule(before: Rule | undefined, after: Rule): RuleChange[] {
  const access = describeAccess(after)
  if (before === undefined) {
    return [createChange("added", after, null, access)]
  }
  const earlierAccess = describeAccess(before)
  return earlierAccess === access ? [] : [createChange("changed", after, earlierAccess, access)]
}

function createChange(
  change: RuleChange["change"],
  { method, path }: Rule,
  before: string | null,
  after: string | null,
): RuleChange {
  return { route: `${method} ${path}`, change, before, after }
}

function describeAccess({ allow, scope }: Rule): string {
  if (allow === "public") {
    return "public"
  }
  return allow.length === 0 ? "nobody" : `${[...allow].sort().join(", ")} (${scope})`
}
