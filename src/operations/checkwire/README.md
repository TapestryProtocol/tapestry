# The check wire

The firmware rules R1 to R11, judged over the graph at the end of every write through `src/operations/write.js`. On firmware v2 a write that adds a broken end is refused `broken-end` (409) and rolled back (`enforce`). On firmware v1 it is logged and the write is kept (`report`). Broken ends that were already there are logged and allowed. A batch is judged as a whole. Design: `engineering-team/decisions/check-wire/0001-check-wire-on-the-write-path.md`, and for v2 `engineering-team/decisions/fibercode-v2/0001-the-app-on-firmware-v2.md`. `GET /api/tapestry/rules/check-wire` judges the whole graph on demand, for the Explorer's Findings page.

## Vendored files: don't edit them here

`checkwire.mjs` (the evaluator) and `rules.dl` (the rules) are copies from `github.com/vcavallo/fibercode`, commit `59653decc41b7f77656126b2cd08b93c4c3a1b4f`, files `checkwire/js/checkwire.mjs` and `checkwire/rules.dl`. Change them in fibercode, then copy them here again and record the new commit and sums. `test/operations/checkwire.test.js` fails when a sum differs.

| File | sha256 |
|---|---|
| `checkwire.mjs` | `2b565579d3fa6b825569ba4440819548b57ce5f3f10121f7ef36e0226e7e0930` |
| `rules.dl` | `5c1b4ef097347c716db9f50d3e485a8c57244d15ef007b9c4e276298df7a351c` |

`index.js` is this repo's own: the setting, the bindings from the rules' names to this instance's keys, the snapshot and the comparison.

## Setting

`CHECK_WIRE`, in the environment or `brainstorm.conf`, read at each write:

- `report` (the default on firmware v1): a new broken end is logged and the write is kept.
- `enforce` (the default on firmware v2, `TAPESTRY_FIRMWARE=v2`): it refuses the write, and a write that takes away a node the rules name.
- `off`: nothing is read or judged.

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
