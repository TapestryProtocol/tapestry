# Review: Story 1 — Ratify where a node's content lives, and which copy counts

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-01
**Diff:** `git diff 2bc71e481..HEAD` (commits `765b824b6` story, epic and book; `cd84e1641` ADR proposed; `cdfef75eb` ADR accepted; `2da1275d5` implementation), branch `A10.54-where-a-nodes-content-lives`, HEAD `2da1275d5`. 13 files, all `.md`.
**Mode:** docs mode (protocol-spec-workflow "Docs-mode rules"). There is no test plan. This review audits accuracy, cross-references and ADR conformance, and `npm test` is run as a regression check.
**Inputs:** story `stories/tapestry-lmdb-protocol/1-…` (AC-1 to AC-11, "Checks for the Reviewer", Deviations); ADR `decisions/tapestry-lmdb-protocol/0001-…` (facts 1–13, Decisions 1–13, Implementation notes, Amendment 1); epic and book `tapestry-lmdb-protocol`; the design being ratified, `docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md` §3.
**How it was done:** by a reviewer with no view of the session that wrote the change. Every result below comes from a file read or a command run for this review. The reviewer wrote this file only: the session commits it and applies the bookkeeping.

## Quality gates (run by reviewer, not trusted)

- [x] `npm test`, started on the clean tree at `2da1275d5` before any file was written. `npm run gate:status -- --label reviewer-lmdb-1`:
  `20261201T125346Z-2411-9773 [reviewer-lmdb-1] started 2026-12-01T12:53:46.345Z on 2da1275d — FAIL, exit 1, 8990 passed, 55 failed, 659 skipped, 485/485 suites; failed: router-stream-limit-on-connect, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr`
  - **Compared suite by suite with the base's record** `20261201T071608Z-89660-2eb4` (label `base-2bc71e481`; its `git` field says commit `2bc71e48…`, not dirty; same host). Both hold the same 485 suites. No suite differs in verdict, passed, failed or skipped. The same 9 fail, and 29 skip in both. Totals are equal: 8990, 55, 659. The two records name the same 54 failing tests. A record lists at most 20 for one suite (`test/helpers/gateRecord.js:39`) and `nostr-send` has 21, so the 55th is in neither. Both runs' logs name it: ES23, failing on `micromark` in both. The base's log, like its record, is the session's file.
  - **The base was not re-run for this review.** That record is the session's own run. What this review adds is the cause of each failure, read from its own run. The 8 `operations/export/*` suites fail on `Cannot find package 'micromark'`: `package.json:79` names it and this worktree's `node_modules` lacks it. One test of `nostr-send` fails downstream of that, with the base's message. `router-stream-limit-on-connect` fails in a BSD `sed` call. Neither cause can come from a diff of `.md` files.
  - **No regression.**
- [x] `bash scripts/harness-lint.sh` before this file existed: `harness-lint: clean (0 violations)`, exit 0. After this file was written: `harness-lint: clean (0 violations)`.
- [x] Line budgets (`scripts/harness-budgets.txt`): CLAUDE.md is 190 of 190 at HEAD and at the base. The budgets file is untouched.
- [x] L10: the row at `engineering-team/CHANGELOG.md:132` is in `2da1275d5`, the commit that touches CLAUDE.md, and says what changed.
- [x] Docs only: `git diff --name-only 2bc71e481..HEAD` lists 13 files, each `.md`. Nothing under `src`, `ui`, `test`, `firmware`, `setup`, `scripts`, `protocols` or `.claude`.
- [x] Cross-references. All 17 relative links on added lines resolve, the BIBLE's table-of-contents anchor for §29 among them (`BIBLE.md:42` to the heading at `:1995`). No tracked file links to §29's old anchor. Each §-pointer in the new text lands on a section that says what it is cited for (§4, §6, §8, §10 rule 4, §29 "Obligations" and "Write / derive path", §30). The **Last updated** line (`BIBLE.md:8`) has a new first entry, and every earlier entry is kept byte for byte.
- [x] Has staging moved: `git fetch origin staging` at 2026-12-01T13:19Z. `origin/staging` is still `2bc71e481`, so the branch is staging plus these four commits.
- [ ] `npm run test:playwright`: not applicable. No UI code changed.
- [ ] _Lint not configured — skipped._ _Typecheck not configured — skipped._ _Build not configured — skipped._

## Spec adherence (acceptance criteria)

