import {
  type Document,
  isAlias,
  isMap,
  isNode,
  isScalar,
  isSeq,
  LineCounter,
  type Pair,
  parseDocument,
  visit,
} from "yaml"
import { ConfigurationError, type LocatedProblem } from "../configuration-error.ts"

export type YamlEntry = { key: string; value: unknown; line: number; lineOf: LineOf }
type LineOf = (path: PropertyKey[]) => number

export type YamlSource = {
  content: unknown
  lineOf: LineOf
  entries(field: string): YamlEntry[]
  repeatedKeys: LocatedProblem[]
}

export function parseYaml(file: string, text: string): YamlSource {
  const lines = new LineCounter()
  const document = parseDocument(text, { lineCounter: lines, prettyErrors: false })
  const lineAt = (offset: number) => lines.linePos(offset).line

  const [repeated, invalid] = partition(document.errors, ({ code }) => code === "DUPLICATE_KEY")
  const problems = [
    ...invalid.map(({ message, pos }) => ({ message, line: lineAt(pos[0]) })),
    ...findUnresolvedAliases(document, lineAt),
  ]
  if (problems.length > 0) {
    throw new ConfigurationError(file, problems)
  }

  const lineFrom = (node: unknown, start: number) => (path: PropertyKey[]) =>
    lineAt(findOffset(node, path, start))

  return {
    content: document.toJS({ maxAliasCount: -1 }),
    lineOf: lineFrom(document.contents, offsetOf(document.contents)),
    entries: (field) => {
      const node = document.get(field)
      const map = isAlias(node) ? node.resolve(document) : node
      return isMap(map)
        ? map.items.map((pair) => ({
            key: keyOf(pair),
            value: isNode(pair.value) ? pair.value.toJS(document, { maxAliasCount: -1 }) : null,
            line: lineAt(offsetOf(pair.key)),
            lineOf: lineFrom(pair.value, offsetOf(pair.key)),
          }))
        : []
    },
    repeatedKeys: repeated.map(({ pos }) => ({
      message: "this field or route is declared twice",
      line: lineAt(pos[0]),
    })),
  }
}

function findUnresolvedAliases(
  document: Document,
  lineAt: (offset: number) => number,
): LocatedProblem[] {
  const problems: LocatedProblem[] = []
  visit(document, {
    Alias: (_, alias) => {
      if (alias.resolve(document) === undefined) {
        problems.push({ message: `unknown alias "${alias.source}"`, line: lineAt(offsetOf(alias)) })
      }
    },
  })
  return problems
}

function findOffset(node: unknown, path: PropertyKey[], start: number): number {
  const [segment, ...rest] = path
  if (segment === undefined) {
    return start
  }
  if (isMap(node)) {
    const pair = node.items.findLast((item) => keyOf(item) === segment)
    return pair === undefined ? start : findOffset(pair.value, rest, offsetOf(pair.key))
  }
  if (isSeq(node)) {
    const item = node.items[Number(segment)]
    return item === undefined ? start : findOffset(item, rest, offsetOf(item))
  }
  return start
}

function keyOf(pair: Pair): string {
  return String(isScalar(pair.key) ? pair.key.value : pair.key)
}

function offsetOf(node: unknown): number {
  return isNode(node) ? (node.range?.[0] ?? 0) : 0
}

function partition<T>(items: T[], matches: (item: T) => boolean): [T[], T[]] {
  return [items.filter(matches), items.filter((item) => !matches(item))]
}
