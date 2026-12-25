# Specification 06: Test command and reports

Covers sections 7, 8 and 9 of the [general spec](../../context/spec.md).

## Behavior

- `askada test` loads the files, discovers routes, runs the engine and prints the report.
- `--route` limits the run to one route. The report states that the run was partial: the text says it, and `onlyRoute` in the JSON holds the route, or `null` in a complete run. An unknown route is a usage error.
- `--json` prints only JSON to standard output. Messages for people, including what the setup file prints, go to standard error.
- Colors are used only in a terminal, and `NO_COLOR` is respected.
- Several failed probes on one route with the same code become one finding that lists the roles.
- Each JSON finding contains `code`, `route`, `roles`, `happened`, `expected`, `received`, `location`, `ruleLocation`, `guidance` and `verify`. `ruleLocation` is `null` for an undeclared route.
- `verify` repeats the file and host options of the run, and quotes every value so that a route cannot run shell code.
- Routes that were not proved are listed with their state, reason and location.
- Values from the project are stripped of terminal control characters before printing.

## Text example

```text
✗ Ada says no.

  CROSS_TENANT_ACCESS   GET /invoices/:id

  What happened
    viewer from tenant A read a record from tenant B
    Expected: denied    Received: 200 with tenant B data

  Where
    Route   src/invoices/invoices.controller.ts:31
    Rule    askada.rules.yml:12

  How to fix
    Filter the lookup by the tenant of the logged-in user

  Verify
    npx askada test --route "GET /invoices/:id"

  Not proved
    GET /health   public: the rule declares this route as public   src/health/health.controller.ts:6

12 of 15 routes tested, 1 undeclared, 2 public
```

## Acceptance criteria

- [x] The sample API in `vulnerable` mode reports F1 to F8 and exits with `1`
- [x] `fixed` mode with a complete rules file exits with `0`
- [x] Every status and exit code in the general spec has a test
- [x] The JSON output is valid when it is piped, and has no color codes
- [x] A token placed in the setup never appears in either report
- [x] The word "secure" never appears in a report
