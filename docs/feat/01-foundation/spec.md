# Specification 01: Foundation

## Behavior

- `package.json` declares name `askada`, version `0.0.0`, `type: module`, the MIT license, Node.js `>=22.18`, the `askada` executable and a `files` list limited to what users need.
- `askada --help` and `askada --version` work from the built output.
- An unknown command exits with `2`.
- Scripts: `lint`, `typecheck`, `build`, `test` and `verify`.
- The comment check parses files with the TypeScript or ts-morph scanner, so `//` inside a text is not a false alarm. It covers `src`, `test` and `examples`.
- `.github/workflows/verify.yml` runs on pull requests and on pushes to `main`, on Node.js 22 and 24, with read-only permissions. A final job named `verify` succeeds only when every version succeeds.
- `.github/pull_request_template.md` asks for: what changed, why, how it was tested, and the task spec link.

## Acceptance criteria

- [x] A fresh clone passes `npm ci && npm run verify`
- [x] CI is green on the pull request
- [x] Adding a comment to a source file makes `verify` fail
- [x] `node dist/cli.js --version` prints the package version
