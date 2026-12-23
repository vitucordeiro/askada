import { globSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { ts } from "ts-morph"

const SOURCE_FILES = "{src,test,examples}/**/*.{ts,mts,cts,tsx,js,mjs,cjs,jsx}"
const IGNORED_FOLDERS = ["**/node_modules/**", "**/dist/**"]

export function findCommentsInRepository(root: string): string[] {
  return globSync(SOURCE_FILES, { cwd: root, exclude: IGNORED_FOLDERS })
    .sort()
    .flatMap((path) =>
      findCommentLines(path, readFileSync(join(root, path), "utf8")).map(
        (line) => `${path}:${line}`,
      ),
    )
}

export function findCommentLines(path: string, content: string): number[] {
  const source = ts.createSourceFile(path, content, ts.ScriptTarget.Latest)
  const lines = new Set<number>()

  function visit(node: ts.Node): void {
    const triviaStart = Math.max(node.pos, ts.getShebang(content)?.length ?? 0)
    const trivia = content.slice(triviaStart, node.getStart(source))
    const offset = trivia.search(/\S/)

    if (offset >= 0) {
      lines.add(source.getLineAndCharacterOfPosition(triviaStart + offset).line + 1)
    }
    for (const child of node.getChildren(source)) {
      if (!ts.isJSDoc(child)) {
        visit(child)
      }
    }
  }

  visit(source)
  return [...lines].sort((first, second) => first - second)
}
