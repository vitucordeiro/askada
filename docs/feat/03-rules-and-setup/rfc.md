# RFC 03: Rules and setup files

## Problem

Users write two files by hand or with an agent. A silent mistake there, such as a role with a typing error, would produce a confident and wrong report.

## Decision

- Parse YAML with `yaml`, which keeps line numbers, and validate the content with `zod`.
- Reject everything unknown. Each error shows the file, the line and the expected value.
- Load the setup file with the native TypeScript support of Node.js, and check its shape when it is loaded.
- Export the `Setup` type, so editors and agents get completion through `satisfies Setup`.
- Check `baseUrl` here, before any request is possible.

## Consequence

Native support accepts only erasable TypeScript: no enums, decorators or path aliases in the setup file. The setup file therefore talks to the API over HTTP instead of importing application code. The error for unsupported syntax must explain this.

Node.js follows the `type` field of the nearest `package.json`. In a package that declares `"type": "commonjs"`, the setup file must be named `askada.setup.mts`. `askada test` looks for both names. The error explains this too.

## Rejected

- **Rules in TypeScript:** harder to review, and code could compute a permission.
- **A TypeScript loader dependency:** not needed on the supported versions.
