import { resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { ConfigurationError } from "../configuration-error.ts"
import { readIssues } from "../issues.ts"
import { readConfigurationFile } from "../read-configuration-file.ts"
import type { Setup } from "./setup.ts"
import { createSetupSchema } from "./setup-schema.ts"

export type SetupOptions = { allowedHosts: string[] }

const NATIVE_TYPESCRIPT =
  "Node.js runs this file without compiling it, so enums, decorators, path aliases and imports of application code do not work. Use plain types and call the API over HTTP"
const COMMONJS_PACKAGE =
  "The nearest package.json makes this file CommonJS. Rename it to end in .mts and pass it with --setup"

const MODULE_SYNTAX_ERROR = /Unexpected token 'export'|outside a module/
const LOADING_ERROR_CODES = [
  "ERR_MODULE_NOT_FOUND",
  "MODULE_NOT_FOUND",
  "ERR_UNKNOWN_FILE_EXTENSION",
]

export async function loadSetup(path: string, options: SetupOptions): Promise<Setup> {
  readConfigurationFile(path)
  return validateSetup(path, await importDefault(path), options)
}

export function validateSetup(file: string, content: unknown, options: SetupOptions): Setup {
  const schema = createSetupSchema({ ...options, resources: readResourceNames(content) })
  const issues = readIssues(schema.safeParse(content))
  if (issues.length > 0) {
    throw new ConfigurationError(
      file,
      issues.map(({ message }) => ({ message })),
    )
  }
  return content as Setup
}

async function importDefault(path: string): Promise<unknown> {
  try {
    const module = await import(pathToFileURL(resolve(path)).href)
    return module.default
  } catch (error) {
    throw new ConfigurationError(path, [{ message: `could not be loaded: ${explain(error)}` }])
  }
}

function explain(error: unknown): string {
  if (!(error instanceof Error)) {
    return String(error)
  }
  const advice = adviceFor(error)
  return advice === undefined ? error.message : `${error.message}. ${advice}`
}

function adviceFor(error: Error): string | undefined {
  if (error instanceof SyntaxError) {
    return MODULE_SYNTAX_ERROR.test(error.message) ? COMMONJS_PACKAGE : NATIVE_TYPESCRIPT
  }
  const isLoadingError = "code" in error && LOADING_ERROR_CODES.includes(String(error.code))
  return isLoadingError ? NATIVE_TYPESCRIPT : undefined
}

function readResourceNames(content: unknown): string[] | undefined {
  const resources =
    typeof content === "object" && content !== null && "resources" in content
      ? content.resources
      : undefined
  return typeof resources === "object" && resources !== null ? Object.keys(resources) : undefined
}
