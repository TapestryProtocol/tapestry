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

## Round 2 — 2026-12-04

**Diff:** `git diff f973cdc89..HEAD`: one commit, `797859217`, which adds Amendment 1 to ADR 0002, changes the ADR's Date line, and makes the edits its part 9 lists (BIBLE §29, OPEN.md row 137, the epic). 4 files, all `.md`. The whole change, `git diff 2dac868c1..HEAD`, is 11 files, all `.md`.
**How it was done:** by a reviewer with no view of the session that wrote the change, or of round 1's reviewer. Each fix is checked as a fresh claim and re-derived from the sources (roles/reviewer.md, step 10), round 1's suggested wordings included. Claims about today are checked against `2dac868c1`. The owner's instance was read again on 2026-12-04, with GET requests only: the 64 glossary entries (the 55 of *tapestry glossary entry* and the 9 of "core tapestry protocol glossary entries"), the 19 relationship types, the concept *validation method* (its header and three elements), the set *relationship types for class thread validation*, and the 16 elements of his concepts *concept graph rule*, *graph rule*, *tapestry protocol rule* and *tapestry principle*.
**Line numbers** in this section are at HEAD, `797859217`. "ADR" alone is ADR tapestry-lmdb-protocol/0002.
**Written by appending.** Round 1 above is as it was committed.

### Quality gates (round 2, run by reviewer)

- [x] `npm test`, on the clean tree at `797859217`, before this section was written. There are two runs, and this round rests on the second.
  - **The first run was slept through.** `npm run gate:status -- --label reviewer-r2-a10-54-b`:
    `20261204T174136Z-41018-1572 [reviewer-r2-a10-54-b] started 2026-12-04T17:41:36.752Z on 79785921 — FAIL, exit 1, 9233 passed, 72 failed, 657 skipped, 499/499 suites; failed: router-stream-limit-on-connect, assistant-taggings-publish, assistant-relay-list-publish, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr, operations/graph/delete-concept, operations/lifecycle/seed-firmware`
    - The power log (`pmset -g log`) has "Entering Sleep state due to 'Low Power Sleep' … Using Batt (Charge:1%)" at 17:42:11Z, 35 seconds into the run, and "Wake from Hibernate … due to acattach" at 18:13:16Z. The run took 51 minutes.
    - Beyond the nine environmental suites, its failures are the harness's 100-second timeouts (`operations/graph/delete-concept` DC0 to DC7 and more, `operations/lifecycle/seed-firmware` SF2 to SF4) and the two live suites' HTTP checks (`assistant-taggings-publish` H1, "This operation was aborted"; `assistant-relay-list-publish` H1, "fetch failed"). So it shows nothing about the diff, either way.
    - No other gate overlapped it: no run in any worktree's `tmp/gate-runs/` does, and no `node test/test.js` process was running when it started.
  - **The second run,** on AC power. `npm run gate:status -- --label reviewer-r2-a10-54-b-2`:
    `20261204T183341Z-64300-dcae [reviewer-r2-a10-54-b-2] started 2026-12-04T18:33:41.216Z on 79785921 — FAIL, exit 1, 9249 passed, 56 failed, 657 skipped, 499/499 suites; failed: router-stream-limit-on-connect, assistant-taggings-publish, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr`
    - Its record says `dirty: false` at `797859217`. It took 14 minutes 24 seconds. The power log has no sleep after the wake at 18:13:16Z, and no other run in any worktree's `tmp/gate-runs/`, or the main checkout's, overlaps it.
    - Beyond the nine environmental suites, one failed: `assistant-taggings-publish`, by its live check H1 ("This operation was aborted"), a request to the local stack, which serves the main checkout and not this worktree.
    - **Alone, it passes.** `npm run gate:status -- --label reviewer-r2-a10-54-b-2-solo`: `20261204T184849Z-79806-ef9a [reviewer-r2-a10-54-b-2-solo] started 2026-12-04T18:48:49.193Z on 79785921 — PASS, exit 0, 20 passed, 0 failed, 0 skipped, 1/1 suites`.
    - **So the gate shows no regression,** which is what docs mode asks of it (protocol-spec-workflow.md, "Docs-mode rules"). The implementation's run found the same (`20261204T172033Z-13131-09aa`, at `f973cdc89` with round 2's edits uncommitted, and its two live suites alone in `20261204T173747Z-34160-22a5`).
