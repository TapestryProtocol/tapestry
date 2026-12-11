# Story 120: The list at its end state, and the docs

**Status:** Built, review round 1 fixed, awaiting re-review
**Created:** 2026-12-11
**Type:** Cleanup (one reader moves, nine exports go, three docs follow the code)

## Background

Story 80 added the installed-firmware reader, `src/lib/installedFirmware.js`, and a test that lists every file under `src/` that may still read the firmware's files (`test/operations/firmware-files-readers.test.js`). The list held 24 files then. Stories 93, 96, 111, 110 and 112 moved readers onto the reader, and the list holds 6 after story 112:

1. `src/api/firmware/carried.js`
2. `src/firmware/element-sync.js`
3. `src/firmware/graph-rules.js`
4. `src/firmware/install.js`
5. `src/operations/catalog/graph/_concepts.js`
6. `src/operations/catalog/lifecycle/seed-firmware.js`

Before the epic closes, this much is left:

- `_concepts.js` is listed for one line. `conceptNodes` takes `JSON_SCHEMA_WORD_TYPES` from the files module, `src/api/normalize/firmware.js`. Story 112 moved that list to `src/lib/jsonSchemaWordTypes.js` and left this line to this story (ADR 0112 Decision 11).
- The files module exports fifteen names. Eight have no caller under `src/`, `test/`, `tools/` or `ui/`. A ninth, `JSON_SCHEMA_WORD_TYPES`, has none once `_concepts.js` moves and five test readers follow.
- `docs/STACK.md`, `AGENTS.md` and BIBLE §7 still say that the server and the operations read firmware from the files, and that an address is built from a slug.

## User-facing description

Nothing an owner sees changes. No route, operation or page answers differently.

A developer who reads `docs/STACK.md`, `AGENTS.md` or BIBLE §7 learns that code reads the installed firmware from the graph through `src/lib/installedFirmware.js`, and that the reader takes the assumption about firmware's slugs and addresses from `KERNEL` in that file. The files that still build a firmware address themselves are listed in `test/operations/firmware-address-builders.test.js` (ADR 0120 Amendment 1). A developer who adds a file that reads the firmware's files gets a failing test that names the file and the reader to use.

## Acceptance criteria

- [ ] **AC1: the list holds five files.** `LISTED` in `test/operations/firmware-files-readers.test.js` is `src/api/firmware/carried.js`, `src/firmware/element-sync.js`, `src/firmware/graph-rules.js`, `src/firmware/install.js` and `src/operations/catalog/lifecycle/seed-firmware.js`. The files under `src/` that require the files module or read the firmware's folder are those five and no others. The suite's header says the list is at its end state, and why each file is on it.
- [ ] **AC2: `_concepts.js` leaves the list.** `conceptNodes` takes `JSON_SCHEMA_WORD_TYPES` from `src/lib/jsonSchemaWordTypes.js`. The eight nodes it builds are the same as before, and the `wordTypes` of the JSON schema's word is `['word', 'validationTool', 'jsonSchema']`. No file under `src/operations/catalog/graph/` requires the files module or reads the folder.
- [ ] **AC3: the files module exports six names.** They are `firmwareDir`, `getManifest`, `getTAPubkey`, `relAlias`, `categoryToSlug` and `conceptUuid`. The nine that go are `relCanonical`, `allRelationshipTypes`, `getConcept`, `allConcepts`, `getConceptSchema`, `loadElements`, `conceptSlugFromUuid`, `clearCache` and `JSON_SCHEMA_WORD_TYPES`. The code that only they used goes with them, and the module no longer requires `src/lib/jsonSchemaWordTypes.js`.
- [ ] **AC4: every export left has a caller on the list.** Each of the six is named by at least one of the four listed files that require the module. A test holds it, so an export that loses its last caller fails the suite.
- [ ] **AC5: today's install, the generator and seed-firmware run as before.** No file under `src/firmware/` is edited. The suites of today's install, of `node src/firmware/graph-rules.js --check` and of `lifecycle seed-firmware` pass with no change to what they assert about those three.
- [ ] **AC6: the tests that read the word types through the files module read them from their home.** `test/firmware-nodes-hold-their-concepts-keys.test.js`, `test/operations/route-firmware.test.js`, `test/operations/graph/core-nodes-graph-slug.test.js`, `test/helpers/todaysCreateConcept.js` and `test/helpers/todaysFirmwareRoutes.js` take the list from `src/lib/jsonSchemaWordTypes.js`, and none asserts that the files module exports it.
- [ ] **AC7: `docs/STACK.md` matches the code.** Its Firmware section says that code reads the installed firmware from the graph through `src/lib/installedFirmware.js`, names `KERNEL` there as the one place holding the slug and address assumption, names the five files that still read the firmware's files, and says what the install route and seed-firmware do since story 110. Its open question on slugs and addresses names `KERNEL`. The sentences are those of ADR 0120 Decision 5.
- [ ] **AC8: `AGENTS.md` matches the code.** It keeps the firmware files as an agent's reading when no stack is up, and adds that code reads the installed firmware from the graph and builds no firmware address itself, with the module and `KERNEL` named. The sentences are those of ADR 0120 Decision 6.
- [ ] **AC9: BIBLE §7 matches the code.** The sentence "The server reads from `firmware/active/` at runtime." and the sentence that names `firmware.conceptUuid(slug)` are replaced by those of ADR 0120 Decision 7. The seed-firmware bullet about `GET /api/firmware/install-status` says what that route counts since story 96. The "Last updated" line is set.
- [ ] **AC10: a test holds the docs to the code.** A new suite reads the three docs and fails when one of them again says the code reads firmware from the files, when it stops naming `src/lib/installedFirmware.js` and `KERNEL`, or when `docs/STACK.md`'s list of files differs from `LISTED`.
- [ ] **AC11: the gate is green.** The full gate passes with the list at five. `docs/GRAPH_RULES.md` and the other protected paths are unchanged.

