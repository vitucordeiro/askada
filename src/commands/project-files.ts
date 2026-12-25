import { existsSync } from "node:fs"
import type { Command } from "commander"
import { type Discovery, discoverRoutes } from "../discovery/discover-routes.ts"
import type { FileOptions } from "../report/verify-command.ts"
import { loadRules, type Rules } from "../rules/load-rules.ts"

export const DEFAULT_FILES = {
  rules: "askada.rules.yml",
  setup: ["askada.setup.ts", "askada.setup.mts"],
  source: "src",
}

export type Project = { rules: Rules; rulesFile: string; discovery: Discovery }

export function addProjectOptions(command: Command): Command {
  return command
    .option("--rules <path>", `rules file (default: ${DEFAULT_FILES.rules})`)
    .option("--source <dir>", `source directory (default: ${DEFAULT_FILES.source})`)
}

export function addSetupOptions(command: Command): Command {
  return command
    .option("--setup <path>", `setup file (default: ${DEFAULT_FILES.setup.join(" or ")})`)
    .option("--allow-host <host>", "allow a host that is not this machine", collect)
}

function collect(value: string, previous: string[] = []): string[] {
  return [...previous, value]
}

export function findSetupFile(): string {
  const [preferred = "", ...others] = DEFAULT_FILES.setup
  return existsSync(preferred) ? preferred : (others.find((file) => existsSync(file)) ?? preferred)
}

export function readProject(options: FileOptions): Project {
  const { rules: rulesFile = DEFAULT_FILES.rules, source: sourceDir = DEFAULT_FILES.source } =
    options
  const rules = loadRules(rulesFile)
  return { rules, rulesFile, discovery: discoverRoutes({ sourceDir, prefix: rules.prefix }) }
}
