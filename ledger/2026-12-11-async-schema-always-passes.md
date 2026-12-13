# A JSON Schema marked $async always reads as passing, in rule 4 and in the Explorer's marks

**Id:** 2026-12-11-async-schema-always-passes
**Type:** cleanup
**Opened:** 2026-12-11 (tapestry-explorer-read #5, Review round 1)
**Status:** OPEN
**Done:** —

`validatorOf` in `src/operations/catalog/graph/_schemas.js` (from 2026-11-17) compiles a JSON Schema with ajv and then treats the validator's answer as a yes or a no:

```
if (c.validate(json)) return { fits: true, problems: [], errors: [] };
```

A JSON Schema marked `$async: true` compiles to a validator that returns a Promise. A Promise counts as true, so every word fits such a schema: rule 4 lets it through, and `graph check-node` gives "Passes".

PRD D59's first rule says a JSON Schema the Explorer can't use gives "Could not be checked". So does the rule its install-time check follows. No JSON Schema on the reference instances is marked `$async` today. Anyone may publish one, though: a JSON Schema node is an ordinary kind-39999 event.

The fix shape: `validatorOf` refuses a schema whose compiled validator is async (`c.validate.$async`), with a problem in `_schemas.js`'s words. Rule 4 and `check-node` both read that problem already, as "can't be used". A test compiles a small `$async` schema and expects the problem from both callers.

**Pointer:** `src/operations/catalog/graph/_schemas.js` `validatorOf`; `_check.js` `checkOf`, which `check-node.js` and `check-elements.js` share, so the Elements table's marks read "Passes" too (tapestry-explorer-read #7, review round 1, Non-blocking 8); review `engineering-team/reviews/tapestry-explorer-read/5-one-word-each-validation-nodes-mark-and-its-reason.md` (Noted).
