import { expect, test } from "vitest"
import { findBaseUrlProblem } from "../src/setup/base-url.ts"

test.each([
  "http://localhost:3000",
  "https://localhost",
  "http://LOCALHOST:3000",
  "http://127.0.0.1:3000/api",
  "http://[::1]:3000",
])("the loopback address %s is accepted", (baseUrl) => {
  expect(findBaseUrlProblem(baseUrl, [])).toBeUndefined()
})

test.each([
  "http://localhost.example.com",
  "http://127.0.0.1.example.com",
  "http://localhost@example.com",
  "http://example.com/localhost",
  "http://example.com#localhost",
  "http://localhost.",
  "http://127.0.0.2",
  "http://0.0.0.0",
  "http://[::]",
  "http://192.168.0.1",
])("the address %s is refused", (baseUrl) => {
  expect(findBaseUrlProblem(baseUrl, [])).toContain("is not this machine")
})

test.each(["", "localhost", "/api", "http://"])("%j is not an address", (baseUrl) => {
  expect(findBaseUrlProblem(baseUrl, [])).toContain("expected an address, such as")
})

test.each(["ftp://localhost", "file:///etc/hosts", "localhost:3000"])(
  "the protocol of %s is refused",
  (baseUrl) => {
    expect(findBaseUrlProblem(baseUrl, [])).toContain("starts with http:// or https://")
  },
)

test.each(["https://staging.example.com:8443", "http://localhost"])(
  "%s is accepted when staging is allowed",
  (baseUrl) => {
    expect(findBaseUrlProblem(baseUrl, ["Staging.example.com"])).toBeUndefined()
  },
)

test.each(["example.com", "a.staging.example.com", "staging.example.com.evil.example"])(
  "%s is refused when only staging is allowed",
  (host) => {
    expect(findBaseUrlProblem(`https://${host}`, ["staging.example.com"])).toContain(
      `--allow-host ${host}`,
    )
  },
)