| AC | Verdict | Evidence |
|---|---|---|
| AC-1 the ADR | Met, with blocking finding 2 | `decisions/tapestry-lmdb-protocol/0001-…`. Decisions 1–10 each name the decision of the handoff doc's §3 they ratify. Statements are marked Owner or Drafting under the legend at ADR:161–164, though not every one is (non-blocking 20). Options B and C are weighed (ADR:119–145). Decision 11 names each amended record, Decision 13 lists ten open points and decides none, and the table at ADR:317–326 says what an instance does today and which build changes it. No firmware reinstall (ADR:357). One of its facts about today's code is wrong (finding 2), and fact 5 is incomplete (finding 1). |
| AC-2 content and cache (C3) | Met | `BIBLE.md:2005–2014`: the two names, where each lives, `tapestryJson` and its two precise names, the property `tapestryValue` for every format, and the name in `name`. |
| AC-3 one schema, two documents (C10) | Met | `BIBLE.md:2016`, and `:2059` names the store's document the tapestryCacheJson and keeps `tapestryJson`. |
| AC-4 which copy counts (C4) | Met | `BIBLE.md:2018–2027`: Packed, Expanded, never the cache, unpacking, and every other copy rebuilt from the one that counts. |
| AC-5 which fields are properties (C5) | Met | `BIBLE.md:2029`: marking and `<concept key>_<field name>` stand (ADR 0005, Decision 4, checked), and the direction changes on an Expanded node. |
| AC-6 what the LMDB holds (C6) | Met as written | `BIBLE.md:2031–2039` (two tables, backed up or not, only copy and not file type) and `:2067` (no only copy before the store is safe). The repo's own README tells operators to do the opposite: blocking finding 1. |
| AC-7 §30 and CLAUDE.md | Met, with blocking finding 1 (part c) | `BIBLE.md:2107–2109`, `:2121`, `:2141–2144`, `:2159`; `CLAUDE.md:48`, 190 lines, heading and principles 1–3 unchanged. §30's sentence on what a Neo4j backup restores leaves out the offload (`:2107`). |
| AC-8 decided apart from built | Partly met (blocking finding 3) | Each obligation carries a Status line (`BIBLE.md:2067–2078`), §29 has a status note (`:1999`), and §4, §6 and §8 say what is and isn't built (`:180`, `:365`, `:456`). §6's built line is kept. **One of the four new §21 rows states the model with no such mark** (`:1767`). |
| AC-9 the amended records say so | Met as written, with blocking finding 4 | Pointer lines at ADR self-ontology/0001:90, ADR 0005:276, ADR 0020a:145, :151 and :182, and design D10 and D11 (`docs/GRAPH_OPERATIONS_DESIGN_HANDOFF.md:88`, `:96`). Each file gained lines and lost none. The handoff doc stays OPEN and gains its note (`:4`). Ten lines below, it still says none of it is ratified (`:14`). |
| AC-10 the glossary's part | Met | ADR Decision 12 (ADR:285–293) names *tapestry value*, *expanded* and *duality* and what each must say. Read live on david.tapestry.ninja for this review: the three entries equal the copy the session took, and none says yet what Decision 12 asks of it. *tapestry value* still gives D11's name and "still to be proposed on Loom", and *duality* still has "The topological form is the source of truth". The dates the nodes carry are when they were made: an edit leaves `created_at` as it was (ADR graph-operations-first-slice/0021, Decision 13), so they date no last write. The diff holds no write to any instance. |
| AC-11 what stays | Met | No code, firmware, config or wire format. C1, C2 and C7 to C9 are not ratified: §29 ends by sending them to stories 2 and 3 (`BIBLE.md:2095`), and ADR Decision 2 leaves the pointer and the outside home to story 3. None of R1 to R6 is in the BIBLE or CLAUDE.md. D5, D9, the `lmdb:` and `tapestry:` forms and the tapestryKey on every node are untouched. |

**The story's "Checks for the Reviewer".**

- Each claim about today's code or docs is true on the base: **does not hold.** One count is wrong where a build will rest on it (finding 2). Fact 5 leaves out what matters most and misnames who may call (finding 1). Two smaller counts are off as well (non-blocking 5 and 6). The rest are in the table below.
- The BIBLE's table of contents, §-links and anchors resolve, and Last updated has a new first entry: **holds.**
- CLAUDE.md within its cap, with the changelog row in the same commit: **holds.**
- `harness-lint` reports no new violation: **holds.**
- No suite fails that passes on the base: **holds.**

## Claims adherence (docs mode)

Line numbers are at HEAD unless marked. "ADR" alone is ADR tapestry-lmdb-protocol/0001.

