# Specification 07: Diff command

## Behavior

- Reports each route without a rule as `UNDECLARED_ROUTE`, with its location.
- Reports each rule without a route as a `STALE_RULE` warning, with its line in the rules file.
- Lists unresolved routes with their location.
- A route that is unresolved is not also reported as undeclared.
- The guidance shows where the rule belongs and an empty entry to complete. It does not suggest which roles to allow.
- `--strict` turns unresolved routes into exit code `1`.
- Finishes in less than 3 seconds on the sample API.

## Acceptance criteria

- [ ] The sample API reports exactly one undeclared route, `GET /reports/export`
- [ ] Removing a controller method produces one stale rule warning and exit code `0`
- [ ] Works while the API is stopped and without a setup file
- [ ] `diff` and `test` list the same undeclared routes
