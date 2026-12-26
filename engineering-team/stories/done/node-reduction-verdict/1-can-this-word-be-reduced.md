# Story 1: Can this word be reduced?

**Status:** Done
**Created:** 2026-12-21
**Type:** Feature

**Epic:** `node-reduction-verdict` (#1), `engineering-team/epics/node-reduction-verdict.md`
**Book:** `engineering-team/audits/node-reduction-verdict/book.md` (acceptance frame)
**Loom:** none. The owner decides whether to file one.
**Builds on:** `node-reduction` #1, the readiness checklist (Done, on staging and production).
**Guides:** the Explorer's design guide, words file and style guide bind. A string marked *(new words)* binds once the owner approves it at this gate.

## Background

Step 1 gave a word's "Node reduction" tab a checklist. It left two rows as placeholders, and it never says what the rows add up to.

On 2026-12-21 the owner settled what *reduced* means (the epic holds the definition). Reducing a word moves each piece of its data into an Atom, and every Atom needs a property node to point to. That answers both placeholders, and says what can stop a word from being reduced.

### What the owner agreed, 2026-12-21

| # | Point |
|---|---|
| 1 | Only data the graph can rebuild is dropped, such as labels and `wordTypes`. Everything else needs an Atom, the description included. |
| 2 | A field with no property node can't be reduced yet. "Has a property tree" means a primary property joined to the JSON Schema. "Match" means the same fields, at the same places, with the same types. |
| 3 | A word with a list, or with a value too long to be a key, can't be reduced yet. How to reduce those is settled later. |
| 4 | What *reduced* means. His change: the Tapestry LMDB is no part of it. |
| 5 | Reducing a word touches only that word and its Atoms. Headers, sets, properties and JSON Schemas can't be reduced for now. |
| 6 | Nothing is stripped from a word yet. In his words: "let's focus on creating the requisite nodes and edges; let's not strip away the unnecessary neo4j properties. We might want to do that later, but let's not do that yet." So points 1 and 4 describe the end state, and the step after this one only adds nodes and edges. |

### What real words look like

Read from david.tapestry.ninja on 2026-12-21, from each node's `json` tag. In a random sample of 300 words, every plain element's own data was the same in the Tapestry LMDB:

- **Property trees:** 46 of 92 concepts have one that matches the JSON Schema. 43 have no property nodes though their JSON Schema has fields, *word* among them. In 3, the JSON Schema has no section for its own concept.
- **Words:** 1,718 are plain elements, and 1,187 are part of a concept's structure.
- **Plain elements:** 1,287 have a list, 72 have a value too long to be a key, and 279 meet every rule on their own data.

**So every word will read "can't be reduced yet" at first.** The JSON Schema of *word* judges every word, and *word* has no property nodes. No single word can fix that.

## User-facing description

As the owner or an admin of an instance, when I open a word's "Node reduction" tab, I want it to say whether the word can be reduced and, if not, exactly what stops it, so that I know what to fix in the graph before a word can be reduced.

## Acceptance criteria

- [ ] **AC1. The answer comes first.** Given a word, when the checks finish, then the top of the tab reads one of these:
  - "This node can be reduced." *(new words)*, with the "Passes" mark, when every row passes.
  - "This node can't be reduced yet. {n} of {m} checks don't pass." *(new words)*, with the "Fails" mark, when any row fails.
  - The same sentence with the "Could not be checked" mark, when no row fails but at least one could not be checked.

  A row that could not be checked is never counted as a pass. The placeholder row (AC2, row 5) isn't counted at all, in {n} or in {m}.

- [ ] **AC2. The word's own data.** Under the first row stands a group, "This node's data" *(new words)*, with five rows *(all new words)*. Its data is its Tapestry JSON, what the Tapestry LMDB holds for it. Three things are left out: what the graph can rebuild (`wordTypes`, `coreMemberOf` and `graphContext`), the firmware install record, which copies the node's own properties, and every Neo4j property but the tapestryKey.
  1. **"It isn't part of a concept's own structure".** Fails for a concept header, superset, set, property, JSON Schema or any other core node, and names which it is.
  2. **"Every field has a property node".** Fails naming each field that has none in the property tree of its concept. A field inside an object is judged at its own place.
  3. **"No field is a list".** Fails naming each list.
  4. **"No value is too long to be a key".** Fails naming each field whose value is over 1,978 bytes.
  5. **"Its nostr facts have a place".** A placeholder. It always reads "Not checked yet, and not counted above." *(new words)*, with the grey mark.

  When the Tapestry LMDB holds nothing readable for the word, rows 2 to 4 could not be checked, and say the first row must pass first. Row 1 needs only the graph.

- [ ] **AC3. "It has a property tree".** Given a JSON Schema in the list, then this row passes when its concept's primary property is joined to it. It fails, saying "No primary property is joined to it." *(new words)*, when none is, and "More than one primary property is joined to it." *(new words)* when several are.

- [ ] **AC4. "Its property tree and it match".** This row compares the property tree with the JSON Schema's section for its own concept.
  - It passes when both have the same fields, at the same places, with the same types. Two that both have no fields match.
  - It fails, saying "{n} fields differ." *(new words)*, when they don't. "Show details" then lists each one: only in the JSON Schema, only in the property tree, or of another type, with both types.
  - It fails, saying "It has no section for its own concept." *(new words)*, when that section is missing.
  - It could not be checked when "It is a usable JSON Schema" or "It has a property tree" doesn't pass, and says which.
  - The fields inside a list's items are not compared: they belong to the list's own definition.

- [ ] **AC5. Rows look and behave as in step 1.** They use the same three marks, a one-line reason when a row doesn't pass, and long lists folded under "Show details", closed at first. "Check again" runs every check, the new ones included. Step 1's other rows keep their words and results.

- [ ] **AC6. Nothing changes, and agents get the same answer.** Opening the tab or checking again changes nothing in the graph or the Tapestry LMDB. An agent that asks for a word's readiness gets the same answer, rows and field names as the screen.

## Concepts touched

The tab reads these firmware concepts and writes none. Each handle takes the instance's assistant key, resolved at runtime.

- `39998:<SBA>:property` and `39998:<SBA>:primary-property`: the property tree (AC2 to AC4).
- `39998:<SBA>:json-schema`: each JSON Schema in the list.
- `39998:<SBA>:word`: its JSON Schema judges every word, and it has no property nodes today.
- `39998:<SBA>:concept-header`, `39998:<SBA>:superset` and `39998:<SBA>:set`: what makes a word part of a concept's structure (AC2, row 1).

## Out of scope

- **Creating a word's Atoms, value nodes and edges.** That is the step after this one, and it leaves the word's Neo4j properties in place (point 6).
- **Stripping a word's properties, labels or tags.** Perhaps later, on the owner's word.
- **Saying whether a word is already reduced.** Nothing creates Atoms yet, so the answer would be "no" for every word.
- **A concept for Atoms.**
- **Giving *word* and the other 42 concepts their property nodes.** The tab reports the gap. Filling it changes the graph, and is work of its own.
- **How lists and long values are reduced** (point 3).
- **A word's nostr facts:** its address, author, date, kind and event id, and its letter's tags. They are ignored for now. They stay on the word while nothing is stripped, and are settled before anything is.
- **Elements the software itself reads,** such as relationship types. Whether they may be stripped is for the step that strips.
- **The JSON Schema rows step 1 built,** and the marks elsewhere in the Explorer.

## Open questions

None. The owner answered the draft's three at this gate, 2026-12-21:

1. **Which copy of the word's data is judged in AC2?** The Tapestry LMDB's, as in step 1's rows. He first said Neo4j's, adding "I don't even know what other copy you're talking about". The other copy is the LMDB's, and his third answer names it: "The only relevant data we need for our purposes is tapestryKey and what's in TapestryLMDB."
2. **Must every row pass, step 1's included?** Yes. So a word needs a valid Tapestry LMDB entry before it can be reduced, though not in order to count as reduced.
3. **What becomes of a word's nostr facts?** A placeholder row for now, not counted: "For now, let's ignore data that lives as properties in a word, other than the tapestryKey property." Where they go is settled before anything is stripped.

## Deviations

Implementation, 2026-12-21. Judgment calls the ADR and its Amendment 1 leave open.

- **The answer is drawn in the type class `h2` (32 px), its mark above it.** The Explorer keeps six type classes, and the card's headings already use `h4` (20 px), so `h2` is the only one that makes the answer the largest text on the card.
- **Two concepts with one key share their trees** (ADR Amendment 2, point 2, now says so). If a word belongs to two concepts whose keys are the same, "Every field has a property node" looks for a field under both, at every level. On the owner's instance six keys are each held by two concept headers, and no word belongs to both.
- **The tab treats an answer without `reducible` or `data` as a failed read.** It then shows "Try again", as it does for an answer without `word` or `schemas`.
- **The review's fixes** (rounds 1 to 3) follow ADR Amendment 2. Its new words are X286's fourth string and X294.
- **A row's fold is one function in `NodeReductionTab.jsx`.** Rows 3 and 4 fold what they did in step 1, and the rows that name fields fold a list.

## Linked artifacts
- ADR: `engineering-team/decisions/done/node-reduction-verdict/0001-can-this-word-be-reduced.md`
- Test plan: `engineering-team/stories/done/node-reduction-verdict/1-can-this-word-be-reduced.test-plan.md`
- Review: `engineering-team/reviews/done/node-reduction-verdict/1-can-this-word-be-reduced.md`

## Evidence

**On staging (2026-12-22, UTC).** At the owner's "Ship to staging", then "Merge if green", the story merged into staging at 06:03:09 UTC as `cbfda2bae` (TapestryProtocol/tapestry#582).
- **Before the merge:**
  - `staging` was merged in twice (`6d3ce76c9`, then `0adf71382` after TapestryProtocol/tapestry#574 landed). Each merge had one conflict, in the words guide's index of ids; every row was kept, and no word id is used twice.
  - On `0adf71382`, 721 of 724 related suites passed on this Mac, and `test/operations.test.js`'s own 51 tests. The three that failed are not from this change: `failure-answers-walk` (1 test) and `router-stream-limit-on-connect` (3) fail the same way on staging's code there, and CF6 is ledger row `2026-12-22-cf6-refusal-lost-to-reset`.
  - CI passed on `0adf71382`: the six `stack-free-part` jobs and `stack-free`.
  - TapestryProtocol/tapestry#577 landed on staging after that run. The 79 suites that touch either change passed on the merged tree, `52b202b3b`, which is the tree the merge made.
  - The page was looked at in Light on this Mac, wide and at the phone preset, from a local build of `6d3ce76c9` with answers saved from david.tapestry.ninja.
  - Staging's safe-to-merge check answered safe.
- **The deploy:** run 50986537345 succeeded in 1 minute 42 seconds.
- **The smoke test:** passed.
  - Staging was stable after four polls, and Neo4j answered after nine more.
  - Every page and public API answered 200, `/explorer` among them, apart from `get-user-data`'s expected 504. Search found hits.
  - Staging serves `index-D5bRvAmh.js` (before: `index-D1DLq-A8.js`). It holds the new words and no longer X279's placeholder sentence.
  - The served API docs list the same 73 graph operations and describe `reducible`; a signed-out call answers "Sign in as the owner or an admin".
- **In a Chrome session signed in on staging as the owner:** (Dark, 1120 px wide)
  - "Rover" (`e1828fb7-f31e-4a88-aa04-baaf1af2019c`), the one element of *dog*: "This node can't be reduced yet. 7 of 17 checks don't pass." Its six fields have no property node; *dog*'s property tree holds no property nodes, and three fields differ. The six "Show details" folds open, and "Check again" ran the checks again. Before the deploy the same page had no answer, and its property tree rows read "Not checked yet".
  - "JSON schema for the concept of dogs" (`a09bb14f-fc34-422b-8a0b-1b24940ff642`): 9 of 23, with "It is the JSON Schema of dog."
  - "wot.grapevine.network" (`1d9b5b14-b5ad-4326-b29f-91deac223f41`): *nostr relay*'s property tree and JSON Schema match, with the same three fields; 3 of 17 don't pass, all because of *word*.
  - One element of each of 25 concepts was read: each got an answer within 0.3 s, and each answer's counts equal its rows.
  - The two other Advanced tabs still render, and the console showed no errors.

**On production (2026-12-22, UTC).** At the owner's "Promote to production." and then "Yes." to the full list, the story reached main at 06:33:49 UTC as `897c2db40`, through TapestryProtocol/tapestry#583. The Health Audit session had opened that PR from `staging` with four pull requests; by then it held six.
- **The bundle:** #572, #574, #577, #579, #581 and #582.
- **The merge:** the PR's checks had passed on `cbfda2bae`, the commit verified on staging, and it merged at that commit. `main`'s tree is staging's, `52b202b3b`. Production's safe-to-merge check answered safe.
- **The deploy:** run 50991444289 succeeded in 1 minute 50 seconds.
- **The smoke test passed, signed out:**
  - Production was stable after four polls, and Neo4j answered after ten more.
  - The same pages and public APIs answered 200 as on staging, apart from `get-user-data`'s expected 504. Search found hits.
  - Production serves `index-D5bRvAmh.js` (before: `index-vNDoXo5r.js`), the bundle verified on staging. It holds the new words and no longer X279's placeholder sentence.
  - The served API docs describe `reducible`; a signed-out call answers "Sign in as the owner or an admin".
- **In a Chrome session signed in on production as the owner,** at about 14:12 UTC: (Dark, 1288 px wide)
  - "Rover" (`40f952d9-224a-4794-ba0a-48fc4ae23ab6`): "This node can't be reduced yet. 3 of 11 checks don't pass." It has fewer rows than staging's Rover because production's *dog* sits outside *word*, so *dog*'s is its only JSON Schema. Its four fields have no property node, that JSON Schema fails one of its own three, and three fields are only in the JSON Schema. The three "Show details" folds open, and "Check again" ran the checks again.
  - "JSON schema for the concept of dogs" (`62340231-1ab6-4766-bf24-b37be410461c`): 9 of 23, with "It is the JSON Schema of dog.", as on staging.
  - One element of each of 23 concepts was read: each got an answer, the slowest in 1.4 s, and each answer's counts equal its rows.
  - The two other Advanced tabs still render. "Neo4j properties" was still reading after 2 s the first time, and drew within 0.6 s the second.
  - The Health Audit tab (#574) opens with its four sub-tabs, and Concepts, Nodes and Picture still load. The console showed no errors.
