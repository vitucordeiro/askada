# Changelog

## 0.1.0

First working version, for NestJS. Not published to npm yet.

- `askada init` creates the rules file, the setup file, the Claude Code skill and the hook
- `askada diff` lists routes without a rule
- `askada test` finds access between tenants and actions that a role must not perform
- `askada ci` adds annotations, a summary and the list of changed rules on GitHub
- `askada add github` creates the GitHub Actions workflow
- Reports in text and JSON, always with the routes that were not proved
