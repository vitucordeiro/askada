import { globSync, statSync } from "node:fs"
import { join, relative, resolve } from "node:path"
import {
  type ClassDeclaration,
  type Decorator,
  type Node,
  Project,
  type SourceFile,
  SyntaxKind,
} from "ts-morph"
import { ConfigurationError } from "../configuration-error.ts"
import { createRoute, type Method, type Route } from "../route.ts"
import { type NestName, readNestImports } from "./nest-imports.ts"
import { resolveControllerPaths, resolvePaths } from "./path-expression.ts"
import { findUnsupportedRouting } from "./unsupported-routing.ts"

export type Location = { file: string; line: number }
export type DiscoveredRoute = Route & { location: Location }
export type UnresolvedRoute = { method: Method; expression: string; location: Location }
export type DiscoveryWarning = { code: "UNSUPPORTED_ROUTING"; message: string; location: Location }

export type Discovery = {
  routes: DiscoveredRoute[]
  unresolved: UnresolvedRoute[]
  warnings: DiscoveryWarning[]
}

export type DiscoveryOptions = { sourceDir: string; prefix: string; projectRoot?: string }

const SOURCE_FILES = "**/*.{ts,mts,cts,tsx}"
const IGNORED_FILES = [
  "**/node_modules/**",
  "**/dist/**",
  "**/*.d.{ts,mts,cts}",
  "**/*.{spec,test,e2e-spec}.{ts,mts,cts,tsx}",
]

const METHOD_DECORATORS = new Map<string | undefined, Method>([
  ["Get", "GET"],
  ["Post", "POST"],
  ["Put", "PUT"],
  ["Patch", "PATCH"],
  ["Delete", "DELETE"],
])

export function discoverRoutes(options: DiscoveryOptions): Discovery {
  const { sourceDir, prefix, projectRoot = process.cwd() } = options
  const locate = (node: Node): Location => ({
    file: relative(projectRoot, node.getSourceFile().getFilePath()),
    line: node.getStartLineNumber(),
  })
  const files = readSourceFiles(sourceDir).map((source) => readFile(source, prefix, locate))

  if (!files.some(({ hasController }) => hasController)) {
    throw new ConfigurationError(sourceDir, [
      { message: "no NestJS controllers found, expected the source directory of the application" },
    ])
  }
  return {
    routes: files.flatMap(({ routes }) => routes).sort(byPathThenMethod),
    unresolved: files.flatMap(({ unresolved }) => unresolved).sort(byLocation),
    warnings: files.flatMap(({ warnings }) => warnings).sort(byLocation),
  }
}

type Locate = (node: Node) => Location

function readSourceFiles(sourceDir: string): SourceFile[] {
  if (!statSync(sourceDir, { throwIfNoEntry: false })?.isDirectory()) {
    throw new ConfigurationError(sourceDir, [{ message: "directory not found" }])
  }
  const project = new Project({ skipAddingFilesFromTsConfig: true })
  return globSync(SOURCE_FILES, { cwd: sourceDir, exclude: IGNORED_FILES }).map((file) =>
    project.addSourceFileAtPath(resolve(join(sourceDir, file))),
  )
}

function readFile(source: SourceFile, prefix: string, locate: Locate) {
  const nestName = readNestImports(source)
  const controllers = source
    .getDescendantsOfKind(SyntaxKind.ClassDeclaration)
    .flatMap((declaration) => readController(declaration, nestName))
  const found: Omit<Discovery, "warnings"> = { routes: [], unresolved: [] }

  for (const { declaration, controller } of controllers) {
    for (const { method, decorator } of readMethods(declaration, nestName)) {
      const location = locate(decorator)
      const paths = combinePaths(controller, decorator)
      if (paths === undefined) {
        const expression = `${describePath(controller)} ${describePath(decorator)}`.trim()
        found.unresolved.push({ method, expression, location })
      } else {
        found.routes.push(
          ...paths.map((path) => ({ ...createRoute(method, path, prefix), location })),
        )
      }
    }
  }
  return {
    ...found,
    hasController: controllers.length > 0,
    warnings: findUnsupportedRouting(source, nestName).map(({ node, message }) => ({
      code: "UNSUPPORTED_ROUTING" as const,
      message,
      location: locate(node),
    })),
  }
}

function readController(declaration: ClassDeclaration, nestName: NestName) {
  const controller = declaration
    .getDecorators()
    .find((decorator) => decoratorName(decorator, nestName) === "Controller")
  return controller === undefined ? [] : [{ declaration, controller }]
}

function readMethods(declaration: ClassDeclaration, nestName: NestName) {
  return declaration
    .getInstanceMethods()
    .flatMap((handler) => handler.getDecorators())
    .flatMap((decorator) => {
      const method = METHOD_DECORATORS.get(decoratorName(decorator, nestName))
      return method === undefined ? [] : [{ method, decorator }]
    })
}

function combinePaths(controller: Decorator, method: Decorator): string[] | undefined {
  const controllerPaths = resolveControllerPaths(controller.getArguments()[0])
  const methodPaths = resolvePaths(method.getArguments()[0])
  return methodPaths === undefined
    ? undefined
    : controllerPaths?.flatMap((start) => methodPaths.map((end) => `${start}/${end}`))
}

function describePath(decorator: Decorator): string {
  return decorator.getArguments()[0]?.getText() ?? ""
}

function decoratorName(decorator: Decorator, nestName: NestName): string | undefined {
  const call = decorator.getCallExpression()
  return call === undefined ? undefined : nestName(call.getExpression())
}

function byPathThenMethod(first: Route, second: Route): number {
  return compare(first.path, second.path) || compare(first.method, second.method)
}

function byLocation(first: { location: Location }, second: { location: Location }): number {
  return (
    compare(first.location.file, second.location.file) || first.location.line - second.location.line
  )
}

function compare(first: string, second: string): number {
  return first === second ? 0 : first < second ? -1 : 1
}
