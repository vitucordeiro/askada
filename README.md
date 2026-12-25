# askada

**Ask Ada who can access what.**

Access control tests for multi-tenant APIs. You declare who may do what, Ada calls your API as each role and tenant, and tells you when the answer is wrong.

> [!NOTE]
> Version 0.1.0 works with NestJS and is not published to npm yet. [Install it from this repository](#install).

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

## Install

You need Node.js 22.18 or later, on macOS or Linux. Create the package:

```bash
git clone https://github.com/vitucordeiro/askada.git
cd askada
npm ci
npm run build
npm pack
```

Then install the file in your NestJS project:

```bash
npm install --save-dev /path/to/askada-0.1.0.tgz
```

## Use

**1. Create the files.** askada shows every change and asks before it writes anything:

```bash
npx askada init
```

**2. Declare the rules** in `askada.rules.yml`. A role that is not in the list is denied:

```yaml
roles: [admin, editor, viewer]

routes:
  GET /health:
    allow: public
  GET /invoices/:id:
    allow: [admin, editor, viewer]
  DELETE /invoices/:id:
    allow: [admin]
```

A record belongs to one tenant, unless the rule has `scope: global`. See which routes still need a rule:

```bash
npx askada diff
```

**3. Complete `askada.setup.ts`.** It tells askada how to log in and how to create records. The [setup of the sample API](examples/nest-invoices/askada.setup.ts) is a complete example.

**4. Start your API and run the test:**

```bash
npx askada test
```

This is one of the findings in the sample API with planted flaws:

```text
✗ Ada says no.

  CROSS_TENANT_ACCESS   GET /invoices/:id

  What happened
    admin, editor and viewer from tenant A read a record from tenant B
    Expected: denied    Received: 200 with tenant B data

  Where
    Route   src/invoices/invoices.controller.ts:21
    Rule    askada.rules.yml:11

  How to fix
    Filter the lookup by the tenant of the logged-in user

  Verify
    npx askada test --route "GET /invoices/:id"

  (other findings)

12 of 15 routes tested, 1 undeclared, 2 public
```

| Command | Purpose |
| --- | --- |
| `askada init` | Create the configuration and the Claude Code integration |
| `askada diff` | List routes that have no rule, without calling the API |
| `askada test` | Test access with the API running |
| `askada ci` | Run the test on a pull request, with annotations and a summary |
| `askada add github` | Create a GitHub Actions workflow |

`diff` and `test` accept `--json`. Every command explains its options with `--help`.

| Exit code | Meaning |
| --- | --- |
| `0` | No findings. With `--strict`, every route was also proved |
| `1` | There are findings |
| `2` | The configuration is wrong, or the API is not running |

## Working with AI agents

`askada init` adds a skill and a hook for Claude Code. The agent runs the checks, reads the JSON report and fixes the code. When it is about to finish with an undeclared route, the hook sends it back once.

The agent may propose a rule, but a person approves it in the pull request. An agent that can rewrite the rules can approve its own mistakes.

## Pull requests

```bash
npx askada add github --start "npm start"
```

The workflow starts your API and runs `askada ci`. It needs askada in `package.json`, installed from a place that GitHub can reach, so it depends on the npm release.

At first it only warns. To block a merge, change `warn` to `block`, make the check required, and add code owners for the askada files. The summary lists every rule that changed, with the earlier and the new access.

## Measured results

`npm run benchmark` compares the reports with the [answer key](examples/nest-invoices/answer-key.json) of the sample API:

| Sample API, 15 routes | Planted flaws | Found | Missed | False alarms | No conclusion |
| --- | --- | --- | --- | --- | --- |
| `vulnerable` mode | 8 | 8 | 0 | 0 | 0 |
| `fixed` mode | 1 | 1 | 0 | 0 | 0 |

The flaw in `fixed` mode is a route without a rule, which is also one of the 8.

This is a small sample. One author wrote the API, the flaws and the tool, so these counts are not an accuracy rate. askada was not tested yet on an API written by someone else.

## What it does not do

- It does not detect access problems between users of the same tenant and role.
- It does not evaluate rules that depend on state, such as "editable only while in draft".
- It cannot tell that a rule is wrong. It only checks that the API follows it.
- It does not test routes declared as `public`.
- It does not cover the rest of the OWASP Top 10.
- It does not replace a penetration test or prove that an API is secure.

It supports only NestJS controllers with REST routes. It does not resolve:

- `@All`, `@Head`, `@Options`, `@Search`, `@Sse`, `@RequestMapping`, API versioning and `RouterModule` prefixes. It shows a warning when it sees them.
- Routes inherited from a base controller. **It gives no warning for these.**

Reports always list the discovered routes that were not proved.

## Safe use

Run askada only against systems you own or are authorized to test. Tests create, change and delete data, so use a disposable environment with fake data, never production.

## Documentation

The design, the specifications and the calendar are in [docs](docs/README.md). Changes are in the [changelog](CHANGELOG.md).

## License

[MIT](LICENSE)
