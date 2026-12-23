# RFC 08: Init and agent integration

## Problem

Setup has two kinds of work. Creating files is predictable. Understanding how a project creates users and records is not. Developers also rarely run a checker by hand when an agent writes the code.

## Decision

Split the work:

- **`askada init`** creates files. It behaves the same way every time.
- **The skill** guides an agent through the part that needs understanding: filling in the setup file and proposing rules.
- **A `Stop` hook** runs `askada diff` when Claude Code is about to finish, so the check does not depend on the agent remembering it.

The hook sends the agent back once. On the second attempt it lets the agent stop, because an undeclared route needs a person and must not trap the agent in a loop.

The initial rules file contains no routes. `diff` then lists all of them, and each one gets a deliberate decision. Filling in permissions from the code would turn existing bugs into rules.

The hook is a reminder on one machine. CI is the control that counts.

## Rejected

- **An MCP server:** coding agents already run commands.
- **Support for several agents:** each has its own folders and hooks. One integration must work well first.
- **`askada remove`:** useful later. Version control already allows the change to be undone.
