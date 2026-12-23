# RFC 05: Test engine

## Problem

Status codes mislead in both directions. A `200` may hide an empty answer. A `403` may come from a broken login, or arrive after the record was already changed.

## Decision

Judge by evidence, in three layers:

1. **Control first.** An allowed user must succeed, which proves that the login, the record and the request are valid.
2. **Markers.** Every record carries a unique text. Finding a foreign marker proves a leak, whatever the status.
3. **Effects.** After each change request, the record is read again by an allowed user and compared with its earlier state.

Without proof in either direction, the verdict is `INCONCLUSIVE`.

The verdict is a pure function, separate from the HTTP code. It receives observations and returns a result, so every row of the verdict table has a direct test.

## Consequence

The engine creates many records and leaves some of them behind. It is meant for disposable environments, and there is no cleanup in the proof of concept.

## Rejected

- **Comparing responses between users:** differences in dates or order create noise.
- **Running probes in parallel:** faster, but one probe could change the evidence of another.
