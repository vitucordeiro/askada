import { expect, test } from "vitest"
import manifest from "../package.json" with { type: "json" }
import { version } from "../src/version.ts"

test("version matches the package manifest", () => {
  expect(version).toBe(manifest.version)
})
