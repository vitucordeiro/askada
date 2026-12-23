import { BadRequestException } from "@nestjs/common"

type Fields = Record<string, unknown>

export function readFields(body: unknown): Fields {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new BadRequestException("The body must be an object")
  }
  return body as Fields
}

export function readText(fields: Fields, name: string): string {
  const value = fields[name]
  if (typeof value !== "string" || value.trim() === "") {
    throw new BadRequestException(`${name} must be a text`)
  }
  return value
}

export function readAmount(fields: Fields, name: string): number {
  const value = fields[name]
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new BadRequestException(`${name} must be a positive number or zero`)
  }
  return value
}
