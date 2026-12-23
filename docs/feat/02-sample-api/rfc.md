# RFC 02: Sample API

## Problem

A detector can only be trusted if it is measured against known answers. askada needs an API whose flaws are planted and written down before the engine exists.

## Decision

A small NestJS API in `examples/nest-invoices`, with two companies, three roles and data in memory. One variable selects the behavior:

- `SAMPLE_MODE=vulnerable` contains 8 planted flaws.
- `SAMPLE_MODE=fixed` contains none.

Both modes share the same routes. An answer key in JSON lists each flaw, and the final benchmark reads it.

The answer key is written now, before the engine, so it cannot be adjusted to fit the results.

## Rejected

- **OWASP Juice Shop:** it is not built around tenants and roles, and it is not a NestJS application.
- **A real database:** it slows the tests and proves nothing extra about the engine.