- [x] `bash scripts/harness-lint.sh` before this section was written: `harness-lint: clean (0 violations)`, exit 0. After it was appended: the same line, exit 0, with the same INFO and WAIVED lines.
- [x] CLAUDE.md, AGENTS.md and `scripts/harness-budgets.txt`: `git diff 2dac868c1..HEAD` gives no line for any of them. CLAUDE.md is 190 of 190.
- [x] **The BIBLE's headings and table of contents.** 190 headings at the base, at round 1 (`f973cdc89`) and at HEAD, the same line for line; the table of contents block (35 lines) is the same; no added or removed line of the diff starts with `#`. The **Last updated** line (`BIBLE.md:8`) is unchanged since round 1, and its first entry covers round 2's two edits ("with two more obligations and the points left open").
- [x] **Docs only.** Round 2's 4 files and the whole change's 11 are each `.md`. Nothing under `src`, `ui`, `test`, `firmware`, `setup`, `scripts`, `protocols`, `docker` or `.claude`.
- [x] **Cross-references.** The 4 relative links on round 2's added lines resolve.
- [x] **Staging.** `git ls-remote origin refs/heads/staging` gives `0b87cc21e`, which round 1 found too (tapestries #8). The base is its ancestor, and `git merge-tree --write-tree HEAD 0b87cc21e` merges clean.
- [ ] `npm run test:playwright`: not applicable. _Lint, typecheck and build not configured._

### Round 1's findings, re-derived

| Finding | The change | Re-derived against | Result |
|---|---|---|---|
| Blocking 1, Decision 10 and fact 6 | Amendment 1, part 1 (ADR:396–411): rows for *concept graph*, *knowledge graph* and *fully reduced state*; the relationship type *class thread validation* and the header of *validation method* in the second list; fact 6's bullet | All 64 glossary entries, the 19 relationship types, the concept *validation method*, the 16 rule and principle elements and the set of validation types, read live | The five items round 1 named are in, and each is right (next table). **The list is still short:** two more items on the instance and two more glossary entries (round-2 blocking 1) |
| Non-blocking 1, (f) labels | Part 3 (ADR:419) | The 46 firmware concept headers at the base: 17 set `x-tapestry.neo4j.nodeLabelRequired` to true, each naming its label in `oLabels.singular`; `word`'s is false and names `Word`. `src/api/io.js:411–412` and `:545–550` sit in `handleImportExecute`. `BIBLE.md:230–233` are in §6. No file under `src`, `ui/src`, `firmware`, `setup`, `scripts` or `docker` sets a `:Word` label | Resolved. `BIBLE.md:2145` stands |
| Non-blocking 2, the test's type | Part 4 (ADR:421) | The test at `:235` and `:239`, against the owner's node `39999:<owner>:class-thread-validation-c33fd50a`: alias, title, `nodeFromType`, `nodeToType` and `category` are equal. `git grep` at the base: none of the three type names under `src/`, `ui/src/` or `firmware/`; the generic one only in that test, and the JPG and PNG ones only in the handoff doc | Resolved |
| Non-blocking 3, Decision 8's clause | Part 5 (ADR:423) | Decision 3 (ADR:162) and fact 5 (ADR:48) | Resolved |
| Non-blocking 4, "names its method" | Part 2 (ADR:413–417); `BIBLE.md:2024`, `:2147` | The glossary's *validation method* ("names no method"), the owner's relationship type ("It names no validation method, for a node whose method is left unspecified."), and his rule *validation* ("The generic `IS_THE_VALIDATION_NODE_FOR` names none") | Resolved in the ADR and the BIBLE. The handoff doc's count of open points was not brought along (round-2 blocking 2) |
| Non-blocking 5, OPEN.md row 137 (a) | Part 6 (ADR:425); `OPEN.md:170` | Decision 4 (ADR:171–174) and note 5 (ADR:365) | Resolved |
| Non-blocking 6, marks | Part 7 (ADR:427) | The marks of Decisions 1 to 10, and the owner's words in the handoff doc's C1 and C2 (base `:64–79`): each is quoted and marked **Owner** in Decisions 1 and 6 | Resolved |
| Non-blocking 7, the search | Part 8 (ADR:429) | Round 1's section, and this round's own search (below) | Resolved |

### Amendment 1, as a set of claims

It has no acceptance from the owner yet, as ADR:4 and ADR:392 say.

| Part | Checked | Sound? |
|---|---|---|
| Opening (ADR:392–394) | `git diff f973cdc89..HEAD`: above the amendment, only line 4 changed. Round 1 had one blocking and seven non-blocking findings | Sound, but for "Part 1 completes Decision 10's worklist" (blocking 1) |
| 1, the worklist (ADR:396–411) | Each quotation against the live entry, type or header it names, and each change against Decisions 5 and 6 | Each row and item is right. The list is still short (blocking 1) |
| 2, an edge that names no method (ADR:413–417) | Decision 1 (ADR:147), fact 1 (ADR:34), the Consequences (ADR:308), the instance's three texts above | Sound. It changes no rule: it reads a drafting sentence so that it doesn't say the generic type names a method, and adds a question. (h) and `BIBLE.md:2147` say the same, the BIBLE naming the alias. The handoff doc's count lags (blocking 2) |
| 3, labels (ADR:419) | As non-blocking 1 above | Sound. It settles nothing: (f) stays open |
| 4, the test's type (ADR:421) | As non-blocking 2 above | Sound |
| 5, §16's line (ADR:423) | As non-blocking 3 above | Sound |
| 6, row 137's (a) (ADR:425) | As non-blocking 5 above | Sound |
| 7, marks (ADR:427) | As non-blocking 6 above | Sound |
| 8, the search (ADR:429) | As non-blocking 7 above | Sound |
| 9, the edits (ADR:431–435) | The round-2 diff (below) | Each edit is made, and nothing beyond. Short by the handoff doc (blocking 2) |

**Quotations and citations, counted.**

- **The amendment holds 25 quoted strings,** extracted by script. 24 are found in the source each names, once markdown links, emphasis and spacing are normalized, and each was then read in place: the ADR above the amendment, round 1's review, the BIBLE before and after round 2, and the owner's glossary, relationship type and *validation method* header as they read today. The 25th, "Fix all eight", is the owner's reply at the review gate, which no file holds.
- **Its 5 `file:line` citations** hold at `2dac868c1`, and the files are unchanged at HEAD: `src/api/io.js:411–412` and `:545–550`; `BIBLE.md:230–233`; `test/word-elements-fit-the-installed-word-schema.test.js:235` and `:239`.
- **Its references inside the ADR** (facts 1, 2, 5 and 6; Decisions 1, 3, 4, 8 and 11; note 5; the Consequences) each land on the line that says what they are cited for.
- **The ADR's 28 quotations of the instance,** in facts 1 to 6 and Decisions 1 to 11, still hold against today's text.

### The amendment against the rest

- **Inside the decisions.** Part 1 adds rows to a worklist, part 2 adds a question, and parts 3 to 8 correct facts and wording. No rule changes, and nothing Decision 11 holds open is settled: (f) is restated, not answered, and (h) is new.
- **Other places that say what an edge's type does.** ADR:31 quotes the glossary's *validation node*, which still says it. ADR:147 is the sentence part 2 reads. ADR:236, Decision 10's row for *validation node*, says "Its method gives the format", which holds when there is a method. §21's rows (`BIBLE.md:1772`, `:1774`, `:1776`) say the validation node gives the format, not the edge. The handoff doc (`:40`, `:69`, `:88`) says a method names a format. None says the edge always names a method.
- **The count of open points.** `BIBLE.md:2127–2147` lists every point of Decision 11 with (h), and the Consequences' count is read as eight by part 2. The handoff doc's Status block still says seven: blocking 2.
- **The story** is unchanged since round 1. AC-6 is still not met in full (blocking 1). The other criteria stand as round 1 found them.

### The docs against the amendment's part 9

- **Each edit it lists is made:** `BIBLE.md:2024` ("names its method, when it names one"); `BIBLE.md:2147`, a line for (h); `OPEN.md:170`, whose note now says "(a) is answered for a Word, by default: its entry is fully derived, and the exceptions stay open", which is Decision 4's answer; and the epic's `:21`, which says the story is in review and the amendment waits for the owner, and links this review.
- **Beyond its list:** ADR:4, which the amendment's opening names. Nothing else.
- **Missing from it:** the handoff doc's count (blocking 2).

### The owner's instance, read again

- **The 64 glossary entries.** Fifteen are in Decision 10's table now, and each of the other 49 was read in full. *element* and *concept* say what the decisions change (blocking 1). *violation*, *duality* and *graph context*, with the last paragraph of *fully reduced state*, are non-blocking 1 and 2. The other 44 need no change from this ADR. Those of them that speak of validation, JSON, word types or core nodes (*class thread*, *normalization*, *tapestry*, *core nodes graph*, *superset*, *set*, *property tree graph*, *primary property*, *property*, *key*, *name*, *uuid*, *relationship type*, *word type*, *horizontal integration*, *vertical integration*, *reconciliation*, *wrapped data*, *node*, *pointer* and *reduced*) describe concepts of Words, today's stack, BIBLE §10's table as it stands, or the research half: *reduced*'s validator function, and the method that survives reduction, are R1 to R4's (handoff doc §5, base `:211`), as Decision 10 reads the rule's validator function (ADR:250). The other 23 don't speak of them.
- **Nothing in the glossary is newer than 2026-12-04T03:17:02Z** (*pointer*), so every entry read today was there for round 1 and for the amendment.
- **The relationship types.** Of the 19, only the generic type and its JPG and PNG siblings speak of validation, and part 1 covers all three.
- **The concept *validation method*.** Its header's description field and its `conceptHeader.description` both read as part 1 quotes. Its three elements read as Decision 10 quotes.
- **His rules and principle.** His concept graph rule *validation* is in Decision 10. His tapestry protocol rule *validation* is not (blocking 1). His concept graph rule *reducibility* ends with the conjecture of non-blocking 2. *no-orphaned-nodes* (both), *normalization*, *tapestry-key*, *enumeration*, *no-dead-links*, the six graph rules and the principle *tolerance* need no change from this ADR.

### The search for statements that say the opposite (story check 3), again

- **This round's own search,** to check part 8: lines with "every", "each" or "all" before "node" or "nodes" that also say JSON, tapestryJson, word-wrapper, `word` or validat-, over BIBLE.md, README.md, AGENTS.md, `docs/`, `protocols/`, `design-philosophies/` and `engineering-team/decisions/` (with `done/`) at the base: 92 lines.
- **Each is one of:** a record the ADR names (`BIBLE.md:454`, `:1577`, `:1703`, `:1740`, `:1771`; ADR 0020a; `protocols/drafts/tapestry-concepts.md:19`); today's account or a read; the rulebook, which Decision 9 covers (`docs/GRAPH_RULES.md:123`, `:130`, `:138`, `:185`); or the research half's conjecture (`docs/GRAPH_OPERATIONS_DESIGN_HANDOFF.md:218`, `:226`).
- **One record round 1 didn't name:** ADR graph-operations-first-slice/0047, rule 12's record, which reports a node with no JSON as `no-json` (base `:154`, `:190`). Decision 9 has rule 12 leave a node that isn't a Word out, uncounted (ADR:228). That changes with the build that changes the rule, and needs nothing now.
- **So part 8 holds:** nothing in the repo's docs needs a change beyond what the ADR names.

### Round-2 findings

**Blocking**

1. **ADR:394 and ADR:396–411 (Amendment 1, part 1): "Part 1 completes Decision 10's worklist" does not hold.** By the test part 1's own rows pass, four more items say what Decisions 4 to 6 change.
   - **On the instance, the tapestry protocol rule *validation*** (`39999:<owner>:validation-2ff08e23`, the element of his concept *tapestry protocol rule* made 2026-12-04T03:34:21Z, before the ADR's acceptance and before round 1). Its description: "For any given validation thread, the class thread element node must follow the formatting rules spelled out in the validation node. In the Brainstorm implementation of the tapestry protocol, this means that the tapestryValue (which could be JSON, PNG, mp4, etc) should validate against its validation node or nodes (e.g. each of its JSON schema nodes)." Its first sentence already speaks of the node. Its second is the reading Decision 6 replaces, as in the summary of his concept graph rule *validation* (ADR:250). It is his newest statement on validation, made after C2, so whether he means the second sentence to stand for the implementation is a question for him at the gate, as well as a row.
   - **On the instance, the set *relationship types for class thread validation*** (`39999:<owner>:relationship-types-for-class-thread-validation-24c42f37`, 2026-11-20), the set of the relationship type part 1 adds. Its description: "The relationship types that run from a validation node to a concept header, each saying that the tapestry values of the concept's elements must validate against that node. All but the generic one also name the method." The first sentence is the wording part 1 changes for the type itself (ADR:408). The second agrees with part 2.
   - **The glossary's *element*:** "The element's word type is the concept's own type (e.g., `coffeeHouse`), not a generic "element" type." By Decision 4 a node that isn't a Word has no tapestryJson, and by Decision 9 "no word types to hold" (ADR:228), while every node stays an element (ADR:148). So it holds for an element that is a Word.
   - **The glossary's *concept*:** "The concept's concept graph, one of its core nodes, records this structure.", and its "Alternate definition 1: the full concept", which takes in "the JSON schema, which says what an element's data looks like; the property tree; the rest of the concept's core nodes". By Decision 5 a concept whose elements aren't Words has no JSON Schema, and what it has in place of the core nodes is question 4. It is the change part 1 makes to *concept graph*'s "One of the eight core nodes every concept has" (ADR:402), and the one BIBLE §9 took (`BIBLE.md:464`). Round 1 read *concept* as needing no change. This round reads its definition as making the same claim.
   - **Why it matters,** as in round 1: the glossary story works from Decision 10, and AC-6 asks the ADR to list "the glossary entries this decision changes" and what on the instance "says the same without being a glossary entry".
   - **Asked change:** in Amendment 1, which the owner has not accepted and so can be revised in place: the rule and the set in the second list, rows for *element* and *concept*, and fact 6's bullets naming them where each belongs. The wording is the Implementer's. No BIBLE edit follows.
2. **`docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md:4`: "seven that ADR 0002 found (its Decision 11)".** Part 2 gives Decision 11 an eighth point, found at review, and reads the Consequences' "seven" as eight (ADR:415–417), and `BIBLE.md:2147` lists it. The handoff doc's Status block, the lines a session reads first, still counts seven, and part 9 doesn't list it. **Asked change:** count eight there (seven found at Architecture and one at review), and add the handoff doc to part 9.

**Non-blocking**

1. **The glossary's *violation*:** "An element whose tapestry value lacks a field its concept's JSON schema requires is one violation of the rule validation." It holds for a Packed Word, and for a field that isn't marked. For a marked field on an Expanded Word, Decision 7 reads the property, and whether the tapestryValue must also hold the field is open (ADR 0001, Decision 13; `BIBLE.md:2136`). Optional: a row saying it becomes the node, as its state requires.
2. **The conjectures in the glossary's *duality*, *graph context* and the last paragraph of *fully reduced state*, and in his concept graph rule *reducibility*,** speak of every node's JSON or `graphContext`: "the complete set of (tapestryKey, fully-derived JSON) pairs", "the `graphContext` of every node", "derive every node's tapestry JSON" (*fully reduced state*, and the rule's "Why it matters"). By Decision 4 only a Word has a tapestryJson (ADR:165). The conjectures are the research half's (the Tapestry Graph Conjecture is R1's question, handoff doc base `:153`), and ADR 0001's row for *duality* is about other lines. Optional: a line in Decision 10 saying they are the research half's to restate, as ADR:250 does for the rule's second example.

**Harness friction**

1. **The first gate run was slept through,** this time by a low-battery sleep 35 seconds in, not a closed lid. Its record reads as an ordinary FAIL with four suites beyond the environmental nine. This is `ledger/2026-12-01-slept-gate-run-reads-as-fail`, which is open, seen again. Its second fix shape, a no-sleep assertion, would not have held against a sleep at 1% battery, so the engine's mark is the one that would have caught it. A sighting note on the row is the session's to add.

### Not verified (round 2)

- **The owner's words:** "Fix all eight", and any acceptance of Amendment 1.
- **Whether he means the second sentence of his tapestry protocol rule *validation* to stand** for the implementation (blocking 1).
- **That no edge of the three is on his instance.** The glossary says so. The public routes can't search by an edge's type, and no other query was made.
- **That nothing was written to his instance in this round.** No node read today is newer than 03:34:21Z on 2026-12-04, which agrees, but doesn't show it.
- **Anything on Loom.**
- **The merged tree's suites.** Staging's commit is not in this branch, and no run was made on a merge: the trial merge is clean.
- **The independent check** was applied after this section was written: see "Round 2: independent check" below. It verifies the third item of this list.

### On PASS (same commit, applied by the session)

Not applicable in this round. The story stays `Approved`.

## Round 2 verdict

The blocking finding of round 1 is answered for the five items it named, and its seven smaller points are answered. Amendment 1 is sound in every part, but its claim to complete Decision 10's worklist: two items on the owner's instance and two glossary entries still say what the decisions change and are not on it. The handoff doc still counts seven open points where Decision 11 now has eight.

**CHANGES_REQUESTED**

### Round 2: independent check

Applied (workflow 5, "Optional: an independent check before the commit"). A read-only checker worked apart from this round, with no sight of its section. It read the working tree while round 2 was uncommitted, and then found HEAD `797859217` byte-identical to what it read. Each of its points was checked here against the sources. Above, only the "Not verified" line on this check is changed. Where this block differs from the text above, this block replaces it.

- **It found blocking 2 on its own,** and nothing that turns either blocking finding.
- **It found two glossary entries that say what the decisions change, and both hold.** This round's section had listed them as needing no change, against its own test. They join blocking 1. Of the two weaker cases it named, one is in blocking 1 already, and the other holds in part (non-blocking 4).
- **It raised four smaller points, and each holds, one of them in part.** They are non-blocking 3, 5 and 6 below, and "What rests on the owner's acceptance".
- **It verified that no edge of the three is on the owner's instance,** which this round had left unverified, and this round repeated its scan.
- **It never saw this section,** so this section's own counts, line numbers and attributions have no second reader.

**Its counts, and what was checked here.**

- ADR 0002: 122 quotations, 97 in the accepted text and 25 in Amendment 1. 121 are found in their sources, and the 122nd is "Fix all eight". 24 citations, 21 of them distinct and 5 in the amendment, all holding.
- The story: 51 quotations, 50 found, and the 51st, "Approved. Enter architecture", is the owner's reply at the planning gate. 11 citations, all holding.
- The lines the change adds: 20 quotations in the BIBLE; 3 quotations and 2 citations in OPEN.md row 137; 1 quotation in the handoff doc. All hold.
- Checked here: its 25 for the amendment are this round's 25. Four of its quotations of the story are at the base where its table says: ADR 0001:276, `BIBLE.md:2009`, ADR graph-operations-first-slice/0020a:126 and the handoff doc's `:67`. Four of its citations, read at the base, are what they are cited as: `BIBLE.md:249` and `:485`, `src/lib/derivers/index.js:14–23` and `src/lib/derivers/word.js:62–63`.

**Its points, one by one.**

1. **The handoff doc's count** (`docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md:4`). Holds. It is blocking 2.
2. **ADR:413, "No instance has such an edge (fact 2)."** Holds.
   - Fact 2 (ADR:37) covers the owner's instance, through his glossary's "No edge of the three is in the graph yet", and firmware, whose one type between a validation node and a header is `IS_THE_JSON_SCHEMA_FOR`. "No instance" reaches past both: anyone can publish such an edge, on any instance.
   - The checker read the neighbors of every concept header on his instance (84) and on staging (46), by GET. None has an edge of the three types, and each has one `IS_THE_JSON_SCHEMA_FOR`.
   - This round repeated the scan of his instance with a script of its own: 84 headers, none failed, no edge type with `VALIDATION` in its name, and one `IS_THE_JSON_SCHEMA_FOR` each. The route gives a header's incoming edges too, as the JSON Schemas' show (`BIBLE.md:249`, JSONSchema → ConceptHeader). Staging was not read again here.
   - So "That no edge of the three is on his instance" is verified, for every header his summaries list. Part 2's row in the table above reads: sound, but for that sentence. Non-blocking 3 below.
3. **The worklist.** Holds for two entries, and in part for two more.
   - **The glossary's *superset*,** "It is one of the 8 core nodes for a concept", **and *core nodes graph*,** "A core node containing all 8 core nodes and their interconnections for a concept.", give every concept the eight core nodes. ADR:246 confines that count, for *core nodes*, to "a concept's whose elements are Words", and part 1 does the same for *concept graph* (ADR:402). Every concept has a superset (BIBLE §10, rule 1, `BIBLE.md:484`), and Decision 11 asks where it sits for a concept whose elements aren't Words (ADR:259), so *superset*'s sentence is about every concept.
   - This round's section put both among the entries that need no change, while it put *concept* in blocking 1 for the same claim. They join blocking 1.
   - **The glossary's *element*** is blocking 1 already.
   - **The glossary's *primary property*,** "All element data lives under the primary property's key in the JSON", holds in part, **and *property tree graph*,** "A core node containing the JSON Schema, the Primary Property, and all downstream Property nodes for a concept.", with it. Each speaks of one of the core nodes, which the *core nodes* row confines to concepts whose elements are Words. Neither counts the core nodes or speaks of every concept. Non-blocking 4 below.
   - No other entry gives a concept a count of core nodes. A search of the 64 finds those two, *core nodes* and *concept graph*, which are in the table, and *node type*, whose "word-based concepts get the full 8 core nodes" is already confined.
   - So, of the 49 entries outside the table, four are in blocking 1, five are non-blocking 1, 2 and 4, and the other 40 need no change.
4. **The BIBLE ahead of the owner's acceptance.** Holds for the BIBLE, and not for OPEN.md: see "What rests on the owner's acceptance" below.
5. **The JPG and PNG types** (ADR:408). Holds, as a reading.
   - Each says "the tapestry value of each element at the end of the concept's class threads must be a JPG (JPEG) image, validated against the node by the method JPG", and PNG's alike. The participle makes the tapestry value what is validated against the node. That is the claim Decision 6 widens for a validation node of any method (ADR:184: "the jurisdiction of the validation node should not be limited to the tapestryValue of the element").
   - Part 1 keeps their format, which Decision 1 keeps, and what such a node requires beyond the format is open (`BIBLE.md:2139`). So leaving them is defensible. Non-blocking 5 below.
6. **No contradiction** with Decisions 1 to 11, §21's rows for the validation node and Word (`BIBLE.md:1774`, `:1776`), §29, the story or OPEN.md row 137. That agrees with this round.
7. **Round 1's findings.** It found all eight resolved, with points 2 and 3 above as caveats. That agrees with this round's table, once those two are added.
8. **Its search,** 182 lines at the base to this round's 92, found none that needs a change beyond round 1's list. Its one borderline line, `docs/GRAPH_OPERATIONS_DESIGN_HANDOFF.md:78` (base, unchanged at HEAD), "a universal `word` block, plus one section for each type the node belongs to", is design D9's note on the word-wrapper format, in which every wrapper has a `word` block. ADR:148 reads D9 as standing. No change is asked.
9. **The story's ADR line** (its `:204`), "(accepted 2026-12-04)", doesn't say that Amendment 1 waits. Holds: ADR:4 and the epic's `:21` say it, and the story doesn't. Non-blocking 6 below.
10. **Staging's counts,** which it found unchanged from fact 2's of 2026-12-03, were not read again here.

**Blocking 1, as it now stands.** Six items say what the decisions change and are not on Decision 10's list: on the instance, his tapestry protocol rule *validation* and the set *relationship types for class thread validation*; in the glossary, *element*, *concept*, *superset* and *core nodes graph*. Asked change, in Amendment 1: the rule and the set in the second list; rows for the four entries; and fact 6's bullets naming each where it belongs, *element* under "Every node has a Word's JSON", *concept*, *superset* and *core nodes graph* under "Every concept has a JSON Schema", and the rule and the set under "A validation node judges the tapestry value". The wording is the Implementer's. No BIBLE edit follows.

**The non-blocking points it adds.** All are optional.

3. **ADR:413.** Asked wording, the checker's, tried against fact 2 and the scan: "The owner's instance has no such edge, and firmware no such type (fact 2)."
4. **The glossary's *primary property* and *property tree graph*.** A row for each, saying its sentence is a concept's whose elements are Words, or none, since the *core nodes* row confines them.
5. **The JPG and PNG types.** A clause in part 1: their "validated against the node" becomes each element, as a whole node, as for the generic type, and their format stands.
6. **The story's ADR line** (its `:204`): say that Amendment 1 waits for the owner's acceptance, until he gives it.

**What rests on the owner's acceptance.** This verdict is for the docs as they stand. It is not his acceptance of Amendment 1, which ADR:4 says he has not given.

- **Two BIBLE lines give part 2's reading, and change back if he declines it:** `BIBLE.md:2024`, "names its method, when it names one", and `:2147`, point (h). The status note (`BIBLE.md:2005`) and the **Last updated** line (`BIBLE.md:8`) call §29's model ratified by ADR 0002. Neither line is a decision: one narrows a sentence, and the other adds an open point.
- **OPEN.md:170 rests on the accepted text.** Its new wording on (a) is Decision 4's answer, "(a), when an entry must be fully derived: a Word's, by default. The exceptions stay open." (ADR:172), so it stands either way. Part 6 reads note 5 to agree with it.
- **The epic's `:21`** says the amendment waits, which changes when he decides, either way.
- **If the branch is merged before he decides,** the BIBLE carries those two lines on an amendment that is still waiting, and only the ADR (ADR:4, :392) and the epic say so.

The "On PASS" section above stands as it is: not applicable in this round.

## Round 2 verdict, after the independent check

The verdict is unchanged. Blocking 1 now has six items: the four this round found, and *superset* and *core nodes graph*, which the check found. Blocking 2 stands, and the check found it too. Non-blocking 1 and 2 stand, and 3 to 6 are new, all optional.

**CHANGES_REQUESTED**

## Round 3 — 2026-12-04

**Diff:** `git diff d1e3591ce..HEAD`: one commit, `f46e81847`. It revises Amendment 1 of ADR 0002 in place (its heading, its opening, part 1, one sentence of part 2, and part 9), and makes the three edits part 9 now adds: the handoff doc's Status block, the epic's line for story 2 and the story's line for the ADR. 4 files, all `.md`; 31 lines added, 14 removed. The whole change, `git diff 2dac868c1..HEAD`, is 12 files, all `.md`.
**How it was done:** by a reviewer with no view of the session that wrote the change, or of the reviewers of rounds 1 and 2. Each fix is checked as a fresh claim and re-derived from the sources (roles/reviewer.md, step 10), round 2's asked wordings included. Claims about today are checked against `2dac868c1`. The owner's instance was read again on 2026-12-04, with GET requests only: the 64 glossary entries, his 7 concept graph rules, 6 graph rules, 2 tapestry protocol rules and the principle *tolerance*, the 19 relationship types, the set *relationship types for class thread validation* and its members, the concept *validation method* (its header and three elements), the 2 TIPs, the elements of *node type* and *validation tool type*, the summaries' 90 rows (84 concepts) and the neighbors of all 84 concept headers. By keyword: 207 other records, 77 free-standing sets and the names of 1,075 memory facts.
**Line numbers** in this section are at HEAD, `f46e81847`. "ADR" alone is ADR tapestry-lmdb-protocol/0002. Its lines :1–388 are as rounds 1 and 2 cited them. Inside Amendment 1 (:390–452) they differ from round 2's.
**Written by appending.** Rounds 1 and 2 above are as they were committed (`d1e3591ce`).

### Quality gates (round 3, run by reviewer)

- [x] `npm test`, on the clean tree at `f46e81847`, before this section was written. `npm run gate:status -- --label reviewer-r3-A10.54.b-f46e818`:
  `20261204T194313Z-59238-79c6 [reviewer-r3-A10.54.b-f46e818] started 2026-12-04T19:43:13.836Z on f46e8184 — FAIL, exit 1, 9248 passed, 57 failed, 657 skipped, 499/499 suites; failed: router-stream-limit-on-connect, assistant-taggings-publish, assistant-relay-list-publish, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr`
  - **Before it started,** no `node test/test.js` process was running, and the laptop was on AC power, at 82%. No other run in the main checkout's or any worktree's `tmp/gate-runs/` overlaps it. The implementation's run, `20261204T192317Z-43676-5dcb`, ended at 19:41:39Z, and its alone run, `20261204T194159Z-58919-3a4f`, at 19:42:33Z.
  - **Its record** says commit `f46e81847…`, `dirty: false`. It finished at 19:59:15Z, after 16 minutes. The power log has no sleep between start and end: the last one ended at 18:58:51Z. The battery was at 91% at the end.
  - **Nine of the eleven failing suites are the environmental nine,** with 55 of the 57 failures: `router-stream-limit-on-connect` (`sed`: "invalid command code f") and the eight under `operations/export/` ("Cannot find package 'micromark'").
  - **The other two are the live suites,** each failing one check, H1, a request to the local stack, which serves the main checkout and not this worktree: `assistant-taggings-publish` ("This operation was aborted") and `assistant-relay-list-publish` ("fetch failed"; the suite ran 599 seconds).
  - **Alone, both pass.** `npm run gate:status -- --label reviewer-r3-A10.54.b-live-alone`: `20261204T200026Z-81598-54ab [reviewer-r3-A10.54.b-live-alone] started 2026-12-04T20:00:26.310Z on f46e8184 — PASS, exit 0, 53 passed, 0 failed, 0 skipped, 2/2 suites`.
  - **So the gate shows no regression,** which is what docs mode asks of it (protocol-spec-workflow.md, "Docs-mode rules"). Round 2's second run (`20261204T183341Z-64300-dcae`, at `797859217`) failed the same nine and the taggings suite.
- [x] `bash scripts/harness-lint.sh` before this section was written: `harness-lint: clean (0 violations)`, exit 0. After it was appended, lint reports one violation, L1 for this story: the review now reads as PASS and the story's status is still `Approved`. The session's flip to `Done` clears it. Its INFO and WAIVED lines are the same before and after.
- [x] **CLAUDE.md, AGENTS.md and `scripts/harness-budgets.txt`:** `git diff 2dac868c1..HEAD` gives no line for any of them. CLAUDE.md is 190 of 190.
- [x] **The BIBLE's headings and table of contents.** Round 3 changed no line of BIBLE.md. The base and HEAD have the same 190 headings, line for line, and no added or removed line of the BIBLE's diff from the base starts with `#`. The table of contents is as round 2 found it.
- [x] **Docs only.** Round 3's 4 files and the whole change's 12 are each `.md`. Round 3's 31 added lines hold no secret-shaped string: no 64-character hex string, no `nsec1` or `ncryptsec`, no private-key block.
- [x] **Cross-references.** The 6 relative links on round 3's added lines resolve.
- [x] **Staging.** `git ls-remote origin refs/heads/staging` at 20:15Z gives `0b87cc21e`, as in rounds 1 and 2. The base is its ancestor, and `git merge-tree --write-tree HEAD 0b87cc21e` merges clean.
- [ ] `npm run test:playwright`: not applicable. _Lint, typecheck and build not configured._

### Round 2's findings, re-derived

| Finding | The change | Re-derived against | Result |
|---|---|---|---|
| Blocking 1, six items missing from Decision 10 | Rows for *element*, *concept*, *superset* and *core nodes graph* (ADR:406–409); the set and the tapestry protocol rule in the second list (ADR:416, :418); fact 6's bullets (ADR:424–426) | The live entries, set and rule; Decisions 1, 4, 5 and 9 (ADR:148, :165, :176–180, :228); BIBLE §10's rule 1 (base `:482`); question 4 (ADR:257–261) | Resolved. Each of the six is in. Each row says what the decisions change and leaves the rest standing, and fact 6's bullets place each where round 2 asked. The list is now complete (next section) |
| Blocking 2, the handoff doc's count | `docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md:4`: "eight that ADR 0002 found (its Decision 11: seven at Architecture and one at review)"; part 9's third bullet (ADR:450) | Decision 11's "Found at Architecture", (a) to (g) (ADR:264–272); (h) (ADR:430); `BIBLE.md:2129–2147` | Resolved |
| Non-blocking 1, *violation* | A row (ADR:405) | The live entry; Decision 7's table (ADR:196–198); ADR 0001's Decision 13 (d) (`:309`), "What an Expanded node's tapestryValue holds" | Resolved |
| Non-blocking 2, the conjectures | A paragraph (ADR:420) and fact 6's first bullet (ADR:424) | The live *duality*, *graph context* and *fully reduced state*, and his rule *reducibility*; R1 in the handoff doc (base `:153`) | Resolved for the four round 2 named. A fifth statement of the conjecture, in *expanded*, is not named (optional A) |
| Non-blocking 3, part 2's sentence | ADR:428: "The owner's instance has no such edge, and firmware no such type (fact 2)." | The neighbors of all 84 concept headers on his instance; `git grep` at the base for the three types under `firmware/` | Resolved. No header has an edge whose type has VALIDATION in its name, each has one `IS_THE_JSON_SCHEMA_FOR`, and firmware names none of the three |
| Non-blocking 4, *primary property* and *property tree graph* | Rows (ADR:410–411) | The live entries; the *core nodes* row (ADR:246) | Resolved |
| Non-blocking 5, the JPG and PNG types | A clause in ADR:415 | The two live types' descriptions; Decisions 1 and 6 | Resolved |
| Non-blocking 6, the story's line for the ADR | Story `:204` | ADR:4 and the epic's `:21` | Resolved |

### Decision 10's list, against the owner's instance

- **The glossary.** All 64 entries were read in full: the 55 of *tapestry glossary entry* and the 9 of "core tapestry protocol glossary entries". No node read today is newer than his tapestry protocol rule *validation*, made 2026-12-04T03:34:21Z, which round 2 read too.
  - **22 are in Decision 10's table:** the accepted text's 12 and the amendment's 10.
  - **2 more, *duality* and *graph context*,** are in the conjectures paragraph (ADR:420), with *fully reduced state*'s paragraph on the Tapestry Graph Conjecture.
  - **The other 40 need no change from this ADR.** A script found every place in them where "every", "each" or "all" comes before node, element or concept, and every mention of JSON Schema, validation, tapestry JSON, the word-wrapper, word types or core nodes. Each place it found was read: each speaks of Words, of today's firmware, of BIBLE §10 as it stands, or of the research half, such as *reduced*'s validator function, which is the rule *validation*'s and which Decision 10 leaves to the research half (ADR:250).
- **The rest of his instance.**
  - **His rules and principle.** Of the 7 concept graph rules, *validation* is in the accepted text and *reducibility* in the conjectures paragraph. Of the 2 tapestry protocol rules, *validation* is in the amendment, and *no-orphaned-nodes* says only that every node ends a class thread. The other five concept graph rules, the 6 graph rules and *tolerance* say nothing that Decisions 4 to 7 change.
  - **The 19 relationship types.** The generic type and its JPG and PNG siblings are in the amendment. No other type speaks of validation. Their set is in the amendment too (optional B).
  - **The concept *validation method*,** its header and three elements: in the accepted text and the amendment.
  - **The concept headers.** The summaries list 90 rows for 84 concepts. The headers of `word`, `image` and `json schema` carry firmware's descriptions (base `firmware/versions/v1.0.0/concepts/*/concept-header.json`). The ADR gives `word`'s and `image`'s to the build (ADR:38, :306), and `json schema`'s, "A JSON Schema that validates word-based concept elements.", agrees with Decision 1.
  - **The 2 TIPs.** TIP-0.1.0's "a node could represent data files in other formats" agrees with C1.
  - **By keyword,** the 207 other records (rulings, workstreams, projects, roles, tapestries, NIPs, harness files, graph types and JSON data types), the 77 free-standing sets and the names of the 1,075 memory facts hold no other statement that a validation node judges only the tapestry value, that every node has a Word's JSON, or that every concept has a JSON Schema. The set *relationship types for core nodes* already says "core nodes of word-type concepts".
- **So Decision 10's list, with the amendment, now holds every glossary entry and every other item on his instance that says what Decisions 4 to 7 change.** Two smaller points of completeness remain (optional A and B). Neither is an entry or an item left off the list. The independent check corrects this judgment: see "Round 3: independent check" below.

### Amendment 1, revised, as a set of claims

It has no acceptance from the owner yet, as ADR:4 and ADR:392 say. Round 3's changes to the ADR are all at :390 and below. Above the amendment, the ADR is as he accepted it at `ff2f44de4`, but for the Date line: `git diff ff2f44de4..HEAD` has one hunk at :4, and then the amendment.

| Part | Checked | Sound? |
|---|---|---|
| Heading and opening (ADR:390–394) | Round 1's findings (one blocking, seven non-blocking) and round 2's final verdict (two blocking, six non-blocking), above; `git diff ff2f44de4..HEAD` | Sound. "the list still short, the handoff doc's count of open points behind, and six smaller points" are round 2's eight |
| 1, the worklist (ADR:396–426) | Each row and item against the live entry, type, set, header or rule it names, and against the decisions it cites. Its counts: ten entries (round 1's three, round 2's seven) and four items (round 1's two, round 2's two) | Sound, and complete (above). Optional A and B touch its conjectures paragraph and its line for the set |
| 2, the edge that names no method (ADR:428–432) | Its revised sentence, against the scan of the 84 headers and the base's `firmware/` | Sound |
| 3 to 8 (ADR:434–444) | Unchanged since round 2, which found each sound. Their quotations and citations were checked again (below) | Sound |
| 9, the edits (ADR:446–452) | The whole change's diff (below) | Sound: each edit is made, and nothing beyond |

**Quotations and citations, counted.**

- **The amendment holds 45 quoted strings, 44 of them distinct,** extracted by script. 43 are found word for word in the source each names, once markdown links, emphasis, quote marks and spacing are evened out, and each was then read in place. The sources: the ADR above the amendment, the BIBLE at HEAD, this review's rounds 1 and 2, and the owner's glossary entries, relationship types, set, rules and *validation method* header as they read today. The 44th, "Fix all eight", given twice, is the owner's reply at the review gates, which no file holds.
- **Its 5 `file:line` citations** hold at `2dac868c1`, and the files are unchanged at HEAD: `src/api/io.js:411–412` and `:545–550`; `BIBLE.md:230–233`; `test/word-elements-fit-the-installed-word-schema.test.js:235` and `:239`.
- **Its references to other records** land where they say: BIBLE §10's rule 1, "Every concept MUST have a Superset" (base `:482`); the handoff doc's §4, whose R1 names the Tapestry Graph Conjecture as the question behind it (base `:153`); and ADR 0001's Decision 13 (d) (`:309`).
- **Its references inside the ADR** each land on the line that says what they are cited for. Round 2 checked the old ones. The new ones are Decision 1's "Every node is still an element of a concept" (ADR:148), Decision 4 (:165), Decision 5 (:176–180), Decisions 6 and 7 (:182–202), Decision 9's "no word types to hold" (:228), Decision 10's row for the rule's second example (:250), and question 4 (:257–261).
- **Round 3's other added lines** (the handoff doc's `:4`, the epic's `:21` and the story's `:204`) quote nothing and cite no line.

### The owner's tapestry protocol rule *validation* (ADR:418)

- **The row quotes both sentences word for word,** as the rule reads today (`39999:<owner>:validation-2ff08e23`; its links read as their text). The rule was made at 03:34:21Z on 2026-12-04, and the commit that records his acceptance of the ADR is of 13:09:30Z that day (`ff2f44de4`). So "made on 2026-12-04, hours before he accepted this ADR" holds, and so does "He wrote it after C2", which is of 2026-11-30 (the handoff doc's §3).
- **It is worded as an open reading for him.** Its last sentence, "He wrote it after C2, so this reading is his to confirm or change when he accepts this amendment.", puts round 2's open question to him, at the gate where he decides on the amendment. Like Decision 10's other rows, it says what the glossary pass would make the sentence say, and it settles nothing in his place.
- **It agrees with Decisions 6 and 7.**
  - His first sentence speaks of "the class thread element node" and "the formatting rules spelled out in the validation node": the whole node, and the format, which Decision 1 has the method give. The row leaves it standing, which is right.
  - His second says what the first "means" for the implementation: the tapestryValue "should validate against its validation node or nodes". Read as the whole of what the first means, it is the narrowing Decision 6 replaces (ADR:184: "should not be limited to the tapestryValue of the element"). The row widens it to the element's whole node, "as its state requires": Decision 6 for the whole node, and Decision 7 for what each state asks, such as the marked properties of an Expanded Word.
  - His list of formats, "JSON, PNG, mp4, etc", agrees with Decision 1, by which a tapestryValue need not be JSON.
- **It agrees with the row for his concept graph rule *validation*** (ADR:250), which widens that rule's summary to "each node, as a whole (Decision 6)". The new row says "as for his concept graph rule *validation*", and adds Decision 7. The two read the same way. The older row doesn't add "as its state requires", as the accepted text's rows for *validation node* (ADR:236) and *expanded* (ADR:242) do in their words. So the two rows say it differently, and don't disagree.
- **If he means his second sentence to stand for the implementation,** it conflicts with Decision 6, which he accepted. That is his to settle, and the row is worded so that he can.

### The amendment against the rest

- **Inside the decisions.** Round 3 adds rows to a worklist and items to a list, and rewords one sentence of part 2 so that it says less. No rule changes. Nothing Decision 11 holds open is settled: four rows and one item name question 4 as open, the *violation* row cites ADR 0001's 13 (d) as open, and (h) is as round 2 found it.
- **The count of open points agrees everywhere.** Decision 11's "Found at Architecture" has (a) to (g) (ADR:264–272). Part 2 adds (h) and reads the Consequences' "seven points found at Architecture" (ADR:308) as eight (ADR:432). `BIBLE.md:2129–2147` lists them all, with ADR 0001's. The handoff doc's `:4` now counts "eight that ADR 0002 found (its Decision 11: seven at Architecture and one at review)".
- **§21's rows** for *validation node* (`BIBLE.md:1774`) and *Word* (`:1776`) say that the validation node gives the format. Neither says that every edge names a method, so both agree with part 2's revised sentence and with (h).
- **The story** is unchanged but for `:204`. AC-6 is now met (story:88–91): the ADR lists the glossary entries this decision changes and what each must then say, and names what on the owner's instance says the same (Decision 10, and part 1). The other criteria stand as round 1 found them.
- **The epic's `:21`** says the story is in review and the amendment waits for the owner's acceptance. Both hold until the session's bookkeeping (On PASS, below).
- **OPEN.md row 137** (`OPEN.md:170`) is unchanged in round 3. Its note gives Decision 4's answer to (a), and part 6 reads note 5 to agree with it.
- **One older line of the handoff doc** says less than the ADRs now do (optional D).

### The docs against the amendment's part 9

- **Each edit it lists is made.**
  - BIBLE §29: `BIBLE.md:2024`, "names its method, when it names one, and the method gives the format", and `:2147`, the line for (h). Both were made in round 2. Round 3 changed no line of the BIBLE.
  - OPEN.md row 137: `OPEN.md:170`, made in round 2.
  - The handoff doc: `:4`, made in round 3 (blocking 2, above).
  - The epic: `:21`, in rounds 2 and 3.
  - The story: `:204`, made in round 3.
- **Beyond its list,** nothing in round 3. Its four files are the ADR (hunks at :390 and below), the handoff doc (one line), the epic (one line) and the story (one line). ADR:4, which the opening names, is round 2's.

### Round-3 findings

**Blocking**

None.

**Non-blocking**

All four are optional. A and B are in the amendment, which can still change in place until the owner accepts it. C is in the accepted text, so a line in the amendment would carry it. D is in the handoff doc. Each would make the record say more exactly what the glossary pass has to change or leave.

- **A. ADR:420 and :424: the conjectures leave out *expanded*'s.**
  - The glossary's *expanded*, in its paragraph "Expanding again", says: "The Tapestry Graph Conjecture asks the larger question: whether a fully normalized graph, once reduced, together with a small installation file, is enough to rebuild every node's tapestry JSON."
  - It is the same conjecture as *fully reduced state*'s paragraph, which ADR:420 names. *expanded* has a row in the accepted text (ADR:242), which speaks only of its "In an expanded graph, a validation node checks the element's tapestry value". So nothing tells the glossary pass that this sentence is the research half's to restate, as the paragraph says of the others.
  - Round 2's non-blocking 2 missed it too.
  - Fix: name it in ADR:420 and in fact 6's first bullet (ADR:424).
- **B. ADR:416: the set holds four types, and the line names three.**
  - The line: "which holds the relationship type above and its siblings for JPG and PNG". Read live, the set's `HAS_ELEMENT` edges go to four relationship types: firmware's *JSON Schema*, whose alias is `IS_THE_JSON_SCHEMA_FOR`, and the generic, JPG and PNG types.
  - The glossary's *class thread validation* says "With firmware's, they make up the set", and his concept graph rule *validation* says "On this instance the four make up the set".
  - The line isn't false, since it doesn't say "only", but a reader would count three.
  - Fix: "which holds firmware's `IS_THE_JSON_SCHEMA_FOR`, the relationship type above, and its siblings for JPG and PNG".
- **C. ADR:239 and :250, in the accepted text: two rows reach only one statement of what they name.**
  - **The *validation thread* row** (ADR:239) says "Its statement of the rule speaks of the element, as a whole." The entry states the rule a second time: its paragraph "An element can end several" ends "and its tapestry value must validate against each." The row doesn't reach that sentence.
  - **The row for his concept graph rule *validation*** (ADR:250). The rule's discussion says, as its summary does, "and its tapestry value must validate against each". Its Example 1 says "The element validates if and only if its JSON validates against the JSON schema.", and fact 6 (ADR:53) lists that example among the statements that a validation node judges the tapestry value. The row says only that the example "speaks of a concept graph that isn't fully reduced, not of ADR 0001's Expanded state".
  - Under Decision 7 (ADR:196–198), and rule 7 as Decision 9 has it (ADR:226), an Expanded Word is judged by its marked properties with its tapestryValue. So the example's "if and only if its JSON validates" becomes the node, as its state requires, which is how the amendment's *violation* row reads its entry (ADR:405).
  - Rounds 1 and 2 passed over both.
  - Fix: a line in part 1 that gives each row its whole reach. The accepted rows stay as they are.
- **D. `docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md:14`: "§5 lists the decisions, BIBLE sections and glossary entries the design changes."**
  - §5's "Glossary entries to revise" (`:207–213`) lists eight entries. The worklists the glossary pass is to use are ADR 0001's Decision 12 and ADR 0002's Decision 10, and ADR 0002's alone has 22 rows with the amendment.
  - The sentence was there at the base. This change edited its line (the date and the count of ratified decisions) and kept it.
  - The epic's `:27` already points the glossary pass at "The entries of the owner's glossary that the three ADRs change", so a reader of the epic is not misled.
  - Fix: one clause, such as "and ADR 0001's Decision 12 and ADR 0002's Decision 10 hold the glossary's worklists".

**Harness friction**

None new. The two live suites failed in the full gate and passed alone. That they go to a stack serving the main checkout is the open `ledger/2026-09-20-live-tier-fails-on-stale-stack`.

### What rests on the owner's acceptance

This verdict is for the docs as they stand. It is not his acceptance of Amendment 1, which ADR:4 says he has not given.

- **Three lines outside the ADR rest on part 2, and change back if he declines it:** `BIBLE.md:2024`, "names its method, when it names one", and `:2147`, point (h), as round 2 found; and now the handoff doc's `:4`, whose count of eight takes in (h).
- **The row for his tapestry protocol rule (ADR:418)** asks him to confirm or change its reading. No line outside the ADR rests on it.
- **These lines say the amendment waits:** ADR:4; ADR:392, twice; ADR:418's last sentence; ADR:452, part 9's line for the story; the epic's `:21`; and the story's `:204`. When he decides, ADR:4 changes, and with it ADR:392's sentence on what the Date line says. So do the epic's and the story's lines.
- **OPEN.md:170 rests on the accepted text** (Decision 4), and stands either way.
- **If the branch is merged before he decides,** the BIBLE and the handoff doc carry three lines on an amendment that is still waiting. The ADR, the epic and the story say so; the BIBLE and the handoff doc don't.

### Not verified (round 3)

- **The owner's words,** "Fix all eight" at both review gates, and that he has not accepted Amendment 1, which ADR:4 says.
- **Whether he means the second sentence of his tapestry protocol rule *validation* to stand** for the implementation. The row puts it to him, and he has not answered.
- **That the implementation read his instance with GET requests only,** as ADR:394 says. No node read today is newer than 03:34:21Z on 2026-12-04, which agrees, but doesn't show it.
- **Anything on Loom.**
- **The 207 other records, the sets nested under the 77 free-standing sets, and the 1,075 memory facts** were scanned by keyword or by name, not read in full.
- **The merged tree's suites.** Staging's commit is not in this branch, and no run was made on a merge. The trial merge is clean.
- **The shared notes of the session that started this review** were not read (their files were only listed), so that this section stays apart from the session that wrote the change.
- **The independent check** was applied after this section was written: see "Round 3: independent check" below.

### On PASS (same commit, applied by the session)

- [ ] Story `**Status:**` flipped to `Done` in place. (the session applies this)
- [ ] The epic's line for story 2 (`engineering-team/epics/tapestry-lmdb-protocol.md:21`) updated to say the story is done and the amendment still waits, as the session did for story 1 in `ebab024be`. (the session applies this)
- [ ] Completion detection performed, with the result in the chat and never in this file. (the session applies this)

## Round 3 verdict

Round 2's two blocking findings are resolved, and its six smaller points are answered. Decision 10's list, with the amendment, now holds every glossary entry and every other item on the owner's instance that says what Decisions 4 to 7 change. The new row for his tapestry protocol rule *validation* is worded as an open reading for him, and agrees with Decisions 6 and 7 and with the row for his concept graph rule. The amendment stays inside the decisions, and the docs carry exactly the edits of its part 9. The gate shows no regression. Four non-blocking points remain, all optional.

**PASS**

### Round 3: independent check

Applied (workflow 5, "Optional: an independent check before the commit"). A read-only checker worked apart from this round, with no sight of its section. It found round 3 committed, and says every quotation and added line it checked is the same, at the same line, at `f46e81847`. Each of its points was checked here against the sources: the base `2dac868c1`, HEAD `f46e81847`, the owner's instance by GET only, and one GET of staging's summaries. Above, two lines are changed, each to point here: the "Not verified" line on this check, and the closing judgment of "Decision 10's list, against the owner's instance". Where this block differs from the text above, this block replaces it.

- **It found nothing it would block on,** and none of its points blocks once checked here.
- **Two of its points are this round's own:** its 3a is optional B, and its 3b and 5b are optional A.
- **Its 5g is this round's "What rests on the owner's acceptance".** It names four of the lines that say the amendment waits: ADR:4, ADR:392, the epic's `:21` and the story's `:204`. That section names those, ADR:392 a second time, ADR:418 and ADR:452.
- **It raised five points this section lacked, and all five hold,** three of them as weaker or borderline cases. They are optional C (widened), E, F and G below.
- **Its note on OPEN.md row 137** holds and asks for nothing (point 9 below).
- **It never saw this section,** so this section's own counts, line numbers and attributions have no second reader.

**Its counts, and what was checked here.**

- **Amendment 1:** 45 quotations, 43 holding, and "Fix all eight", twice, not verifiable; 5 `file:line` citations, all holding. That is this round's count.
- **The rest:** the whole ADR, 142 quotations (97 in the accepted text) and 24 citations (21 distinct); the story, 51 and 11; the BIBLE's added lines, 20 quotations; OPEN.md row 137, 3 and 2. Round 3 didn't recount these. Round 2 and its check did, and in round 3 only the amendment and one line each of the story, the epic and the handoff doc changed, none of those lines a quotation.
- **Its support for part 2's sentence,** read here at the base. The neighbors route (`src/api/concept-graph/index.js:222`; `handleNeighbors`, `:107`) runs `MATCH (n {uuid: $handle})-[r]-(neighbor) WHERE NOT neighbor:NostrEventTag` (`:111–112`): every relationship type, both directions, no limit, and only tag nodes left out. So a header's neighbors show any edge a validation node has to it. Firmware v1.0.0 has 14 relationship types (`firmware/versions/v1.0.0/concepts/relationship-type/elements/`), and none is one of the three.
- **Staging's summaries,** read here by GET on 2026-12-04: `word` 507, `json-schema` 46, `validation-tool` 46, `validation-tool-type` 2, `node-type` 2, `image`, `image-type` and `image-validation-script` 0 each, `graph-rule` 12. They agree with fact 2 (ADR:40).
- **What it couldn't verify.** The owner's gate replies and ADR:394's claim about how the instance was read are in this round's "Not verified". Loom's title for the subtask (story:163) is "Anything on Loom" there. NosFabrica/protocols' CONCEPTS.md (ADR:388, story:184) was read in round 1 through `gh api` (this file's line 81), and wasn't read again.

**Its points, one by one.**

1. **3a, the set's members** (ADR:416). Holds. It is optional B.
2. **3b and 5b, *expanded*'s conjecture** (ADR:420, :424). Holds. It is optional A.
3. **5a, the glossary's *key*.** Holds.
   - Its definition ends: "The primary property's `key` becomes the top-level property name in an element's JSON." That is the claim the *primary property* row reads (ADR:410): a Word's JSON, through one of the core nodes, which only a concept whose elements are Words has.
   - It is of the kind of round 2's non-blocking 4, so optional.
   - Round 2's section and this one each read the entry in full and listed it among those that need no change. This round's scan had no term for "JSON" alone.
4. **5c, *violation*'s second paragraph.** Holds, as a weaker case.
   - "The rules are judged as one concept graph holds them, down to each concept's JSON schema." reads every concept as having one, which Decision 5 changes. Its point is whose schema counts, so "each concept that has one" keeps it.
   - The *violation* row (ADR:405) reaches only the first paragraph. It joins optional C.
5. **5d, the glossary's *name*.** Holds, as a weaker case.
   - "Lives in the `word` section." Only a Word's JSON has that section (Decision 4). The entry is tapestry-cli's account of a Word's fields, so it reads as a Word's.
   - ADR 0001's point 13 (c), which of `name` and `word.name` counts on an Expanded node (ADR 0001:308), touches the same sentence. It joins *key* in optional E.
6. **5e, firmware's *word wrapper* header.** Holds.
   - Its description is the same on the owner's instance, read live, as at the base (`firmware/versions/v1.0.0/concepts/word-wrapper/concept-header.json:9`). It ends: "Element data outside firmware uses the concept's camelCase key (e.g., 'dog') as its namespace." That is *primary property*'s claim, for element data in a Word's JSON.
   - The ADR's Consequences give the build only `word`'s and `image`'s descriptions (ADR:306, :310). Optional F.
   - It also corrects this section's bullet on the concept headers, which named only `word`, `image` and `json schema`.
7. **5f, his concept graph rule *reducibility*.** Holds, in ADR 0001's area more than this ADR's.
   - "A field copied onto an element's node, for example, is made again from the element's JSON" holds for a Packed node, whose properties are copies (Decision 7, ADR:196). On an Expanded node the marked property is the copy that counts (ADR:197; ADR 0001, Decision 5), so reducing would have to move it into the tapestry value, not drop it.
   - No worklist names the sentence. ADR 0001's Decision 12 holds *tapestry value*, *expanded* and *duality* (ADR 0001:285–293), its Consequences cover firmware's *neo4j property* (ADR 0001:347), and ADR:420 names *reducibility* only for its conjecture. Optional G.
8. **5g, what waits on the owner.** Holds, as above.
9. **Its note on OPEN.md row 137.** Holds, and asks for nothing.
   - The row cites `src/lib/derivers/word.js:43–44`, which is `nodeRef` at the base. The citation is in the row's text from before this change.
   - The row's own note of 2026-12-01, also at the base, says "The deriver's lines cited above are `src/lib/derivers/word.js:62–63` today." Those lines hold.

**What this changes above.**

- **"Decision 10's list, against the owner's instance."** Of the 40 entries outside the table and the conjectures paragraph, 38 need no change. *key*, and more weakly *name*, are optional E. Among the concept headers, *word wrapper*'s is a fourth with firmware's text (optional F).
- **That section's closing judgment, as it now stands:** Decision 10's list, with the amendment, holds every glossary entry and every other item on the owner's instance that makes the kind of claim round 2 blocked on, about every node, every element or every concept. Of the weaker kind, round 2's non-blocking 4, two entries and a firmware header are not on it (E and F). Some sentences of entries and rules that are on it are not reached by their rows (C and G).

**The non-blocking points, as they now stand.** All seven are optional. A, B and D are as written above.

- **C. Rows that reach only one statement of what they name:** ADR:239 (*validation thread*) and ADR:250 (his concept graph rule *validation*), as above, and now ADR:405, *violation*, whose second paragraph's "down to each concept's JSON schema" its row doesn't reach. Fix: one line in part 1 that gives each row its whole reach.
- **E. Two glossary entries of round 2's non-blocking 4 kind:** *key*'s "The primary property's `key` becomes the top-level property name in an element's JSON.", and, weaker, *name*'s "Lives in the `word` section." Fix: a row for each in part 1, as for *primary property* (ADR:410). Each sentence is a Word's, and for *name* what counts on an Expanded node is ADR 0001's point 13 (c).
- **F. Firmware's *word wrapper* header,** on the owner's instance as in firmware: "Element data outside firmware uses the concept's camelCase key (e.g., 'dog') as its namespace." Fix: through the amendment, add `word-wrapper`'s description to the build's firmware line (ADR:306) and to the reinstall line (ADR:310), beside `word`'s and `image`'s.
- **G. His rule *reducibility*'s copied field.** Fix: a clause beside the conjectures paragraph (ADR:420) saying the sentence holds for a Packed node, and that on an Expanded node the property counts (Decision 7; ADR 0001, Decision 5). Or leave it to the glossary pass, which works from all three ADRs.

**If any of these is taken,** the amendment changes again in place. Its opening (ADR:392) and part 1's counts (ADR:396, :398, :413) change with it, and so does fact 6's list where a new entry belongs (ADR:424–426).

**Harness friction:** none new. The check found five things this round had passed over, four of them in text round 2 had read too. That is what the story's second reader is for (story:102).

The "On PASS" items above stand, unticked, for the session.

## Round 3 verdict, after the independent check

The verdict is unchanged. Nothing blocks. The check found this round's two points on the amendment (A and B), and five points of its own, all of which hold, three as weaker or borderline cases. Seven non-blocking points stand, A to G, all optional: four are about the glossary's worklist (A, B, C and E), one about the build's firmware line (F), one about a rule's sentence in ADR 0001's area (G), and one about an older line of the handoff doc (D).

**PASS**

### On PASS, applied by the session (2026-12-04)

- [x] Story `**Status:**` flipped to `Done` in place, in this review's commit.
- [x] The epic's line for story 2 (`engineering-team/epics/tapestry-lmdb-protocol.md:21`) says the story is done and reaches staging with its PR, and that Amendment 1 waits for the owner's acceptance.
- [x] Completion detection performed. Its result is in the chat, and not in this file.

## Round 4 — 2026-12-04

**Diff:** `git diff e23316066..HEAD`: one commit, `e0b8367b1`. It revises Amendment 1 of ADR 0002 in place for round 3's seven optional points, A to G: its heading, its opening, part 1, part 9 and a new part 10. It makes the two edits part 9 now adds: the handoff doc's "Not started" bullet (`:14`, point D) and the epic's line for story 2 (`:21`). 3 files, all `.md`; 29 lines added, 14 removed. The whole change, `git diff 2dac868c1..HEAD`, is 12 files, all `.md`.
**How it was done:** by a reviewer with no view of the session that wrote the change, or of the reviewers of rounds 1 to 3. Each of A to G is re-derived from its sources, round 3's suggested wordings included (roles/reviewer.md, step 10). Claims about today are checked against `2dac868c1`. The owner's instance was read again on 2026-12-04, from 23:25 to 23:29Z, with GET requests only: 36 nodes, namely 26 glossary entries, his concept graph rules *validation* and *reducibility*, his tapestry protocol rule *validation*, the set *relationship types for class thread validation* (with its neighbors) and its four relationship types, and the concept headers of *word wrapper* and *validation method*. None is newer than his tapestry protocol rule, made 2026-12-04T03:34:21Z.
**Line numbers** in this section are at HEAD, `e0b8367b1`. "ADR" alone is ADR tapestry-lmdb-protocol/0002. Its lines :1–411 are as round 3 cited them. After :411 they are two or more lines lower, and :412–413, :422–430 and :463–467 are new.
**Written by appending.** Everything above is as it was committed (`e23316066`), the session's block included.

### Quality gates (round 4, run by reviewer)

- [x] `npm test`, on the clean tree at `e0b8367b1`, before this section was written. `npm run gate:status -- --label reviewer-r4-A10.54.b-e0b8367`:
  `20261204T232335Z-90980-6a05 [reviewer-r4-A10.54.b-e0b8367] started 2026-12-04T23:23:35.535Z on e0b8367b — FAIL, exit 1, 9285 passed, 64 failed, 613 skipped, 499/499 suites; failed: tag-detail-curated-view-and-pin-polish, router-stream-limit-on-connect, firmware-concept-elements-sets, trusted-dictionary, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr, operations/lifecycle/seed-firmware`
  - **Before it started,** no `node test/test.js` process was running, and the battery was at 100% (94% at the end). Its record says commit `e0b8367b1…`, `dirty: false`. It finished at 23:39:48Z, after 16 minutes. The power log has no sleep between start and end: the last wake was at 23:21:55Z.
  - **Nine of the thirteen are the environmental nine,** with 56 of the 64 failures: `router-stream-limit-on-connect` (`sed`: "invalid command code f") and the eight under `operations/export/` ("Cannot find package 'micromark'").
  - **`tag-detail-curated-view-and-pin-polish`** fails AC-7 only (32 passed, 1 failed). The check wants a bare `opacity: 0.xx` in `.bs-tag-row-counts`, and reads only `ui/src/styles.css`, which has said `opacity: var(--bsp-opacity-dim, 0.55);` since 2026-11-01 and which this change doesn't touch. Staging's ledger row `2026-12-04-tag-row-counts-opacity-check-stale` records it (read with `git show origin/staging:…`; the row is not on this branch).
  - **`operations/lifecycle/seed-firmware`** fails SF2 only (39 passed, 1 failed): "the harness timed out after 100000 ms".
  - **`firmware-concept-elements-sets`** fails H3 and H4 ("fixture Cypher via loopback failed: no response from the stack"), and **`trusted-dictionary`** H1 to H5 (`docker exec tapestry curl …` failing, or "The operation was aborted due to timeout"). Each is a request to the local stack, which serves the main checkout and not this worktree.
  - **Alone,** one at a time (`GATE_JOBS=1`), the four that aren't environmental. `npm run gate:status -- --label reviewer-r4-A10.54.b-alone`:
    `20261204T234058Z-6195-da30 [reviewer-r4-A10.54.b-alone] started 2026-12-04T23:40:58.318Z on e0b8367b — FAIL, exit 1, 106 passed, 6 failed, 0 skipped, 4/4 suites; failed: trusted-dictionary, tag-detail-curated-view-and-pin-polish`
    - `firmware-concept-elements-sets` passes 19 of 19, its live checks included, and `operations/lifecycle/seed-firmware` 40 of 40.
    - `tag-detail-curated-view-and-pin-polish` fails AC-7 again (32 passed, 1 failed), and `trusted-dictionary` H1 to H5 again (15 passed, 5 failed): four "The operation was aborted due to timeout", and H4's `docker exec tapestry curl … /api/normalize/trusted-dictionary-snapshot`, "Command failed".
  - **Why these two fail now, and didn't before.** Each runs its live checks only if the stack answers one probe in time: `trusted-dictionary` asks `/api/assistant/pubkey` with 2.5 s (`test/trusted-dictionary.test.js:374`), and `tag-detail-curated-view-and-pin-polish` asks `/api/auth/user-classification` with 2 s (`:72`). In the eight earlier records of this story in the worktree's `tmp/gate-runs/` (13:36Z to 22:18Z), `trusted-dictionary` passed 15 and skipped H1 to H5 every time, and `tag-detail-curated-view-and-pin-polish` skipped 33 of 33 in the seven before 22:18Z, then failed AC-7 in the implementation's run at 22:18Z. Twelve GET requests at 23:55–23:56Z took 0.95 to 7.0 s each, so whether a run's probe gets through is chance. In both of this review's runs it did, and the checks after it then timed out.
  - **What they read from the tree** is files under `src/` and `ui/` only (`test/trusted-dictionary.test.js:71–78`; `test/tag-detail-curated-view-and-pin-polish.test.js:25–40` and `:421`), and the whole change is `.md` files. Everything else they ask of the stack, which serves the main checkout.
  - **On the base,** each alone, on the `git archive` export of `2dac868c1` at `/private/tmp/claude-502/s/822108794058/scratchpad/base-2dac868c1` (records under its `tmp/gate-runs/`), retried until its probe got through: a run whose probe fails skips the live checks and shows nothing.
    - `tag-detail-curated-view-and-pin-polish` skipped 33 of 33 three times (`20261204T235457Z-23230-b9d3`, `20261204T235800Z-23655-503b`, `20261204T235823Z-23785-05dd`), then ran, and fails AC-7 the same way:
      `20261204T235845Z-23902-ac22 [reviewer-r4-A10.54.b-base-tagdetail-3] started 2026-12-04T23:58:45.651Z on an unknown commit — FAIL, exit 1, 32 passed, 1 failed, 0 skipped, 1/1 suites; failed: tag-detail-curated-view-and-pin-polish`
    - `trusted-dictionary` skipped H1 to H5 six times (`20261204T235457Z-23230-b9d3`, then labels `reviewer-r4-A10.54.b-base-trusted-1` to `-5`, `20261205T000011Z-24192-15ff` to `20261205T000144Z-24497-6448`), then ran, and fails H1 to H5 the same way as alone at HEAD: H1 to H3 and H5 "The operation was aborted due to timeout", H4 "Command failed" on the mint route.
      `20261205T000207Z-24562-e8a1 [reviewer-r4-A10.54.b-base-trusted-6] started 2026-12-05T00:02:07.317Z on an unknown commit — FAIL, exit 1, 15 passed, 5 failed, 0 skipped, 1/1 suites; failed: trusted-dictionary`
  - **So the gate shows no regression,** which is what docs mode asks of it (protocol-spec-workflow.md, "Docs-mode rules"): the nine environmental suites, two that pass alone, and two that fail alone the same way on the base. Round 3's run (`20261204T194313Z-59238-79c6`, at `f46e81847`) failed the environmental nine and the two live suites, which passed alone. The stack has changed since, as the brief says: its Neo4j restarted at about 20:24Z.
- [x] `bash scripts/harness-lint.sh` before this section was written: `harness-lint: clean (0 violations)`, exit 0, with 54 INFO and WAIVED lines. After this section was appended, the same: `harness-lint: clean (0 violations)`, exit 0, 54 INFO and WAIVED lines, and `scripts/lib/review-verdict.awk` reads this file as PASS.
- [x] **CLAUDE.md, AGENTS.md and `scripts/harness-budgets.txt`:** `git diff 2dac868c1..HEAD` gives no line for any of them. CLAUDE.md is 190 of 190.
- [x] **The BIBLE:** round 4 changed no line of it. It has 190 headings at the base and at HEAD.
- [x] **Docs only.** Round 4's 3 files and the whole change's 12 are each `.md`. Round 4's 24 non-blank added lines hold nothing secret-shaped: no 64-character hex string, `nsec1`, `ncryptsec`, `npub1`, private-key block, e-mail address or IP address.
- [x] **Cross-references.** The 4 relative links on round 4's added lines resolve: the ADR's to this review, and the epic's to the story, the ADR and this review.
- [x] **Staging has moved, and BIBLE.md no longer merges clean.** See "Before the PR merges" below.
- [ ] `npm run test:playwright`: not applicable. _Lint, typecheck and build not configured._

### Round 3's seven points, re-derived

| Point | The change | Re-derived against | Result |
|---|---|---|---|
| A, *expanded*'s conjecture | ADR:428: "So do two paragraphs of entries already on the list: … *expanded*'s "Expanding again", "enough to rebuild every node's tapestry JSON""; fact 6's first bullet (ADR:434) | The live entry: its paragraph headed "Expanding again." ends "is enough to rebuild every node's tapestry JSON." *expanded* has a row in Decision 10 (ADR:242), so it is on the list already | Made |
| B, the set's four members | ADR:418: "which holds firmware's `IS_THE_JSON_SCHEMA_FOR`, the relationship type above, and its siblings for JPG and PNG". Fact 6's third bullet now names the set (ADR:436) | The set's neighbors: `HAS_ELEMENT` to four relationship types, `json-schema-c33fd50a` (alias `IS_THE_JSON_SCHEMA_FOR`) and the generic, JPG and PNG types. The first equals firmware's `concepts/relationship-type/elements/core-node-json-schema.json` (base) in every field. The glossary's *class thread validation* says "With firmware's, they make up the set", and his concept graph rule *validation* "On this instance the four make up the set" | Made, as round 3 worded it |
| C, rows that reach one sentence | A paragraph and three bullets (ADR:422–426) | *validation thread*'s paragraph headed "An element can end several."; the rule's discussion and its "Example 1"; *violation*'s paragraph headed "Of a rule as one graph holds it.". Each quotation is word for word | Made. One reading leaves out a row of Decision 7 (non-blocking 1) |
| D, the handoff doc's line | `docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md:14`: "…, and ADR 0001's Decision 12 and ADR 0002's Decision 10 hold the glossary's worklists."; part 9 (ADR:460) | ADR 0001's Decision 12 is "The glossary's part" (`:285`) and its only worklist: no amendment of ADR 0001 lists an entry. ADR 0002's Decision 10 is the same (ADR:231), and part 1 extends it | Made, as round 3 worded it |
| E, *key* and *name* | Two rows (ADR:412–413) | The live entries: "The primary property's `key` becomes the top-level property name in an element's JSON." and "Lives in the `word` section."; Decision 4; ADR 0001's Decision 3 (`:183–186`) and 13 (c) (`:308`) | Made. The *name* row is read below |
| F, the *word wrapper* header | Part 10 (ADR:464–467) and fact 6's first bullet (ADR:434) | `firmware/versions/v1.0.0/concepts/word-wrapper/concept-header.json:9` (base) and the live header: the same 635 characters, ending as quoted. The two Consequences lines it restates (ADR:306, :310) | Made. Each restated line adds `word-wrapper` and nothing else |
| G, *reducibility*'s copied field | A paragraph (ADR:430) | The live rule's paragraph headed "Reducing moves information; it doesn't lose it."; ADR 0001's Decision 5 (`:195–214`), Decision 6 (`:221`) and Consequences (`:347`) | Made. Read below |

**The counts moved with them.** The heading and opening name round 3 and "Fix all seven" (ADR:390, :392). Part 1 says twelve entries and four items, and which round found each (ADR:396, :398). Part 9 lists part 10 and the handoff doc's bullet (ADR:456, :460). The amendment's table has 12 rows and its second list 4 items: round 1's three entries and two items; round 2's seven entries (the four of its final blocking 1, its non-blocking 1, and its check's non-blocking 4's two) and two items; and round 3's two entries. No count word in the amendment disagrees with its table or lists.

### The new readings, against the decisions

- **C, his concept graph rule's first example (ADR:425):** "becomes the element's node, as its state requires (Decision 7): the tapestryValue on a Packed node, and on an Expanded one the marked properties with the tapestryValue (Decision 9, rule 7)."
  - **Inside the decisions.** It is Decision 7's table for the two states, in the words of Decision 9's line for rule 7 (ADR:226). It settles nothing open: "with the tapestryValue" doesn't say what an Expanded node's tapestryValue holds (ADR 0001, Decision 13, d).
  - **It agrees with the rows already there:** the *violation* row (ADR:405), which reads that entry's first paragraph the same way, and the row for his tapestry protocol rule (ADR:420), whose "as for his concept graph rule *validation*" it now gives more to.
  - **It doesn't conflict with Decision 10's line for the rule** (ADR:250), which says the example's "expanded" is the owner's sense of a graph, not ADR 0001's state. The new reading is of the example's last sentence, and its Packed and Expanded are ADR 0001's states, as the ADR's legend has it (ADR:26).
  - **But its list leaves out Decision 7's row for either state,** "The fully realized tapestryCacheJson fits the schema" (ADR:198), which Decision 9's line keeps: "It judges the tapestryCacheJson as now" (ADR:226). The example's "if and only if" makes the list read as all that is judged. And the example names, for today, "the JSON the derive step keeps for it", which is that document (ADR 0001, Decision 4, `:190`). Non-blocking 1.
- **C, *violation*'s second paragraph (ADR:426):** "It speaks of the concepts that have a JSON Schema, those whose elements are Words (Decision 5). For another concept it becomes the concept's validation nodes, and what they require beyond the format is question 4."
  - **Inside the decisions:** Decision 5, by which a concept whose elements aren't Words has no JSON Schema, and Decision 1, by which a validation node of another method judges its elements. "The concept's validation nodes" are those joined to its header, so the reading doesn't say whether one serves every image concept, which question 4 asks (ADR:258). "Beyond the format" is the wording of the JPG and PNG item (ADR:417). For a validation node whose edge names no method, the format itself is open, as (h) has it (ADR:440).
  - **It agrees with the *violation* row,** which reaches the first paragraph only.
- **The *name* row (ADR:413):** "A node that isn't a Word has no `word` section (Decision 4), and its name is a property (ADR 0001, Decision 3)."
  - **Inside ADR 0001's Decision 3,** "The name is in the node's `name` property" (`:185`), which BIBLE §29 states for every node: "A node's name is a property of its own, `name`, and not its tapestryValue." (`BIBLE.md:2020`).
  - **It settles nothing open.** Question 4's third part asks whether a file's node "carries any property of its own beyond the tapestryKey" (ADR:260), that is, whether such a node has a name of its own at all. The row says where a name is, as `BIBLE.md:2020` does beside the open line at `:2139`. Its last sentence is ADR 0001's 13 (c) (`:308`) and `BIBLE.md:2135`, still open.
- **G, *reducibility* (ADR:430):** "It holds for a Packed node, whose properties are copies. On an Expanded node a marked field's property is the copy that counts (Decision 7; ADR 0001, Decision 5), and isn't made again from the JSON."
  - **Inside the decisions:** ADR 0001's Decision 5, whose table gives the tapestryValue on a Packed node and the property on an Expanded one, and by which "every other copy is rebuilt from" the one that counts (`:205–211`); and its Decision 6, by which copying from the JSON to the property "applies to a Packed node only" (`:221`). Decision 7's Expanded row says the same (ADR:197). ADR 0001's Consequences line is quoted right (`:347`).
  - **It settles nothing open.** How reducing treats the property is left to the research half, with the rest of the rule, and the paragraph says nothing of what the tapestryValue holds (ADR 0001, Decision 13, d).
  - **It agrees in direction with the glossary's *fully reduced state*,** which already says "Today the copies themselves are optional data, made again from each element's JSON when needed (ADR graph-operations-foundation/0005); in the owner's model the property wins instead". That sentence doesn't limit the property to an Expanded node, and no row reaches it. This is the independent check's point, below (non-blocking 4).
  - **"Decision 7 changes it."** The change of direction is ADR 0001's (Decisions 5 and 6), and Decision 7 restates it as what an Expanded node must carry. The paragraph cites both. No change asked.

### Amendment 1, round 4's sentences, as a set of claims

It has no acceptance from the owner yet, as ADR:4 and ADR:392 say. Above the amendment, the ADR equals round 3's text byte for byte (`:1–389`), and `git diff ff2f44de4..HEAD` on the ADR has one hunk above the amendment, at :4.

| Part | Checked | Sound? |
|---|---|---|
| Heading and opening (ADR:390–394) | The three rounds' verdicts above; part 10 | Sound. "Fix all seven" is not verified |
| 1, its lead (ADR:396) | The rounds' findings, as counted above | Sound |
| 1, the rows for *key* and *name* (ADR:412–413) | The live entries; Decision 4; ADR 0001's Decisions 3 and 13 (c) | Sound |
| 1, the set (ADR:418) | The set's neighbors, the four types and firmware's file | Sound |
| 1, the three readings (ADR:422–426) | Above | Sound, but for non-blocking 1 |
| 1, the conjectures (ADR:428) | The live *duality*, *graph context*, *reducibility*, *fully reduced state* and *expanded*; the handoff doc's R1 (`:145`), whose question is the Tapestry Graph Conjecture (`:153`) | Sound |
| 1, *reducibility*'s copied field (ADR:430) | Above | Sound |
| 1, fact 6's bullets (ADR:434–436) | Each name against its row, item or paragraph | Sound. Each new name is under the bullet its row speaks to: *key* and *name* with *element*, *violation*'s second paragraph with *concept*, the *word wrapper* header with *key* |
| 9, the edits (ADR:456–462) | The diff (below) | Sound |
| 10, the *word wrapper* header (ADR:464–467) | As F above | Sound |

**Quotations and citations, counted.**

- **The amendment holds 59 quoted strings, 58 of them distinct,** extracted by script. Round 3 counted 45 (44 distinct). Round 4 adds 14 and removes none.
- **Of the 14 it adds, 13 are word for word in the source each names,** once markdown links, emphasis and spacing are evened out, and each was then read in place: *key*, *name*, *validation thread* (two), his concept graph rule *validation* (two), *violation*, *expanded* (two), *reducibility*, ADR 0001's Consequences ("describes the old direction", `:347`), the handoff doc's §0 ("Not started", `:14`) and firmware's *word wrapper* header. The 14th, "Fix all seven", is the owner's reply at round 3's gate, which no file holds.
- **Of all 59,** 56 are found in their sources: 54 by the script, and two more by hand, "A way of checking a node's tapestry value against a validation node, …" (the header of *validation method*, once its closing ellipsis is set aside) and "The search for statements that say the opposite" (round 1's heading, this file's `:123`). The other three are the owner's replies: "Fix all eight", twice, and "Fix all seven".
- **`file:line` citations:** 6 in the amendment, one of them new, `firmware/versions/v1.0.0/concepts/word-wrapper/concept-header.json:9`. All 6 hold at `2dac868c1`, and their files are unchanged at HEAD: `src/api/io.js:411–412` and `:545–550`; `BIBLE.md:230–233`; `test/word-elements-fit-the-installed-word-schema.test.js:235` and `:239`; and the new one.
- **References to other records** land where they say: ADR 0001's Decision 3 (`:183`), Decision 5 (`:195`), Decision 12 (`:285`), Decision 13 (c) (`:308`) and Consequences (`:347`); the handoff doc's §4, whose R1 (`:145`) has the Tapestry Graph Conjecture as the question behind it (`:153`).
- **References inside the ADR** each land on the line that says what they are cited for: Decisions 1, 4 to 7 and 9 (rule 7's line, ADR:226), fact 6 (ADR:53), question 4 (ADR:257–261), the rows for *primary property* (ADR:410) and *violation* (ADR:405), and the Consequences' two lines (ADR:306, :310).
- **The handoff doc's and the epic's changed lines:** the handoff doc's carries one quotation, "Partly ratified", from before round 4, which names its line `:4` and holds. The epic's quotes nothing, and neither cites a line. (Corrected after the independent check; see below.)

### The amendment against the rest

- **Inside the decisions.** Round 4 adds two rows, a set member, three readings of sentences in entries and rules already on the list, a fourth of *reducibility*, and a firmware description to a follow-up. No rule changes, and nothing Decision 11 or ADR 0001's Decision 13 holds open is settled (above).
- **The Consequences.** Part 10 restates two lines (ADR:306, :310), each with `word-wrapper` added. The accepted lines stay as they were accepted, and part 10 says how they read, as part 2 does for the "seven points" of ADR:308. Nowhere else does the change say which firmware descriptions change: the story says it of `word`'s (`:113`) and of firmware's "concept descriptions" as a whole (`:126`), which agrees.
- **BIBLE §29** is unchanged in round 4, and nothing in it disagrees with the new text. `:2020` and the open lines at `:2135` and `:2139` are as the *name* row reads them, and §29 names no firmware description.
- **The handoff doc's header and §0** (`:3–4`, `:13–16`) agree: seven of the core's ten decisions ratified, eight points of ADR 0002's Decision 11, and the new clause on the worklists.
- **The story** is unchanged in round 4. Its line for the ADR (`:204`) still holds. Its Out of scope says the guard on the offload is one "which another session is planning as story 4 of this epic" (`:129`). Staging has since merged that story (below). That line is the story's record of planning, and the story is Done: no change asked.
- **The epic's line for story 2** (`:21`) holds. It says "round 3 passed" twice; the session's rewrite on PASS can say it once.
- **OPEN.md row 137** (`:170`) is unchanged since round 2, and nothing in round 4 bears on it.

### The docs against the amendment's part 9

- **Each edit it lists is made:** BIBLE §29's `:2024`, "names its method, when it names one", and `:2147`, the line for (h) (round 2); OPEN.md's `:170` (round 2); the handoff doc's `:4` (round 3) and `:14` (round 4); the epic's `:21` (rounds 2 to 4); the story's `:204` (round 3).
- **Beyond its list,** nothing. Round 4's hunks are the ADR's, all at :390 and below, the handoff doc's `:14` and the epic's `:21`.

### Before the PR merges: staging has moved, and BIBLE.md conflicts

This is not a finding against the change. Round 3 found staging at `0b87cc21e` at 20:15Z, and the trial merge clean.

- **What moved.** `git ls-remote origin refs/heads/staging` at 23:36Z gives `922d1b50a`, 14 commits on from the base. They hold PR #255 (tapestries #8), which rounds 1 to 3 saw, and PR #257, merged at 22:08:27Z: story 4 of this epic, a guard on the offload. The base is an ancestor, and staging changes no dependency.
- **The trial merge.** `git merge-tree --write-tree HEAD 922d1b50a` merges the epic clean (story 4's section added, this branch's line for story 2 kept), and reports one content conflict, in BIBLE §29's obligations.
  - PR #257 rewrote the Status line of "**Nothing lives only in the cache table.**": "The offload breaks it." became "An entry an earlier offload wrote doesn't meet it, and the offload routes now refuse."
  - This branch put its two obligations right after that line: "The derive step builds a tapestryJson for each Word, and for nothing else." and "A validation node judges the whole node, as its state requires.", each with its Status line.
  - **So the conflict is of place, not of meaning.** PR #257's BIBLE lines are all about the offload. This branch's are about Words and validation nodes, and none of its added lines in §29 speaks of the offload. ADR 0002 doesn't mention it.
- **The resolution:** staging's Status line, then this branch's two obligations with their Status lines. Built in a scratch file and checked by script: all 58 lines this branch adds to BIBLE.md and all 11 PR #257 adds are in it, every line either side removes is gone, no line comes from neither side, no conflict marker is left, and it has 190 headings. Its blob is `d18c12337d2c411b1661eaedb5ce759b86c0bbf5` (2,258 lines), against staging at `922d1b50a`; the file is `/private/tmp/claude-502/s/822108794058/scratchpad/review4/bible-merged-resolved.md`, for as long as the scratchpad lasts.
- **A wrong resolution would be caught.** Staging's new `test/offload-guard.test.js` D3 fails while §29 "still says "The offload breaks it"". D3's and D4's conditions, applied by script, pass on the resolution above, and D3's fails on this branch's side alone.
- **What it needs:** when the session brings staging in for the PR, this resolution, and the gate on the merged tree. If staging hasn't moved again, the merged BIBLE.md's blob equals the one above. The merged tree's suites were not run here (Not verified).

### Round-4 findings

**Blocking**

None.

**Non-blocking**

1. **ADR:425: the reading of his concept graph rule's first example leaves out Decision 7's row for either state.**
   - It reads: "becomes the element's node, as its state requires (Decision 7): the tapestryValue on a Packed node, and on an Expanded one the marked properties with the tapestryValue (Decision 9, rule 7)."
   - Decision 7 asks, in either state, that "The fully realized tapestryCacheJson fits the schema" (ADR:198), and Decision 9's line for rule 7 goes on: "It judges the tapestryCacheJson as now" (ADR:226). The example's "if and only if" makes the list read as all that is judged, and the example names, for today, "the JSON the derive step keeps for it", which is that document (ADR 0001, Decision 4). So the glossary pass, working from this line, could drop the one part of the example that Decision 7 keeps.
   - **Why it doesn't block:** the line cites Decisions 7 and 9, which hold the row, and it settles nothing open.
   - **Optional fix:** end the list with "and in either state the fully realized tapestryCacheJson, the JSON the example names for today (Decision 7)", or end the sentence at "(Decision 7)". It is a fresh claim for whoever applies it.

**Harness friction**

1. **Staging moved during the review again, this time into a conflict.** This is `ledger/2026-11-13-review-has-no-origin-drift-check`, which is open, seen again. Workflow 5 still has no step that asks the remote, and the brief didn't ask; this round asked as earlier rounds did. A sighting note on the row is the session's to add.
2. **Two more live suites failed in the full gate:** `firmware-concept-elements-sets`, which passed alone, and `trusted-dictionary`, which failed alone too, and the same way on the base. Each passed its one probe and then timed out. This is `ledger/2026-09-20-live-tier-fails-on-stale-stack`, which is open. Staging's sighting on it of 2026-12-04 (`git show origin/staging:…`; not on this branch) describes the same: "A probe that asks once, at a suite's start, can't see a stack that answers and then stops." No new row.
3. **`trusted-dictionary`'s live checks left a snapshot on the local stack, which its teardown never removes.**
   - **What is there.** A GET scan of the stack's relay at 00:01Z and again at 00:08Z (`kinds: [39999]`, `#z` = the local SBA's `trusted-dictionary-snapshot` header) returns one element, "dictionary 2026-12-04 23:39:33 — 0 concepts": signed by the local SBA, computed at 23:39:33.759Z, with no members.
   - **Whose it is.** That time is inside this review's full gate, no other of the 83 gate records in the main checkout, its worktrees and the base export overlaps it, and only this suite calls the mint route. Its H4 POST to `/api/normalize/trusted-dictionary-snapshot` failed ("Command failed", from a `curl -m 25`), so the server most likely minted after the suite stopped waiting. The route mints through `handleCreateElement` (`src/api/normalize/index.js:5637`), so the local graph most likely holds it as an element too; that wasn't read.
   - **Why it stays.** H5's teardown bares only a snapshot whose members are all fixtures: "A snapshot with any non-fixture member (or no members) is never touched." (`test/trusted-dictionary.test.js:582–585`). Every other fixture reads back bare after each run, the last at 00:06–00:07Z (the base run's teardown), and that run left no snapshot.
   - **Where it went.** The router's only enabled stream is `userProfiles` (kind 0, down), so the router sent none of it out.
   - **Not removed.** That is a write to the stack, which this review doesn't make. No ledger row or OPEN.md row covers it; one is the session's to open.

### What rests on the owner's acceptance

This verdict is for the docs as they stand. It is not his acceptance of Amendment 1, which ADR:4 says he has not given.

- **These lines say the amendment waits:** ADR:4; ADR:392, twice; ADR:420's last sentence; ADR:462, part 9's line for the story; the epic's `:21`; and the story's `:204`. When he decides, ADR:4 changes, and with it ADR:392's sentence on what the Date line says, the epic's line and the story's.
- **Outside the ADR, three lines rest on part 2,** as round 3 found: `BIBLE.md:2024` and `:2147`, and the handoff doc's `:4`. Round 4's parts rest on no line outside the ADR, but for the handoff doc's `:14`, which points at Decision 10 and stands either way.

### Not verified (round 4)

- **The owner's words:** "Fix all seven", and that he has not accepted Amendment 1, which ADR:4 says.
- **That the implementation read his instance with GET requests only,** as ADR:394 says. No node read today is newer than 03:34:21Z on 2026-12-04, which agrees, but doesn't show it.
- **Anything on Loom.**
- **The merged tree's suites.** The trial merge conflicts, and the resolution above was built and checked in a scratch file only. Offload-guard's D3 and D4 were applied as conditions, by script; the suite was not run on it.
- **The local graph after `trusted-dictionary`'s live checks:** whether H5's Cypher deletes ran, and whether the snapshot is an element in Neo4j. Neither was read: the query route is a POST.
- **The independent check** was applied: see "Round 4: independent check" below.

### On PASS (same commit, applied by the session)

- [ ] The epic's line for story 2 (`engineering-team/epics/tapestry-lmdb-protocol.md:21`) says that review round 4 passed, and that Amendment 1 still waits for the owner's acceptance. (the session applies this)
- [ ] Completion detection performed, with the result in the chat and never in this file. (the session applies this)

The story has been Done since round 3's commit, so nothing is flipped.

## Round 4 verdict

Round 3's seven points are each made, and each re-derives from its sources. The new readings stay inside the decisions and settle nothing they hold open, and the docs carry exactly the edits of part 9. One reading leaves out a row of Decision 7 (non-blocking 1, optional). The gate shows no regression. Staging has moved, and BIBLE.md now conflicts in one place; its resolution, which loses nothing, is above for the session's merge.

**PASS**

### Round 4: independent check

Applied (workflow 5, "Optional: an independent check before the commit"). A read-only checker worked apart from this round, with no sight of its section, at HEAD `e0b8367b1` on a clean tree. Each of its points was checked here against the sources: the base `2dac868c1`, HEAD, the project memory folder (one `stat`), and the owner's instance by GET only. That last was ten GET requests from 00:15:36 to 00:17:03Z on 2026-12-05: the concept summaries, the entries *normalization* and *reduced*, the rulebook's rule 4 as the instance holds it (through the `graph rule` superset's neighbors), the `memory fact` superset's neighbors, two of its sets, and two memory facts. Above, three lines are changed, each to point here: the line on the handoff doc's and the epic's quotations, the bullet on *fully reduced state* under G, and the "Not verified" line on this check. Where this block differs from the text above, this block replaces it.

- **It found nothing it would block on,** and none of its points blocks once checked here.
- **Its counts are this round's,** with one exception, below.
  - **Amendment 1:** 59 quotations (58 distinct). 56 hold, and the other 3 are the owner's replies. Its 6 citations all hold.
  - **Against round 3:** round 4 adds 14 quotations and 1 citation, and removes none.
  - **The accepted text:** ADR:1–389 equal `ff2f44de4` but for line 4.
  - **The counts by round:** 3, 7 and 2 entries, and 2, 2 items.
- **One of its counts corrects this section.** It counts 27 quotations on round 4's changed lines: 26 in the ADR and 1 in the handoff doc. The handoff doc's line `:14` carries "Partly ratified", from before round 4. It names the line at `:4`, which holds. This section said that line quoted nothing; that is corrected above.
- **Its C point is this round's non-blocking 1,** found independently. Its wording for the fix, "and, in either, the tapestryCacheJson as now", serves as well as this round's. Its reading of ADR:250 against ADR:425 agrees with this round's.
- **It raised three optional points this section lacked, and all three hold:** non-blocking 2, 3 and 4 below. It also made a note on D that asks for nothing.
- **Its observations on the instance hold** as far as they were read here (points 8 and 9).

**Its points, checked here.**

1. **A is complete.** Holds.
   - `git grep -i conjecture 2dac868c1 -- firmware` finds no file.
   - The live *normalization* names the Tapestry Graph Conjecture ("Which sense the conjecture needs is not settled."). It claims nothing about every node's JSON.
2. **B, the set's members.** Holds, and makes this section's row more exact.
   - The set's neighbors include five `HAS_ELEMENT` edges: the four relationship types, and "superset for the concept of sets".
   - The route gives no direction (round 3's check). A superset holds its concept's elements, so that fifth edge makes the set an element of the concept of sets.
   - So the set's members are the four, as ADR:418 says.
3. **C is complete.** Holds, over the 38 nodes fetched in this round.
   - Each sentence in them in which a tapestry value validates is reached by one of these:
     - a row of the table that speaks for the whole entry (ADR:236–242: "It judges the element's whole node", "Its description and its criterion", "where it says their tapestry values");
     - a row of part 1 (ADR:402–405);
     - C's bullets (ADR:424–425);
     - the items for the relationship types and the header (ADR:417, :419).
4. **D, the handoff doc's other lines.** Holds, and asks for nothing.
   - Two lines stay: §3's "They change with this (§5)" (`:79`), and §5's first-cut list of eight entries (`:207–213`).
   - They are the design record of 2026-11-30. The Implementation notes give the Implementer only the handoff doc's header and §0 (ADR:314; note 4, ADR:355–361).
   - §0's new clause sends a reader on to the worklists.
5. **E is complete, and *primary property* belongs in fact 6's first bullet.** Holds.
   - *key* is in the first bullet, "Every node has a Word's JSON" (ADR:434), "as for *primary property*" (ADR:412), and part 10 groups the two (ADR:464).
   - *primary property* is in the second bullet only (ADR:435), though its row's first sentence speaks of a Word's JSON (ADR:410).
   - Elsewhere an entry is in each bullet its sentences belong to. *concept graph* and *violation* are in the second and third, and *fully reduced state* in the first and third (ADR:434–436).
   - The gap predates round 4: at `e23316066` the bullets (then ADR:424–425) read the same for it. Round 4's *key* row makes it visible. Optional, as non-blocking 2.
   - E's completeness was checked here over the 28 glossary entries fetched, not all 64.
6. **F, and rule 4's reason.** Holds, as a borderline case.
   - The rulebook's rule 4, `concept-slug-unique`, gives as its reason "because a concept's key, `oKeys.singular`, is what its elements' JSON is filed under (`{"dog": {…}}`)".
   - That text is at `docs/GRAPH_RULES.md:88` and `firmware/versions/v1.0.0/concepts/graph-rule/elements/concept-slug-unique.json:15` at the base. The instance's copy, made 2026-11-16, has the same text, 602 characters, compared by script.
   - Only a Word has a JSON (Decision 4), so the reason holds for a concept whose elements are Words. Today every concept is one (fact 2). The rule itself stands.
   - Decision 9 and the Consequences' firmware line name only rules 7, 8 and 12 (ADR:226–228, :466), as AC-7 asks. Optional, as non-blocking 3.
   - Part 10's "as they now stand" follows ADR 0001's Amendment 2, part 8 (ADR 0001:536).
7. **G, and *fully reduced state*'s copies.** Holds, as a weak case, and corrects this section.
   - The entry's paragraph headed "What follows from it." ends: "Today the copies themselves are optional data, made again from each element's JSON when needed (ADR graph-operations-foundation/0005); in the owner's model the property wins instead (see *tapestry value*)."
   - In the owner's model, the property wins on an Expanded node, and a Packed node's properties are copies (Decision 7; ADR 0001, Decision 5).
   - ADR 0001's Decision 12 limits *tapestry value*'s "The property wins" in just that way: "on an Expanded node, and the JSON on a Packed one" (ADR 0001:289).
   - The *fully reduced state* row (ADR:404) reaches another sentence of that paragraph, and ADR 0001's list has no row for the entry. The sentence points to *tapestry value*, so the glossary pass may reach it from there.
   - This section said G "agrees with" the sentence. It agrees in direction but not in reach; that is corrected above. Optional, as non-blocking 4.
8. **Instance state.** Holds as far as it was read here.
   - The summaries give 1,076 memory facts; round 3 counted 1,075 (this file's `:473`).
   - The fact the checker names, "2026-12-04 Geometry: The Lead ruled the analytic-weight energy estimate for the constraint-propagation pair", was made at 22:02:16Z. That falls between `e23316066` (20:37:05Z) and `e0b8367b1` (22:42:38Z), and the fact is about another project.
   - No protocol node read here is newer than 03:34:21Z on 2026-12-04: *normalization* was made on 2026-11-18, *reduced* on 2026-11-19, and rule 4's copy on 2026-11-16.
9. **The memory fact on this design.** Holds as observed. It is outside round 4's change.
   - "2026-12-04 Claude Code: the Tapestry LMDB design document's list of glossary entries to revise is a first cut" is an element of the set *memory facts from Claude Code*, made at 15:57:14Z.
   - Its text describes round 1's blocking point, and says "Each edit to any of them waits for David's yes."
   - The project memory file `tapestry-lmdb-protocol-deck.md` was last modified at 09:56:49 −06:00 (15:56:49Z), 25 seconds before the fact (read here with `stat`).
   - **The session's statement, which no file I read can verify:** this session did not write the fact. Its transcript holds no tool call with that text before 23:51Z, when it searched for it. The memory file was edited by another session.
   - The fact adds a memory fact, and edits no glossary entry, rule, relationship type or header.
   - AC-6's "Nothing on david.tapestry.ninja is edited in this story" and ADR:394's "Nothing on it changes" speak of this story's work. No file shows who wrote the fact. So it is not a finding against the change.

**The non-blocking points, as they now stand.** All four are optional.

1. **ADR:425, C's reading of the first example,** as written in "Round-4 findings", in either wording.
2. **ADR:434: add *primary property* to fact 6's first bullet,** beside *key*.
3. **Rule 4's reason (ADR:226–228, :466), borderline.** Decision 9 could say that rule 4's reason narrows to concepts whose elements are Words, while the rule stands, and the Consequences' firmware line could name it. Or leave it to the build that brings the first concept whose elements aren't Words.
4. **ADR:404, *fully reduced state*'s copies, weak.** The row could add that "in the owner's model the property wins instead" holds on an Expanded node (Decision 7; ADR 0001, Decisions 5 and 12). Or leave it to the glossary pass, which reaches *tapestry value* from ADR 0001's list.

**If any is taken,** the amendment changes again in place. Its opening (ADR:392) and part 1's lead (ADR:396) change with it, and so does fact 6's list where an entry moves.

**Harness friction:** none new from the check.

The "On PASS" items above stand, unticked, for the session.

## Round 4 verdict, after the independent check

The verdict is unchanged, and nothing blocks. The check found this round's non-blocking 1 independently. It corrected one line of this section, on the handoff doc's quotation, and narrowed another, on G's *fully reduced state*. It raised three optional points of its own, and all three hold: *primary property* in fact 6's first bullet, rule 4's reason (borderline), and *fully reduced state*'s copies (weak). Four non-blocking points stand, all optional.

**PASS**

### On PASS, applied by the session (2026-12-04)

- [x] The epic's line for story 2 (`engineering-team/epics/tapestry-lmdb-protocol.md:21`) says that review round 4 passed the amendment with four optional points, and that Amendment 1 still waits for the owner's acceptance.
- [x] Completion detection performed. Its result is in the chat, and not in this file.
- [x] Harness friction 1 is a dated sighting on OPEN.md row `2026-11-13-review-has-no-origin-drift-check`. Harness friction 3 is a new row, OPEN.md row `2026-12-05-trusted-dictionary-leaves-empty-snapshot`, after the session read the snapshot on the local stack again by GET at 00:14Z. Harness friction 2 needs no row: the review names the open one.
