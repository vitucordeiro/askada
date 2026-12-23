import "reflect-metadata"
import { fileURLToPath } from "node:url"
import { NestFactory } from "@nestjs/core"
import { expect, onTestFinished, test } from "vitest"
import { discoverRoutes } from "../../../src/discovery/discover-routes.ts"
import { PathVariationsModule } from "./support/path-variations.ts"

const projectRoot = fileURLToPath(new URL("..", import.meta.url))

test("the 15 routes of the sample API are found with their file and line", () => {
  const { routes, unresolved, warnings } = discoverRoutes({
    sourceDir: `${projectRoot}/src`,
    prefix: "",
    projectRoot,
  })
  const customers = "src/customers/customers.controller.ts"
  const invoices = "src/invoices/invoices.controller.ts"

  expect(unresolved).toEqual([])
  expect(warnings).toEqual([])
  expect(
    routes.map(({ method, path, location }) => [
      `${method} ${path}`,
      `${location.file}:${location.line}`,
    ]),
  ).toEqual([
    ["POST /auth/login", "src/auth/auth.controller.ts:14"],
    ["GET /customers", `${customers}:15`],
    ["POST /customers", `${customers}:27`],
    ["DELETE /customers/:id", `${customers}:43`],
    ["GET /customers/:id", `${customers}:21`],
    ["PATCH /customers/:id", `${customers}:33`],
    ["GET /health", "src/health/health.controller.ts:6"],
    ["GET /invoices", `${invoices}:15`],
    ["POST /invoices", `${invoices}:33`],
    ["DELETE /invoices/:id", `${invoices}:61`],
    ["GET /invoices/:id", `${invoices}:21`],
    ["PATCH /invoices/:id", `${invoices}:44`],
    ["POST /invoices/:id/pay", `${invoices}:54`],
    ["GET /invoices/:id/summary", `${invoices}:27`],
    ["GET /reports/export", "src/reports/reports.controller.ts:14"],
  ])
})

test("discovered paths are the paths that NestJS serves", async () => {
  const app = await NestFactory.create(PathVariationsModule, { logger: false })
  onTestFinished(() => app.close())
  app.setGlobalPrefix("api/")
  await app.listen(0, "127.0.0.1")
  const url = await app.getUrl()
  const { routes } = discoverRoutes({
    sourceDir: `${projectRoot}/test/support`,
    prefix: "api/",
    projectRoot,
  })

  expect(routes.map(({ path }) => path)).toEqual([
    "/api",
    "/api/first/deep/er",
    "/api/first/named",
    "/api/leading",
    "/api/second/deep/er",
    "/api/second/named",
    "/api/slashes",
    "/api/slashes",
    "/api/slashes/nested/:id",
  ])
  for (const { path } of routes) {
    expect((await fetch(`${url}${path}`)).status, path).toBe(200)
  }
  expect((await fetch(`${url}/leading`)).status).toBe(404)
})
