# Specification 10: Release readiness

## Behavior

- `npm run benchmark` starts both modes of the sample API, runs the built tool, compares the results with the answer key and prints the counts. It fails on any missed flaw, false alarm or unexpected inconclusive result.
- The benchmark runs in CI.
- The package smoke test packs askada, installs the file in a temporary project, and runs `--version`, `init --yes --skip-install` and `diff`.
- The README describes only what works, replaces the design stage notice, and lists the limits and the benchmark counts with their sample size.
- The version becomes `0.1.0`, with a `CHANGELOG.md`.

## Acceptance criteria

- [x] 8 of 8 planted flaws found, with no false alarm in either mode
- [x] The packed file contains no tests, examples or documentation folders
- [x] Every command in the README was executed and behaves as described
- [x] `npm audit` has no high or critical problem in runtime dependencies, or each one is explained in the pull request
- [x] A final report lists what works, what does not, and what the owner must decide
- [x] Nothing was published to npm and no release was created
