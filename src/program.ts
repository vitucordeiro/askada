import { Command } from "commander"
import { addAddCommand } from "./commands/add-command.ts"
import { addCiCommand } from "./commands/ci-command.ts"
import { addDiffCommand } from "./commands/diff-command.ts"
import { addHookCommand } from "./commands/hook-command.ts"
import { addInitCommand } from "./commands/init-command.ts"
import { addTestCommand } from "./commands/test-command.ts"
import { version } from "./version.ts"

export function createProgram(): Command {
  const program = new Command("askada")
    .description("Access control tests for multi-tenant APIs")
    .version(version)
    .exitOverride()
  addTestCommand(program)
  addDiffCommand(program)
  addCiCommand(program)
  addInitCommand(program)
  addAddCommand(program)
  addHookCommand(program)
  return program
}
