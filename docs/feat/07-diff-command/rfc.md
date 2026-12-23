# RFC 07: Diff command

## Problem

A new route without a rule should be noticed while the code is being written, before an API is running.

## Decision

`askada diff` compares discovered routes with the rules file. It needs no setup file and no API, so it is fast enough to run after every agent task.

It reuses the report and statuses from task 06. `test` calls the same comparison, so both commands always agree about undeclared routes.

## Rejected

- **Explaining which permission check changed in the code:** it requires interpreting checks, which the general RFC excludes.
- **Adding the missing rule automatically:** rules belong to people.
