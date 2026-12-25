import type { Finding, Report } from "../../src/report/report.ts"

export type Flaw = { flaw: string } & Pick<Finding, "route" | "roles"> & { code: string }
export type Counts = {
  planted: number
  found: number
  missed: string[]
  falseAlarms: string[]
  noConclusion: string[]
}

export function compareFindings(expected: Flaw[], report: Report): Counts {
  const flaws = new Set(expected.map(describe))
  const findings = report.findings.map(describe)
  return {
    planted: flaws.size,
    found: [...flaws].filter((flaw) => findings.includes(flaw)).length,
    missed: [...flaws].filter((flaw) => !findings.includes(flaw)),
    falseAlarms: findings.filter((finding) => !flaws.has(finding)),
    noConclusion: report.routes
      .filter(({ state }) => state === "inconclusive" || state === "not_covered")
      .map(({ route, reason }) => `${route}: ${reason}`),
  }
}

export function isExact({ missed, falseAlarms, noConclusion }: Counts): boolean {
  return missed.length + falseAlarms.length + noConclusion.length === 0
}

function describe({ code, route, roles }: Pick<Flaw, "code" | "route" | "roles">): string {
  return [code, route, [...roles].sort().join(",")].join(" ").trim()
}
