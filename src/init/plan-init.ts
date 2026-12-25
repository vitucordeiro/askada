import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { z } from "zod"
import { ConfigurationError } from "../configuration-error.ts"
import { readConfigurationFile } from "../read-configuration-file.ts"
import { addStopHook, HOOK_COMMAND, parseJson } from "./claude-settings.ts"
import { SKILL_TEMPLATE } from "./skill-template.ts"
import { RULES_TEMPLATE, SETUP_TEMPLATE } from "./templates.ts"

export type FileChange = {
  action: "create" | "update"
  file: string
  content: string
  detail?: string
}
export type InstallCommand = { program: string; args: string[] }
export type InitPlan = { files: FileChange[]; install?: InstallCommand; notes: string[] }

const SETTINGS_FILE = ".claude/settings.json"
const BUILD_CONFIGURATION = "tsconfig.build.json"
const NEST_PACKAGES = ["@nestjs/core", "@nestjs/common"]
const PACKAGE_MANAGERS = [
  { lockFile: "pnpm-lock.yaml", program: "pnpm", args: ["add", "--save-dev"] },
  { lockFile: "yarn.lock", program: "yarn", args: ["add", "--dev"] },
  { lockFile: "bun.lock", program: "bun", args: ["add", "--dev"] },
  { lockFile: "bun.lockb", program: "bun", args: ["add", "--dev"] },
]
const NPM = { program: "npm", args: ["install", "--save-dev"] }

const dependencies = z.record(z.string(), z.unknown()).default({})
const manifestSchema = z.looseObject({
  type: z.unknown().optional(),
  dependencies,
  devDependencies: dependencies,
  peerDependencies: dependencies,
})

export function planInit(root: string, version: string): InitPlan {
  const manifest = readManifest(root)
  const installed = Object.keys({
    ...manifest.peerDependencies,
    ...manifest.devDependencies,
    ...manifest.dependencies,
  })
  if (!NEST_PACKAGES.some((name) => installed.includes(name))) {
    throw new ConfigurationError("package.json", [
      { message: "NestJS is not a dependency, run askada in the folder of a NestJS application" },
    ])
  }
  const setupFile = manifest.type === "commonjs" ? "askada.setup.mts" : "askada.setup.ts"
  const files = [
    ...planFile(root, "askada.rules.yml", RULES_TEMPLATE),
    ...(existsSync(join(root, "askada.setup.ts")) ? [] : planFile(root, setupFile, SETUP_TEMPLATE)),
    ...planFile(root, ".claude/skills/askada/SKILL.md", SKILL_TEMPLATE),
    ...planSettings(root),
  ]
  return {
    files,
    ...(installed.includes("askada") ? {} : { install: findInstallCommand(root, version) }),
    notes: findBuildNotes(root, setupFile),
  }
}

function readManifest(root: string): z.infer<typeof manifestSchema> {
  const manifest = manifestSchema.safeParse(
    parseJson("package.json", readConfigurationFile(join(root, "package.json"))),
  )
  if (!manifest.success) {
    throw new ConfigurationError("package.json", [{ message: "has invalid dependencies" }])
  }
  return manifest.data
}

function planFile(root: string, file: string, content: string): FileChange[] {
  return existsSync(join(root, file)) ? [] : [{ action: "create", file, content }]
}

function planSettings(root: string): FileChange[] {
  const path = join(root, SETTINGS_FILE)
  const current = existsSync(path) ? readFileSync(path, "utf8") : undefined
  const content = addStopHook(SETTINGS_FILE, current)
  return content === undefined
    ? []
    : [
        {
          action: current === undefined ? "create" : "update",
          file: SETTINGS_FILE,
          content,
          detail: `adds a hook that runs this command on this machine when Claude Code finishes: ${HOOK_COMMAND}`,
        },
      ]
}

function findInstallCommand(root: string, version: string): InstallCommand {
  const { program, args } =
    PACKAGE_MANAGERS.find(({ lockFile }) => existsSync(join(root, lockFile))) ?? NPM
  return { program, args: [...args, `askada@^${version}`] }
}

function findBuildNotes(root: string, setupFile: string): string[] {
  const path = join(root, BUILD_CONFIGURATION)
  return existsSync(path) && !readFileSync(path, "utf8").includes("askada.setup")
    ? [
        `Add "${setupFile}" to exclude in ${BUILD_CONFIGURATION}. Otherwise the build may include it and change the output folders`,
      ]
    : []
}
