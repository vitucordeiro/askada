# RFC 10: Release readiness

## Problem

Passing tests do not show how often the tool is wrong, nor that the published package works on another machine.

## Decision

Add a benchmark that compares the reports with the answer key and prints the raw counts: flaws found, flaws missed, false alarms and routes without a conclusion.

Publish counts, not percentages. Eight flaws written by the same author cannot support an accuracy rate.

Install the packed file in an empty project to prove that a user receives a working tool.

Publishing to npm stays with the repository owner, because a published version cannot be fully taken back.

## Rejected

- **Publishing automatically after the last task:** the first public version deserves a human decision.
