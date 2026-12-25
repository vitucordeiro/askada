import { stripVTControlCharacters } from "node:util"

export function cleanText(text: string): string {
  return stripVTControlCharacters(text)
    .replace(/[\t\n\r]+/g, " ")
    .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, "")
}

export function cleanValues<T>(value: T): T {
  return mapTexts(value) as T
}

function mapTexts(value: unknown): unknown {
  if (typeof value === "string") {
    return cleanText(value)
  }
  if (Array.isArray(value)) {
    return value.map(mapTexts)
  }
  return typeof value === "object" && value !== null
    ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, mapTexts(item)]))
    : value
}
