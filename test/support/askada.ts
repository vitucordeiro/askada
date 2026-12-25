import { spawn } from "node:child_process"
import { once } from "node:events"
import { text } from "node:stream/consumers"
import { fileURLToPath } from "node:url"
import manifest from "../../package.json" with { type: "json" }

const executable = fileURLToPath(new URL(`../../${manifest.bin.askada}`, import.meta.url))

type RunOptions = { cwd: string; env?: NodeJS.ProcessEnv; input?: string }

export async function runAskada(args: string[], options: RunOptions) {
  const child = spawn(process.execPath, [executable, ...args], {
    cwd: options.cwd,
    env: { ...process.env, ...options.env },
    stdio: ["pipe", "pipe", "pipe"],
  })
  child.stdin.on("error", () => {})
  child.stdin.end(options.input)
  const [stdout, stderr, [status]] = await Promise.all([
    text(child.stdout),
    text(child.stderr),
    once(child, "close"),
  ])
  return { stdout, stderr, status: status as number }
}
