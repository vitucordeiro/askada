# Specification 03: Rules and setup files

Covers sections 3 and 4 of the [general spec](../../context/spec.md).

## Behavior

- `loadRules(path)` returns the prefix, the roles and the normalized routes, each with its line.
- `loadSetup(path, { allowedHosts })` returns the validated setup.
- Route normalization is one shared function, used later by discovery. It handles repeated and trailing slashes, the prefix and parameter names.
- All problems in a file are reported together, not one at a time.
- Loopback hosts are `localhost`, `127.0.0.1` and `[::1]`. Only `http` and `https` are accepted.
- Configuration problems use one error type, which the command line turns into exit code `2`.

## Acceptance criteria

- [ ] The rules file in the general spec loads as written
- [ ] Unknown field, unknown role, duplicate route, repeated role and invalid method are rejected with the right line
- [ ] Two routes that differ only in parameter names are duplicates
- [ ] `http://localhost.example.com` and `http://127.0.0.1.example.com` are refused
- [ ] A host passed as allowed is accepted, and only that host
- [ ] A setup without a default export, or with a missing function, explains what is missing
