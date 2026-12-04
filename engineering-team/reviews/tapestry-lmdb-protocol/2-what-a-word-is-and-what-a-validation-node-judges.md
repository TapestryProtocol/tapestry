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
