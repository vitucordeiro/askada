# RFC: askada

| Field | Value |
| --- | --- |
| Status | Accepted for the proof of concept |
| Date | 2026-12-23 |
| Specification | [spec.md](spec.md) |

## Problem

Multi-tenant APIs decide on every request who is asking, which company they belong to and what their role allows. One forgotten check exposes the data of another customer.

Generic scanners rarely find this, because they do not know who should have access. Code review misses it too, because the missing line is not in the diff. AI agents raise the pressure: they produce working routes quickly, and a working route without a check looks correct.

## Goal

Let a team write its access rules once, then prove on every change that the running API follows them.

## Scope

askada detects three situations and nothing else:

1. A user from one tenant reaches data from another tenant.
2. A role performs an action it is not allowed to perform.
3. A route exists without an access rule.

## Non-goals

- Access between users of the same tenant and role
- Rules that depend on the state of a record
- Other OWASP categories
- Dashboards, accounts, hosted services or telemetry
- Changing application code
- Detecting that a rule itself is wrong

## Proposal

A command line tool installed in the repository, with four parts:

```mermaid
flowchart LR
  S[Source code] --> D[Route discovery]
  R[askada.rules.yml] --> C[Compare]
  D --> C
  C -->|route without rule| F[Report]
  R --> E[Test engine]
  U[askada.setup.ts] --> E
  E <-->|HTTP| A[Running API]
  E --> F
```

Three groups use the same commands: a developer, an AI agent through a skill and a hook, and GitHub Actions.

## Decisions

### D1. The verdict comes from observed behavior

askada calls the API and checks what came back and what changed. Reading the source to judge permission checks was rejected: checks can live in guards, services or database queries, and a wrong guess would look like a fact. Source code is read only to list routes and their locations.

### D2. No AI model takes part in a verdict

The same input must always give the same result. AI agents are users of the tool: they prepare the setup, read reports and fix code.

### D3. Rules belong to people

askada never writes or widens a rule based on what the code does. If it did, a bug would become the expected behavior. An agent may propose a rule in a pull request, and a person approves it.

### D4. Doubt is a result

When a test cannot prove either outcome, it is `INCONCLUSIVE`. It is never counted as a pass.

### D5. NestJS first

Routes are declared with decorators, so discovery is reliable. Express was rejected for the proof of concept because routes can be registered from anywhere. The engine speaks HTTP and does not depend on the framework.

### D6. Installed per repository

A development dependency gives the developer, the agent and CI the same version. A global install was rejected because versions drift between machines.

### D7. The setup file is code

Every project creates users and records differently. A TypeScript file that calls the project's own API covers more cases than a configuration format. It runs with the user's permissions, exactly like a test file.

### D8. MIT license

It is short, widely understood and simple to adopt.

## Risks

| Risk | Response |
| --- | --- |
| Writing the setup file is tedious | Useful results with one route; the skill guides an agent through the rest |
| A bad fixture hides a leak | Allowed access is proven first; otherwise the result is `INCONCLUSIVE` |
| False alarms make teams disable the tool | Block only on observed violations and undeclared routes |
| Tests damage real data | Loopback addresses only, unless a host is allowed explicitly |
| An agent weakens the rules to pass | Rule changes are listed in CI and owned by reviewers |
| A clean report is read as "secure" | The report always states what was not tested |

## Success criteria

- All 8 planted flaws in the sample API are found.
- No violation is reported on its correct routes, nor on its fixed version.
- Every route that was not tested is listed with a reason.

Eight flaws are enough to validate the design, not to claim an accuracy rate. Before publishing any rate, run askada against at least 30 varied flaws and an API written by someone else.
