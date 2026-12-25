import type { Discovery } from "../discovery/discover-routes.ts"
import { runEngine } from "../engine/run-engine.ts"
import { buildReport } from "../report/build-report.ts"
import type { Report } from "../report/report.ts"
import type { FileOptions } from "../report/verify-command.ts"
import { loadSetup } from "../setup/load-setup.ts"
import { findSetupFile, type Project } from "./project-files.ts"

type TestInput = {
  project: Project
  options: FileOptions
  selected?: { discovery: Discovery; onlyRoute: string } | undefined
}

export async function testAccess({ project, options, selected }: TestInput): Promise<Report> {
  const setup = await loadSetup(options.setup ?? findSetupFile(), {
    allowedHosts: options.allowHost ?? [],
  })
  const discovery = selected?.discovery ?? project.discovery
  const results = await runEngine({ rules: project.rules, setup, discovery })
  return buildReport({
    results,
    ...project,
    options,
    ...(selected === undefined ? {} : { onlyRoute: selected.onlyRoute }),
  })
}
