import { relative, resolve } from "node:path"
import type { Finding } from "../report/report.ts"

export type Mode = "warn" | "block"

const LEVELS: Record<Mode, string> = { warn: "warning", block: "error" }

export function formatAnnotations(findings: Finding[], mode: Mode, root: string): string {
  return findings
    .map(({ code, route, happened, guidance, location }) => {
      const file = relative(root, resolve(location.file)).replaceAll("\\", "/")
      const properties = Object.entries({ file, line: location.line, title: `${code} ${route}` })
        .map(([name, value]) => `${name}=${escapeProperty(String(value))}`)
        .join(",")
      return `::${LEVELS[mode]} ${properties}::${escapeData(`${happened}. ${guidance}`)}\n`
    })
    .join("")
}

function escapeData(text: string): string {
  return text.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A")
}

function escapeProperty(text: string): string {
  return escapeData(text).replaceAll(":", "%3A").replaceAll(",", "%2C")
}
