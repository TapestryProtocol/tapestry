# Test plan: Story 120, the list at its end state, and the docs

**Story:** `engineering-team/stories/graph-operations-first-slice/120-list-end-state-and-docs.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0120-list-end-state-and-docs.md`

## How the gate finds the suites

- Suites under `test/operations/` are found by `test/operations.test.js` through `test/helpers/discoverSuites.js`. Each exports `{ run }` from `graphOpsSuite.makeSuite`. The new suite needs no registry line.
- The re-aimed suites at the top of `test/` are already in `test/registry.js`.
- Every case here is stack-free: it reads source and docs as text, or requires a module in a child process.

## Files

| File | New or changed | Holds |
|---|---|---|
| `test/operations/firmware-files-readers.test.js` | changed | FL1 at 5; FL4 rewritten; FL8 with `_concepts.js` and its last assertion turned; FL9 and FL10, new; `LISTED` exported |
| `test/operations/firmware-reading-docs.test.js` | new | DR1 to DR11 (DR9 for `KERNEL`; DR10 and DR11 from review round 1) |
| `test/operations/firmware-address-builders.test.js` | new, review round 1 | AB1 to AB3: the files that build a firmware address themselves |
| `test/operations/graph/firmware-from-list.test.js` | changed | FH7: none of the four graph files names the files module |
| `test/operations/graph/concept-nodes-word-types.test.js` | new | CN1 to CN3 |
| `test/firmware-nodes-hold-their-concepts-keys.test.js` | changed | FN1 no longer asks the files module for the list |
| `test/operations/route-firmware.test.js` | changed | RF9 compares the route module's array with `src/lib/jsonSchemaWordTypes.js`'s alone |
| `test/operations/graph/core-nodes-graph-slug.test.js` | changed | its sandbox takes the list from `src/lib/jsonSchemaWordTypes.js` |
| `test/helpers/todaysCreateConcept.js` | changed | `jsonSchemaWordTypes()` reads `src/lib/jsonSchemaWordTypes.js` |
| `test/helpers/todaysFirmwareRoutes.js` | changed | its stand-in's `JSON_SCHEMA_WORD_TYPES` reads the same file |

Unchanged and still passing: every suite of today's install (`test/deploy-safety-sees-installs.test.js`, `test/firmware-element-sync.test.js`, `test/operations/firmware-install-refuses-without-local-trust.test.js`), the generator's suite (`test/graph-rule-firmware.test.js`), the seed-firmware suites under `test/operations/lifecycle/`, and the suites that use the two helpers above (AC5).

## Coverage

| AC | Tests |
|---|---|
| AC1 | FL1, FL2, FL3, FL5 |
| AC2 | CN1 to CN3, FL4, FL8 |
| AC3 | FL9 |
| AC4 | FL10 |
| AC5 | the suites named as unchanged; FL10 (each kept export still has its caller); a `git diff --stat` over `src/firmware/` that is empty |
| AC6 | FN1, RF9, CN3, and a source check in FL9 |
| AC7 | DR1, DR2, DR3, DR7 |
| AC8 | DR4, DR7 |
| AC9 | DR5, DR6, DR7 |
| AC10 | DR8 |
| AC11 | the full gate; a `git diff --stat` over the protected paths that is empty |

## The allowed list: `test/operations/firmware-files-readers.test.js`

`ROOT` is the checkout. `requirers(root)` and `folderReaders(root)` are the suite's own functions and are not changed.

