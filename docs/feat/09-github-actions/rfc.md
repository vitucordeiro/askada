# RFC 09: GitHub Actions

## Problem

Local checks can be skipped. A team needs the same check on every pull request, without a long configuration.

## Decision

`askada ci` runs the same test and adds GitHub output: annotations on the route line and a job summary. It needs no write permission and posts no comments.

`askada add github` creates an optional workflow. It starts in `warn` mode, and the team moves to `block` when it trusts the results.

The rules of the pull request are used, because a new route needs its rule in the same change. Every rule that differs from the base branch is listed in the summary for the reviewer. The approval itself comes from GitHub through required reviews.

## Consequence

The workflow alone does not block a merge. The repository owner must make the check required and protect the askada files with code owners. The command says so when it finishes.

## Rejected

- **`pull_request_target`:** it would run code that was not reviewed with access to secrets.
- **A published GitHub Action:** wait until other projects use the tool.