## Out of scope

- **A home in the graph for the enumeration switch.** `apply-enumerations` reads `enforce-wordType-conditionals` from the carried manifest through `carriedEnumerations` (ADR 0112 Decision 5). It needs a home in the graph before the files leave.
- **Ten server files that build firmware addresses** (ADR 0120 Amendment 1): `update-concept.js`, `_properties.js`, `event-tagging/handles.js`, `event-tagging/taggings.js`, `tagging-edges/contract.js` with its caller `sweep.js`, `assistant/identificationTaggings.js`, `trustedList/index.js`, `strfry/tapestryBrainWrite.js`, `profile-tags/index.js` and `concept/pullClassThread.js`. `test/operations/firmware-address-builders.test.js` lists them.
- **Three UI files that build firmware addresses.** `ui/src/utils/publishProfileTag.js`, `ui/src/utils/publishTagPin.js` and `ui/src/hooks/useProfileTags.js` build `39998:<assistant>:<slug>` for `nostr-user-tag`, `tag-pinning` and `tag` (ADR 0113 Decision 13).
- **`firmwareHeadersIn`.** Checked for this story: story 110 removed the function and its export, and nothing under `src/`, `tools/` or `ui/` names it. Three suites assert that it is gone. Nothing is left to do.
- **A Tapestry's page with no letter in the relay.** It shows "Tapestry not found." when the graph holds the Tapestry and the relay holds no letter (ADR 0113 Decision 8).
- **ADR 0110's Question 4.** Whether `firmware-prunes` should cover all 41 firmware concepts' supersets, or drop the refusal for the 11 it gained. It is still open.
- **A community reference's relay hint**, which the graph does not hold (ADR 0112 Decision 9).
- **Removing `firmware/` from the repository**, and with it `carried.js`, today's install, the generator's output folder and seed-firmware's source.
- **The tests that require the files module.** Twenty-four test files do, most to build a target from `firmware/active` or to drive today's install. They follow the files.
- **`docs/RELATIONSHIP_PRIMITIVES_HANDOFF.md`**, which cites line numbers of the files module. It is a handoff note of its date.
- The protected paths: `src/firmware/`, `firmware/`, `src/operations/rules/`, `docs/GRAPH_RULES.md` and `src/operations/catalog/lifecycle/_seed.js`.

## Departures

From the build:

- The boot-install sentence in BIBLE §7 stays, with a new reason (ADR 0120 Decision 7). `tools/firmware-on-boot.sh` skips the install only when `install-status` reads installed and its marker names the active version, and only a signing install the script ran writes the marker. An instance seed-firmware installed now reads as installed but has no marker, so the boot install still runs today's signing install over it. The bullet's bold lead changed to say so.
- DR6 checks the bullet, not the sentence, that names `GET /api/firmware/install-status`. In Decision 7's wording, the sentence that names the route and the sentence that names `TapestryNode` are two sentences of one bullet.
- FL10 counts a destructuring of the module's binding as a call. `install.js` takes `categoryToSlug` by `const { categoryToSlug } = firmware;`, and the comment `firmware.categoryToSlug` is stripped.
- FH7 in `test/operations/graph/firmware-from-list.test.js` was re-aimed, which the test plan didn't list. It asserted that `_concepts.js` names the files module inside `conceptNodes`. It now asserts that none of the four graph files names it.
- The docs suite has a ninth case, DR9, for the plan's check that `KERNEL` exists where the docs say.
- `docs/STACK.md`'s date line is unchanged (ADR 0120 Question 2).

From review round 1 (`engineering-team/reviews/graph-operations-first-slice/120-list-end-state-and-docs.md`):

- Finding 1: AC7 and AC8 asked for Decisions 5 and 6's sentences on `KERNEL` as "the one place". They were false, so the docs follow ADR 0120 Amendment 1 instead, and a new suite, `test/operations/firmware-address-builders.test.js`, lists the files that build a firmware address themselves.
- Finding 2: the list suite finds a require of the files module with the `.js` suffix and in the `path.join(..., 'normalize', 'firmware')` form, and a read of the folder in the `path.join(..., 'firmware', 'active')` form. A path computed any other way is not found, and the suite's header says so. These widened patterns are test code, so FL2 and FL3 passed in the tests commit.
- Finding 3: the docs suite pins the six sentences the review turned around. Finding 6's A4 is pinned in DR4 and B9 in DR11.
- Finding 4: the two stale comments are fixed, and FL8 checks the one in `src/lib/jsonSchemaWordTypes.js`.
- Finding 5, a new unexported file reader inside the files module, is left: Decision 4 covers exports.
- Finding 7: BIBLE §7 says seed-firmware's source is read through `src/firmware/target.js`. `docs/STACK.md` says so without the path, since DR7 holds that bullet's paths to the list.
- Finding 8: the test plan's table and FL9 are corrected. ADR 0120's status stays "Proposed" until the owner accepts it.

## Linked artifacts

- ADR: `engineering-team/decisions/graph-operations-first-slice/0120-list-end-state-and-docs.md`
- Test plan: `engineering-team/stories/graph-operations-first-slice/120-list-end-state-and-docs.test-plan.md`
- Builds on: stories 80, 93, 96, 110, 111, 112 and 113 of this folder; ADR `graph-operations-first-slice/0080` Context 3 and Decision 10; ADR `graph-operations-first-slice/0096` Decision 5; ADR `graph-operations-first-slice/0112` Decisions 5, 11 and 13
