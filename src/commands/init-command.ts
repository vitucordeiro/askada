import { spawnSync } from "node:child_process"
import { createInterface } from "node:readline/promises"
import type { Command } from "commander"
import { type InitResult, runInit } from "../init/run-init.ts"
import { version } from "../version.ts"

type InitCommandOptions = { yes?: boolean; skipInstall?: boolean }

const EXIT_CODES: Record<InitResult, number> = { done: 0, refused: 0, install_failed: 2 }

export function addInitCommand(program: Command): void {
  program
    .command("init")
    .description("Create the configuration and the Claude Code integration")
    .option("--yes", "apply the changes without asking")
    .option("--skip-install", "leave package.json unchanged")
    .action(async ({ yes = false, skipInstall = false }: InitCommandOptions, command: Command) => {
      const result = await runInit({
        root: process.cwd(),
        version,
        skipInstall,
        confirm: async () => yes || (await askPerson(command)),
        install: ({ program: manager, args }) =>
          spawnSync(manager, args, { stdio: "inherit" }).status === 0,
        print: (text) => console.log(text),
      })
      process.exitCode = EXIT_CODES[result]
    })
}

async function askPerson(command: Command): Promise<boolean> {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    command.error("error: nothing was changed, use --yes to accept the changes without a terminal")
  }
  const terminal = createInterface({ input: process.stdin, output: process.stdout })
  try {
    return /^y(es)?$/i.test((await terminal.question("Continue? [y/N] ")).trim())
  } finally {
    terminal.close()
  }
}
