# Sample API

> [!CAUTION]
> This API is vulnerable on purpose. Never deploy it or put real data in it. It listens on `127.0.0.1` only.

A small NestJS API with two tenants, three roles and data in memory. askada is measured against it.

## Run

From the repository root, after `npm ci`:

```bash
npm run build
SAMPLE_MODE=vulnerable npm start --workspace nest-invoices
```

| Variable | Values |
| --- | --- |
| `SAMPLE_MODE` | Required. `vulnerable` contains the planted flaws, `fixed` does not |
| `PORT` | Optional. Default: `3000` |

## Log in

There is one user for each role and tenant, such as `viewer@a.example` or `admin@b.example`. All data is fake, so there is no password.

```bash
curl -X POST http://127.0.0.1:3000/auth/login \
  -H "content-type: application/json" \
  -d '{"email":"viewer@a.example"}'
```

Send the returned token in the `Authorization: Bearer <token>` header. Tokens and data disappear when the server stops.

## Planted flaws

[answer-key.json](answer-key.json) lists the 8 flaws. F1 to F7 exist only in `vulnerable` mode. F8 is a route without a rule, so it depends on the rules file and not on the mode.

[complete](complete) has the rules and the setup with F8 resolved. CI uses it to check that `fixed` mode has no findings. The measurement against the answer key uses the original files.

The routes and the expected access are in the [specification](../../docs/feat/02-sample-api/spec.md).