- **FL1** `LISTED` has 5 entries and equals, in order, `src/api/firmware/carried.js`, `src/firmware/element-sync.js`, `src/firmware/graph-rules.js`, `src/firmware/install.js`, `src/operations/catalog/lifecycle/seed-firmware.js`. `compare(ROOT)` answers no problem. Its name reads "exactly the 5 listed" and gains `story 120 AC1`.
- **FL2** Unchanged: its listed file is `seed-firmware.js`. It copies the five files where it copied six.
- **FL3** Unchanged.
- **FL4** (rewritten) For every `*.js` under `src/operations/catalog/graph/`: it is in neither `requirers(ROOT)` nor `folderReaders(ROOT)`. The folder is read, which the case shows by asserting that `_concepts.js` is among the files walked. The failure names each file that reaches the files.
- **FL5, FL6, FL7** Unchanged.
- **FL8** Its nine files become ten, with `src/operations/catalog/graph/_concepts.js`. None requires the files module, reads the folder or is listed. Its last assertion turns: the files module's text does not match `jsonSchemaWordTypes`.
- **FL9** (new, AC3) In a child process with `TAPESTRY_FIRMWARE_DIR` set to an empty throwaway folder, `Object.keys(require(FILES_MODULE)).sort()` equals `['categoryToSlug', 'conceptUuid', 'firmwareDir', 'getManifest', 'getTAPubkey', 'relAlias']`. Requiring the module there throws nothing, since it reads no file when it loads. The module's comment-stripped text names none of the nine removed exports, `relCanonical`, `allRelationshipTypes`, `getConcept`, `allConcepts`, `getConceptSchema`, `loadElements`, `conceptSlugFromUuid`, `clearCache` and `JSON_SCHEMA_WORD_TYPES`, nor `loadConcepts`, the internal function only two of them used. The four listed files that require the module name none of the nine through their binding of it either.
- **FL10** (new, AC4) The module exports the six names and no other. For each of them, at least one of the listed files that require the module names it in comment-stripped text, as `<binding>.<name>` or in a destructuring of the module's `require`. The expected callers are pinned: `firmwareDir` in `install.js`, `graph-rules.js` and `seed-firmware.js`; `getManifest`, `getTAPubkey`, `categoryToSlug` and `conceptUuid` in `install.js`; `relAlias` in `install.js` and `element-sync.js`. Then the rule itself, over a throwaway copy: a copy of the files module with a seventh export, `extra`, fails naming `extra`; a copy of the listed files with every `conceptUuid` taken out of `install.js` fails naming `conceptUuid` and saying to remove the export.

## `conceptNodes`: `test/operations/graph/concept-nodes-word-types.test.js`

- **CN1** (AC2) In a child whose firmware folder is empty, `conceptNodes` for a concept named dog, with names built as the other graph suites build them, answers eight nodes and throws nothing. The JSON schema node's word has `wordTypes` equal to `['word', 'validationTool', 'jsonSchema']`.
- **CN2** (AC2) The `wordTypes` array is a copy: it is not the frozen list itself, and pushing to it leaves `require('src/lib/jsonSchemaWordTypes.js').JSON_SCHEMA_WORD_TYPES` at three entries.
- **CN3** (AC2, AC6) After CN1's call, the child's `require.cache` holds `src/lib/jsonSchemaWordTypes.js` and does not hold `src/api/normalize/firmware.js`. The comment-stripped text of `_concepts.js` does not match `normalize/firmware`.

## The re-aimed cases

- **FN1** (`test/firmware-nodes-hold-their-concepts-keys.test.js`) keeps its assertions on `src/lib/jsonSchemaWordTypes.js`: a frozen list equal to `['word', 'validationTool', 'jsonSchema']`. The assertion that the files module exports the same array goes, with the `FIRMWARE_JS` constant if nothing else in the file uses it. Its name drops "the files module exports the same array".
- **RF9** (`test/operations/route-firmware.test.js`) asserts that `routeFirmware.JSON_SCHEMA_WORD_TYPES` is the array `src/lib/jsonSchemaWordTypes.js` exports, that it is frozen, and its value. `sameFiles` goes.
- **The two helpers and `core-nodes-graph-slug.test.js`** read the list from `src/lib/jsonSchemaWordTypes.js`. The suites that use them assert what they asserted.

## The docs: `test/operations/firmware-reading-docs.test.js`

