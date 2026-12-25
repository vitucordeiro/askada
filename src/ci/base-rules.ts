import { spawnSync } from "node:child_process"
import { relative, resolve } from "node:path"
import { ConfigurationError } from "../configuration-error.ts"
import { parseRules, type Rules } from "../rules/load-rules.ts"

export type BaseRules =
  { state: "found"; rules: Rules } | { state: "missing" } | { state: "invalid" }

const MAX_FILE_BYTES = 64 * 1024 * 1024

export function readBaseRules(ref: string, rulesFile: string, root: string): BaseRules {
  const commit = runGit(root, [
    "rev-parse",
    "--verify",
    "--quiet",
    "--end-of-options",
    `${ref}^{commit}`,
  ])
  if (commit === undefined) {
    throw new ConfigurationError("--base", [
      { message: `unknown reference "${ref}", fetch the base branch with its full history` },
    ])
  }
  const path = relative(root, resolve(root, rulesFile)).replaceAll("\\", "/")
  const listed = runGit(root, ["ls-tree", "--name-only", commit.trim(), "--", path])
  if (listed === undefined) {
    throw new ConfigurationError("--base", [
      { message: `cannot find ${rulesFile} in the history, because it is outside the repository` },
    ])
  }
  if (listed.trim() === "") {
    return { state: "missing" }
  }
  const content = runGit(root, ["show", `${commit.trim()}:./${path}`])
  if (content === undefined) {
    throw new ConfigurationError("--base", [{ message: `cannot read ${rulesFile} from "${ref}"` }])
  }
  return parseBaseRules(rulesFile, content)
}

function parseBaseRules(file: string, content: string): BaseRules {
  try {
    return { state: "found", rules: parseRules(file, content) }
  } catch (error) {
    if (error instanceof ConfigurationError) {
      return { state: "invalid" }
    }
    throw error
  }
}

function runGit(cwd: string, args: string[]): string | undefined {
  const { error, status, stdout } = spawnSync("git", args, {
    cwd,
    encoding: "utf8",
    maxBuffer: MAX_FILE_BYTES,
  })
  if (error !== undefined) {
    throw new ConfigurationError("--base", [{ message: `git could not run: ${error.message}` }])
  }
  return status === 0 ? stdout : undefined
}
