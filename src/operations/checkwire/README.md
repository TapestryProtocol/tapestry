# The check wire

The firmware rules R1 to R11, judged over the graph at the end of every write through `src/operations/write.js`. On firmware v2 a write that adds a broken end is refused `broken-end` (409) and rolled back (`enforce`). On firmware v1 nothing is checked unless `CHECK_WIRE` asks for it. Broken ends that were already there are logged and allowed. A batch is judged as a whole. Design: `engineering-team/decisions/check-wire/0001-check-wire-on-the-write-path.md`, and for v2 `engineering-team/decisions/fibercode-v2/0001-the-app-on-firmware-v2.md`. `GET /api/tapestry/rules/check-wire` judges the whole graph on demand, for the Explorer's Findings page.

## Files

The evaluator and the rules are vendored from fibercode, with their commit and sums in `src/firmware/v2/fibercode/README.md`. Don't edit them here. `index.js` is this repo's own: the setting, the bindings from the rules' names to this instance's keys, the snapshot and the comparison, and `foresee`, which judges the whole graph with nodes and links that aren't written yet (lifecycle `load-weft`'s preview).

## Setting

`CHECK_WIRE`, in the environment or `brainstorm.conf`, read at each write:

- `report`: a new broken end is logged and the write is kept. The graph is read outside the write's transaction, before it and after its commit, so a check that fails is logged too and the write stands. Another write between the two reads can be named in this one's log line.
- `enforce` (the default on firmware v2, `TAPESTRY_FIRMWARE=v2`): it refuses the write, and a write that takes away a node the rules name.
- `off` (the default on firmware v1): nothing is read or judged. A v1 graph can hold millions of nodes, and `report` reads all of it twice for each write.

Any other word is logged and read as the default.

When a node the rules name can't be found (no firmware installed, or two nodes at its address), the write goes unchecked and a line says which names are missing.

## Not covered yet

These change the graph without going through `write.js`'s transaction, so nothing here judges them:

- `import file`, `import nostr` and the record `export nostr` writes
- `lifecycle seed-firmware`, `lifecycle migrate` and `lifecycle restore`
- the older routes: `POST /api/firmware/install` and `/api/normalize/*`
- the relay import (the strfry stream and its batch jobs), the trust pipeline, and raw Cypher

Two writes at once are each judged against what they can see, so a pair that only breaks a rule together can get through.

`FOLLOWS`, `MUTES` and `REPORTS` links are not judged. A link of any other type with no node declaring it breaks R2.
