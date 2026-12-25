import type { DiffReport, Report } from "./report.ts"

export function formatJson(report: Report | DiffReport): string {
  return `${JSON.stringify(report, null, 2)}\n`
}
