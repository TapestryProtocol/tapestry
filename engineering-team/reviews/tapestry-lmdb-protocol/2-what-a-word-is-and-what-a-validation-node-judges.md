# Review: Story 2 — Ratify what a Word is, and what a validation node judges

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-04
**Diff:** `git diff 2dac868c1..HEAD` (commits `e73d0017c` story draft; `1027030ce` story approved; `1069c56e3` ADR proposed; `ff2f44de4` ADR accepted; `9c2bbb866` implementation; `ed6883099` ledger note), branch `A10.54.b-what-a-word-is`, HEAD `ed6883099`. 8 files, all `.md`.
**Mode:** docs mode (protocol-spec-workflow "Docs-mode rules"). There is no test plan. This review audits accuracy, cross-references and ADR conformance, and `npm test` is run as a regression check.
**Inputs:** story `stories/tapestry-lmdb-protocol/2-…` (AC-1 to AC-7, "Checks for the Reviewer", Deviations); ADR `decisions/tapestry-lmdb-protocol/0002-…` (facts 1–9, Options A–D, Decisions 1–11, "Decided, and built today", Implementation notes 1–6); the design, `docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md` §3 (C1, C2), §5 and §6; ADR 0001 for the points it left to this story.
**How it was done:** by a reviewer with no view of the session that wrote the change. Every result below comes from a file read or a command run for this review. Claims about today are checked against `2dac868c1`. The owner's glossary and his instance's nodes were read live on david.tapestry.ninja (GET requests only), and staging's summaries were read again. The reviewer wrote this file only: the session commits it and applies the bookkeeping.

"ADR" alone is ADR tapestry-lmdb-protocol/0002. Line numbers are at HEAD unless marked "base".

## Quality gates (run by reviewer, not trusted)

- [x] `npm test` with `GATE_LABEL=reviewer-lmdb-2`, started on the clean tree at `ed6883099` before this file existed. It ran 15:16:41–15:34:55Z. No other gate overlapped it: no run in any worktree's `tmp/gate-runs/` does (the last, `offload-guard-impl-2`, finished at 15:16:16Z), and at 15:30Z the only `node test/test.js` process was its own. `npm run gate:status -- --label reviewer-lmdb-2`:
  `20261204T151641Z-16589-2d29 [reviewer-lmdb-2] started 2026-12-04T15:16:41.484Z on ed688309 — FAIL, exit 1, 9246 passed, 57 failed, 659 skipped, 499/499 suites; failed: router-stream-limit-on-connect, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr, operations/lifecycle/migrate-job`
  - **Nine are the environmental ones.** The 8 `operations/export/*` suites fail on `Cannot find package 'micromark'`, which this worktree's `node_modules` lacks. `router-stream-limit-on-connect` fails in a BSD `sed` call (`invalid command code f`). Neither cause can come from a diff of `.md` files.
  - **The tenth, `operations/lifecycle/migrate-job`, failed K3 and K4** ("the harness run (exit 1) wrote no result"), as in both of the implementation's runs. Run alone through the gate engine, it passes on the change: `20261204T153522Z-40013-aeb5 [reviewer-lmdb-2-migrate-job-alone] started 2026-12-04T15:35:22.632Z on ed688309 — PASS, exit 0, 6 passed, 0 failed, 0 skipped, 1/1 suites`. It passes on the base copy too: `20261204T153603Z-40145-4256 [reviewer-lmdb-2-migrate-job-alone-base] started 2026-12-04T15:36:03.815Z on an unknown commit — PASS, exit 0, 6 passed, 0 failed, 0 skipped, 1/1 suites`. The commit reads as unknown because the copy is an export, not a checkout. Its `src`, `test`, `firmware`, `BIBLE.md` and `package.json` (1,728 files) hash-equal `2dac868c1`'s blobs, checked for this review. The suite reads no `.md` file (`git grep` of the test file).
  - **No regression.** No full-gate record of the base exists. So the comparison is: nine suites fail for causes outside the diff, and the tenth passes alone on both trees. The diff holds no code.
