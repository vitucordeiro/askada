import { z } from "zod"
import { ConfigurationError } from "../configuration-error.ts"

export const HOOK_COMMAND = 'cd "$CLAUDE_PROJECT_DIR" && npx --no-install askada hook claude-stop'

const HOOK_NAME = "askada hook claude-stop"
const HOOK_TIMEOUT_SECONDS = 60

const settingsSchema = z.looseObject({
  hooks: z
    .looseObject({
      Stop: z
        .array(
          z.looseObject({
            hooks: z.array(z.looseObject({ command: z.unknown().optional() })).optional(),
          }),
        )
        .optional(),
    })
    .optional(),
})

export function addStopHook(file: string, content: string | undefined): string | undefined {
  const settings = content === undefined ? {} : parseSettings(file, content)
  const groups = settings.hooks?.Stop ?? []
  const commands = groups.flatMap(({ hooks = [] }) => hooks.map(({ command }) => String(command)))
  if (commands.some((command) => command.includes(HOOK_NAME))) {
    return undefined
  }
  const hook = { type: "command", command: HOOK_COMMAND, timeout: HOOK_TIMEOUT_SECONDS }
  const changed = {
    ...settings,
    hooks: { ...settings.hooks, Stop: [...groups, { hooks: [hook] }] },
  }
  return `${JSON.stringify(changed, null, readIndentation(content))}\n`
}

function parseSettings(file: string, content: string): z.infer<typeof settingsSchema> {
  const settings = parseJson(file, content)
  if (!settingsSchema.safeParse(settings).success) {
    throw new ConfigurationError(file, [
      { message: "expected an object where hooks > Stop is a list of hooks" },
    ])
  }
  return settings as z.infer<typeof settingsSchema>
}

export function parseJson(file: string, content: string): unknown {
  try {
    return JSON.parse(content)
  } catch {
    throw new ConfigurationError(file, [{ message: "is not valid JSON" }])
  }
}

function readIndentation(content = ""): string {
  return /^[ \t]+(?=")/m.exec(content)?.[0] ?? "  "
}
