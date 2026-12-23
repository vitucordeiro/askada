import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { expect, onTestFinished, test } from "vitest"
import { findCommentLines, findCommentsInRepository } from "./support/comments.ts"

const repository = fileURLToPath(new URL("..", import.meta.url))

test("source files contain no comments", () => {
  expect(findCommentsInRepository(repository)).toEqual([])
})

test.each([
  { name: "a line comment", content: "const a = 1\n// note\nconst b = 2", lines: [2] },
  { name: "a trailing comment", content: "const a = 1 // note\n", lines: [1] },
  { name: "a block comment", content: "call(/* note */ 1)", lines: [1] },
  { name: "a documentation comment", content: "\n/** note */\nfunction a() {}", lines: [2] },
  { name: "a comment in an empty block", content: "function a() {\n  // note\n}", lines: [2] },
  { name: "a comment at the end of the file", content: "const a = 1\n\n// note", lines: [3] },
  {
    name: "a comment inside a template expression",
    content: `const a = \`\${/* note */ 1}\``,
    lines: [1],
  },
  {
    name: "a comment after a shebang",
    content: "#!/usr/bin/env node\n// note\nrun()",
    lines: [2],
  },
])("finds $name", ({ content, lines }) => {
  expect(findCommentLines("sample.ts", content)).toEqual(lines)
})

test.each([
  { name: "an address in a text", content: 'const a = "https://example.com"' },
  { name: "a comment marker in a template", content: `const a = \`// \${1} /* text */\`` },
  { name: "a regular expression", content: "const a = /\\/\\/[/*]/" },
  { name: "a shebang", content: "#!/usr/bin/env node\nrun()" },
])("accepts $name", ({ content }) => {
  expect(findCommentLines("sample.ts", content)).toEqual([])
})

test("covers src, test and examples, without installed or built files", () => {
  const root = mkdtempSync(join(tmpdir(), "askada-comments-"))
  onTestFinished(() => rmSync(root, { recursive: true }))
  const files = [
    "src/a.ts",
    "test/deep/b.ts",
    "examples/api/src/c.ts",
    "examples/api/node_modules/library/d.js",
    "examples/api/dist/e.js",
  ]
  for (const file of files) {
    mkdirSync(dirname(join(root, file)), { recursive: true })
    writeFileSync(join(root, file), "// note\n")
  }

  expect(findCommentsInRepository(root)).toEqual([
    "examples/api/src/c.ts:1",
    "src/a.ts:1",
    "test/deep/b.ts:1",
  ])
})
