# Specification 07: Diff command

## Behavior

- Reports each route without a rule as `UNDECLARED_ROUTE`, with its location.
- Reports each rule without a route as a `STALE_RULE` warning, with its line in the rules file.
- Lists unresolved routes with their location.
- A route that is unresolved is not also reported as undeclared.
- The guidance shows where the rule belongs and an empty entry to complete. It does not suggest which roles to allow, and the entry is refused as invalid until a person completes it.
- The text report says that access was not tested, and `verify` repeats the options of the run.
- `--strict` turns unresolved routes into exit code `1`.
- Finishes in less than 3 seconds on the sample API.

## Acceptance criteria

- [x] The sample API reports exactly one undeclared route, `GET /reports/export`
- [x] Removing a controller method produces one stale rule warning and exit code `0`
- [x] Works while the API is stopped and without a setup file
- [x] `diff` and `test` list the same undeclared routes