| Claim (where) | Verified against | Result |
|---|---|---|
| One LMDB at `TAPESTRY_LMDB_PATH`, else `~/.tapestry/lmdb`, `/root/.tapestry/lmdb` in the container; compression on; 256 MB map; only tests set the variable (ADR fact 3; `BIBLE.md:180`, `:2047`) | `src/lib/tapestry-store.js:27–28`, `:37–42`; `docker/supervisord.conf:67` (`HOME="/root"`); `git grep TAPESTRY_LMDB_PATH`: read in that file only; named in 11 files under `test/` and set in 7 of them | True |
| Every entry is in the root database, an envelope `{ updatedAt, rebuiltFrom?, data }` (fact 3; `BIBLE.md:2070`) | `tapestry-store.js:35–46`, `:66–75`: one `open()`, no `openDB` | True |
| The store is on no Docker volume (fact 3; `BIBLE.md:180`, `:2047`, `:2068`) | `docker-compose.yml:35–39`: four mounts, none under `/root` | True. ADR:47 lists three of the four volumes (non-blocking 5) |
| The store is in no backup; `lifecycle backup` holds the graph, the assistant's key and the admin list; ADR 0002 puts "the cache store" out of scope (fact 3) | `src/operations/catalog/lifecycle/_store.js:6–7`, `:22`, `:26`; ADR graph-operations-foundation/0002:1, :289 | True |
| Four places write to the store and two remove an entry (fact 4; `BIBLE.md:2072`) | `git grep` for `store.put(` and `store.remove(` outside `test/`: `tapestry-derive.js:130`; `tapestry-key/index.js:191`, `:255`, `:345`; `lifecycle/_seed.js:725`; `strfry/tapestryBrainWrite.js:115`. One `require('lmdb')`, in `tapestry-store.js:24` | True |
| D10's drafting, ADR 0020a's Decision 3 and the catalog's §7 say only the derive step writes; the catalog drops `POST /:key` (fact 4, Decision 10) | `docs/GRAPH_OPERATIONS_DESIGN_HANDOFF.md:86`; ADR 0020a Decision 3; `docs/GRAPH_OPERATIONS_CATALOG.md:193`, `:201`, `:246` | True |
| The offload moves a `json` tag's only copy under the node's tapestryKey and sets the tag to `lmdb:<tapestryKey>`; the derive step then writes its own document under the same tapestryKey (fact 5; `BIBLE.md:2053`) | `tapestry-key/index.js:218–275`, `:325–370`; `tapestry-derive.js:127–132`; `derivers/word.js:61–63`; ADR 0020a fact 10 | True of the move and of the overwrite. "Only copy" is too broad for a node whose letter is in the relay (non-blocking 15) |
| Both offload routes are the owner's, and a node's Overview page has a button for the first (ADR:58) | `routeAccess.js:475–476`, `:44`, `:12`; `ui/src/pages/nodes/NodeOverview.jsx:53`, `:57–78`, `:155–163`; `ui/src/pages/Dashboard.jsx:559–576`, `:695–704` | True as far as it goes. It leaves out the bulk button and who else may call (blocking finding 1) |
| After a recreated container the pointer resolves to nothing (fact 5) | ADR graph-operations-foundation/0005, Context 7; `docker-compose.yml:35–39` | True |
| The instance figures (fact 6; `BIBLE.md:2061`, `:2068`, `:2144`) | Both routes read again on the three instances, 2026-12-01T12:56Z: staging 482 `json` tags, 0 offloaded, 3,780 addressed nodes, all keyed, 0 with an entry; tapestry.brainstorm.world 455, 0, 3,621, all keyed, 0; david.tapestry.ninja 2,601, 0, 19,424, all keyed, 0 | Staging and production match the ADR's table exactly. david.tapestry.ninja has grown by 4 tags and 32 nodes since the ADR read it. What the BIBLE says of all three still holds |
| `GET /api/tapestry-key/status` counts addressed nodes and looks up only their tapestryKeys (Amendment 1) | `tapestry-key/index.js:39–88` | True |
| `graph delete-node` leaves a cached copy behind (Amendment 1) | ADR graph-operations-first-slice/0026, Decision 13; `graph/delete-node.js:285` | True |
| Five files under `src/` write a name to `tapestryValue` (fact 2) | `graph/_eventless.js:65`, `graph/_concepts.js:697`, `graph/update-node.js:305`, `import/_letters.js:283` and `:536`, `lifecycle/_seed.js:521` | True |
| Ten files read a name from `tapestryValue` first (ADR:40, :345) | Every file under `src/` that mentions `tapestryValue` (23), read | **False: twelve.** Blocking finding 2 |
| The search index covers `tapestryValue` (fact 2) | `src/lib/graph-search-index.js:22` | True |
| `lifecycle migrate` has two migrations, so D11's migration was never built (fact 2) | `lifecycle/_migrations.js:345–357` | True |
| A marked field is `<concept key>_<field>`, a copy `graph map-fields` corrects to match the JSON; every write treats the JSON as the source (fact 1; `BIBLE.md:2029`, `:2076`) | ADR 0005 Decisions 4 and 8; `graph/_fields.js:8–14` | True |
| `tapestryOwnSections`, `cameFrom` and `installed` hold content on the node, and the derive step lays them into the JSON (fact 1) | ADR 0022 Decision 6; ADR 0037 Decision 6; `tapestry-derive.js:83–95`; `derivers/word.js:52–53`, `:94–99`, `:124–130` | True |
| The graph operations write a `json` tag on a node with no event (fact 1) | ADR 0016 Decision 1; ADR 0020 Decision 9 | True |
| What the `lmdb` package offers (fact 7) | `node_modules/lmdb/package.json` (3.5.2); its README: named databases and one transaction (`:316`, `:334`), limit 12 (`:536`), "is not recommended" (`:343`), `clearAsync` and `backup` (`:397–407`), key size 1978 (`:111`), LZ4 above 1000 bytes (`:456`), inherited (`:471`), no streaming read | True |
| Quotations of BIBLE §29, §4 and §30 and CLAUDE.md as they stood (fact 8; story Background) | `git show 2bc71e481:BIBLE.md`, `:CLAUDE.md` | Word for word. §4 said "not a source of truth", which ADR:79 gives as "says the same" |
| Quotations of design D10 and D11 (fact 8) | `docs/GRAPH_OPERATIONS_DESIGN_HANDOFF.md:82–84`, `:90` | Word for word |
| Quotations of ADR 0005 Decision 8 and ADR 0020a Decisions 3, 4 and 9 (fact 8) | Both files at the base | Word for word |
| The firmware concept neo4j property's two descriptions (ADR:97) | `firmware/versions/v1.0.0/concepts/neo4j-property/concept-header.json:9`; `sets/neo4j-properties-that-are-also-fields.json:12` | Word for word |
| The owner's glossary: 57 entries; the quotations of *tapestry value*, *expanded* and *duality*; what *key*, *uuid* and *word* say (fact 9; "Four words need care") | The session's copy (57 files), and the three entries read live | Word for word. Live equals the copy |
| The owner's words and his deck's, as the ADR quotes them (Decisions 1–8) | The handoff doc at the base, §1 and §3 | Each quotation is there word for word. Not checked past the handoff doc (see "Not verified") |
| OPEN.md rows 137 and 139; the word deriver starts from its cached entry (fact 10) | `OPEN.md:170`, `:172`; `derivers/word.js:61–63` | True |
| The cache operations aren't built (fact 11; `BIBLE.md:2072`) | `src/operations/catalog/` holds `export`, `graph`, `import`, `lifecycle` and `rules`, and no `cache` | True |
| Eleven ADRs build on D11 (ADR:283) | `tapestryValue` counted in every ADR at the base | The eleven named all mention it. So does ADR graph-rules/0002:16 (non-blocking 6) |
| Reads take a name from `tapestryValue` first (`BIBLE.md:2074`) | The twelve files of finding 2 | True |
| The value table is empty on every instance today, so a Neo4j backup restores the self in full (`BIBLE.md:2107`) | `tapestry-store.js` (no table at all); `lifecycle/_common.js:29` | No instance has a value table. The sentence around it doesn't hold where a tag was offloaded (blocking finding 1, part c) |
| The two concept handles (story "Concepts touched"; ADR:94–97) | Read on staging: `39998:<SBA>:word` and `39998:<SBA>:neo4j-property` are both concept headers there | They resolve. The ADR's "need a check against a live graph" is done |

