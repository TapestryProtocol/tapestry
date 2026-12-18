# The check wire

The firmware rules R1 to R11, judged over the graph at the end of every write through `src/operations/write.js`. A write that leaves a broken end the graph didn't have before is refused `broken-end` (409) and rolled back. Broken ends that were already there are logged and allowed. A batch is judged as a whole. Design: `engineering-team/decisions/check-wire/0001-check-wire-on-the-write-path.md`.

## Vendored files: don't edit them here

`checkwire.mjs` (the evaluator) and `rules.dl` (the rules) are copies from `github.com/vcavallo/fibercode`, commit `fd6c221266a52a9416078a309e7c1ce5a40a9f14`, files `checkwire/js/checkwire.mjs` and `checkwire/rules.dl`. Change them in fibercode, then copy them here again and record the new commit and sums. `test/operations/checkwire.test.js` fails when a sum differs.

| File | sha256 |
|---|---|
| `checkwire.mjs` | `124a896b29a44fe367d7d19082ffd975f9fec22d9f764045c7da7acf1ba763a6` |
| `rules.dl` | `5c1b4ef097347c716db9f50d3e485a8c57244d15ef007b9c4e276298df7a351c` |

`index.js` is this repo's own: the setting, the bindings from the rules' names to this instance's keys, the snapshot and the comparison.

## Setting

`CHECK_WIRE`, in the environment or `brainstorm.conf`, read at each write:

- `enforce` (the default): a new broken end refuses the write.
- `report`: it is logged and the write is kept.
- `off`: nothing is read or judged.

When a node the rules name can't be found (no firmware installed, or two nodes at its address), the write goes unchecked and a line says which names are missing.

## Not covered yet

These change the graph without going through `write.js`'s transaction, so nothing here judges them:

- `import file`, `import nostr` and the record `export nostr` writes
- `lifecycle seed-firmware`, `lifecycle migrate` and `lifecycle restore`
- the older routes: `POST /api/firmware/install` and `/api/normalize/*`
- the relay import (the strfry stream and its batch jobs), the trust pipeline, and raw Cypher

Two writes at once are each judged against what they can see, so a pair that only breaks a rule together can get through. So can a relationship whose type isn't one of firmware's: the snapshot holds firmware's types only.
