import { Command } from "commander"
import { addTestCommand } from "./commands/test-command.ts"
import { version } from "./version.ts"

export function createProgram(): Command {
  const program = new Command("askada")
    .description("Access control tests for multi-tenant APIs")
    .version(version)
    .exitOverride()
  addTestCommand(program)
  return program
}