**Decided kept apart from built.** Every place the diff states a decision was read for whether a reader can tell it isn't built.

- **Marked:** `BIBLE.md:180`, `:365`, `:456`, `:1738`, `:1757`, `:1768`, `:1999`, `:2043–2045`, each Status line at `:2067–2078`, `:2108`, `:2109`, `:2142`, `:2144`; `CLAUDE.md:48`; the changelog row; the handoff doc's note; both OPEN.md notes; the pointer lines in ADR self-ontology/0001, ADR 0005, ADR 0020a:145 and design D10 and D11.
- **Not marked:** `BIBLE.md:1767` (blocking finding 3), and the pointer at ADR 0020a:182 (non-blocking 12).
- No sentence was found that gives unbuilt behaviour as today's. §29's "The model" speaks in the present tense, as the ADR's rule asks, under a heading and a status note that say it is ratified and not built.

## ADR adherence

- [x] **The edits match the Implementation notes,** section by section: §29's title, first line, status note and four blocks in order, with six obligations and ten open points; §30's table, asserted core, rebuild invariant, three roles and closing line; §4, §6, §8, §21, the table of contents and Last updated; CLAUDE.md's one line, word for word as the ADR gives it; the seven pointer lines; the handoff doc; OPEN.md rows 137 and 139, both still open.
- [x] **Nothing outside the story.** The epic and book files are the story commit's, as intake asks for a new book.
- [x] **Limits kept.** No code. None of the handoff doc's §6 questions is settled: questions 1, 2, 5 and 6 are listed as open in the ADR and the BIBLE, and questions 3, 4 and 7 to 14 are not touched. Nothing from R1 to R6. Nothing built.
- [ ] **One fact the Decisions rest on is wrong, and one is incomplete:** blocking findings 2 and 1.
- [ ] **Two edits to §29's kept paragraphs are in neither the notes nor the Deviations log** (non-blocking 4). Both follow from the ADR.
- [x] No new dependency or tooling.
- **One line of Decision 5 comes from C2.** "A state belongs to a node. One element of a concept can be Packed while another is Expanded" (ADR:214; `BIBLE.md:2027`) is drafting from C2's bullet in the handoff doc (`:75`), and C2 is story 2's. C2's own decision, what a validation node judges, is not ratified here, the owner accepted the ADR with this line in it, and the book's frame has "The state is on the node" (`book.md:28`). No change is asked.

## Amendment 1 and the three deviations

None of the four has the owner's explicit approval yet. Each was audited as a claim.

- **Amendment 1 (ADR:454–462): sound, and it is a narrowing.** The route does count only addressed nodes (`tapestry-key/index.js:39–88`). "No addressed node has an entry" is what the three instances return today. Its last line infers a little more than the routes show (non-blocking 2).
- **Deviation 1, §29's "Migration status" paragraph replaced (story:167): sound, and incomplete.** The old paragraph was out of date and would have contradicted the new caution. The new one is true as read today. But the old paragraph was the BIBLE's only pointer to the README passage that tells operators to offload, and that passage still stands (blocking finding 1). The log also says the new paragraph carries "the three instances' numbers", and it carries none (non-blocking 4). The new paragraph also names three deployments in the BIBLE, one of them for the first time (non-blocking 18).
- **Deviation 2, the handoff doc's Status line (story:168): sound, and incomplete.** The same contradiction is left ten lines down (blocking finding 4).
- **Deviation 3, nothing under `protocols/` (story:169): sound.** `protocols/README.md`'s boundary rule sends what leaves the machine as signed events to `protocols/`, and how the stack stores things to the BIBLE. This decision is storage on one instance. Putting it under `protocols/` would also have leaned on the handoff doc's question 14, which is open.

