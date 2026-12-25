import { expect, test } from "vitest"
import { parseDocument } from "yaml"
import { runAskada } from "./support/askada.ts"
import { createFolder, readFolder } from "./support/files.ts"

const repository = { ".git": "gitdir: elsewhere", "package-lock.json": "{}" }
const workflowFile = ".github/workflows/askada.yml"
const start = `npm run "x: y" # now && npm start`

function addGithub(cwd: string, ...args: string[]) {
  return runAskada(["add", "github", ...args], { cwd })
}

test("creates a valid workflow without comments and lists the owner tasks", async () => {
  const cwd = createFolder(repository)
  const result = await addGithub(cwd, "--start", start, "--health", "/ready", "--port", "8080")
  const document = parseDocument(readFolder(cwd)[workflowFile] ?? "")
  const workflow = document.toJS()
  const steps: { run?: string; env?: object; with?: object }[] = workflow.jobs.askada.steps

  expect(result).toMatchObject({ stderr: "", status: 0 })
  expect(result.stdout).toContain("Make the askada check required")
  expect(result.stdout).toContain("Add code owners")
  expect(document.errors).toEqual([])
  expect(String(document).replace(start, "")).not.toContain("#")
  expect(workflow).toMatchObject({ on: "pull_request", permissions: { contents: "read" } })
  expect(steps).toContainEqual({ run: "npm ci" })
  expect(steps[0]?.with).toEqual({ "fetch-depth": 0, "persist-credentials": false })
  expect(steps.map(({ env }) => env)).toContainEqual({ START_COMMAND: start })
  expect(steps.map(({ env }) => env)).toContainEqual({ HEALTH_URL: "http://127.0.0.1:8080/ready" })
  expect(steps.map(({ run }) => run)).toContain(
    'npx --no-install askada ci --base "origin/$BASE_BRANCH" --mode warn',
  )
})

test("never overwrites the workflow", async () => {
  const cwd = createFolder({ ...repository, [workflowFile]: "name: mine\n" })
  const { stderr, status } = await addGithub(cwd, "--start", "npm start")

  expect(stderr).toContain("already exists")
  expect(status).toBe(2)
  expect(readFolder(cwd)[workflowFile]).toBe("name: mine\n")
})

test.each([
  { name: "another package manager", files: { ".git": "", "yarn.lock": "" }, message: "use npm" },
  { name: "a subfolder", files: { "package-lock.json": "{}" }, message: "root folder" },
])("$name gets a message and no file", async ({ files, message }) => {
  const cwd = createFolder(files)
  const { stderr, status } = await addGithub(cwd, "--start", "npm start")

  expect(stderr).toContain(message)
  expect(status).toBe(2)
  expect(readFolder(cwd)).not.toHaveProperty([workflowFile])
})

test.each([
  { args: [], message: "--start" },
  { args: ["--start", " "], message: "expected a command" },
  { args: ["--start", "a", "--health", "ready"], message: "starts with /" },
  { args: ["--start", "a", "--port", "70000"], message: "from 1 to 65535" },
])("refuses $args", async ({ args, message }) => {
  const { stderr, status } = await addGithub(createFolder(repository), ...args)

  expect(stderr).toContain(message)
  expect(status).toBe(2)
})
