#!/usr/bin/env node
import { CommanderError } from "commander"
import { createProgram } from "./program.ts"

const USAGE_ERROR = 2

try {
  await createProgram().exitOverride().parseAsync()
} catch (error) {
  if (!(error instanceof CommanderError)) {
    throw error
  }
  process.exitCode = error.exitCode === 0 ? 0 : USAGE_ERROR
}