## The owner's glossary

The 57 entry names were set against the lines the diff adds. 35 of them are used there, and each of those entries was read in full, from the session's copy.

- **Against a definition, in the ADR only:** "the key" for the tapestryKey (non-blocking 7). The BIBLE's new text writes tapestryKey in full throughout.
- **In line:** *word* ("a node whose content is JSON"), *element*, *validation node*, *uuid*, and "property" for a Neo4j property, which is how the owner's own *tapestry value* entry uses it ("The property wins").
- ***expanded*** gains a second sense, a state of a node, where the glossary speaks of a concept graph. The ADR says so and lists the entry for revision (Decision 12).
- ***name*** says a name "Lives in the `word` section". Decision 3 puts it in the node's `name` property and leaves `name` against `word.name` open (Decision 13, c). The two don't contradict, and the open point covers the gap.
- "The copy that counts" is used throughout, and "source of truth" appears only inside quotations.

## Concept-graph integrity

- [x] Handles are in `kind:pubkey:slug` form, with `<SBA>` standing for the pubkey, and both resolve on staging.
- [x] No concept definition changed, so no firmware reinstall is needed. The ADR says which build will need one (ADR:357).
- [x] No code, so `/summaries` orientation doesn't apply.

## Things tests can't catch

- [x] No secrets: none of the 856 added lines holds a hex string of 32 or more characters, an nsec, an npub, a token, an IP address or an email. The scan read git's own diff output, not `grep` (OPEN.md row 165).
- [x] No debug leftovers or TODOs in added lines.
- [x] Scope: nothing beyond the story.
- [ ] **A data-loss instruction is left standing in README.md** (blocking finding 1).

## House rules check

- [x] Concept Graph API authority untouched.
- [x] No new lint, typecheck or build tooling.
- [x] No SBA pubkey literal. The ADR 0015 exception is untouched.

## Findings

### Blocking

1. **`README.md:134` tells every new operator to offload, and this change says not to.**
   - **What README says.** Step 8, "Install Firmware" (`README.md:130–134`): the dashboard shows "168 of 2045 nodes need a tapestryKey" and "259 of 259 JSON tags still inline in Neo4j", and then "These are harmless and expected for now; Click the blue buttons on each line."
   - **What the second button does.** It is the Dashboard's "Offload N tags" (`ui/src/pages/Dashboard.jsx:695–704`), a `btn btn-primary`, which is the blue one (`ui/src/styles.css:13`, `:841–842`). It calls `POST /api/tapestry-key/offload-all` (`Dashboard.jsx:559–576`), which moves every inline `json` tag on the instance into the store after one confirm prompt (`:560`).
   - **Who sees it, and when.** The owner and admins (`:520`), beside a yellow dot (`:680`), whenever every addressed node has a tapestryKey and any tag is inline (`:614–615`, `:695`). Those are the values the status routes return on all three instances today, so an owner or admin signed in to an instance that runs this page sees the button now.
   - **What this change says.** "Don't offload yet" (`BIBLE.md:456`). "Don't offload on an instance whose store is on no volume and in no backup, which is every instance today" (`BIBLE.md:2053`). "an owner doesn't offload a `json` tag" on such an instance (ADR:255).
   - **Why it matters.** An operator who follows README moves the content of every inline tag out of Neo4j into `/root/.tapestry/lmdb`, and the next recreated container loses that store. A node whose signed letter is in the instance's relay still has its JSON there (ADR 0020a:211). A node with no letter has it nowhere else, and the three glossary entries read live for this review are such nodes. On any instance, with a volume or without, the next derive of an offloaded node writes over its entry (`src/lib/tapestry-derive.js:130`), and a JSON with no `word` block is not carried into what it writes (`src/lib/derivers/word.js:63`, `:75–77`, `:94`).
   - **The ADR's fact is incomplete.** Fact 5 (ADR:58) names only the per-node button (`ui/src/pages/nodes/NodeOverview.jsx:155–163`). It misses the bulk button and README's instruction, and its risk note (ADR:352) rests on it. It also calls the routes "the owner's", where `OWNER_ACTION` admits "the owner, admins and direct-local callers" (`src/middleware/routeAccess.js:12`, `:44`).
   - **Deviation 1 removed the pointer and left the passage.** §29's old "Migration status" paragraph cited this README text. It was replaced, and README was left as it was.
   - **Part c: `BIBLE.md:2107`.** "A Neo4j backup restores the self in full while the LMDB's value table is empty, as it is on every instance today." On an instance that offloaded, the value table is still empty, since there is none, and a Neo4j backup does not restore the self in full: `src/operations/catalog/lifecycle/_common.js:29` counts "json tags offloaded to the LMDB, whose content a backup does not carry". §29 names the offload as the exception (`BIBLE.md:2047`). §30's row doesn't.
   - **Asked change:**
     - (a) `README.md:130–134`: stop telling the operator to click the second button, and say it is not to be used (BIBLE §29). Give no condition under which it may be. A volume and a backup are not enough while the store has one table, as "Why it matters" shows, and whether the routes stay at all is open (ADR Decision 13, e). The first line and its button are not this story's.
     - (b) ADR 0001: an amendment, as Amendment 1 was made. It corrects fact 5: the Dashboard's bulk button, who may use both routes, and README's instruction. It adds README.md to the Implementation notes. And it changes ADR:245 and ADR:391, the two lines that prescribe the sentence part (c) changes, so that the BIBLE doesn't depart from its ADR.
     - (c) `BIBLE.md:2107`: a Neo4j backup doesn't carry an offloaded tag's content, so the sentence needs that condition too: no `json` tag offloaded. And "every instance today" is more than was read: three instances were. The wording is the Implementer's; the next round re-derives it.
   - The buttons themselves are code and not this story's. They need a tracked item: non-blocking 1.

