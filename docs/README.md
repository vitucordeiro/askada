# askada documentation

Read in this order.

| Document | Question it answers |
| --- | --- |
| [context/rfc.md](context/rfc.md) | Why does askada exist, and which design was chosen? |
| [context/spec.md](context/spec.md) | What exactly must it do? |
| [context/workflow.md](context/workflow.md) | How does a change reach `main`? |
| [implementation-calendar.md](implementation-calendar.md) | What is built, in which order, and when? |

Each task has its own folder in `feat/`:

| File | Content |
| --- | --- |
| `rfc.md` | The problem, the decision and the rejected options |
| `spec.md` | The behavior and the acceptance criteria |
| `subtasks.md` | The branch, the ordered steps and the planned commits |

## Tasks

| Task | Result |
| --- | --- |
| [01-foundation](feat/01-foundation/rfc.md) | Package, quality checks and repository CI |
| [02-sample-api](feat/02-sample-api/rfc.md) | NestJS API with planted flaws and an answer key |
| [03-rules-and-setup](feat/03-rules-and-setup/rfc.md) | Loading and validation of the two user files |
| [04-route-discovery](feat/04-route-discovery/rfc.md) | List of routes with file and line |
| [05-test-engine](feat/05-test-engine/rfc.md) | Probes and verdicts |
| [06-test-command](feat/06-test-command/rfc.md) | `askada test` with text and JSON reports |
| [07-diff-command](feat/07-diff-command/rfc.md) | `askada diff` for undeclared routes |
| [08-init-and-agent](feat/08-init-and-agent/rfc.md) | `askada init`, Claude Code skill and hook |
| [09-github-actions](feat/09-github-actions/rfc.md) | `askada ci` and `askada add github` |
| [10-release-readiness](feat/10-release-readiness/rfc.md) | Measured accuracy, final README and package check |

## Precedence

When documents disagree, the general spec wins over a task spec, and a spec wins over an RFC. Fix the disagreement in the same pull request.
