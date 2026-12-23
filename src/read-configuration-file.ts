import { readFileSync } from "node:fs"
import { ConfigurationError } from "./configuration-error.ts"

export function readConfigurationFile(path: string): string {
  try {
    return readFileSync(path, "utf8")
  } catch (error) {
    throw new ConfigurationError(path, [{ message: describe(error) }])
  }
}

function describe(error: unknown): string {
  const code = error instanceof Error && "code" in error ? error.code : undefined
  return code === "ENOENT" ? "file not found" : `could not be read (${code})`
}
