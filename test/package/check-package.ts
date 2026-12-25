import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import manifest from "../../package.json" with { type: "json" }

const repository = fileURLToPath(new URL("../..", import.meta.url))
const ALLOWED_FILE = /^(dist\/.+\.(js|d\.ts)|package\.json|README\.md|LICENSE)$/

const controller = `import { Controller, Get } from "@nestjs/common"

@Controller("notes")
export class NotesController {
  @Get()
  list() {}
}
`
const project = {
  name: "empty-project",
  private: true,
  dependencies: { "@nestjs/common": manifestVersion("@nestjs/common") },
}

const root = mkdtempSync(join(tmpdir(), "askada-package-"))
try {
  checkPackage()
} finally {
  rmSync(root, { recursive: true })
}

function checkPackage(): void {
  const packed = run(repository, "npm", ["pack", "--json", "--pack-destination", root])
  const { filename, files } = readPackResult(packed.stdout)
  const unexpected = files.filter((file) => !ALLOWED_FILE.test(file))
  assert.deepEqual(unexpected, [], "the package has unexpected files")
  console.log(`Packed ${filename} with ${files.length} files`)

  const cwd = join(root, "project")
  mkdirSync(join(cwd, "src"), { recursive: true })
  writeFileSync(join(cwd, "package.json"), JSON.stringify(project))
  writeFileSync(join(cwd, "src/notes.controller.ts"), controller)
  run(cwd, "npm", ["install", "--save-dev", "--no-audit", "--no-fund", join(root, filename)])
  console.log("Installed in an empty project")

  const askada = (...args: string[]) => ["--no-install", "askada", ...args]
  assert.equal(run(cwd, "npx", askada("--version")).stdout.trim(), manifest.version)
  run(cwd, "npx", askada("init", "--yes", "--skip-install"))
  const diff = run(cwd, "npx", askada("diff", "--json"), 1)
  assert.equal(JSON.parse(diff.stdout).status, "needs_human")
  console.log("askada --version, init and diff work")

  const settings = JSON.parse(readFileSync(join(cwd, ".claude/settings.json"), "utf8"))
  const hook = spawnSync("sh", ["-c", settings.hooks.Stop[0].hooks[0].command], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, CLAUDE_PROJECT_DIR: cwd },
    input: JSON.stringify({ hook_event_name: "Stop", stop_hook_active: false }),
  })
  assert.equal(hook.status, 2, hook.stderr)
  assert.match(hook.stderr, /GET \/notes/)
  console.log("The Claude Code hook command works")
}

function readPackResult(output: string): { filename: string; files: string[] } {
  const parsed: unknown = JSON.parse(output)
  const [result] = Object.values(parsed as object) as {
    filename: string
    files: { path: string }[]
  }[]
  assert(result !== undefined, "npm pack returned no package")
  return { filename: result.filename, files: result.files.map(({ path }) => path) }
}

function run(cwd: string, program: string, args: string[], expectedStatus = 0) {
  const result = spawnSync(program, args, { cwd, encoding: "utf8" })
  const command = [program, ...args].join(" ")
  assert.equal(result.status, expectedStatus, `${command}\n${result.stdout}${result.stderr}`)
  return result
}

function manifestVersion(name: "@nestjs/common"): string {
  const sample = readFileSync(join(repository, "examples/nest-invoices/package.json"), "utf8")
  return JSON.parse(sample).dependencies[name]
}
