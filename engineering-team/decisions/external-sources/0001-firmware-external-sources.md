# ADR 0001: External sources in firmware — two concepts and a relationship type, added to v1.0.0, with the enumeration target found by address

**Status:** Accepted
**Date:** 2026-12-03
**Story:** `engineering-team/stories/external-sources/1-firmware-knows-external-sources.md`

## Context

The story's acceptance criteria, in short:
- **AC-1:** a fresh install has `source type`, with firmware's existing `nostr event` concept as one of its elements.
- **AC-2:** it has `external source`, with properties `source type`, `b tag` and `b tag type`; `source type` allows exactly the elements of `source type`.
- **AC-3:** `SOURCED_FROM` is a firmware relationship type.
- **AC-4:** a `SOURCED_FROM` letter between two of one author's elements yields the relationship on import; between two authors' nodes it yields nothing.
- **AC-5:** an external source's `["b", <another author's element>, "inherit"]` yields `INHERITS_FROM` on import.
- **AC-6:** reinstalling over hand-made `source type`, `external source` or `SOURCED_FROM` keeps their elements and relationships (BIBLE §30).

The design is `docs/EXTERNAL_SOURCES_DESIGN_HANDOFF.md` §2, with Vinney's answers in §5. Q7 places the meaning in firmware, not in a new draft spec, so the concept descriptions below are normative text.

**Facts from the code (read this session, base `b342a49aa`).**
- **Layout.** `firmware/active` is a symlink to `versions/v1.0.0`. A concept is a folder `concepts/<slug>/` with `concept-header.json` and `json-schema.json` (optional `elements/`, `sets/`, `manifest.json`), plus an entry in `manifest.json`'s `concepts` list. Properties live only in `json-schema.json`; there is no properties folder. The header's d-tag is the manifest slug (`src/firmware/install.js:205`); core nodes use `slug(oNames.singular)` plus a suffix, so a folder slug must equal `slug(name)`.
- **Versioning precedent.** Concepts are added inside v1.0.0 with a changelog entry dated and versioned `1.0.0` (graph-rule 2026-11-15, nostr-kind 2026-04-06; `manifest.json:617-649`). Twenty test files hard-code `firmware/versions/v1.0.0`. ADR `graph-operations-first-slice/0043` (firmware as pinned releases) makes the first release equal today's v1.0.0 files and freezes nothing before it; G5.6's pins ADR says concepts added before the first release is cut go into it.
- **A concept's element that is another concept's header.** Precedent: `manifest.elements.<plural>.existing-nodes` with `{"concept": X, "core-node-type": "concept-header"}` (node-types, graph-types, validation-tool-types; `manifest.json:453-512`), applied by install Pass 1c through `add-node-as-element` (`install.js:356-420`). The child header's file carries the parent's key in `word.wordTypes` (ADR `graph-operations-first-slice/0047` Decision 9; pinned by `test/firmware-nodes-hold-their-concepts-keys.test.js` FN3).
- **Enumeration.** The pattern is `manifest.enumerations.<plural>.existing-nodes` (`graph-types → graph.graphType`, `manifest.json:412-421`): install Pass 1d¾ MERGEs `(Superset)-[:ENUMERATES]->(target's JSONSchema)`, and normalize Pass 3b (`src/api/normalize/index.js:5994-6240`) writes the enum from each element's `conceptHeader.oKeys.singular`. Two defects meet this story:
  - Pass 1d¾ finds the target with `MATCH (h:ConceptHeader {name: $name})`, `name = entry.concept` verbatim, no author (`install.js:784-789`). A hyphenated slug such as `external-source` matches nothing and is skipped; and a same-named header by another author (an instance that imported Vinney's shared `external source` from dcosl, as David's did) can be picked. Pass 3b's flag check compares `node.concept === targetHeader.name` (`:6045`), with the same hyphen problem.
  - `lifecycle seed-firmware` installs schemas as their files say and does not run Pass 3b (BIBLE.md:445). dog keeps a static enum in its file for that reason.
- **Three value forms exist for an enumerated value:** firmware's oKey (`nostrEvent`), `graph enumerate`'s `tapestry:<key>`, and the harness's live address (`"sourceType":"39998:<V>:nostr-event"`).
- **Relationship types.** An element file in `concepts/relationship-type/elements/` (`{word, relationshipType: {slug, alias, name, title, description, nodeFromType, nodeToType, category}}`); `category` is a free string. Pass 1b auto-discovers element files (`install.js:227-337`). `manifest.relationshipTypes` is only the alias table code needs (`firmware.relAlias()`), 11 entries, pinned at 11 by RI1 (`test/community-reference-nostr-relay-stub.test.js:146-160`); AUTHORS, HAS_TAG and REFERENCES are element files without entries.
- **Import nostr's gate** (`src/operations/catalog/import/_letters.js`): `structureTypes()` (`:176-199`) reads the firmware element files and keeps aliases whose `category !== 'nostr'`, plus IMPORT, SUPERCEDES, PROVIDED_THE_TEMPLATE_FOR; `claimsOf` (`:239-245`) yields a structure claim only when both ends are addresses under the letter's author. An element file with `category: "provenance"` passes. The instance's own letters are skipped (`:496-497`, `:557-559`), so AC-4 holds for letters imported from other authors; the instance writes its own edge directly (story 2). Live event sync (`src/api/neo4j/eventSync.js`) does not read letters at all.
- **INHERITS_FROM** from a `b` on a kind-39999 carrier is derived by both import (`_letters.js:223-227, 583`) and live sync (`eventSync.js:297-315`), with no kind or author restriction; CE5 (`test/operations/import/cypher-engine.test.js:104-114`) already pins the foreign-39999 case. AC-5 needs a test, not code.
- **Reserved types.** `src/operations/rules/relationship-type-allowed.js:60-89` reserves every alias in the firmware element files, so `graph add-relationship` will refuse `SOURCED_FROM` with `reserved-type` (message from `BY_CATEGORY`, `:51-56`, which has no `provenance` entry).
- **Reinstall over a hand-made concept** (today's install, `overwrite: true`): the header and seven core nodes are re-signed at the same d-tags with starter content, and `importEventDirect` drops only the old header's tag nodes (`index.js:159-192`; OPEN.md row 8), so extra header tags such as a self-declaring `b` are gone from the event. The schema is replaced by the file's. Elements, Property nodes and every other edge stay; elements' `z` still names the same address and Pass 1d re-adds `HAS_ELEMENT`. A firmware element file whose name matches a hand-made element is skipped (`create-element`, `index.js:1839-1849`). `create-element` finds its concept by name with `LIMIT 1` and no author (`index.js:1818-1828`).
- **vinney.tapestry.ninja** has `source type` and `external source` at `39998:<V>:source-type` and `39998:<V>:external-source` — the addresses firmware will write — each self-declared and published on dcosl; `nostr event` there is firmware's own header, already an element of `source type`.

**Concepts.**
- `39998:<TA>:nostr-event` — existing; gains `sourceType` in `word.wordTypes`, and becomes an element of `source type`.
- `39998:<TA>:source-type` — new.
- `39998:<TA>:external-source` — new.
- `39998:<TA>:relationship-type` — gains the element `SOURCED_FROM`.

**POV reflex checks.** *Who is this true for?* Each instance's own definitions; an external source records one owner's statement of where their element came from. *Where does trust come from?* Nowhere here: no read is filtered. *Could anyone else publish their own version?* Yes: any author's `external source` and `SOURCED_FROM` letters are accepted on import, under the existing both-ends-are-the-author's rule. *What changes when the POV changes?* Nothing. Principle 4: AC-6, and the header-tag loss named in Consequences.

## Options considered

### 1. Where the concepts go
- **A — Add to v1.0.0, with a changelog entry (chosen).** The precedent for every concept added since the rename; ADR 0043's first release then includes them.
- **B — A new firmware version folder.** Twenty test files and `firmware/active` move for two concepts; ADR 0043 reserves versioning to releases. Rejected.

### 2. How `source type`'s elements are declared
- **A — `nostr event` as an existing node, by the node-types pattern (chosen).** `manifest.elements.source-types.existing-nodes: [{concept: "nostr-event", core-node-type: "concept-header"}]`, and `sourceType` in nostr-event's `wordTypes`. Later source types (a URL, an IPFS object, a git repository) are concepts too, added the same way.
- **B — A new element file `nostr-event.json` under `source-type/elements/`.** A second node named "nostr event" beside firmware's concept of nostr events, at a different address. Rejected: Vinney's answer (Q4) names firmware's existing concept.

### 3. The value form of `source type`
- **A — The oKey, `nostrEvent` (chosen).** What firmware's Pass 3b writes; the same on every instance.
- **B — The source type's address, as the harness writes today.** Carries the instance's own assistant key, so the same source type has a different value on every instance, and nothing in firmware produces it. Rejected; the harness changes to the oKey (Consequences).
- **C — `tapestry:<key>`, as `graph enumerate` writes.** That form ends at a Property node; firmware's ENUMERATES ends at the schema, and `graph enumerate`'s rule 10 ignores it. Mixing them on one property is worse than either. Rejected.

### 4. How install finds an enumeration's target
- **A — By address, `39998:<TA>:<slug(entry.concept)>`, in Pass 1d¾ and Pass 3b (chosen).** Every existing target (word, graph, property, relationship, dog) is a firmware concept at that address, so their behaviour is unchanged; `external-source` resolves; another author's same-named header cannot be picked.
- **B — Write `"concept": "external source"` (the name, with a space) and change no code.** Works on a fresh instance, but on an instance that imported Vinney's shared `external source` the name matches two headers and `LIMIT`-less row 0 is arbitrary. Rejected: David's instance is that case today.
- **C — Fix every name-based concept lookup in install (also `create-element`).** The right end state, but it touches every firmware element file's path and is not needed for this story's targets. Recorded as an OPEN.md row.

### 5. `SOURCED_FROM` in the alias table
- **A — Element file only (chosen).** Import, export and the rules guard read element files; no code needs its alias yet. RI1 stays at 11.
- **B — Also in `manifest.relationshipTypes`.** Story 2 may need `relAlias('SOURCED_FROM')`; it can add the entry then, with RI1.

### 6. Reinstall over hand-made concepts (AC-6)
- **A — Today's install, unchanged; the header-tag loss named (chosen).** Elements and relationships survive, as AC-6 asks; the hand-made header's extra tags (vinney.tapestry.ninja's self-declaring `b`) are dropped from the re-signed event, the existing OPEN.md row 8. The operator re-declares after the reinstall.
- **B — Keep a header's `b` tags across `overwrite: true`.** Closes row 8 for every concept; a change to `create-concept` well beyond this story. Rejected for scope; row 8 keeps it.

## Decision

We chose **1A, 2A, 3A, 4A, 5A and 6A.**

1. **`concepts/source-type/`** — `concept-header.json` and `json-schema.json`, oNames `source type` / `source types`, oKeys `sourceType` / `sourceTypes`. The header's description (normative, Q7):
   > "A kind of place an element's content can come from. Each source type is a concept: nostr event first; later a URL, an IPFS object, a git repository. The `source type` property of `external source` takes one of these, by its key."

   Its schema has the usual `sourceType` section with `name` and `slug`, no other fields.
2. **`concepts/external-source/`** — oNames `external source` / `external sources`, oKeys `externalSource` / `externalSources`. The header's description (normative, Q7):
   > "Where one of my elements came from. My element is related to its external source by SOURCED_FROM (from my element, to the external source); one element may have several, one per source. For a nostr source, the external source carries `["b", <the original>, "inherit"]` and records the same in `bTag` and `bTagType`: the original is what the source describes, so the source defers to it, while my element carries no `b` and never changes with the original. An original is already adopted into a list when an element of that list is SOURCED_FROM an external source whose `bTag` names it."

   Its schema's `externalSource` section: `name`, `slug`, and
   - `sourceType`: string, static `"enum": ["nostrEvent"]` in the file (so seed-firmware has it), refreshed by Pass 3b;
   - `bTag`: string, no pattern — an a-tag today, an event id if the `b` spec allows it (handoff Q3);
   - `bTagType`: string, `"enum": ["pointer", "inherit", "inherit-items"]` (Inherit-From's closed registry);
   - required: `name`, `sourceType`.
3. **The manifest.**
   - `concepts`: entries for `source-type` and `external-source`, categories `[]`, appended at the end (the neo4j-property ordering pin stays).
   - `elements.source-types.existing-nodes`: `[{"concept": "nostr-event", "core-node-type": "concept-header"}]`.
   - `enumerations.source-types.existing-nodes`: `[{"concept": "external-source", "source-path": "conceptHeader.oKeys.singular", "destination-path": "externalSource.sourceType", "enforce-wordType-conditionals": false}]`. No wordTypes conditional: an external source's own word types don't vary with its source type.
   - `changelog`: a new first entry, `{"version": "1.0.0", "date": <the merge date>, "changes": ["Add source-type and external-source, and the SOURCED_FROM relationship type (external-sources #1, ADR 0001)", "Make nostr-event an element of source-type"]}`.
4. **`concepts/nostr-event/concept-header.json`** — `word.wordTypes` gains `"sourceType"`.
5. **`concepts/relationship-type/elements/sourced-from.json`** — `slug`/`alias` `SOURCED_FROM`, name `sourced from`, `nodeFromType` `word`, `nodeToType` `externalSource`, `category` `provenance`, description: "From my element to an external source it came from. Both ends are the same author's." It joins no set (the three sets are class-threads, core-nodes and nostr).
6. **Enumeration targets by address.** In `src/firmware/install.js` Pass 1d¾, the target is matched by `uuid: '39998:' + TA + ':' + slugify(entry.concept)`, with the instance's assistant key from `firmware.getTAPubkey()`, as Pass 1c already does (`install.js:376-377`; never a literal). In `src/api/normalize/index.js` Pass 3b, the `enforce-wordType-conditionals` lookup compares `slugify(node.concept)` with the target header's slug, not its name. The log lines keep naming the concept.
7. **Docs.** BIBLE's firmware inventory (`BIBLE.md:405-416`) counts the new concepts and the relationship-type element; the relationship-type table (`:290`) gains a `SOURCED_FROM` row (category provenance). OPEN.md gains a row for option 4C (`create-element`'s name-only concept lookup) and a line on row 8 naming this case. The handoff doc's §7 points at this ADR.

## Consequences
- **Enables** story 2: an instance can write external sources and `SOURCED_FROM` against definitions every instance shares, and import other authors' `SOURCED_FROM` letters.
- **Constrains:**
  - `graph add-relationship` refuses `SOURCED_FROM` as reserved, with the generic "made by firmware" maker until story 2 adds a `provenance` line to `BY_CATEGORY`. The harness writes its letters through its own path and is unaffected.
  - An instance's own `SOURCED_FROM` letters derive nothing on its own import (import skips the instance's own nodes and keys, as for every type); the edge is written by whatever writes the letter (story 2).
- **Debt, recorded:**
  - the header-tag loss on reinstall over a hand-made concept (row 8): vinney.tapestry.ninja re-declares `source type` and `external source` after its reinstall;
  - `create-element`'s name-only concept lookup (new row, option 4C);
  - **the harness:** `brain adopt` writes `sourceType` as an address in flat JSON; it changes to the oKey `nostrEvent` under an `externalSource` section, and its relationship letters drop the harness's `scope` and `reason` tags and the `b` tag's fourth element (handoff §2). That change is in vcavallo/brainstorm-harness, not here.
- **Firmware reinstall required?** Yes — concept definitions change. `POST /api/firmware/install` (AGENTS.md §6) on every instance, including vinney.tapestry.ninja.

## Implementation notes
1. `firmware/versions/v1.0.0/concepts/source-type/{concept-header,json-schema}.json` (new) — §1; model on `graph-type`'s files (a concept whose elements are concept headers).
2. `firmware/versions/v1.0.0/concepts/external-source/{concept-header,json-schema}.json` (new) — §2; model the schema on `dog/json-schema.json`'s section layout, without its `allOf`.
3. `firmware/versions/v1.0.0/concepts/relationship-type/elements/sourced-from.json` (new) — §5; model on `authors.json`.
4. `firmware/versions/v1.0.0/concepts/nostr-event/concept-header.json` — §4.
5. `firmware/versions/v1.0.0/manifest.json` — §3.
6. `src/firmware/install.js` Pass 1d¾ (`:753-816`) — §6.
7. `src/api/normalize/index.js` Pass 3b (`:6042-6060`) — §6.
8. `BIBLE.md` (`:290`, `:405-416`), `OPEN.md`, `docs/EXTERNAL_SOURCES_DESIGN_HANDOFF.md` §7 — §7.
9. **Local check.** On a scratch container (never the shared `tapestry` dev stack, which other sessions use): install firmware; read the concept graph for `source-type` and `external-source` (`/api/concept-graph/summaries`, then `/neighbors`); confirm `nostr event` is an element of `source type`, the external-source schema's `sourceType` enum is `["nostrEvent"]`, and `SOURCED_FROM` is in the relationship-type class thread. Then import a fixture letter by another author and confirm the edge.

**Testable seams (the Tester's call, Phase 3).**
- **Firmware files:** the two concepts' headers and schemas (names, keys, the descriptions' sentences, the enums, required fields); the `SOURCED_FROM` element (category `provenance`, not `nostr`); nostr-event's `sourceType` word type; the manifest entries; the changelog entry.
- **Install over a fake graph** (the `todaysFirmwareRoutes` / `graphFake` helpers): AC-1 and AC-2 on an empty graph; Pass 1d¾ resolves `external-source` by address and ignores a same-named header by another author; existing enumerations (word, graph, property, relationship, dog) resolve as before; AC-6 with hand-made `source type` / `external source` headers carrying elements and a `SOURCED_FROM` relationship — elements, their `HAS_ELEMENT` and the relationship survive.
- **Import:** AC-4 through `structureTypes()` / `claimsOf` — a foreign author's letter between two of their own addresses yields `SOURCED_FROM`; between two authors' addresses, nothing; AC-5 — CE5's shape with the carrier an element of `external source`.
- **Rules:** R8 picks up `SOURCED_FROM` as reserved without edits.
- **Re-aims:** FN3 gains `'nostr-event': ['sourceType']`; GF8 finds the graph-rule entry by content, not as `changelog[0]`; RI1 unchanged.

Regression is the full `npm test`, read through `npm run gate:status`.

## Out of scope
- Writing external sources and `SOURCED_FROM` from the instance (story 2), following lists (story 3), the docs superseding the curated copy (story 4).
- Allowing event ids as a `b`'s element 2 (handoff Q3, a separate docs-mode story if Vinney wants it).
- Keeping a header's tags across reinstall (OPEN.md row 8) and fixing `create-element`'s name lookup (option 4C).
- Making the copies on dcosl these concepts' shared twins.
- The firmware release work (Loom A10.45–A10.53).

## Amendment 1 (2026-12-03, from Test Design)

Found while writing story 1's tests.

1. **Both ends by address.** Pass 1d¾ finds the *enumerating* concept by name too (`WHERE h.name = $name`, with the name made from the plural's slug, `install.js:766-770`), so on an instance that imported Vinney's shared `source type` the same arbitrary pick can happen on that side. Decision 6 covers both ends: the enumerating concept's header is `39998:<TA>:<categoryToSlug(plural)>` and the target's is `39998:<TA>:<slugify(entry.concept)>`, each matched by `uuid`.
2. **A pure helper, so both can be tested without the stack.** `src/firmware/enumerations.js` (new, no requires):
   - `enumerationEnds(enumerations, ta)` → one entry per manifest enumeration: `{ enumeratingPlural, enumeratingUuid, concept, targetUuid, sourcePath, destinationPath, enforce }`. `slugify` lowercases, trims, and turns runs of spaces into one hyphen, so `external-source` and `external source` give one address; `categoryToSlug` is the one in `src/api/normalize/firmware.js` (copied as a pure function, or passed in).
   - `enforcesWordTypeConditionals(enumerations, targetConcept, destPath)` → whether the entry with that target (compared by slug) and that destination path has `enforce-wordType-conditionals: true`.

   Pass 1d¾ iterates `enumerationEnds(manifest.enumerations, firmware.getTAPubkey())`; normalize's `shouldEnforceWordTypeConditionals` returns `enforcesWordTypeConditionals(manifestEnumerations, targetConceptName, destPath)`.
3. **Tests that pass before the change, on purpose:** AC-5 (the inherit `b` on an external source) and AC-6 (a reinstall over a hand-made external source) hold on today's code; their tests guard them.

Nothing else in the Decision changes.
