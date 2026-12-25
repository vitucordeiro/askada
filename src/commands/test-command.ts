import { type Command, InvalidArgumentError } from "commander"
import { type Discovery, discoverRoutes } from "../discovery/discover-routes.ts"
import { runEngine } from "../engine/run-engine.ts"
import { buildReport, findExitCode } from "../report/build-report.ts"
import { formatJson } from "../report/format-json.ts"
import { formatText, usesColor } from "../report/format-text.ts"
import type { Report } from "../report/report.ts"
import type { FileOptions } from "../report/verify-command.ts"
import { reserveStdout } from "../reserve-stdout.ts"
import { parseRoute, ROUTE_FORMAT, type Route } from "../route.ts"
import { loadRules } from "../rules/load-rules.ts"
import { loadSetup } from "../setup/load-setup.ts"

type TestOptions = FileOptions & { route?: Route; strict?: boolean; json?: boolean }

const DEFAULTS = { rules: "askada.rules.yml", setup: "askada.setup.ts", source: "src" }

export function addTestCommand(program: Command): void {
  program
    .command("test")
    .description("Test access with the API running")
    .option("--rules <path>", `rules file (default: ${DEFAULTS.rules})`)
    .option("--setup <path>", `setup file (default: ${DEFAULTS.setup})`)
    .option("--source <dir>", `source directory (default: ${DEFAULTS.source})`)
    .option("--route <route>", 'test one route, such as "GET /invoices/:id"', readRoute)
    .option("--allow-host <host>", "allow a host that is not this machine", collect)
    .option("--strict", "fail when a route was not proved")
    .option("--json", "print the report as JSON")
    .action(runTestCommand)
}

async function runTestCommand(options: TestOptions, command: Command): Promise<void> {
  const print = reserveStdout()
  const report = await testAccess(options, command)
  const color = usesColor(process.stdout, process.env)
  print(options.json ? formatJson(report) : formatText(report, { color }))
  process.exitCode = findExitCode(report.status, options.strict === true)
}

async function testAccess(options: TestOptions, command: Command): Promise<Report> {
  const { route, strict: _, json: __, ...files } = options
  const rulesFile = files.rules ?? DEFAULTS.rules
  const rules = loadRules(rulesFile)
  const discovery = discoverRoutes({
    sourceDir: files.source ?? DEFAULTS.source,
    prefix: rules.prefix,
  })
  const selected = route === undefined ? discovery : selectRoute(discovery, route)
  if (selected === undefined) {
    command.error(`error: unknown route '${route?.method} ${route?.path}', no controller has it`)
  }
  const setup = await loadSetup(files.setup ?? DEFAULTS.setup, {
    allowedHosts: files.allowHost ?? [],
  })
  const results = await runEngine({ rules, setup, discovery: selected })
  return buildReport({
    results,
    rules,
    rulesFile,
    discovery,
    options: files,
    ...(route === undefined ? {} : { onlyRoute: `${route.method} ${route.path}` }),
  })
}

function selectRoute(discovery: Discovery, { key }: Route): Discovery | undefined {
  const routes = discovery.routes.filter((route) => route.key === key)
  return routes.length === 0 ? undefined : { ...discovery, routes, unresolved: [] }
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
