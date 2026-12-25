import { type Command, InvalidArgumentError } from "commander"
import type { Discovery } from "../discovery/discover-routes.ts"
import { findExitCode } from "../report/build-report.ts"
import { formatJson } from "../report/format-json.ts"
import { formatText, usesColor } from "../report/format-text.ts"
import type { FileOptions } from "../report/verify-command.ts"
import { reserveStdout } from "../reserve-stdout.ts"
import { parseRoute, ROUTE_FORMAT, type Route } from "../route.ts"
import { addProjectOptions, addSetupOptions, readProject } from "./project-files.ts"
import { testAccess } from "./test-access.ts"

type TestOptions = FileOptions & { route?: Route; strict?: boolean; json?: boolean }

export function addTestCommand(program: Command): void {
  addSetupOptions(
    addProjectOptions(program.command("test").description("Test access with the API running")),
  )
    .option("--route <route>", 'test one route, such as "GET /invoices/:id"', readRoute)
    .option("--strict", "fail when a route was not proved")
    .option("--json", "print the report as JSON")
    .action(runTestCommand)
}

async function runTestCommand(options: TestOptions, command: Command): Promise<void> {
  const { route, strict = false, json = false, ...files } = options
  const print = reserveStdout()
  const project = readProject(files)
  const selected = route === undefined ? undefined : selectRoute(project.discovery, route, command)
  const report = await testAccess({ project, options: files, selected })
  const color = usesColor(process.stdout, process.env)
  print(json ? formatJson(report) : formatText(report, { color }))
  process.exitCode = findExitCode(report.status, strict)
}

function selectRoute(discovery: Discovery, { key, method, path }: Route, command: Command) {
  const onlyRoute = `${method} ${path}`
  const routes = discovery.routes.filter((route) => route.key === key)
  if (routes.length === 0) {
    command.error(`error: unknown route '${onlyRoute}', no controller has it`)
  }
  return { discovery: { ...discovery, routes, unresolved: [] }, onlyRoute }
}

function readRoute(text: string): Route {
  const route = parseRoute(text)
  if (route === undefined) {
    throw new InvalidArgumentError(ROUTE_FORMAT)
  }
  return route
}
