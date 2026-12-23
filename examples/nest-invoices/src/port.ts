const DEFAULT_PORT = 3000
const HIGHEST_PORT = 65535

export function parsePort(value: string | undefined): number {
  if (value === undefined) {
    return DEFAULT_PORT
  }
  if (!/^\d+$/.test(value) || Number(value) > HIGHEST_PORT) {
    throw new Error(`PORT must be a number from 0 to ${HIGHEST_PORT}`)
  }
  return Number(value)
}
