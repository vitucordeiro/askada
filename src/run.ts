import { type Command, CommanderError } from "commander"
import { ConfigurationError } from "./configuration-error.ts"
import { cleanText } from "./report/clean-text.ts"

const USAGE_ERROR = 2

export async function run(program: Command, args: string[]): Promise<number> {
  try {
    await program.parseAsync(args, { from: "user" })
    return Number(process.exitCode ?? 0)
  } catch (error) {
    if (error instanceof CommanderError) {
      return error.exitCode === 0 ? 0 : USAGE_ERROR
    }
    if (error instanceof ConfigurationError) {
      console.error(error.message.split("\n").map(cleanText).join("\n"))
      return USAGE_ERROR
    }
    throw error
  }
}
