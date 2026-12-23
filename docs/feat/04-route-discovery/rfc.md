# RFC 04: Route discovery

## Problem

askada must know every route to notice the one nobody declared, and must point to its file and line.

## Decision

Read NestJS decorators with `ts-morph`, without running the application. This works in seconds, needs no database, and gives exact locations.

Confirm that decorators come from `@nestjs/common`, so another library with a `Get` decorator does not create false routes.

When a path cannot be resolved, return the route as `unresolved`. Missing a route silently would be the worst failure of this part.

## Known limits

`@All`, API versioning, `RouterModule` prefixes and routes inherited from a base controller are not resolved. The first three are reported as warnings when they are seen, and so are `@Head`, `@Options`, `@Search`, `@Sse` and `@RequestMapping`. The README lists all of them.

## Rejected

- **Starting the application and reading its router:** exact, but needs the full environment and loses file locations.
- **Reading an OpenAPI file:** many projects have none, and a forgotten route is often missing there too.
