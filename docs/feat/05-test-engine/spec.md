# Specification 05: Test engine

Covers section 6 of the [general spec](../../context/spec.md).

## Behavior

- `planProbes(rules, setup, routes)` returns the ordered probes. It performs no requests.
- `runProbe(probe)` performs the request and returns observations: status, markers found and effect.
- `judge(probe, observations, context)` returns the verdict and its reason. It is pure.
- `runEngine(...)` connects them and returns one result per route, with its coverage state.
- The path parameter values are URL-encoded. An unfilled parameter makes the route `not_covered`.
- A failing `create`, `read`, `find` or `login` makes the affected probes `INCONCLUSIVE` with a reason. It does not stop the run.
- When the API cannot be reached at all, the run stops with a configuration error.
- States are compared by deep equality. When `read` already returns different values for two reads in a row, the effect cannot be judged and the probe is `INCONCLUSIVE`.
- Reasons and errors never contain headers, tokens or response bodies.

## Acceptance criteria

- [ ] Every row of the verdict table has a test, including the order of the rows
- [ ] A role with a broken login never produces `PASS`
- [ ] A change that returns `403` but modifies the record is a `VIOLATION`
- [ ] A `200` without the marker on a single record is `INCONCLUSIVE`
- [ ] F1 to F7 are found in the sample API in `vulnerable` mode
- [ ] `fixed` mode has no violation and no inconclusive result
- [ ] Two runs in a row give the same verdicts
