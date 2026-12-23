# Specification 06: Test command and reports

Covers sections 7, 8 and 9 of the [general spec](../../context/spec.md).

## Behavior

- `askada test` loads the files, discovers routes, runs the engine and prints the report.
- `--route` limits the run to one route. The report states that the run was partial. An unknown route is a usage error.
- `--json` prints only JSON to standard output. Messages for people go to standard error.
- Colors are used only in a terminal, and `NO_COLOR` is respected.
- Several failed probes on one route with the same code become one finding that lists the roles.
- Each JSON finding contains `code`, `route`, `roles`, `expected`, `received`, `location`, `ruleLocation`, `guidance` and `verify`.
- Values from the project are stripped of terminal control characters before printing.

## Text example

```text
✗ Ada says no.

  CROSS_TENANT_ACCESS   GET /invoices/:id

  What happened
    viewer from tenant A read an invoice from tenant B
    Expected: denied    Received: 200 with tenant B data

  Where
    Route   src/invoices/invoices.controller.ts:31
    Rule    askada.rules.yml:12

  How to fix
    Filter the lookup by the tenant of the logged-in user

  Verify
    npx askada test --route "GET /invoices/:id"

12 of 15 routes tested, 1 undeclared, 2 public
```

## Acceptance criteria

- [ ] The sample API in `vulnerable` mode reports F1 to F8 and exits with `1`
- [ ] `fixed` mode with a complete rules file exits with `0`
- [ ] Every status and exit code in the general spec has a test
- [ ] The JSON output is valid when it is piped, and has no color codes
- [ ] A token placed in the setup never appears in either report
- [ ] The word "secure" never appears in a report