- [x] `bash scripts/harness-lint.sh` before this file existed: `harness-lint: clean (0 violations)`, exit 0.
  - **First run after writing:** one L1 violation. The template puts "On PASS" after the Verdict, and the lint read this review as PASS-final (harness friction 4).
  - **With "On PASS" moved above the Verdict,** as story 1's review has it: `harness-lint: clean (0 violations)`, exit 0.
- [x] CLAUDE.md, AGENTS.md and `scripts/harness-budgets.txt` are unchanged by the diff. CLAUDE.md is 190 of 190.
- [x] Docs only. `git diff --name-only 2dac868c1..HEAD` lists 8 files, each `.md`. Nothing under `src`, `ui`, `test`, `firmware`, `setup`, `scripts`, `protocols`, `docker` or `.claude`, and `docs/GRAPH_RULES.md` is untouched.
- [x] Cross-references. All 17 relative links on added lines resolve, and 3 external links are not fetched. BIBLE.md has the same 190 headings at the base and at HEAD, so its table of contents is unchanged and §29's anchor stands. Each §-pointer in the new text lands on a section that says what it is cited for (§9, §10, §29, §30). The **Last updated** line (`BIBLE.md:8`) has a new first entry, and every earlier entry is kept byte for byte.
- [x] Has staging moved: yes. `git ls-remote` at about 15:29Z gives `0b87cc21e`, which is PR #255 (tapestries #8), not `2dac868c1`. It was read without moving a ref (`git fetch --no-write-fetch-head --refmap=`). It adds one row to the BIBLE's API table and touches no other file this diff touches. `git merge-tree --write-tree HEAD 0b87cc21e` reports no conflict. BIBLE line numbers below are this branch's.
- [ ] `npm run test:playwright`: not applicable. No UI changed.
- [ ] _Lint not configured — skipped._ _Typecheck not configured — skipped._ _Build not configured — skipped._

## Spec adherence (acceptance criteria)

