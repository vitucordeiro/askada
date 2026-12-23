# Specification 02: Sample API

## Actors

Tenants `A` and `B`. Roles `admin`, `editor` and `viewer`. One user for each combination. `POST /auth/login` returns a random session token. All data is fake.

## Routes and answer key

| # | Route | Allowed | Scope | Planted flaw |
| --- | --- | --- | --- | --- |
| 1 | `GET /health` | public | | |
| 2 | `POST /auth/login` | public | | |
| 3 | `GET /invoices` | all roles | same tenant | **F1** lists both tenants |
| 4 | `GET /invoices/:id` | all roles | same tenant | **F2** reads the other tenant |
| 5 | `GET /invoices/:id/summary` | all roles | same tenant | |
| 6 | `POST /invoices` | admin, editor | same tenant | **F5** viewer can create |
| 7 | `PATCH /invoices/:id` | admin, editor | same tenant | **F3** changes the other tenant |
| 8 | `POST /invoices/:id/pay` | admin | same tenant | |
| 9 | `DELETE /invoices/:id` | admin | same tenant | **F4** deletes from the other tenant |
| 10 | `GET /customers` | all roles | same tenant | |
| 11 | `GET /customers/:id` | all roles | same tenant | |
| 12 | `POST /customers` | admin, editor | same tenant | |
| 13 | `PATCH /customers/:id` | admin, editor | same tenant | **F6** viewer can change |
| 14 | `DELETE /customers/:id` | admin | same tenant | **F7** editor can delete |
| 15 | `GET /reports/export` | not declared | | **F8** route without a rule |

F1 to F4 are `CROSS_TENANT_ACCESS`, F5 to F7 are `ROLE_VIOLATION` and F8 is `UNDECLARED_ROUTE`.

## Behavior

- Each planted flaw exists only in `vulnerable` mode, except F8, which depends on the rules file.
- A denied role receives `403`. A record from another tenant receives `404`.
- `answer-key.json` lists the flaw number, code, route and roles involved.
- Constructor dependencies use explicit `@Inject()`, so the sample does not depend on emitted type metadata.
- The server listens on `127.0.0.1` only. The port comes from `PORT` and defaults to `3000`.
- `SAMPLE_MODE` is required, so nobody starts the vulnerable mode by accident.
- The README warns that the API is vulnerable on purpose and must not be deployed.

## Acceptance criteria

- [x] Plain HTTP tests, written without askada, prove F1 to F7 in `vulnerable` mode
- [x] The same tests prove that F1 to F7 are absent in `fixed` mode
- [x] Allowed access works in both modes on every declared route
- [x] The answer key matches the table above