2. **ADR:40 and ADR:345 count ten files that read a name from `tapestryValue` first. The base has twelve.**
   - **The two that are missed** read it through an alias:
     - `src/operations/catalog/graph/_properties.js:1074` takes `r.value` before `r.name`, and its query `NAMES` returns `n.tapestryValue AS value` (`:502–505`);
     - `src/operations/catalog/graph/update-node.js:219` takes `node.value` before `node.name` for the old name of a rename, and its query `U1` returns `n.tapestryValue AS value` (`:54`).
   - **The ten that are counted** hold `coalesce(x.tapestryValue, x.name)` or its JavaScript twin: `src/api/normalize/index.js:152`; `src/operations/reads.js:203`; `src/operations/resolve.js:149`; `src/operations/rules/property-has-one-parent.js:38`; `src/operations/catalog/rules/_rules.js:55`; `src/operations/catalog/export/_scope.js:89`; and, under `src/operations/catalog/graph/`, `_enumerations.js:165`, `_nodes.js:98`, `delete-node.js:43` and `search.js:68`.
   - **Why it matters.** ADR:345 makes the count a constraint on the build: "All of them change before content is written to `tapestryValue`". A build that changes ten leaves a rename and a property report reading a JSON document as a name. The story asked for this count to be redone (story:160), and its first check for the Reviewer is that each such claim is true on the base.
   - **Asked change:** an amendment to the ADR that lists the files. A list is safer than a new count: two more files select the property beside `name` without choosing between them, `src/operations/catalog/export/_own.js:28` (handed on to `factsOf` at `:46`) and `src/operations/catalog/graph/_concepts.js:527`.

3. **`BIBLE.md:1767`, §21's tapestryCache row, states the model with nothing to say it isn't built.**
   - It says the copy is "kept in the Tapestry LMDB's cache table". No instance has a cache table: the store has one table, its root database (`BIBLE.md:2070`).
   - Its three sibling rows each say "Ratified, not built" (`:1738`, `:1757`, `:1768`). AC-8 asks for that wherever the BIBLE states one of these decisions.
   - **Asked change:** add the same mark, with what an instance has today: one table, holding the document the code calls tapestryJson.

4. **`docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md:14` still says "nothing here is built, and none of it is ratified".**
   - Lines 3 and 4 of the same file, written by this diff, say half of the core is ratified. The section is headed "Where we paused — read this first".
   - Line 15 still has Loom proposal P-161 as the next step, and line 4 says P-168 replaced it.
   - Deviation 2 changed line 3 because "the two would otherwise have contradicted each other". The same holds for line 14.
   - **Asked change:** bring §0's "Not started" and "Next" lines in line with the header, or date the section as the state on 2026-11-30.

### Non-blocking

