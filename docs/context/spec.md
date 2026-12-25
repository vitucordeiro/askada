# Specification: askada

Implements [rfc.md](rfc.md). The words **must**, **should** and **may** are used in their usual requirement sense.

## 1. Platform

- Node.js 22.18 or later, which runs erasable TypeScript without a build step
- ECMAScript modules, TypeScript in strict mode
- npm package `askada` with one executable, `askada`
- macOS and Linux

## 2. Commands

| Command | Needs the API running | Purpose |
| --- | --- | --- |
| `askada init` | No | Create configuration and agent integration |
| `askada diff` | No | Compare discovered routes with the rules |
| `askada test` | Yes | Run `diff`, then test access |
| `askada ci` | Yes | Run `test` with GitHub output |
| `askada add github` | No | Create the GitHub Actions workflow |
| `askada hook claude-stop` | No | Internal entry point for the Claude Code hook |

`diff`, `test` and `ci` accept `--rules <path>` and `--source <dir>`. `test` and `ci` also accept `--setup <path>`, `--route "<METHOD> <path>"`, `--strict` and `--allow-host <host>`. `diff` and `test` accept `--json`. `ci` also accepts `--base <ref>` and `--mode warn|block`.

## 3. Rules file

`askada.rules.yml`:

```yaml
prefix: ""
roles: [admin, editor, viewer]

routes:
  GET /health:
    allow: public
  GET /invoices/:id:
    allow: [admin, editor, viewer]
    scope: same_tenant
  GET /plans:
    allow: [admin, editor, viewer]
    scope: global
```

| Field | Rule |
| --- | --- |
| `prefix` | Optional global prefix of the application, added to discovered paths |
| `roles` | Required list of unique names |
| `routes` | Required map. Each key is a method, one space and a path |
| `allow` | Required. `public` or a list of declared roles |
| `scope` | `same_tenant` or `global`. Default: `same_tenant` |

Unknown fields, unknown roles and duplicate routes **must** be rejected with the file and line. A role missing from `allow` is denied. Parameter names do not matter when routes are matched: `/invoices/:id` equals `/invoices/:invoiceId`.

## 4. Setup file

`askada.setup.ts` default-exports an object of type `Setup`:

```ts
type Tenant = "A" | "B"
type Actor = { tenant: Tenant; role: string }
type Credentials = { headers: Record<string, string> }
type Fixture = { id: string }

type Resource = {
  create(input: { tenant: Tenant; marker: string }): Promise<Fixture>
  read(input: { tenant: Tenant; id: string }): Promise<unknown | null>
  find?(input: { tenant: Tenant; marker: string }): Promise<Fixture | null>
}

type RouteSetup = {
  resource: string
  params?(fixture: Fixture): Record<string, string>
  body?(input: { marker: string }): unknown
}

type Setup = {
  baseUrl: string
  login(actor: Actor): Promise<Credentials>
  resources: Record<string, Resource>
  routes: Record<string, RouteSetup>
}
```

- `marker` is a unique text that `create` **must** store in a field returned by the API. Finding it in a response proves which record was exposed.
- `read` **must** use an actor who is allowed to see the record, and return `null` when it no longer exists.
- `find` lets askada prove that a create request had an effect.
- `params` defaults to filling a single path parameter with the fixture `id`.

`baseUrl` **must** be a loopback address. Any other host is refused unless it is passed in `--allow-host`.

## 5. Route discovery

- Reads NestJS controllers in the source directory without running the application.
- Supports `@Controller`, `@Get`, `@Post`, `@Put`, `@Patch` and `@Delete` with no argument, a text or a list of texts.
- Returns the method, the normalized path, the file and the line.
- A route it cannot resolve, such as a path built from a variable, **must** be reported as `unresolved` and never dropped.

## 6. Test engine

### 6.1 Order

1. Log in every role of tenant A.
2. Run every **control** probe: an allowed role acts on a record of its own tenant.
3. Run every **role** probe: a role that is not allowed acts on a record of its own tenant.
4. Run every **tenant** probe, for `same_tenant` routes: an allowed role of tenant A acts on a record of tenant B.

