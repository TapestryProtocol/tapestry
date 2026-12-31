# ADR 0142: the older write routes hand a concept with no event to the operations

**Status:** Proposed
**Date:** 2026-12-31
**Story:** `engineering-team/stories/graph-operations-first-slice/142-older-buttons-on-concepts-with-no-event.md`
**Read at:** staging 25939e867

## Decisions

### Decision 1. The routes hand over, and the pages stay as they are

`src/api/normalize/eventless.js` finds the concept. If its header has no event, it runs `graph add-property`, `graph create-element` or `graph describe-concept` as the caller, and answers in the route's own shape. The operations sign nothing, take their own locks, and refuse firmware's nodes as they always do.

- **Widening the older lookup to such headers** was the smaller change, and wrong: these routes sign and publish, and a concept with no event hasn't been published. `save-schema` refuses one for that reason.
- **Calling the operations from the pages** would leave the routes broken for anyone else who calls them.

A name that any header with an event has goes the old way, as before.

### Decision 2. Generate JSON Schema never writes on such a concept

Each property write keeps the schema in line, so there is nothing to generate. `graph align-properties` goes by the schema, so on a concept New Property left half changed it would delete the property the person added. The route names that property instead. Adding it again puts it in the schema.

### Decision 3. A blank box is a value not given

The page sends `""` for each box left empty. The operation would refuse an empty slug, and store the other blanks. So blanks are left out, and a required field left blank is refused as missing.

`dTag`, `nonce` and `random` are refused for such a concept: `graph create-element` works the address out from the name.

## Consequences

- An installer's own calls to these routes are untouched.
- **Firmware reinstall required?** No.
