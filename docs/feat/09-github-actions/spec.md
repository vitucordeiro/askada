# Specification 09: GitHub Actions

## `askada ci`

- Options: `--base <ref>` and `--mode warn|block`. The default mode is `warn`.
- In `warn` mode, findings exit with `0`. Configuration errors and an unreachable API still exit with `2`.
- In `block` mode, the exit codes are those of `test`.
- Writes one annotation per finding with the file and line, `warning` or `error` according to the mode.
- Writes the coverage, the findings and the changed rules to `GITHUB_STEP_SUMMARY`. Outside GitHub, it prints them.
- With `--base`, lists rules that were added, removed or changed, showing the earlier and the new roles and scope. The base file is read with `git show`, without a shell. A base without a rules file means that every rule is new. An unknown reference is a configuration error.
- Escapes every value placed in annotations and Markdown.

## `askada add github`

- Creates `.github/workflows/askada.yml` and never overwrites it.
- Requires `--start "<command>"` and accepts `--health <path>`, with `/health` as the default.
- The workflow uses `pull_request`, read-only permissions, full history, `npm ci`, the start command, a wait limited to 60 seconds, and `askada ci --base origin/<base branch> --mode warn`.
- Projects that do not use npm receive a clear message, and no file is created.
- Ends by listing what the repository owner still has to do: review the workflow, make the check required, and add code owners for the askada files, `package.json` and the workflow.

## This repository

CI also runs `askada ci --mode block` against the sample API in `fixed` mode.

## Acceptance criteria

- [ ] `warn` and `block` exit codes are tested for every status
- [ ] A widened rule appears in the summary with the earlier and the new roles
- [ ] A value with line breaks or `::` cannot create another annotation
- [ ] The generated file is valid YAML and contains no comments
- [ ] The sample API check is green in this repository
