import { existsSync, mkdirSync, writeFileSync } from "node:fs"
import { dirname } from "node:path"
import { type Command, InvalidArgumentError } from "commander"
import { createWorkflow, type WorkflowOptions } from "../ci/create-workflow.ts"
import { ConfigurationError } from "../configuration-error.ts"

const WORKFLOW_FILE = ".github/workflows/askada.yml"
const MAX_PORT = 65_535

export function addAddCommand(program: Command): void {
  program
    .command("add")
    .description("Add an optional integration")
    .command("github")
    .description("Create a GitHub Actions workflow that checks pull requests")
    .requiredOption("--start <command>", "command that starts the API", readCommand)
    .option("--health <path>", "path that answers when the API is ready", readPath, "/health")
    .option("--port <number>", "port of the API", readPort, 3000)
    .action(addWorkflow)
}

function addWorkflow(options: WorkflowOptions): void {
  checkRepository()
  mkdirSync(dirname(WORKFLOW_FILE), { recursive: true })
  writeFileSync(WORKFLOW_FILE, createWorkflow(options), { flag: "wx" })
  console.log(
    [
      `Created ${WORKFLOW_FILE}. It reports findings and does not block pull requests.`,
      "",
      "The owner of the repository still has to:",
      "  Review the workflow, and check that the port is the one in the setup file",
      "  Make the askada check required, and change warn to block when the results are trusted",
      "  Add code owners for askada.rules.yml, the setup file, package.json and the workflow",
    ].join("\n"),
  )
}

function checkRepository(): void {
  if (!existsSync(".git")) {
    refuse(".git", "not found, run this command in the root folder of the repository")
  }
  if (!existsSync("package-lock.json")) {
    refuse("package-lock.json", "not found, the workflow supports only projects that use npm")
  }
  if (existsSync(WORKFLOW_FILE)) {
    refuse(WORKFLOW_FILE, "already exists and was not changed")
  }
}

function refuse(file: string, message: string): never {
  throw new ConfigurationError(file, [{ message }])
}

function readCommand(value: string): string {
  if (value.trim() === "") {
    throw new InvalidArgumentError("expected a command, such as npm start")
  }
  return value
}

function readPath(value: string): string {
  if (!/^\/[^\s\\]*$/.test(value)) {
    throw new InvalidArgumentError("expected a path that starts with /")
  }
  return value
}

function readPort(value: string): number {
  const port = Number(value)
  if (!/^\d+$/.test(value) || port < 1 || port > MAX_PORT) {
    throw new InvalidArgumentError(`expected a number from 1 to ${MAX_PORT}`)
  }
  return port
}
