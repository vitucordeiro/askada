import { join } from "node:path"
import { expect, test } from "vitest"
import { discoverRoutes } from "../src/discovery/discover-routes.ts"
import { createFolder } from "./support/files.ts"

const NEST = 'import { All, Controller, Get, Patch, Post, Version } from "@nestjs/common"'

function discover(files: Record<string, string>, prefix = "") {
  const projectRoot = createFolder(files)
  return discoverRoutes({ sourceDir: join(projectRoot, "src"), prefix, projectRoot })
}

function discoverSource(source: string, prefix = "") {
  return discover({ "src/a.controller.ts": `${NEST}\n${source}` }, prefix)
}

function pathsOf(source: string, prefix = "") {
  const { routes, unresolved } = discoverSource(source, prefix)
  expect(unresolved).toEqual([])
  return routes.map(({ method, path }) => `${method} ${path}`)
}

test("a route has its method, path, key and the line of its decorator", () => {
  const source = '@Controller("a")\nclass A {\n  @Other()\n  @Get(":id")\n  get() {}\n}'

  expect(discoverSource(source)).toEqual({
    routes: [
      {
        method: "GET",
        path: "/a/:id",
        key: "GET /a/:",
        location: { file: "src/a.controller.ts", line: 5 },
      },
    ],
    unresolved: [],
    warnings: [],
  })
})

test("every supported method is found", () => {
  const files = {
    "src/a.ts": `import { Controller, Delete, Get, Patch, Post, Put } from "@nestjs/common"
@Controller()
class A {
  @Get() a() {}
  @Post() b() {}
  @Put() c() {}
  @Patch() d() {}
  @Delete() e() {}
}`,
  }

  expect(discover(files).routes.map(({ method }) => method)).toEqual([
    "DELETE",
    "GET",
    "PATCH",
    "POST",
    "PUT",
  ])
})

test.each([
  { name: "no arguments", controller: "", method: "", expected: ["GET /"] },
  { name: "empty texts", controller: '""', method: '""', expected: ["GET /"] },
  { name: "an empty list", controller: "[]", method: "[]", expected: ["GET /"] },
  { name: "extra slashes", controller: '"/a/"', method: '"/b/"', expected: ["GET /a/b"] },
  {
    name: "lists",
    controller: '["a", "b"]',
    method: '["c", "d"]',
    expected: ["GET /a/c", "GET /a/d", "GET /b/c", "GET /b/d"],
  },
  { name: "an object", controller: '{ path: "a" }', method: "", expected: ["GET /a"] },
  { name: "a quoted field", controller: '{ "path": "a" }', method: "", expected: ["GET /a"] },
  {
    name: "an object without a path",
    controller: '{ host: "a" }',
    method: "",
    expected: ["GET /"],
  },
  {
    name: "a list in an object",
    controller: '{ path: ["a", "b"] }',
    method: "",
    expected: ["GET /a", "GET /b"],
  },
  { name: "a template without values", controller: "`a`", method: "", expected: ["GET /a"] },
])("$name in the decorators gives the right paths", ({ controller, method, expected }) => {
  expect(pathsOf(`@Controller(${controller})\nclass A {\n  @Get(${method}) get() {}\n}`)).toEqual(
    expected,
  )
})

test("text constants of the same file are resolved", () => {
  const source = `const path = "a"
const LIST = "list" as const
@Controller({ path })
class A {
  @Get(LIST) get() {}
}`

  expect(pathsOf(source)).toEqual(["GET /a/list"])
})

test("the prefix is added to every path", () => {
  const source = '@Controller("a")\nclass A {\n  @Get() get() {}\n}'

  expect(pathsOf(source, "/api/v1")).toEqual(["GET /api/v1/a"])
})

test("aliased and namespace imports are supported", () => {
  const files = {
    "src/a.ts": `import { Controller as Api, Get as HttpGet } from "@nestjs/common"
@Api("a")
class A {
  @HttpGet() get() {}
}`,
    "src/b.ts": `import * as nest from "@nestjs/common"
@nest.Controller("b")
class B {
  @nest.Get() get() {}
}`,
  }

  expect(discover(files).routes.map(({ path }) => path)).toEqual(["/a", "/b"])
})