1. **ADR:352 and ADR:353: two follow-ups are tracked nowhere.** The guard on the offload ("a task of its own, ahead of the builds") and the wording of the catalog's §7 and Loom A10.36 have no row in OPEN.md, no intake entry and no line in the epic's "To come". `OPERATIONS.md:1192` also calls the whole store "the LMDB cache". With finding 1 in view, the guard should be filed before this story closes.
2. **`BIBLE.md:2061` and ADR:462: "nothing sits in a store as its only copy" is a little more than the two routes show.** They show that no `json` tag is offloaded and that no addressed node's tapestryKey has an entry. They can't show an entry under any other key, such as one a hand-made `POST /api/tapestry-key/:key` wrote (`src/api/tapestry-key/index.js:180–204`). Nothing in the repo calls that route. Optional: say "no `json` tag's content sits in a store as its only copy".
3. **`BIBLE.md:1999` says "almost none of it is built"; `:2045` says "None of the model is built", `:2065` "None is built today", and `:8` "none of it is built".** The first is the true one: marking and naming a field (`:2029`) and the full-document rule (`:2016`) are built, and one obligation's own status is "met" (`:2078`). Optional: use "almost none" in all four. The ADR splits the same way (ADR:368 against ADR:315).
4. **Story:163–169, the Deviations log, is short by two edits and wrong in one phrase.** Not logged: the reworded opening paragraph of §29 (`BIBLE.md:2001`), which stands above "The model", and the end of "What a concept's schema describes" (`:2059`), in "What an instance does today", where "until the store is backed up" gives way to Decision 10's rule. And story:167 says the new paragraph carries "the three instances' numbers", where `BIBLE.md:2061` carries none.
5. **ADR:47** lists the container's volumes as `tapestry-strfry`, `tapestry-data` and `tapestry-logs`. `docker-compose.yml:36` also gives it `tapestry-neo4j`. The point made, that the store is on none of them, stands. ADR:58 likewise cites the handler's lines (`NodeOverview.jsx:57–76`) for a button that is at `:155–163`.
6. **ADR:283** counts eleven ADRs that build on D11. ADR graph-rules/0002:16 also says a rename writes a node's tapestryValue, so by the ADR's own test it is a twelfth.
7. **ADR:107 and ADR:157 write "the key" for the tapestryKey,** against the ADR's own rule (ADR:24), the story's wording choice (story:151) and the glossary's *key*. "That same key" and "one key" at ADR:57, :108, :235, :326 and :333 are the same slip.
8. **`BIBLE.md:2087`** lists as open "the order in which names leave `tapestryValue` and each Word's JSON moves in". ADR Decision 3 (ADR:186), the book's frame (`book.md:27`) and the epic (`:31`) say names leave first. Optional: word it as Decision 13 does.
9. **`BIBLE.md:2009`,** "Where it lives", gives three places and leaves out the fourth that ADR Decision 2 keeps (ADR:181): outside both stores, as design D5 has it. A reader can take "in the LMDB's value table when it is large" as the only place for a large value. Optional: one clause, pointing to story 3 and worded so that it doesn't read as ratified here.
10. **`OPEN.md:170`** still points to "LMDB dual role", which this diff renames "The LMDB's three roles" (`BIBLE.md:2143`). `OPEN.md:170` and `:172` also cite `derivers/word.js:43–44` and `:42-45` for `getExistingWordJson`, which is at `:61–63`. Both rows were edited here, and the line numbers predate the diff.
11. **`docs/SELF_ONTOLOGY_DESIGN_HANDOFF.md:26`, `:44` and `:77`** still give the old ontology with no dated note, and `BIBLE.md:2159` sends readers there. Its header (`:4`) says §30 is authoritative where they overlap, so this is optional.
12. **ADR 0020a:182,** the pointer at Decision 9, speaks of the cache table and the backup in the present tense with no "not built", where the pointer at `:145` has one. `:151` has none either, and it only names a document.
13. **`engineering-team/epics/tapestry-lmdb-protocol.md:14`** says "Today the spec calls that store a cache that can always be rebuilt (BIBLE §29 and §30)". That was true when the epic was written, and this story changes both sections. Optional: date the sentence.
14. **ADR:259 and `BIBLE.md:2071` list the rebuilds and leave one out.** The tapestry publish hook removes a node's entry before it derives (`src/api/strfry/tapestryBrainWrite.js:115`), and fact 4 (ADR:54) names it. The rule's last clause covers it in general terms. Optional: name it in the list.
15. **`BIBLE.md:2047`, `:2053` and ADR:55 say the offload moves a node's "only copy", and `BIBLE.md:456` that the content "is lost".** That is so for a node with no letter, and for one `import nostr` made, whose letter the instance's relay doesn't keep (`BIBLE.md:362`). A node whose signed letter is in that relay still has its JSON there (ADR 0020a:211). Optional: say whose only copy it is.
16. **`BIBLE.md:2047` keeps "the derive engine repopulates it".** Nothing runs the derive engine unasked. It runs from the publish hook (`src/api/strfry/tapestryBrainWrite.js:116`), seed-firmware's cache refresh (`src/operations/catalog/lifecycle/_seed.js:726`), the firmware install's last pass (`src/firmware/install.js:1340`) and the two derive routes (`src/api/tapestry-key/index.js:411`, `:429`). All three instances report no entry (`BIBLE.md:2061`). Optional: say a derive pass rebuilds it when one is run.
17. **`CLAUDE.md:48`: "it" can be read as the cache.** In "the tapestry LMDB's cache is a subordinate cache, and any value it holds that exists nowhere else is part of the self", the nearest thing "it" can stand for is the cache, which by the model never holds an only copy. Either reading tells a session to keep the value. The words are the ADR's (ADR:409), so a change needs the amendment.
18. **`BIBLE.md:2061` names three deployments, david.tapestry.ninja for the first time in the BIBLE.** `BIBLE.md:6` sends a deployment's specifics to OPERATIONS.md. The BIBLE names staging and production elsewhere already, and §30 says "live instances" for the same reading (`:2144`). Optional: leave the names to the ADR's fact 6.
19. **`engineering-team/audits/tapestry-lmdb-protocol/book.md:29`,** "Rebuilds leave only copies alone", can be read as its opposite. The sentence after it is clear. The frame is the owner's confirmed text, so no change is asked: the wording is his.
20. **ADR:161 says each statement is marked Owner or Drafting, and some carry no mark.** Most of those restate an older ADR or follow from a marked line. Three state a design point: ADR:222, which is drafting in the handoff doc's C4, and ADR:235 and ADR:259, which are the ADR's own.

