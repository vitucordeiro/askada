# RFC 06: Test command and reports

## Problem

A finding is useful only if the reader knows where to go next. The reader may be a person in a terminal or an agent reading JSON.

## Decision

The engine result becomes one report object, and two small writers turn it into text or JSON. Both always carry the same facts.

Each finding answers four questions: what happened, where, how to fix it, and how to verify the fix. Guidance comes from a fixed table with one entry per finding code.

Only certain locations are shown: the route decorator and the rule. Guessing the faulty line inside a service is left out, because a wrong line that looks certain costs more time than no line.

## Rejected

- **Guidance written by an AI model:** the result would change between runs.
- **Printing the response as evidence:** it could contain personal data or credentials.
