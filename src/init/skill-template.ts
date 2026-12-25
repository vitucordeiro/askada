export const SKILL_TEMPLATE = `---
name: askada
description: Checks who can access each API route with askada. Use after changing routes, controllers, roles, permissions or database queries, and to complete the askada setup file.
---

# Check access with askada

People declare who may use each route in \`askada.rules.yml\`. askada calls the running API and reports when the answer is different.

## Steps

1. After you change routes, roles, permissions or queries, run \`npx askada diff --json\`.
2. When the API is available, run \`npx askada test --json\`. It creates, changes and deletes records, so use only a disposable environment with fake data.
3. Read \`status\` in the JSON and follow the table.
4. After a fix, run the command in \`verify\`, then the complete test again.

| Status | What to do |
| --- | --- |
| \`fix_code\` | Fix the application, not the rules. Each finding has the route, the location and the guidance |
| \`needs_human\` | Propose a rule for each undeclared route, show which roles gain access, and ask the person to decide |
| \`incomplete\` | Complete the setup file for the routes listed with a reason, or explain what is missing |
| \`ok\` | Say which routes were tested and which were not |

Exit code \`2\` means that the configuration is wrong or the API is not running. Read standard error.

## Rules file

\`\`\`yaml
roles: [admin, member]

routes:
  GET /health:
    allow: public
  GET /invoices/:id:
    allow: [admin, member]
    scope: same_tenant
\`\`\`

- A role that is not in \`allow\` is denied.
- \`scope\` is \`same_tenant\` or \`global\`. The default is \`same_tenant\`.
- Set \`prefix\` when the application has a global prefix.

## Setup file

\`askada.setup.ts\` tells askada how to log in and how to create records in tenants A and B. Read how the project creates users and records, then complete it with calls to the API over HTTP.

- \`login\` returns the request headers of a user with that role in that tenant.
- \`create\` stores \`marker\` in a field that the API returns, and returns the \`id\`.
- \`read\` uses a user who may see the record, and returns \`null\` when it does not exist.
- \`find\` returns the record with that marker, or \`null\`. Routes that create records need it.
- \`routes\` connects each route to a resource, with \`params\` and \`body\` when needed.

Start with one resource and one route, run the test, then add the others.

## Never

- Never add, widen or remove a rule to make a check pass. A rule changes only when a person approves it.
- Never run the test against production or real data.
- Never write passwords or tokens in the setup file. Read them from the environment.
- Never say that the API is secure. Say what was tested and what was not.
`
