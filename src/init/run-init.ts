import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { type InitPlan, type InstallCommand, planInit } from "./plan-init.ts"

export type InitOptions = {
  root: string
  version: string
  skipInstall: boolean
  confirm: () => Promise<boolean>
  install: (command: InstallCommand) => boolean
  print: (text: string) => void
}

export type InitResult = "done" | "refused" | "install_failed"

export async function runInit(options: InitOptions): Promise<InitResult> {
  const { root, version, skipInstall, confirm, install, print } = options
  const plan = planInit(root, version)
  const command = skipInstall ? undefined : plan.install

  if (plan.files.length === 0 && command === undefined) {
    print("Nothing to change.")
    printInstall(plan, print)
    return "done"
  }
  print(describePlan(plan, command))
  if (!(await confirm())) {
    print("Nothing was changed.")
    return "refused"
  }
  for (const { action, file, content } of plan.files) {
    const path = join(root, file)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, content, { flag: action === "create" ? "wx" : "w" })
  }
  if (command !== undefined && !install(command)) {
    print(`The files were written, but the installation failed. Run: ${describeCommand(command)}`)
    return "install_failed"
  }
  if (skipInstall) {
    printInstall(plan, print)
  }
  print(
    [
      "Next steps:",
      ...plan.notes.map((note) => `  ${note}`),
      "  Write the roles of your application in askada.rules.yml",
      "  Run npx askada diff and decide the rule of each route",
      "  Complete the setup file, start the API and run npx askada test",
    ].join("\n"),
  )
  return "done"
}

function describePlan({ files }: InitPlan, command: InstallCommand | undefined): string {
  return [
    "askada will make these changes:",
    ...files.map(({ action, file, detail }) =>
      [`  ${action} ${file}`, ...(detail === undefined ? [] : [`    ${detail}`])].join("\n"),
    ),
    ...(command === undefined
      ? []
      : ["  update package.json", `    runs: ${describeCommand(command)}`]),
  ].join("\n")
}

function printInstall({ install }: InitPlan, print: (text: string) => void): void {
  if (install !== undefined) {
    print(`Install askada with: ${describeCommand(install)}`)
  }
}

function describeCommand({ program, args }: InstallCommand): string {
  return [program, ...args].join(" ")
}
