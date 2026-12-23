# Implementation calendar

Two days: Wednesday, December 23 and Thursday, December 24, 2026. Times are in the America/Sao_Paulo time zone.

The start time is the earliest moment a task may begin. A task also needs its dependencies merged into `main`.

## Day 1: the engine

| Start | Task | Branch | Status |
| --- | --- | --- | --- |
| 10:50 | 00 Publish these documents and the license | `docs/00-project-docs` | done |
| 11:30 | [01 Foundation](feat/01-foundation/subtasks.md) | `feat/01-foundation` | done |
| 13:00 | [02 Sample API](feat/02-sample-api/subtasks.md) | `feat/02-sample-api` | done |
| 15:30 | [03 Rules and setup files](feat/03-rules-and-setup/subtasks.md) | `feat/03-rules-and-setup` | done |
| 17:00 | [04 Route discovery](feat/04-route-discovery/subtasks.md) | `feat/04-route-discovery` | done |
| 18:30 | [05 Test engine](feat/05-test-engine/subtasks.md) | `feat/05-test-engine` | done |

**Checkpoint at 20:30:** the engine finds F1 to F7 in the sample API and reports nothing in its fixed version.

## Day 2: the product

| Start | Task | Branch | Status |
| --- | --- | --- | --- |
| 10:00 | [06 Test command](feat/06-test-command/subtasks.md) | `feat/06-test-command` | todo |
| 11:30 | [07 Diff command](feat/07-diff-command/subtasks.md) | `feat/07-diff-command` | todo |
| 14:00 | [08 Init and agent integration](feat/08-init-and-agent/subtasks.md) | `feat/08-init-and-agent` | todo |
| 15:30 | [09 GitHub Actions](feat/09-github-actions/subtasks.md) | `feat/09-github-actions` | todo |
| 17:00 | [10 Release readiness](feat/10-release-readiness/subtasks.md) | `feat/10-release-readiness` | todo |

**Checkpoint at 18:30:** the benchmark passes and the final report is delivered. Publishing remains a decision of the owner.

## Status values

| Status | Meaning |
| --- | --- |
| `todo` | Not started |
| `done` | Set in the task's own pull request, so it is true once merged |
| `blocked` | Needs a person. The reason is written under the table |
| `deferred` | Moved out of these two days |

A task in progress is visible through its open branch and pull request.

## If the work runs late

1. Keep the order. A late task moves the next ones, and no quality step is skipped.
2. Defer task 09 first, then the hook and the skill in task 08.
3. Never defer tasks 01 to 07 or the benchmark in task 10. Without them there is no measured result.
4. When a task is deferred, the next one depends on the last merged task instead, and the general documents and README must say what is missing.
