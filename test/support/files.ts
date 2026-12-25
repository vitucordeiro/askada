import {
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { onTestFinished } from "vitest"

export function createFolder(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "askada-"))
  onTestFinished(() => rmSync(root, { recursive: true }))
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, name)), { recursive: true })
    writeFileSync(join(root, name), content)
  }
  return root
}

export function readFolder(root: string): Record<string, string> {
  const files = globSync("{*,.claude/**/*,.github/**/*}", { cwd: root })
    .filter((name) => statSync(join(root, name)).isFile())
    .sort()
  return Object.fromEntries(files.map((name) => [name, readFileSync(join(root, name), "utf8")]))
}