### Harness friction

1. **The role file and the workflow tell the Reviewer to commit and to mark the story Done** (`engineering-team/roles/reviewer.md:49`; `engineering-team/workflows/5-review.md:34`, `:40`). In this run, and wherever a fresh reviewer agent is used, the session does both. A search of OPEN.md for reviewer rows that mention a commit or a flip found none about this. Candidate `meta` row.
2. **The review template's closing heading still parses as a passing verdict** (OPEN.md row 28). This file puts that section above the verdict.
3. **`grep` here is `ugrep` behind a shell function** (OPEN.md row 165). In this review a pattern with a bounded repeat failed with "exceeds complexity limits", and the session's notes on the shell don't mention `grep`. The counts and the secret scan above were made with `git grep` and with scripts that read git's own output.

## Independent check

Applied (workflow 5, "Optional: an independent check before the commit"). A read-only checker worked apart from this Reviewer, in two stages. In the first it audited the diff on its own, before this review existed and without sight of it. In the second it audited this review as first written. Each of its findings was checked here against the sources before anything changed.

- **Its own audit had three blocking findings, and all three are here:** the README (finding 1), §30's backup sentence (finding 1, part c) and §21's row (finding 3).
- **It had findings 2 and 4 as non-blocking, and both stay blocking.** Finding 2 rests on the story's first check for the Reviewer and on ADR:345, which makes the count a rule for the build. For finding 4 it pointed to the self-ontology #1 review, which left a milder tension in a handoff doc as optional. This line is a false statement of status under "read this first", and Deviation 2 gives the reason itself.
- **It found eight errors in this review. All eight hold and are corrected:**
  - the first row of the claims table had the store's path variable set in 11 test files, where 11 name it and 7 set it;
  - AC-10's row read the nodes' `created_at` as the dates of a last write;
  - the first check for the Reviewer named one wrong count, where this review's own non-blocking 5 and 6 name two more;
  - finding 1 had the bulk button act "in one click", and it asks for a confirm first;
  - finding 1 said README "was not opened", which no file shows;
  - the gate account said the records name every failing test, where they name 54 of the 55;
  - the ADR adherence section placed both unlogged edits in §29's "today" paragraphs, and one stands above "The model";
  - finding 1 quoted ADR:255 with a capital the ADR doesn't have.
- **It showed that finding 1's asked change claimed too much in one part and too little in another.** Part (a) would have had README say when the button becomes usable, and a volume and a backup aren't enough for that. Part (b) left out ADR:245 and ADR:391. Both are rewritten.
- **It raised seven points this review lacked.** Six are non-blocking 14 to 19. Three of those are narrowed: 17 (either reading protects the value), 18 (the BIBLE names two of the three elsewhere already) and 19 (the frame is the owner's, so no change is asked). The seventh, the lines ADR:58 cites, is folded into non-blocking 5.
- **It added to findings already here:** two more files to finding 2, the ADR's own split to non-blocking 3, the epic to non-blocking 8, a caution to non-blocking 9 and a third place to non-blocking 11.
- **One of its points does not hold,** as its second stage says itself: that "property" for a Neo4j property goes against the glossary. The owner's own *tapestry value* entry uses the word that way.
- **Two more errors were found here on re-reading, and corrected.** AC-1's row said each statement of the ADR is marked, and some aren't (non-blocking 20). The glossary section said all 57 entries had been read, where 15 had been read in full and all 57 searched: the 35 whose names the added lines use have now been read in full.
- **"Only copy" was this review's slip too** (non-blocking 15). Finding 1's "Why it matters" is rewritten to say which nodes lose their content for good.
- **Its gate account matches the run above,** and it supplied the cap that explains the 55th failing test.

The earlier non-blocking 14, which said no check had been applied, is replaced by this section.

## Not verified

- **Anything on Loom.** The brief's facts file bars every request to it. So these stand on the session's word: P-168's title, its acceptance and its "case against" (ADR:121; `book.md:11`), that A10.54 tracks the ratification, that P-168 replaced P-161, and A10.36's status and text (ADR:90). The catalog holds the sentence the ADR gives as A10.36's (`docs/GRAPH_OPERATIONS_CATALOG.md:193`). None of these is in the BIBLE.
- **The owner's own words.** His statements of 2026-11-29 and 2026-11-30, his deck, and his answers at the three gates were checked against the handoff doc and the facts file, and no further.
- **"Every instance today"** (`BIBLE.md:2053`, `:2107`). Three instances were read.
- **What an owner sees on a running instance.** The Dashboard's button was read in the code and its conditions checked against the public status routes. No instance was signed in to.
- **The other 54 glossary entries** are known here from the session's copy, not live.
- **The base's gate record and log** are the session's, as said above.

## On PASS (same commit)

Not applicable in this round.

- [ ] Story `**Status:**` flipped to `Done` in place. (the session applies this)
- [ ] Completion detection performed, and its result recorded in the chat. (the session applies this)

## Verdict

**CHANGES_REQUESTED**