Every probe creates the records it needs just before it runs, so an earlier probe cannot change its evidence. Probes run one at a time.

### 6.2 Trusting a denial

A denial counts only when both conditions hold:

- a control probe of the same route succeeded; for a tenant probe, it must be the control of the same role
- the same actor succeeded in at least one control probe of the run

Otherwise a broken login or fixture could look like good protection.

### 6.3 Verdicts

A control probe succeeds with a `2xx` status plus evidence: the marker of its own record for reads, or the expected effect for changes.

For role and tenant probes, use the first line that applies:

| Observation | Verdict |
| --- | --- |
| The marker of the forbidden record is in the response | `VIOLATION` |
| The forbidden record was changed, deleted or created | `VIOLATION` |
| Status `401`, `403` or `404`, and the denial can be trusted | `PASS` |
| Tenant probe on a list: `2xx`, own marker present, no foreign marker | `PASS` |
| Anything else, including `2xx` without evidence, `3xx`, `400`, `422`, `429`, `5xx` and timeouts | `INCONCLUSIVE` |

Effects are checked for every request that is not a `GET`, whatever the status. Redirects are not followed. The time limit per request is 10 seconds.

A tenant probe does not apply to a route without path parameters that is not a `GET`.

### 6.4 Coverage

Every discovered route has exactly one state:

| State | Meaning |
| --- | --- |
| `tested` | Every applicable probe ended in `PASS` or `VIOLATION` |
| `inconclusive` | At least one probe was `INCONCLUSIVE` |
| `not_covered` | No setup, a path parameter without a value, an unsupported path, or an unresolved route |
| `undeclared` | No rule |
| `public` | Declared public, not tested |

A violation is always reported, whatever the state of the route.

## 7. Findings

| Code | Produced by | Who acts |
| --- | --- | --- |
| `CROSS_TENANT_ACCESS` | Tenant probe | Fix the code |
| `ROLE_VIOLATION` | Role probe | Fix the code |
| `UNDECLARED_ROUTE` | Discovery | A person decides the rule |

A rule without a matching route is a `STALE_RULE` warning, not a finding.

Each finding **must** contain what happened, the expected and received results, the route location, the rule location when there is one, how to fix it, and the command that verifies the fix. Guidance text is fixed for each code. A location that is not certain **must not** be shown.

## 8. Reports

The text report starts with findings and ends with the coverage. It says `Ada says no.` when there are findings and `Ada found no violations.` otherwise. It **must not** say that the API is secure.

The JSON report is the only content of standard output:

```json
{
  "schemaVersion": 1,
  "status": "fix_code",
  "onlyRoute": null,
  "summary": {
    "routes": 24,
    "tested": 18,
    "inconclusive": 1,
    "notCovered": 3,
    "undeclared": 0,
    "public": 2
  },
  "findings": [],
  "routes": [],
  "warnings": []
}
```

| Status | Condition, first match wins |
| --- | --- |
| `fix_code` | At least one access violation |
| `needs_human` | At least one undeclared route |
| `incomplete` | At least one inconclusive or not covered route |
| `ok` | None of the above |

For `diff`, only `needs_human`, `incomplete` for unresolved routes, and `ok` are possible, and the summary counts only `routes`, `undeclared` and `unresolved`.

Reports **must not** contain credentials, request headers or response bodies.

## 9. Exit codes

| Code | Meaning |
| --- | --- |
| `0` | `ok`, or `incomplete` without `--strict` |
| `1` | `fix_code` or `needs_human`, or `incomplete` with `--strict` |
| `2` | Invalid usage or configuration, or the API is unreachable |

In `warn` mode, `askada ci` returns `0` for every completed report. The hook has [its own exit codes](../feat/08-init-and-agent/spec.md#hook).

## 10. Quality

- Everything in the repository is in English, except quoted third-party text.
- Source code, tests and generated files contain no comments. Names and documents carry the explanation. License texts and required directives, such as a shebang, are allowed.
- Every behavior in this document has an automated test.
- No network access except to the configured API, and through the package manager that `init` runs after confirmation. No telemetry.
