# Specification 04: Route discovery

Covers section 5 of the [general spec](../../context/spec.md).

## Behavior

`discoverRoutes({ sourceDir, prefix })` returns `routes`, `unresolved` and `warnings`.

- The location is the line of the method decorator, relative to the project root.
- A list of paths on a controller or method produces every combination.
- `@Controller({ path: "x" })` is supported.
- Text constants declared in the same file are resolved. Any other expression is `unresolved`.
- Aliased imports, such as `Get as HttpGet`, are supported.
- Test files, declaration files, `node_modules` and `dist` are ignored.
- Results are sorted by path, then method, so output is stable.
- `@All`, versioning and `RouterModule` produce a warning with their location. So do the other route decorators outside the general spec: `@Head`, `@Options`, `@Search`, `@Sse` and `@RequestMapping`.

## Acceptance criteria

- [x] All 15 routes of the sample API are found with the correct file and line
- [x] A path built from an imported variable is `unresolved`, with its location
- [x] A `Get` decorator from another package is ignored
- [x] An empty path and nested slashes produce the same path that NestJS serves
- [x] A source directory without controllers is a configuration error, not an empty success
