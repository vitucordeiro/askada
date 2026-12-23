import type { z } from "zod"

export type Issue = { path: PropertyKey[]; message: string }

export function readIssues(result: z.ZodSafeParseResult<unknown>): Issue[] {
  return (result.error?.issues ?? []).flatMap((issue) => {
    return issue.code === "unrecognized_keys"
      ? issue.keys.map((key) => createIssue([...issue.path, key], "unknown field"))
      : [createIssue(issue.path, issue.message)]
  })
}

function createIssue(path: PropertyKey[], message: string): Issue {
  return {
    path,
    message: path.length === 0 ? message : `${path.map(String).join(" > ")}: ${message}`,
  }
}
