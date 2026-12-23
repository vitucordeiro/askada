export type SampleMode = "vulnerable" | "fixed"

export const SAMPLE_MODE = Symbol("SAMPLE_MODE")

export function parseMode(value: string | undefined): SampleMode {
  if (value === "vulnerable" || value === "fixed") {
    return value
  }
  throw new Error("SAMPLE_MODE must be 'vulnerable' or 'fixed'")
}