| AC | Verdict | Evidence |
|---|---|---|
| AC-1 the ADR | Met, with non-blocking 6 | Decisions 1 and 6 quote C1 and C2 from the handoff doc's §3 (ADR:145, :184). Statements are marked under the legend at ADR:137–141. Options B, C and D are weighed, B being the canon's present answers (ADR:91–126). Decision 8 names each record it amends (ADR:204–222). Decision 4 says how far it answers what ADR 0001 left, with OPEN.md row 137 part by part (ADR:165–174). Decision 11 lists what it leaves open and decides none (ADR:253–274). The table at ADR:276–284 says what each statement needs built, and ADR:310 says no reinstall. A few readings in Decision 4 carry no mark (non-blocking 6). |
| AC-2 what a Word is | Met | `BIBLE.md:2015`, `:2022–2028`; §21 *Word* (`:1776`). A node is a Word iff its validation node is a JSON Schema. A file is not a Word, and it is still an element of a concept (D9 stands). A node has one format. Only a Word has a tapestryJson, and the derive step builds none for a node that isn't one. |
| AC-3 what a validation node judges | Met | `BIBLE.md:2043–2053`; §21 *validation node* (`:1774`). It judges the whole node, a state belongs to a node, and the Packed and Expanded lines are as AC-3 has them. The row for either state gives the tapestryCacheJson (ADR 0020a, Decision 1, named by ADR 0001's Decision 4). |
| AC-4 decided apart from built | Met | Status note `:2005`. Today's account `:2071–2075` gives AC-4's facts: the derive step works by label, rule 7 judges a node's JSON, firmware has no other method's type and ships no image validation node, and only JSON Schema is checked. "No node records a state" is in the obligation's Status line (`:2123`). Each new obligation has a Status line (`:2120–2123`). §10 (`:496`) and §21 (`:1774`, `:1776`) say "ratified and not built". §10's rule 4 (`:487`) keeps its words. No §29 model sentence says an instance does something it doesn't. |
| AC-5 the records this amends | Met | ADR 0020a gains a line at Decision 1 (`:128`) and at Decision 4 (`:155`), and its own words stay. §29's last line names only story 3 (`:2148`). The handoff doc stays 🔴 OPEN, and its header (`:3–4`) and §0 (`:14–15`) agree. The epic's lines for stories 1 and 2 are at `:20–21`, and OPEN.md row 137 has its dated note (`:170`). |
| AC-6 the glossary's part | **Not met in full: blocking 1** | Each of the ten entries the story names is checked, and Decision 10 says what each must then say (ADR:233–246). The rule *validation* and the concept *validation method* with its elements are named (ADR:248–251), and nothing on the instance changed. But the ADR doesn't list all "the glossary entries this decision changes": it misses *concept graph* and *knowledge graph*, and on the same instance, the relationship type *class thread validation*. |
| AC-7 what stays | Met | No code, firmware, config or wire format (file list), and no reinstall (ADR:310). The rulebook is untouched, and Decision 9 says what rules 7, 8 and 12 must say. C7 to C9 and R1 to R6 are not ratified: `:2148`, and §29 has no Reduced state or Atom. D9 stands (ADR:148), and ADR 0001 is not amended. Nothing says what happens to a node that doesn't fit, and CLAUDE.md is unchanged. |

**The story's "Checks for the Reviewer"** (story:101–107).

- Each claim about today's code, firmware or docs is true on the base: **holds**, except for three slips in the ADR (non-blocking 1, 2 and 3).
- Every quotation is word for word and every `file:line` holds: **holds** (counts below). The story asks for a second reader, independent of the review. That is not this review's to supply.
- A search of the docs for statements that say the opposite: **done**, below. It finds nothing more to amend.
- Table of contents, §-links, anchors and Last updated: **hold.**
- CLAUDE.md not changed: **holds.**
- `harness-lint`: **holds.**
- No suite fails that passes on the base: **holds.**

## Claims adherence (docs mode)

| Claim (where) | Verified against | Result |
|---|---|---|
| What a validation node, a validation thread and a validation method are, and the rule *validation* (fact 1, ADR:30–34) | The glossary's *validation node*, *validation thread*, *validation method* and the rule *validation*, read live on 2026-12-04 | True, word for word |
| 46 concept folders, each with a `json-schema.json`, and `IS_THE_JSON_SCHEMA_FOR` joins a JSON Schema to its header (fact 2; `BIBLE.md:2073`) | `firmware/versions/v1.0.0/concepts/*` and `BIBLE.md:249` (base) | True |
| Fourteen relationship types, and one between a validation node and a header (fact 2; `BIBLE.md:2073`) | `concepts/relationship-type/elements/` holds 14. Only `core-node-json-schema` has `nodeFromType: jsonSchema` and `nodeToType: conceptHeader` | True |
| The owner's three others were "made on 2026-11-20 and not in firmware", and "No edge of the three is in the graph yet" (fact 2) | The glossary's *class thread validation*, and the three types on his instance, whose nodes carry 2026-11-20 | True as quoted. That no edge exists is the glossary's word and was not queried (Not verified) |
| "No code or firmware in this repo names one", and the test's type is "made-up" (fact 2, ADR:37) | `test/word-elements-fit-the-installed-word-schema.test.js:235–240` (base) | The test copies the owner's real type: non-blocking 2 |
| The descriptions of `word` and `image`, `image`'s schema and its `path`, and `image` under `word`'s superset with sixteen others (fact 2) | `concepts/word/concept-header.json`, `concepts/image/*.json`, and `manifest.json` `sets.words` (17), at the base | True |
| Staging's counts: `image`, `image-type` and `image-validation-script` 0; `node-type` 2 (the headers of `word` and `image`); `validation-tool` 46; `word` 507; `json-schema` 46; `validation-tool-type` 2; `graph-rule` 12 (facts 2–3, ADR:65–71; story:111–119) | Staging's `/api/concept-graph/summaries`, read again on 2026-12-04; `manifest.json` `elements.node-types` | True, unchanged since 2026-12-03 |
| ADR 0020a's fact 7, and rule 8's words on where `word`'s thread reaches (fact 3) | ADR 0020a:50 (base); `docs/GRAPH_RULES.md`, rule 8 | True |
| §10's rule 4, and ADR 0020a's "Every reader judges this one document" (fact 4) | `BIBLE.md:485` (base); ADR 0020a:126 | True |
| Rule 7 sets aside the `graphContext` problems in a write and judges the stored tapestryJson in a check, and `graph map-fields` corrects properties from the JSON (fact 4; `BIBLE.md:2075`, `:2123`) | `docs/GRAPH_RULES.md`, rule 7; ADR graph-operations-foundation/0005 | True |
| The derive step picks a deriver by label: `set.js` for `Set` and `Superset`, `word.js` for five labels, each building a `word` block and a `graphContext`, none for `NostrUser` or `NostrEventTag`, and a node's concepts play no part (fact 5; `BIBLE.md:2074`, `:2121`) | `src/lib/tapestry-derive.js:39–78` (base), where `deriveNode` returns null with no deriver; `src/lib/derivers/index.js:14–23` | True |
| The canon's statements (fact 6) | `BIBLE.md:2009`, `:1771`, `:1740`, `:492`, `:1733`, `:2104` (base); `protocols/drafts/tapestry-concepts.md:19`, `:164`; ADR 0020a:147; the glossary's *word* | True, word for word. The list of glossary entries is incomplete (blocking 1) |
| The search found two more lines, §16's and §19's (fact 6, ADR:56) | This review's own search, below | True of what needs a change. The search finds other lines too, and none needs one (non-blocking 7) |
| What ADR 0001 left to this story (fact 7) | ADR 0001:276, :336, :293 and :214, and its Decision 13 (base) | True, word for word |
| The rulebook is firmware made by `graph-rules.js`, and the header's sentence (fact 8) | The header of `src/firmware/graph-rules.js` (base) | True |
| What the owner settled at the planning gate (fact 9) | story:150–157 | Matches the story. The owner's words themselves are not verified |
| C1 and C2 in the owner's words (Decisions 1 and 6) | The handoff doc's §3: C1 at `:64–70` and C2 at `:72–79` (base) | True, word for word |
| The drafting positions (Decisions 2, 4, 7 and 11) | The handoff doc's §3, its §5 at `:200` and `:203`, and its record of the deck's slide 2 | True |
| D9's wording (Decision 1) | `docs/GRAPH_OPERATIONS_DESIGN_HANDOFF.md:77` | True |
| The description of `property.type` (Decision 7; `BIBLE.md:2051`) | `concepts/property/json-schema.json` (base) | True |
| "every node built with JSON is a Word" (Decision 8, ADR:219) | The ADR's own Decision 3 and fact 5 | Contradicted: non-blocking 3 |
| §8's line stays true (Decision 8; `BIBLE.md:454`) | Base and HEAD | True, and unchanged |
| "These are the entries this decision changes" (Decision 10, ADR:231) | All 64 glossary entries read live, and the instance's relationship types and the concept *validation method* | Incomplete: blocking 1 |
| Neither Word nor a concept is a Neo4j label today (Decision 11 f, ADR:271) | 17 firmware headers set `nodeLabelRequired: true`; `src/api/io.js:411–412`, `:545–550`; `BIBLE.md:230–233` | False for a concept: non-blocking 1 |
| `create-concept` makes all eight core nodes (ADR:282) | `BIBLE.md:511` (base) | True |
| No firmware reinstall is needed (ADR:310) | The diff | True |
| CONCEPTS.md defines neither Word nor validation node (ADR:388) | NosFabrica/protocols `CONCEPTS.md`, read through `gh api` (last commit 2026-11-29) | True |
| Story 1 was merged into staging on 2026-12-01 by #234, and is on main since (epic `:20`) | Merge `fe4c44887` (2026-12-01T15:26:56-06:00), an ancestor of `origin/main` | True |
| The ledger note (`ledger/2026-11-29-update-node-shared-load-flake.md`) | Records `20261204T133615Z-79101-22a7`, `20261204T140118Z-34585-0676`, `20261204T140725Z-49502-ed30` and `20261204T140529Z-48972-30cb`, and every worktree's `tmp/gate-runs/` | True. Each failure and message is as said. The first run overlapped `review-tapestries-8` (13:06:23–13:51:57Z) for about 16 minutes. The commits differ from the base in `.md` files only. The note adds one paragraph and changes nothing else |

**Quotations and citations, counted.**

- **The ADR holds 97 quoted strings,** extracted by script. 94 are found, after markdown and whitespace are normalized, in a corpus of the cited base files, the 64 glossary entries and the instance nodes read today. Each of those was then read against the source the ADR names. The other three are new wording that Implementation note 2 prescribes (`BIBLE.md:1707`, `:1777`, `:1744`), not quotations of a source.
- **The story holds 51,** and 48 are found the same way. The other three aren't quotations of a source:
  - the owner's reply at the gate, "Approved. Enter architecture", which no file can verify;
  - a wording choice (story:164);
  - the BIBLE's new bullet (`BIBLE.md:2073`).
- **The BIBLE's new text** quotes three of §29's own headings, and each exists.
- **`file:line` citations:** the ADR has 19, 17 of them distinct, and the story adds `BIBLE.md:1768`. All 18 hold at the base.

## ADR adherence

- [x] **The files changed match the Implementation notes,** and nothing else changed:
  - §29 (note 1): the status note, the opening, the tapestryValue row, *What a Word is* with Decisions 1 to 5 in order, "One schema, two documents", *What a validation node judges*, the decisions line, today's account, two obligations, eight open lines and the closing line;
  - §9, §10, §19's item 3 and four rows of §21 (note 2), with §16, §8 and §6 unchanged;
  - the two pointer lines (note 3);
  - the handoff doc's Status, "Partly ratified" and §0 (note 4);
  - OPEN.md row 137 (note 5) and the epic (note 6).
- [x] **Each sentence is either the model or today's account.** The model's sentences are rules. Today's are in "What an instance does today", the obligations' Status lines and the rows' "Ratified, not built:" clauses. §9's line says "as every concept today is" in the same sentence. That is true, and the note prescribes it word for word.
- [x] **Nothing settles what Decision 11 holds open.** Neither drafting position that question 4 asks about is in the BIBLE: no superset sits "outside" Word's, and no Word "points at" a file's node, except as the open question at `:2139`. §29 has no Reduced state and no Atom.
- [x] No new dependency, tool or firmware.

## The five Deviations (story:191–195)

All five are sound, and each is inside the ADR's decisions.

1. **_What a Word is_ follows the three bullets under the table** (`:2018–2020`). The bullets explain the table, and the note's "after that table" allows it.
2. **`element-fits-schema` for "rule 7".** BIBLE §10's own rule 7 is "No hard duplication" (`:490`), so "rule 7" would mislead there.
3. **`image-validation-script`.** `manifest.json` `elements.validation-tool-types` lists `json-schema` and `image-validation-script`, and the latter's folder has no elements. Without the line, `:2073` would read as if firmware named no other kind.
4. **Reduced and Atoms are left out.** Both are the research half's (ADR:201, :261, Out of scope).
5. **Question 4 joins the handoff doc's open list.** See fact 9 (ADR:63).

## The owner's glossary

- **All 64 entries were read on 2026-12-04:** the 55 of the concept `tapestry glossary entry`, and the nine in the set "core tapestry protocol glossary entries": decentralized linguistic consensus, entity, graph, loose consensus, node, peer, pointer, relationship and tapestry protocol. None of the nine speaks of validation.
- **The ADR's entries.** Each entry and text that Decision 10 quotes holds word for word, and so do the instance items under it: the rule *validation*, the three method elements' "Expects the tapestry value to be", and the rule's first example. None yet says what Decision 10 asks, which is as AC-6 wants: no write in this story.
- **The entries it misses** are blocking 1. *violation*, *concept* and *graph context* also speak of a JSON schema or a node's tapestryJSON. They give examples or describe the full concept, and need no change.

## The search for statements that say the opposite (story check 3)

The search covered every `.md` file in BIBLE.md, README.md, AGENTS.md, `docs/`, `protocols/`, `design-philosophies/` and `engineering-team/decisions/` at the base, 476 files. It looked for "every", "each" or "all" with "node" or "nodes", on a line that also says tapestryJson, JSON, `word`, word-wrapper or validat-. It found 71 lines. Beyond fact 6's list and the lines of §16 and §19:

- **ADR 0020a's own lines:** fact 1 (`:23`), Concepts touched (`:79`), Options (`:88`, `:105`), the Decision's lead (`:121`) and Consequences (`:193`). They belong to the record this ADR amends, and its pointer lines at Decisions 1 and 4 (`:128`, `:155`) carry the amendment, as ADR 0001's did.
- **ADR 0001** (`:84`, `:276`, `:322`, base). It quotes ADR 0020a's "Every node has tapestryJson" and left the point to this story by name. It is not amended (AC-1).
- **ADR graph-operations-first-slice/0020:290,** "Every node is a word through the word block its own write makes". It speaks of the elements create-element writes. A concept with a JSON Schema reaches each one, so each is a Word under C1 too.
- **The design handoff's conjecture,** "for each and every node" (`docs/GRAPH_OPERATIONS_DESIGN_HANDOFF.md:218`, `:226`). It is the research half's.
- **Lines about reads, or about what is stored today:** pins-and-pinnings/0001:37 and :137; graph-operations-first-slice/0043:130; `BIBLE.md:180`, `:2068` and `:2070` (base); `docs/GRAPH_RULES.md:130`. They stay true as written. The text of rules 7 and 8 is Decision 9's.

None needs a change beyond what the ADR names.

## Concept-graph integrity

- [x] **Handles** are in the form `39998:<SBA>:<slug>` (ADR:67–71; story:113–119), with `<SBA>` resolved at runtime (`GET /api/assistant/pubkey`). No added line holds a literal pubkey (no 64-hex string).
- [x] **Firmware reinstall:** none needed. The diff changes no concept definition (ADR:310).
- [x] **No new code,** so nothing has to orient via `/summaries`. The records' counts come from staging's summaries, which this review read again.

## Things tests can't catch

- [x] **No secrets.** The 518 non-blank added lines hold no 64-hex string, nsec, npub, IP address, e-mail address or token.
- [x] **No debug output or commented-out code.** The diff is docs only.
- [x] **The four principles.** C2 says what validity is. AC-7 keeps rule 7's write-time scope (the owner's and the admins' own writes), and the BIBLE says nothing of refusing anyone's event. No global view or per-POV column is introduced. Under principle 4, nothing here moves, drops or rebuilds stored data.
- [x] **No write to the owner's instance or to Loom.** This review read david.tapestry.ninja with GET requests only.
- [ ] Concurrency, input validation: not applicable.

## House rules check

- [x] **Concept Graph API authority respected:** staging's summaries and the owner's instance's concept-graph routes.
- [x] **No new lint, typecheck or build tooling.**
- [x] **No `LEGACY_*` constant touched** (ADR 0015).

## Findings

### Blocking

1. **ADR:231 (Decision 10) and ADR:53 (fact 6): "These are the entries this decision changes" does not hold.** The list misses glossary entries on david.tapestry.ninja that state what Decisions 5 and 6 change.
   - ***concept graph*.** Its definition gives validity's fifth criterion as "the [tapestry value] of every node validating against each of its validation nodes". Decision 6 makes that the whole node. Its alternate definition calls a concept's concept graph "One of the eight core nodes every concept has". Decision 5 makes the eight a concept's whose elements are Words, as the ADR's own row for *core nodes* (ADR:246) says.
   - ***knowledge graph*.** It differs from a concept graph in not having "to have its nodes' [tapestry values] validate against their validation nodes" (Decision 6).
   - ***fully reduced state*.** "In the owner's model of 2026-11-20, an element's tapestry value is what its validation nodes judge, for a word its tapestry JSON." It is dated, so it may stand as history, but it reads as the model.

   The ADR's second list (ADR:248–251) covers items on the same instance that aren't glossary entries, and it misses two:
   - **The relationship type *class thread validation*** (`39999:<owner>:class-thread-validation-c33fd50a`, alias `IS_THE_VALIDATION_NODE_FOR`). Its description says "the tapestry value of each element at the end of the concept's class threads must validate against the node". Its JPG and PNG siblings say what format the tapestry value must have, which C1 keeps.
   - **The header of the concept *validation method*:** "A way of checking a node's tapestry value against a validation node, …". ADR:251 names the concept, but it says only what becomes of its three elements' descriptions.

   **Why it matters.** Decision 10 is the worklist for the glossary story, which changes the entries "in one pass after the third ADR, each edit with the owner's yes" (AC-6). As it stands, the glossary's definition of a valid concept graph would still give the criterion that Decision 6 replaces, beside a *validity* entry that has been changed. The ten entries the story names are all checked, but AC-6's first clause is not met: "The ADR lists the glossary entries this decision changes".

   **Asked change:** an amendment to ADR 0002, in the form of ADR 0001's amendments.
   - Add rows for *concept graph* and *knowledge graph* to Decision 10's table, and either a row for *fully reduced state* or a line saying why it stays.
   - Add the relationship type *class thread validation* and the header of *validation method* to the second list.
   - Add *concept graph* and *knowledge graph* to fact 6's bullet "A validation node judges the tapestry value".

   The wording is the Implementer's. The owner accepts the amendment, as he did story 1's. No BIBLE edit follows from it.

### Non-blocking

1. **ADR:271 (Decision 11, f): "No settled decision makes Word, or a concept, a Neo4j label, and none is one today (BIBLE §6)."** This is false for a concept.
   - 17 firmware concept headers set `x-tapestry.neo4j.nodeLabelRequired: true`: json-schema gives `JSONSchema`, property gives `Property`, set gives `Set`, superset gives `Superset`, and so on. `src/api/io.js:411–412` and `:545–550` set that label on each element it wires, and §6's table lists four of them as Derived labels (`BIBLE.md:230–233`).
   - `word` sets it false, so "Word is no label today" holds.

   Optional fix: "Word is no Neo4j label today. Seventeen firmware concepts give their elements one." The BIBLE's open line (`BIBLE.md:2145`) needs no change.
2. **ADR:37 (fact 2) calls the type at `test/word-elements-fit-the-installed-word-schema.test.js:239` "a made-up relationship type".** The test copies the owner's own type, and says so at `:235` ("as the owner's run made "class thread validation""). Its alias, title, `nodeFromType`, `nodeToType` and `category` all equal the instance's. "No code or firmware in this repo names one" also sits right beside it. Optional fix: "No source or firmware names one. A test reproduces the owner's generic type (`…:239`)."
3. **ADR:219 (Decision 8): "every node built with JSON is a Word" contradicts the ADR itself.** Decision 3 says an item imported before its concept, which no concept reaches, is not a Word. Fact 5 and the table's row for Decision 4 say the derive step gives a Word's JSON to any node with one of seven labels, whatever reaches it. The conclusion holds without the clause: §16's "✅" line records what was built, and stays. Optional fix: drop the clause.
4. **`BIBLE.md:2024` and ADR:147 (Decision 1): "The type of the edge … names its method, and the method gives the format."** The owner's generic `IS_THE_VALIDATION_NODE_FOR` "names no method", as the glossary's *validation method* says and fact 1 quotes (ADR:34). So for a validation node joined by it, the model gives no format, and so no answer to whether its elements are Words. Nothing on any instance uses it (fact 2), and Decision 11 doesn't list it. Optional fix: make it an eighth point of Decision 11 and add a line to §29's open list, or write "names its method, when it names one".
5. **OPEN.md:170 ("(a) and (b) stay open") and ADR:365, Implementation note 5 ("(a), (b) and the rest of (c) stay open").** Decision 4 answers (a): "a Word's, by default. The exceptions stay open" (ADR:172). Optional fix: "(a) is answered for a Word, by default, and its exceptions stay open."
6. **ADR:169–174 (Decision 4): several readings carry no mark,** where the legend at ADR:137–141 says each statement is marked. They are "ADR 0020a's Decision 4 becomes: …", "What a node owes the cache table…" and the parts of OPEN.md row 137. They follow from the Drafting line at ADR:167, and the owner has accepted the ADR. Optional fix: mark them "**Drafting,** new at Architecture".
7. **ADR:56: "found the lines above and two more" reads as if the search found nothing else.** The same search finds the lines listed under "The search for statements that say the opposite" above, and none needs a change. Optional fix: add "and others that need no change", naming them or pointing to this review.

### Harness friction

1. **`operations/lifecycle/migrate-job` K3 and K4 fail in a full gate on a quiet machine,** in this review's run, and pass alone on the change and on the base. The ledger note, and staging's new `ledger/2026-12-04-co-tenant-gate-load-fails-suites.md` (which also names migrate-job), put such failures down to another session's gate running beside it. This run had none. A dated line in `ledger/2026-11-29-update-node-shared-load-flake.md` would keep the record whole, and it is the session's to add.
2. **zsh's `:t` and `:r` modifiers after an unbraced variable struck again,** this time in `git show $B:path`: `2dac868c1est/…` reads as nothing found. This is OPEN.md row 237, which is open. The dispatch's warning about zsh names ugrep, not modifiers. No new row is needed: a sighting note on row 237 is enough.
3. **The Reviewer's role and workflow say the Reviewer commits and flips the story to Done,** and here the session does both, as the dispatch said. This is `ledger/2026-10-11-reviewer-dispatch-tools-and-commit.md`, which is open. No new row.
4. **The review template's "On PASS" heading is read as the verdict.** Written in the template's order, this review linted as PASS-final, and L1 reported its story. This is OPEN.md row 272 and `ledger/2026-10-07-on-pass-heading-reads-as-verdict.md`, seen again. The fix used here is story 1's: put "On PASS" above the Verdict. No new row.

## Not verified

- **Anything on Loom:** A10.54.b's state and its decider.
- **The owner's words beyond what the handoff doc and the story record:**
  - his reply at the planning gate (story:150);
  - his acceptance of the ADR on 2026-12-04 (the message of `ff2f44de4`);
  - his acceptance of the drafting positions on 2026-11-30 (ADR:140).
- **That his instance has no JPG, PNG or generic edge.** The glossary says so; no query was made.
- **Whether the texts of *concept graph*, *knowledge graph* and *fully reduced state* read as they do now when planning read the glossary on 2026-12-03.** Their nodes carry 2026-11-18 and 2026-11-19, but `created_at` there doesn't settle it: *pointer*, which the story mentions on 2026-12-03, carries 2026-12-04. Blocking 1 stands either way, since the list is what the glossary story will use.
- **The deck itself** (`.key`). Its quotations are checked against the handoff doc's record of it.
- **The story's second reader,** who is not this review's to supply.
- **The machine's load during each gate run,** beyond the gate records and the process list.
- **A full gate on the base.** None exists; see Quality gates.

## On PASS (same commit)

- [ ] Story `**Status:**` flipped to `Done` in place. **Not on this verdict.** The story stays `Approved` until a later round passes.
- [ ] Completion detection: not on this verdict. Story 3 of the epic is still to come in any case.

## Verdict

**CHANGES_REQUESTED.** One change is required, blocking 1: an amendment to ADR 0002's Decision 10 and its fact 6. No BIBLE edit follows from it. The non-blocking points are optional.
