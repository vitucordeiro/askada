# askada

**Ask Ada who can access what.**

Access control tests for multi-tenant APIs. You declare who may do what, Ada calls your API as each role and tenant, and tells you when the answer is wrong.

> [!IMPORTANT]
> **Status: design stage.** Nothing is published to npm yet. The commands and output below describe the planned first release.

## Why

Broken access control is ranked first in the [OWASP Top 10](https://owasp.org/Top10/). Generic scanners struggle with it because they do not know who *should* have access.

Code written by AI agents makes this easier to miss: a new route can work perfectly and still forget to check who is asking. askada turns your access rules into tests that run on every change.

## What it detects

| Finding | Meaning |
| --- | --- |
| `CROSS_TENANT_ACCESS` | A user from one tenant can read, list, change or delete data from another tenant |
| `ROLE_VIOLATION` | A role can perform an action it is not allowed to perform |
| `UNDECLARED_ROUTE` | A route exists in the API but has no access rule |

## How it works

```mermaid
flowchart LR
  A[Discover routes] --> B[Compare with rules]
  B --> C[Call the API as each role and tenant]
  C --> D[Report violations]
```

1. **Allowed access is tested first.** If a permitted user cannot reach a resource, the result is `INCONCLUSIVE`, not a pass.
2. **Effects are checked, not only status codes.** A `200` alone does not prove a leak, and a `403` alone does not prove that nothing changed.
3. **Verdicts are deterministic.** No AI model decides whether a test passes.

## Planned usage

Set up a repository:

```bash
npx askada init
```

Declare the rules in `askada.rules.yml`. Anything not allowed is denied:

```yaml
roles: [admin, editor, viewer]

routes:
  GET /invoices/:id:
    allow: [admin, editor, viewer]
    scope: same_tenant
  DELETE /invoices/:id:
    allow: [admin]
    scope: same_tenant
```

Tell Ada how to create test users and data in `askada.setup.ts`, then run:

```bash
npx askada test
```

```text
✗ Ada says no.

  CROSS_TENANT_ACCESS   GET /invoices/:id

  What happened
    viewer from tenant A read an invoice from tenant B
    Expected: denied    Received: 200 with tenant B data

  Where
    Route   src/invoices/invoices.controller.ts:31
    Rule    askada.rules.yml:4

  How to fix
    Filter the lookup by the tenant of the logged-in user

  Verify
    npx askada test --route "GET /invoices/:id"
```

| Command | Purpose |
| --- | --- |
| `askada init` | Create the configuration and the AI agent integration |
| `askada test` | Test access with the API running |
| `askada diff` | List routes that have no rule |
| `askada ci` | Run the checks on a pull request |
| `askada add github` | Add the optional GitHub Actions workflow |

## Working with AI agents

`askada init` will add a skill and a hook to the repository, starting with Claude Code. The agent runs the checks, reads the JSON report and fixes the code.

The agent may propose a rule, but a person approves it in the pull request. An agent that can rewrite the rules can approve its own mistakes.

## What it does not do

- It does not detect access problems between users of the same tenant and role.
- It does not evaluate rules that depend on state, such as "editable only while in draft".
- It cannot tell that a rule is wrong. It only checks that the API follows it.
- It does not cover the rest of the OWASP Top 10.
- It does not replace a penetration test or prove that an API is secure.

Reports always list the routes that were not tested.

## Safe use

Run askada only against systems you own or are authorized to test. Tests create, change and delete data, so use a disposable environment with fake data, never production.

## Roadmap

- [x] [Sample API](examples/nest-invoices/README.md) with planted access control flaws
- [ ] `test` for cross-tenant and role violations
- [ ] `init` with rules and setup files
- [ ] `diff` for undeclared routes
- [ ] Claude Code skill and hook
- [ ] `ci` and the GitHub Actions workflow

The first release will support NestJS. The design, specifications and calendar are in [docs](docs/README.md).

## License

[MIT](LICENSE)
