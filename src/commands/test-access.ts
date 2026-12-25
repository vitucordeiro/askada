import { type Command, InvalidArgumentError } from "commander"
import type { Discovery } from "../discovery/discover-routes.ts"
import { runEngine } from "../engine/run-engine.ts"
import { buildReport } from "../report/build-report.ts"
import type { Report } from "../report/report.ts"
import type { FileOptions } from "../report/verify-command.ts"
import { parseRoute, ROUTE_FORMAT, type Route } from "../route.ts"
import { loadSetup } from "../setup/load-setup.ts"
import { DEFAULT_FILES, findSetupFile, type Project } from "./project-files.ts"

export type AccessOptions = FileOptions & { route?: Route }

export function addAccessOptions(command: Command): Command {
  return command
    .option("--setup <path>", `setup file (default: ${DEFAULT_FILES.setup.join(" or ")})`)
    .option("--route <route>", 'test one route, such as "GET /invoices/:id"', readRoute)
    .option("--allow-host <host>", "allow a host that is not this machine", collect)
}

export async function testAccess(
  project: Project,
  { route, ...options }: AccessOptions,
  command: Command,
): Promise<Report> {
  const discovery =
    route === undefined ? project.discovery : selectRoute(project.discovery, route, command)
  const setup = await loadSetup(options.setup ?? findSetupFile(), {
    allowedHosts: options.allowHost ?? [],
  })
  const results = await runEngine({ rules: project.rules, setup, discovery })
  return buildReport({
    results,
    ...project,
    options,
    ...(route === undefined ? {} : { onlyRoute: describeRoute(route) }),
  })
}

function selectRoute(discovery: Discovery, route: Route, command: Command): Discovery {
  const routes = discovery.routes.filter(({ key }) => key === route.key)
  if (routes.length === 0) {
    command.error(`error: unknown route '${describeRoute(route)}', no controller has it`)
  }
  return { ...discovery, routes, unresolved: [] }
}

function describeRoute({ method, path }: Route): string {
  return `${method} ${path}`
}

function readRoute(text: string): Route {
  const route = parseRoute(text)
  if (route === undefined) {
    throw new InvalidArgumentError(ROUTE_FORMAT)
  }
  return route
}

function collect(value: string, previous: string[] = []): string[] {
  return [...previous, value]
}
