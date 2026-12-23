import { Command } from "commander"
import { version } from "./version.ts"

export function createProgram(): Command {
  const program = new Command("askada")

  return program
    .description("Access control tests for multi-tenant APIs")
    .version(version)
    .argument("[command]", "command to run")
    .allowExcessArguments()
    .action((command?: string) => {
      if (command === undefined) {
        program.help({ error: true })
      }
      program.error(`error: unknown command '${command}'`)
    })
}
