# Specification 08: Init and agent integration

## `askada init`

| File | Behavior when it exists |
| --- | --- |
| `askada.rules.yml` | Kept |
| `askada.setup.ts` | Kept. A package with `"type": "commonjs"` gets `askada.setup.mts`, which `askada test` also finds |
| `.claude/skills/askada/SKILL.md` | Kept |
| `.claude/settings.json` | The hook is added, everything else is preserved |
| `package.json` | `askada` is added as a development dependency when missing |

- Shows the full list of changes, and says that the hook runs a command on this machine, before asking for confirmation.
- `--yes` skips the question. Without a terminal and without `--yes`, nothing is written and the exit code is `2`.
- `--skip-install` leaves `package.json` unchanged and prints the install command.
- The package manager is detected from the lock file.
- Fails without changes when NestJS is not a dependency, or when `settings.json` is not valid JSON.
- Running it twice changes nothing the second time.
- Says when `tsconfig.build.json` does not exclude the setup file, because the build could include it.
- When the installation fails, the files stay and the output shows the command to repeat. The exit code is `2`.

## Skill

Named `askada`, so a person can call `/askada`. It tells the agent to:

1. Run `askada diff --json` after changing routes, roles, permissions or queries.
2. Run `askada test --json` when the API is available, against a disposable environment only.
3. On `fix_code`, fix the application and run it again.
4. On `needs_human`, propose a rule, show who gains access, and ask for a decision.
5. On `incomplete`, complete the setup file or explain what is missing.
6. Never change a rule to make a test pass, and never describe the API as secure.

## Hook

`askada hook claude-stop` reads the event from standard input:

| Situation | Exit code | Effect |
| --- | --- | --- |
| `stop_hook_active` is true | `0` | The agent stops |
| No undeclared route | `0` | The agent stops |
| Undeclared route | `2` | Standard error tells the agent what to do |
| Invalid configuration or input | `1` | A visible error that does not block |

Check the event fields and exit codes against the current [Claude Code hooks reference](https://code.claude.com/docs/en/hooks) before changing this table. Checked on December 25, 2026, with no differences.

The hook uses `npx --no-install`, so it never downloads a package.

## Acceptance criteria

- [x] `init --yes --skip-install` works in a temporary NestJS project, and a second run changes nothing
- [x] Existing hooks and settings are preserved
- [x] Refusing the confirmation writes nothing
- [x] Every row of the hook table has a test
- [x] The generated setup file loads and passes a type check
- [x] Generated files contain no comments
