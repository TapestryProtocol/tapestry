# Story 7: A relationship's page

**Status:** Done
**Created:** 2026-12-12
**Type:** Feature

**Epic:** `tapestry-explorer-connections` (#7), `engineering-team/epics/tapestry-explorer-connections.md`
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Source:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 2, queue story 13, "A relationship's page".
**Depends on:** `tapestry-explorer-read` #3 and #4 (one concept's overview and Relationships table) and `tapestry-explorer-connections` #1 and #5 (the route, trail, and a word's Relationships tab), all Done and on staging.
**PRD:** `product-team/prd/tapestry-explorer.md` §5.15 (a relationship's page), §5.11 (record of a relationship as a word), §5.19 (loading, failure and nothing to show) and §6 (Relationship), with the owner's decisions D3, D4, D36, D44, D46, D57 (design calls 24 and 53) and D59.
**Guides (binding at review):** `product-team/guides/tapestry-explorer-design-guide.md` on looks and behavior: P9 and B18 (a relationship's page), B13 rule (f) (trail with no route), B24 (relationship address), B25 (what a name opens), B34 (independent loading, failed, and absent states for the page and its record) and B35 (no motion, history). Its words file `product-team/guides/tapestry-explorer-design-words.md` on every string, verbatim and by id (§4.1 K19, K20, §4.2 W3, RS9, RL3, §4.4 TL3, §4.5 RT1 to RT12, §5.3 X33, X40, X43, §5.8 X84, X85, §5.12 X126, §5.15 X159 to X161). `product-team/guides/tapestry-explorer-style-guide.md` on voice.
**Drawings:** round 3 of the design canvas, saved on 2026-12-09 as version 1796823049-08f2, kept in `product-team/guides/tapestry-explorer-wireframes/` (D57): `R3-Relationship` (`HAS_ELEMENT` with no record), `R3-RelationshipRecorded` (`IS_A_SUPERSET_OF` with `"The word that records it"`), and `R3-RelationshipRecord` (a relationship record's word page). Those screens also draw parts that later stories add: the list/preview toggle (`"Show list"`, story 25), the graph picker (`"Whole graph"`, story 20), `"Seen from"` switch (story 9), the search box (story 19), and `"Advanced"` as a live link (story 17).

## Background

A reader browsing either a concept's `Relationships` tab or a word's `Relationships` tab can see every relationship's type, ends, and listed origin, and can already open concept-member words or concept headers. Until this story, pressing the relationship type itself does nothing: a relationship has no page of its own, no plain sentence explaining what it asserts, no view of any properties stored directly on the relationship edge, and no link to the word that records it when one exists.

In addition, opening a relationship record as a word currently treats a record with no JSON document as a failing word (`Fails`, `RS4`/`RS5`), whereas on a live instance relationship records commonly carry `nodeFrom`, `nodeTo`, `relationshipType`, and `z` tags with no `json` tag and no built Tapestry JSON. Under D44, K19, TL3, W3, RS9, and RL3, a relationship record holding no JSON document opens with `"Word · record of a relationship"` (`K19`), `"Tier 1, generic · name and description, because the Explorer could not check this word"` (`TL3`), `"Could not be checked"` (`W3`), `"This word holds no JSON document."` (`RS9`), and `"This is not a fault in the word. The Explorer had nothing it could check."` (`RL3`).

The Explorer still only reads (D3).

The owner's brief specifically asks for a relationship's page, and D4 keeps it in the first version.

## User-facing description

As an instance's owner or one of its admins, I want to press any relationship type in a Relationships table (or open a relationship's direct address) to read its type, a plain sentence when a rule gives one, its `"From"` and `"To"` nodes as links, any values stored directly on the relationship, and a link to the word that records it when one exists, so that I can inspect the link itself and follow its record without leaving the Explorer.

## Acceptance criteria

Strings are verbatim from the words file, with their ids. Bold in a string is bold on the page. Every color and size comes from the Explorer's tokens, in Light and in Dark, and no piece holds a transition or an animation (B35).

- [ ] **AC1 — Opening the page, kind line, and title.** Pressing a relationship type in a `Relationships` table — on a word's `"Relationships"` tab (`WordRelationships`) or on a concept's `"Relationships"` tab (`RelationshipsTable`) — opens that relationship's page at `/explorer/relationship/{TYPE}/{fromKey}/{toKey}` via the trail. The page shows the kind line `"Relationship · a typed link from one node to another"` (`K20`), and its title (`h1`) is the relationship type as the graph stores it, in mono capitals.
- [ ] **AC2 — Plain sentence by rule (`RT1` to `RT12`).** Under the title stands the plain sentence for the relationship type where a rule gives one (`RT1` to `RT12`), such as `"{node} is directly in {set}."` (`RT4`) for `HAS_ELEMENT` or `"An ENUMERATES relationship runs from the superset of the concept **{B}** to the JSON Schema of the concept **{A}**."` (`RT2`) when `ENUMERATES` runs from a concept's superset to a JSON Schema node (`D46`). Any relationship type with no rule (`HAS_TAG`, `FOLLOWS`, `AUTHORS`, `CORRESPONDS_TO`, `REFERENCES`, `SOURCED_FROM`, custom types, or `ENUMERATES` not starting at a concept's superset) shows no sentence.
- [ ] **AC3 — `"Relationship"` card and `"Values of its own"` card.** The card `"Relationship"` (`X159`) holds the rows `"Relationship type"` (in mono), `"From"`, and `"To"` (`X159`), where each end shows its name (or worked-out name `W7` with `X84` caption, or `X84`) and is a link to that node's page via the trail. When the relationship carries own properties in Neo4j, the card `"Values of its own"` (`X160`) shows them as a key/value field list (`explorer-field-list`, sorted by key); when the relationship has no own properties, the `"Values of its own"` card is absent. `R3-Relationship` draws `HAS_ELEMENT` from `superset for the concept of dogs` to `Rover` with neither values nor record.
- [ ] **AC4 — `"The word that records it"` (`X161`, `D44`).** When a word names the same relationship type and the same two nodes (`from` and `to`), the row `"The word that records it"` (`X161`) links to that word's page via the trail (`R3-RelationshipRecorded`). With no such word, the row is absent and the page says nothing about a record.
- [ ] **AC5 — The record's own word page (`K19`, `TL3`, `W3`, `RS9`, `RL3`).** A word belonging to the `relationship` concept opens with the kind line `"Word · record of a relationship"` (`K19`) and the sentence `"A word that names a relationship type and the two nodes the relationship joins."` (`K19`). When a relationship record holds no JSON document (no Tapestry JSON in LMDB and no `json` tag node in Neo4j), it opens with the tier line `"Tier 1, generic · name and description, because the Explorer could not check this word"` (`TL3`), the mark `"Could not be checked"` (`W3[2]`), the reason `"This word holds no JSON document."` (`RS9`), and the line `"This is not a fault in the word. The Explorer had nothing it could check."` (`RL3`), and shows no title-fail block. (If a relationship record does hold a JSON document, or its `json` tag holds JSON while LMDB does not, standard D59 checking applies.)
- [ ] **AC6 — Absent word chrome, address, and trail (`B18`, `B24`, `B13` rule f).** The relationship's page has no tier line, no `"Seen from"` switch, no tab row, and no `"Advanced"` link (`X126`, `B18`). Its address carries its type and the `tapestryKey`s of its two ends (`/explorer/relationship/{TYPE}/{fromKey}/{toKey}`, plus optional `?route=...`). Opened with no route, its trail starts from the trail of the node it runs from (`ruleF`), followed by `"Relationships"`, followed by the relationship type in mono (`B13` rule f), e.g. `Whole graph › Concepts › dog › Sets › superset for … › Relationships › HAS_ELEMENT` (or `Whole graph › Nodes › {from} › Relationships › {TYPE}` when `from` sits outside every concept).
- [ ] **AC7 — Designed states (`B34`), Light and Dark.** Every part this story adds shows its designed state while reading, when a read fails, and when nothing exists to show, in Light and in Dark using Explorer tokens only and zero motion:
  - While the page read is in flight, a status region announces `"Reading this relationship…"` (`X85[3]` + `FILLS.thisRelationship`) above a title skeleton bar and a skeleton card, and the record read does not start until the page read lands.
  - If the page read fails, `<FailurePanel>` renders `"The Explorer could not read this relationship."` (`X43`) with `"Try again"` (`X33`), repeating only the page read.
  - If either node or the relationship itself is not found (`404` `unknown-node` / `unknown-relationship` or malformed parameters `400` `invalid-input`), `<NotFound>` renders `X49` and the trail falls back to `"Whole graph"`.
  - While `"The word that records it"` read is in flight (with the `"Relationship"` card already visible), the row holds a single skeleton bar (`240px × 16px`) and a status region announces `"Reading the word that records this relationship…"` (`X85[3]` + `FILLS.relationshipRecord`).
  - If the record read fails, the row reads `"Not read"` (`X40[1]`), a `role="alert"` strip over the `"Relationship"` card reads `"The Explorer could not read the word that records this relationship."` (`X43`) with `"Try again"` (`X33`), and pressing `"Try again"` retries only the record read.
  - If no record exists (`record: null`), the row `"The word that records it"` is absent.
  - Any `401` or `403` from either read forwards to `onReadStatus`.

## Concepts touched

The Explorer reads these firmware concepts and writes none of them (PRD §7.5). Each handle takes the instance's assistant key, resolved at runtime and never hardcoded (house rule).

- `39998:<SBA>:relationship` and `39998:<SBA>:relationship-type`: typed Neo4j relationships, their own properties, and the words that record them (via `nodeFrom`, `nodeTo`, and `relationshipType` tag nodes or `relationship` JSON section).
- `39998:<SBA>:concept-header`, `39998:<SBA>:superset`, `39998:<SBA>:set`, `39998:<SBA>:json-schema`, `39998:<SBA>:property`, `39998:<SBA>:graph`, `39998:<SBA>:word`: the structure and placement that determine `RT1`–`RT12` plain sentences and `B13` rule (f) trail reconstruction from `from`.

## Out of scope

- Every change to the graph, every publish, and every read of a relay (D3).
- Linking non-word ends (`tag node`, `change entry`, `person node`, `placeholder`, `outside every concept`) from `"From"` or `"To"` beyond `/explorer/node/{key}` (word/non-word detail pages arrive in queue stories 15 and 16).
- The relationship preview in the preview panel: queue story 25.
- Hints on labels/terms and the terms panel: deferred to a later phase (PRD D58).
- `RL2` wording/firmware reinstall control: outside Explorer first-version scope.

## Open questions

None open for product review. Queue story 13 carries no open product questions (`D4`, `D44`, `D46`, `D57` calls 24 and 53, and `D59` are already settled); engineering decides the read endpoint shapes, route-step spelling for relationship trail steps, and `no-document` handling at Architecture (`ADR 0003`).

## Linked artifacts
- ADR: [0003-a-relationships-page.md](../../decisions/tapestry-explorer-connections/0003-a-relationships-page.md)
- Test plan: [7-a-relationships-page.test-plan.md](7-a-relationships-page.test-plan.md)
