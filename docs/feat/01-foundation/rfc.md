# RFC 01: Foundation

## Problem

Every later task needs the same base: a package that builds, one command that proves the work is correct, and CI that repeats it.

## Decision

One npm package at the repository root, with `examples/*` as npm workspaces.

- **TypeScript** compiled with `tsc`. A bundler adds nothing to a Node.js tool of this size.
- **Vitest** for tests and **Biome** for linting and formatting.
- **commander** for the command line.
- **`npm run verify`** runs lint, type check, build and tests. Developers, agents and CI use this single entry point.

A small test rejects comments in source files, because no formatter enforces that rule.

## Rejected

- **Several packages:** no second consumer exists yet.
- **pnpm:** npm is already available to every contributor and is enough here.