The suite reads `docs/STACK.md`, `AGENTS.md` and `BIBLE.md` from `ROOT`. A section is the text from its heading to the next heading of the same or a higher level: `### Firmware` in `docs/STACK.md`, `## 7. Firmware` in `BIBLE.md`. `AGENTS.md` is read whole. `READER` is the text `src/lib/installedFirmware.js`. The suite requires the list suite for `LISTED`.

- **DR1** (AC7) `docs/STACK.md`'s Firmware section names `READER`, `KERNEL` and `src/lib/routeFirmware.js`, and the words "from the graph".
- **DR2** (AC7) The same section does not hold "read firmware from the files" or "Nothing calls it on its own yet". It names `src/api/firmware/installRoute.js` and "installed-firmware list".
- **DR3** (AC7) In the whole of `docs/STACK.md`, the table row that begins "Whether the firmware keeps today's slugs and addresses" names `KERNEL` and `READER`, and no longer holds "changing them means changing the operations".
- **DR4** (AC8) `AGENTS.md` names `READER` and `KERNEL`. It does not hold "construct handles deterministically". It still holds `firmware/*.json`, the reading for a session with no stack.
- **DR5** (AC9) BIBLE §7 names `READER`, `KERNEL` and `conceptAddress(slug)`. It does not hold "The server reads from `firmware/active/` at runtime" or "`firmware.conceptUuid(slug)` computes".
- **DR6** (AC9) BIBLE §7 does not hold "reads as not installed to `GET /api/firmware/install-status`". It holds `TapestryNode` in the sentence that names `GET /api/firmware/install-status`.
- **DR7** (AC7, AC9) The paths that begin `src/` and end `.js` in `docs/STACK.md`'s bullet that begins "Five files still read" are, as a set, the five of `LISTED` together with `src/api/normalize/firmware.js`. BIBLE §7 names `src/firmware/install.js`, `src/firmware/element-sync.js`, `src/firmware/graph-rules.js`, `src/api/firmware/carried.js` and `lifecycle seed-firmware` in one paragraph, and that paragraph says "Five files".
- **DR8** (AC10) The rule itself, over text the case builds: a copy of the STACK section with the reading bullet's first sentence put back as "The operations read firmware from the files" fails DR2's check, naming the phrase; a copy whose five-files bullet lacks `src/api/firmware/carried.js` fails DR7's check, naming the path; a copy with a sixth path under `src/` in that bullet fails naming it. The checks are functions of a text, so DR8 calls the same functions DR2 and DR7 call.

`KERNEL` is checked to exist where the docs say: the suite requires `src/lib/installedFirmware.js` and asserts that its `KERNEL` has `headerKind` 39998 and a `slugs` list, so a rename in code fails the docs' suite too.

## What must fail before the build

Written first and run against this story's base, these fail, and each for the reason given:

- **FL1**: the list holds 6 and `_concepts.js` still requires the files module.
- **FL4**: `_concepts.js` is among the requirers.
- **FL8**: `_concepts.js` requires the files module, and the files module requires `jsonSchemaWordTypes`.
- **FL9**: the module exports fifteen names.
- **FL10**: the module exports more than the six, so its first assertion fails.
- **CN3**: the cache holds the files module after `conceptNodes` runs.
- **DR1 to DR7**: each doc holds the old sentence and lacks the pinned names.

CN1 and CN2 pass before the build and after it: the files module reads no file when it loads, and the array is the same one. They guard what the story must not change.

FN1 and RF9 pass before the build and after it. Between the removal of the export and their re-aim they fail, so the re-aim lands in the same commit as the removal.

## By hand, once, at the end of the build

- `node src/firmware/graph-rules.js --check` exits 0.
- `git diff --stat <base> -- src/firmware firmware src/operations/rules docs/GRAPH_RULES.md src/operations/catalog/lifecycle/_seed.js` prints nothing.
- The full gate, with no case skipped.