test("decorators from other packages are ignored", () => {
  const files = {
    "src/a.ts": `import { Controller, Post } from "@nestjs/common"
import { Get } from "other"
@Controller("a")
class A {
  @Get() get() {}
  @Post() post() {}
}`,
    "src/b.ts": `import { Get } from "@nestjs/common"
import { Controller } from "other"
@Controller("b")
class B {
  @Get() get() {}
}`,
  }

  expect(discover(files).routes.map(({ method, path }) => `${method} ${path}`)).toEqual(["POST /a"])
})

test("an imported path is unresolved and keeps its location", () => {
  const source = `import { PATHS } from "./paths.ts"
@Controller("a")
class A {
  @Get(PATHS.list) list() {}
  @Get("b") get() {}
}`
  const { routes, unresolved } = discoverSource(source)

  expect(routes.map(({ path }) => path)).toEqual(["/a/b"])
  expect(unresolved).toEqual([
    {
      method: "GET",
      expression: '"a" PATHS.list',
      location: { file: "src/a.controller.ts", line: 5 },
    },
  ])
})

test.each([
  { name: "an imported controller path", controller: "PATH", method: "" },
  { name: "a template with values", controller: "", method: "`a/$" + "{PATH}`" },
  { name: "a concatenation", controller: '"a" + PATH', method: "" },
  { name: "a list with an unknown item", controller: "", method: '["a", PATH]' },
  { name: "a spread option", controller: '{ path: "a", ...PATH }', method: "" },
  { name: "a computed option", controller: "{ [PATH]: 1 }", method: "" },
  { name: "a variable that can change", controller: "changing", method: "" },
])("$name is unresolved", ({ controller, method }) => {
  const source = `import { PATH } from "./paths.ts"
let changing = "a"
@Controller(${controller})
class A {
  @Get(${method}) get() {}
}`
  const { routes, unresolved } = discoverSource(source)

  expect(routes).toEqual([])
  expect(unresolved).toHaveLength(1)
})

test("only source files of the application are read", () => {
  const controller = (path: string) =>
    `${NEST}\n@Controller("${path}")\nclass A {\n  @Get() a() {}\n}`
  const files = Object.fromEntries(
    [
      "src/a.ts",
      "src/deep/er/b.mts",
      "src/a.spec.ts",
      "src/a.test.ts",
      "src/a.e2e-spec.ts",
      "src/a.d.ts",
      "src/node_modules/x/a.ts",
      "src/dist/a.ts",
      "other/a.ts",
    ].map((file) => [file, controller(file)]),
  )

  expect(discover(files).routes.map(({ location }) => location.file)).toEqual([
    "src/a.ts",
    "src/deep/er/b.mts",
  ])
})

test("routes are sorted by path, then by method", () => {
  const source = `@Controller()
class A {
  @Post("b") a() {}
  @Get("b") b() {}
  @Patch("a") c() {}
}`

  expect(pathsOf(source)).toEqual(["PATCH /a", "GET /b", "POST /b"])
})

test("routing that cannot be read is a warning with its location", () => {
  const files = {
    "src/a.ts": `${NEST}
@Controller({ path: "a", version: "1" })
class A {
  @All("x")
  all() {}
  @Version("2")
  @Get()
  get() {}
}`,
    "src/main.ts": `import { RouterModule } from "@nestjs/core"
app.enableVersioning()
RouterModule.register([])`,
  }

  expect(
    discover(files).warnings.map(({ message, location }) => [
      `${location.file}:${location.line}`,
      message,
    ]),
  ).toEqual([
    ["src/a.ts:2", expect.stringContaining("versioning")],
    ["src/a.ts:4", "@All routes are not supported and are not tested"],
    ["src/a.ts:6", expect.stringContaining("versioning")],
    ["src/main.ts:2", expect.stringContaining("versioning")],
    ["src/main.ts:3", expect.stringContaining("RouterModule")],
  ])
})

test.each(["Head", "Options", "RequestMapping", "Search", "Sse"])(
  "@%s is a warning and never dropped silently",
  (name) => {
    const source = `import { Controller, ${name} } from "@nestjs/common"
@Controller()
class A {
  @${name}("a") a() {}
}`

    expect(discover({ "src/a.ts": source }).warnings).toHaveLength(1)
  },
)

test("a source directory without controllers is a configuration error", () => {
  expect(() => discover({ "src/a.ts": "export class A {}" })).toThrow("no NestJS controllers found")
})

test("a missing source directory is a configuration error", () => {
  expect(() => discover({ "other/a.ts": "" })).toThrow("directory not found")
})
