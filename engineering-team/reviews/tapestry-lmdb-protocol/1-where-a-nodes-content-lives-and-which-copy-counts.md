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

---

## Round 2 — 2026-12-01

**Diff:** `git diff 16da4c653..HEAD` (commits `84618be38`, the changes round 1 asked for, with Amendment 2 of ADR 0001; `9aa137cae`, two sentences made exact). HEAD `9aa137cae`. 13 files, all `.md`.
**How it was done:** each fix is checked as a fresh claim, re-derived from commands (roles/reviewer.md, step 10), the wording this review asked for included. Two phrases that came from this review did not survive that: blocking 1 and non-blocking 1 below.
**Line numbers** in this section are at `9aa137cae`. In BIBLE.md, the lines after `:2053` are five lower than in round 1.
**Written by appending.** Round 1 above is as it was committed.

### Quality gates (round 2, run by reviewer)

- [x] `npm test`, on the clean tree at `9aa137cae`, before anything was written. There are two runs, and this round rests on the second.
  - **The first run was slept through.** `npm run gate:status -- --run 20261201T145922Z-51437-de6d`:
    `20261201T145922Z-51437-de6d [reviewer-lmdb-1-r2] started 2026-12-01T14:59:22.633Z on 9aa137ca — FAIL, exit 1, 8964 passed, 81 failed, 659 skipped, 485/485 suites; failed: router-stream-limit-on-connect, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr, operations/graph/enumerate-agent-through-cli, operations/graph/memberships-agent-through-cli, operations/graph/remove-relationship, operations/graph/search-agent-through-cli, operations/graph/sets-agent-through-cli, operations/graph/shared-concepts-agent-through-cli, operations/import/nostr-relay, operations/lifecycle/migrate-job, operations/lifecycle/seed-firmware-agent-through-cli, operations/rules/rules-agent-through-cli, operations/rules/word-types-agent-through-cli`
    - It ran for 85 minutes. The owner's account, as the session passed it on: the laptop was closed for about an hour. The power log (`pmset -g log`) agrees: a "Clamshell Sleep" at 15:04:01Z, five minutes in, and a full wake at 16:24:17Z, 18 seconds before the run ended.
    - Twelve suites differ from the base. Eleven that pass there fail here, and `operations/export/nostr-shared-concepts` fails six tests where the base fails four. Each of those failures is a timeout or a child process that returned nothing ("the harness timed out after 100000 ms", "timed out after 300 seconds"). The other 473 suites equal the base.
    - So this run shows nothing about the diff, either way.
  - **The second run.** `npm run gate:status -- --label reviewer-lmdb-1-r2`, which gives the newest run with that label:
    `20261201T162631Z-68886-631e [reviewer-lmdb-1-r2] started 2026-12-01T16:26:31.569Z on 9aa137ca — FAIL, exit 1, 8990 passed, 55 failed, 659 skipped, 485/485 suites; failed: router-stream-limit-on-connect, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr`
    - It started at 16:26:31Z and finished at 16:33:57Z, and the power log has no sleep between the two. Its `git` field: commit `9aa137cae…`, not dirty.
    - It carries the round's first label. It was already running when the session asked for a run under `reviewer-lmdb-1-r2b`, and no third run was made: the laptop was on battery at 30%, losing about a point a minute under the gate.
  - **The second run, compared suite by suite with the base's record** `20261201T071608Z-89660-2eb4`: the same 485 suites; none differs in verdict, passed, failed or skipped; the same 9 fail and 29 skip; totals equal (8990, 55, 659). The two records name the same 54 failing tests, and both logs name the 55th, ES23, on `micromark` in both. The causes are round 1's: `micromark` missing from this worktree's `node_modules`, and a BSD `sed` call. The record's `host` field differs from the base's, since the laptop came back under another network name; the machine is the same (8 CPUs, Apple M1).
  - **No regression.** The base's record and log are still the session's own.
- [x] `bash scripts/harness-lint.sh` before this section was written: `harness-lint: clean (0 violations)`, exit 0. After it was appended: `harness-lint: clean (0 violations)`.
- [x] Line budgets: CLAUDE.md is 190 of 190. Its edit is on the same one line, and the changelog row (`engineering-team/CHANGELOG.md:133`) is in the same commit, `84618be38`.
- [x] Docs only: 13 files, each `.md`. No secret-shaped string in the 162 added lines (read from git's diff output).
- [x] Cross-references. The 4 relative links on added lines resolve. No heading changed, so the BIBLE's table of contents stands. The pointers to §29's "Write / derive path" (`BIBLE.md:456`, `README.md:137`) land on `BIBLE.md:2053`. `BIBLE.md:8` differs from round 1's by one inserted word, "almost".
- [x] **Staging has moved.** `git fetch origin staging` at 2026-12-01T16:34Z: `origin/staging` is `0f5044831`, six commits on from the base (PR #231, owner-assistant #8), in 11 files.
  - None is a file this branch changes, and `git merge-tree --write-tree origin/staging HEAD` merges clean.
  - Staging adds one suite, `owner-assistant-setup-ask-link`, which reads `ui/src/pages/setup/Index.jsx` and the stylesheet, and none of this branch's files. Its three new ledger ids differ from this branch's two. The merged CLAUDE.md is 190 lines.
  - The merged tree's suites were not run (see "Not verified").

### Round 1's blocking findings, re-derived

| Finding | The change | Re-derived against | Result |
|---|---|---|---|
| 1 (a) README | `README.md:134–137`: the first line's button stays; "don't click its "Offload N tags" button", with no "until" | `ui/src/pages/Dashboard.jsx:559–576`, `:695–704`; `BIBLE.md:2053` | Resolved |
| 1 (b) the ADR | Amendment 2 (ADR:464–531): fact 5 in its part 3, the rule in part 4, ADR:245 and ADR:391 in part 5, README in part 7 | Each part, in the table below | Resolved, but for one sentence of part 3 (blocking 1) |
| 1 (c) §30's row | `BIBLE.md:2112`: both conditions, and "the three instances read on 2026-12-01" | `src/operations/catalog/lifecycle/_common.js:29`; `_jobs.js:192`, `:237`, `:420` | Resolved |
| 2 the readers | Amendment 2, part 1 (ADR:470–479): a list. Twelve files take a name from `tapestryValue` first, and fourteen read it | Each file of its four bullets, opened again at the line that reads the property; the nine of the first bullet also by the `git grep` rule below | Resolved |
| 3 §21's row | `BIBLE.md:1767`: "Ratified, not built: today the store has one table…" | `src/lib/tapestry-store.js:35–46` | Resolved |
| 4 the handoff doc's §0 | `docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md:14–15` | Its `:3–4` and `:7`; the epic | Resolved. Its sentence about Loom is not verified |

### Round 1's non-blocking points

| # | The change | Result |
|---|---|---|
| 1 | Two ledger rows, and the epic's "To come" (`engineering-team/epics/tapestry-lmdb-protocol.md:26`) | Done. The rows are audited below |
| 2 | `BIBLE.md:2066`; Amendment 2, part 6 (ADR:504) | Done. "No `json` tag's content sits in a store as its only copy" is what the routes showed |
| 3 | `BIBLE.md:8`, `:2045`, `:2070`; part 6 (ADR:501) | Done. "None is fully met today" is true: one is met in part (`:2083`) |
| 4 | Story:167–169 | Done |
| 5 | Parts 2 and 3 (ADR:481, ADR:487) | Done |
| 6 | Part 6 (ADR:499) | Done |
| 7 | Part 6 (ADR:502) | Done |
| 8 | `BIBLE.md:2078`, `:2092` | Done. It agrees with ADR:186 and settles nothing: the handoff doc's question 6 already has names moving first |
| 9 | `BIBLE.md:2009` | Done. It doesn't read as ratified |
| 10 | `OPEN.md:170`, `:172` | Done. `src/lib/derivers/word.js:61–63` checked |
| 11 | `docs/SELF_ONTOLOGY_DESIGN_HANDOFF.md:5` | Done. Its §2 (`:27`), §3 (`:45`) and §6 (`:78`) are the three places |
| 12 | ADR 0020a:182 | Done |
| 13 | The epic's `:14` | Done |
| 14 | `BIBLE.md:2076–2077`; part 6 (ADR:500) | Done. `src/operations/catalog/lifecycle/_seed.js:725–726` and `src/api/strfry/tapestryBrainWrite.js:115–116` do remove and then derive |
| 15 | `BIBLE.md:456`, `:2047`, `:2058`, `:2073`; part 3 (ADR:491) | Done as asked, and what was asked was wrong for one kind of node: blocking 1 |
| 16 | `BIBLE.md:2047` | Done as asked, and what was asked was too wide: non-blocking 1 |
| 17 | `CLAUDE.md:48`; `engineering-team/CHANGELOG.md:133`; part 6 (ADR:505) | Done |
| 18 | `BIBLE.md:2066`, `:2112` | Done. The BIBLE names david.tapestry.ninja nowhere now |
| 19 | None asked | Story:181 records that |
| 20 | Part 6 (ADR:503) | Done |

### Amendment 2, as a set of claims

It has no acceptance from the owner yet, and neither has Amendment 1 (ADR:4 now says so). Each part was checked for whether it is sound.

| Part | Checked | Sound? |
|---|---|---|
| Opening (ADR:466–468) | By `diff`, the text above "Amendment 1" equals the ADR as accepted (`cdfef75eb`) but for line 4, as it says | Sound. "Two sentences inside decisions change" leaves out what part 6 does inside Decisions 6, 7, 10 and 11 (non-blocking 2) |
| 1, the readers | Nine files by the `coalesce` rule; one more in JavaScript; two through an alias; two that select it; twelve and fourteen; the five writers; seven files whose descriptions call a name "its tapestryValue" | Sound. Every count re-derived |
| 2, the volumes | `docker-compose.yml:35–39` | Sound |
| 3, fact 5 | Who may call (`src/middleware/routeAccess.js:475–476`, `:12`). The two buttons (`ui/src/pages/nodes/NodeOverview.jsx:155–163`; `ui/src/pages/Dashboard.jsx:559–576`, `:695–704`, `:520`, `:614–615`). README's old sentence, word for word. The derive (`src/lib/tapestry-derive.js:130`; `src/lib/derivers/word.js:61–63`, `:65–77`, `:94`; `src/lib/derivers/set.js:31–47`, `:104`). Whose only copy | Sound but for "still has its JSON there" (ADR:491): blocking 1 |
| 4, Decision 9's rule | It quotes ADR:255 word for word, and gives the rule with no condition | Sound. It follows from part 3. It settles nothing the ADR leaves open: Decision 13 (e) stands, and `BIBLE.md:2097` still lists the routes' fate as open. It rewords a rule the owner accepted, so it is his to accept |
| 5, the backup sentence | ADR:245 and ADR:391, quoted word for word; `_common.js:29` | Sound |
| 6, smaller corrections | Each of the seven, against the lines it names | Sound |
| 7, the notes | Each edit against the diff (next section) | Sound, and short by two small edits (non-blocking 3). Its line for "Where it lives" (ADR:512) carries non-blocking 1 |
| 8, the follow-ups | Both rows exist under `ledger/` | Sound |

### The docs against the amendment's part 7

- **Every edit it lists is in the diff:** `README.md:134–137`; `BIBLE.md:8`, `:456`, `:1767`, `:2009`, `:2045`, `:2047`, `:2053–2058`, `:2066`, `:2070`, `:2076–2078`, `:2092`, `:2112`; `CLAUDE.md:48` with `engineering-team/CHANGELOG.md:133`; the handoff doc's `:14–15` and `:195`; `docs/SELF_ONTOLOGY_DESIGN_HANDOFF.md:5`; ADR 0020a:182; the epic's `:14` and `:26`; `OPEN.md:170` and `:172`; the two ledger rows.
- **Beyond its list:** the second half of `BIBLE.md:2047` and the status at `:2073`, which both follow part 3 (non-blocking 3); the epic's link to this review (`:20`); ADR:4, which the amendment's opening names; and the story's log.
- **The offload, in every place that speaks of it:** `README.md:137`, `BIBLE.md:456`, `:2053–2058`, `:2073` and `:2097`, ADR:493, the ledger row and the epic's `:26`. They say one thing: don't offload; a recreated container loses the store and the next derive writes over the entry; what the routes become is open; the guard is code.
- **No round-2 edit was found to make another text untrue.** The ADR's note 4 still quotes CLAUDE.md's earlier words, and part 6 says how to read it. The catalog's and OPERATIONS.md's "cache" for the whole store is the second ledger row's.

### The correction passed in by another session

- `git grep -l -i -E 'coalesce\([^)]*tapestryValue' 2bc71e481 -- src ui/src scripts bin setup` gives nine files, all under `src/`. They are the nine of the amendment's first bullet (ADR:472).
- The handoff doc's row (`docs/TAPESTRY_LMDB_PROTOCOL_DESIGN_HANDOFF.md:195`) now has "`src/operations/reads.js` and eight other files", which is nine by that rule, and "fourteen files in all", which is the amendment's count. So the two give the same numbers by the same rule.
- The owner's word for this correction reached the session through another session. It is not verified here.

### The two ledger rows

- **Form.** Both follow `engineering-team/templates/open-row.md`: a title, an `**Id:**` that repeats the file's name, a Type from the list (`bug`, `docs`), an Opened date with its source, `OPEN`, and a Pointer. Each id is the UTC date and five or six words, 40 characters. Lint's L15 is clean. The ADR and the epic cite them by id, as `OPEN.md:22` asks.
- **`2026-12-01-offload-can-lose-node-content`.** Each of its cites was opened and shows what the row says: `src/api/tapestry-key/index.js:255`, `:345`; `routeAccess.js:475–476`, `:12`; `NodeOverview.jsx:155–163`; `Dashboard.jsx:559–576`, `:695–704`; `word.js:61–63`, `:65–77`, `:94`; `set.js:31–47`, `:104`; `src/operations/catalog/lifecycle/_jobs.js:109`, `:237`, `:420`. Its line 19 carries blocking 1.
- **`2026-12-01-lmdb-called-the-cache-in-docs`.** `docs/GRAPH_OPERATIONS_CATALOG.md:193`, `:201` and `:246` and `OPERATIONS.md:1192` say what it quotes. What it says of Loom A10.36 is not verified, and its line 13 reads as if a change had been made there (non-blocking 4).

### The story's log, the epic, and the limits

- **Story:163–181.** The log now names the two edits round 1 found unlogged, drops "numbers", says the README step was missed, and lists the second round's edits. Each line matches the diff.
- **The epic.** Its `:14` is dated, its `:20` links this review, and its `:26` lists the guard and leaves where it is done to the owner.
- **Limits.** Docs only. No open question is settled: the ten of Decision 13 are still listed as open (`BIBLE.md:2089–2098`), and the handoff doc's §6 is untouched. Nothing from R1 to R6. Nothing secret. No file shows a write to an instance or to Loom, and no file could (see "Not verified").

### Round-2 findings

**Blocking**

1. **`BIBLE.md:2058`, ADR:491 and `ledger/2026-12-01-offload-can-lose-node-content.md:19` say that a node whose signed letter is in the instance's own relay "still has its JSON there". That is not so for a node the graph changed after its letter.**
   - A graph write changes "this instance's graph only: nothing was signed or sent anywhere", and for a node with a letter it reports that the letter "now differs from it, until export nostr (A10.34) sends a new one" (`src/operations/catalog/graph/update-node.js:324–327`; `add-to-concept.js:247–251`; ADR graph-operations-first-slice/0021, Decision 15, `:205`).
   - So the relay holds the JSON as the letter has it. What the graph changed since is in the offloaded entry alone, and an offload can lose it like any node's with no letter.
   - ADR:491 goes on: "Where this ADR and the BIBLE say the offload moves a node's "only copy", those are the nodes meant." A build that reads it, such as the guard or a repair, would count a changed node with a letter as safe.
   - **The wording came from this review:** round 1's finding 1 ("Why it matters") and non-blocking 15, and the independent check's B7. It was not tried then against a node changed since its letter.
   - `BIBLE.md:456`, `:2047` and `:2073` name only the nodes with no letter in the relay. They are true as they stand.
   - **Asked change:** in the three places, say that the relay has the JSON as the letter has it, and that what the graph changed since the letter is nowhere else. The wording is the Implementer's; the next round re-derives it. The fix is inside Amendment 2, so it is best made before the owner accepts it.

**Non-blocking**

1. **`BIBLE.md:2047` and ADR:512: "nothing runs one unasked" is too wide.** With `TAPESTRY_FIRMWARE_ON_BOOT=true`, a start on an instance whose firmware isn't installed at the active version runs the install (`docker/entrypoint.sh:354–357`; `tools/firmware-on-boot.sh:15–33`), and its Pass 3 derives (`src/firmware/install.js:1330–1340`). On an installed instance it does nothing (`firmware-on-boot.sh:21–25`), which is the recreated container the sentence is about. This wording too came from this review (round 1's non-blocking 16). Optional: "nothing runs one after a recreated container", or name the exception.
2. **ADR:468** says two sentences inside decisions change. Part 6 also adds the publish hook to Decision 10's list (ADR:500), corrects Decision 11's count (ADR:499) and marks three lines of Decisions 6, 7 and 10 as Drafting (ADR:503). None is a rule. Optional: say so in the opening.
3. **ADR:507–526, part 7's list, is short by two edits to §29:** the second half of `BIBLE.md:2047` and the status at `:2073`, which now say whose only copy an offloaded tag is. Both follow part 3. Optional: add a line.
4. **`ledger/2026-12-01-lmdb-called-the-cache-in-docs.md:13`:** "Its text is changed on Loom, with the owner's word" reads as done. Nothing was written to Loom. Optional: "is the owner's to change on Loom".
5. **`BIBLE.md:2058` and ADR:491:** a node `import nostr` made "has it nowhere else". That is nowhere else on the instance: the relay it was read from may still hold the letter. Optional: say "on the instance".

**Harness friction**

1. **Round 1's friction 1 was wrong to say no row existed.** One does, `2026-10-11-reviewer-dispatch-tools-and-commit`, under `ledger/`. Round 1 searched OPEN.md's table and not `ledger/`, where rows have lived since the table closed (`OPEN.md:19`).
2. **A gate run that is slept through reads as a plain FAIL.** Run `20261201T145922Z-51437-de6d`'s record and status line give no sign of it: it was found from the 85 minutes and the power log. A search of `ledger/` and OPEN.md for sleep, lid, suspend and caffeinate found no row. Candidate `meta` row. Fix shapes: the engine notes a jump of the wall clock between suites and marks the run, or the run holds a no-sleep assertion, which a closed lid still overrides.
3. **Staging moved during the review,** another instance of OPEN.md row `2026-11-13-review-has-no-origin-drift-check`. This time the files are disjoint and the trial merge is clean.

### Not verified (round 2)

- **Anything on Loom,** as in round 1: the handoff doc's sentence that P-168 replaced P-161 and became A10.54 (`:15`), and A10.36's text (the second ledger row).
- **The owner's words:** at the two gates since round 1, for the correction another session passed in, and about the laptop. The power log bears out the last.
- **That nothing was written to an instance or to Loom.**
- **The instances** were not read again. What the docs say of them is dated 2026-12-01, and round 1 read them that day.
- **The merged tree's suites.** Staging's six commits are not in this worktree, and no run was made on a merge: the files are disjoint and the laptop was on battery.
- **The base's gate record and log** are the session's.

### On PASS (same commit, applied by the session)

Not applicable in this round.

## Round 2 verdict

The four blocking findings and the twenty smaller points of round 1 are answered, and Amendment 2 is sound in every part but one sentence. That sentence says which nodes an offload can cost their content, it is wrong for a node changed since its letter, and it sits in an amendment the owner has still to accept.

**CHANGES_REQUESTED**

### Round 2: independent check

Applied (workflow 5, "Optional: an independent check before the commit"). The same read-only checker worked in the same two stages: its own audit of the round-2 diff, made without sight of this round's section, and then an audit of the section. Each of its points was checked here against the sources. Nothing above is changed. Where this block differs from the text above, this block replaces it.

- **It found blocking 1 on its own,** as the one finding it would block on.
- **It found two errors in this round's section, and both hold.**
  - Blocking 1 said that what the graph changed since a letter "is in the offloaded entry alone", and asked the docs to say it "is nowhere else". The graph's change entries keep it too. Blocking 1 is restated below.
  - The staging bullet said the new suite reads `ui/src/pages/setup/Index.jsx` and the stylesheet. It names seven files under `ui/src` and takes helpers from two appearance suites (`test/owner-assistant-setup-ask-link.test.js:37–48` on `origin/staging`). None is a file of this branch, so the conclusion stands.
- **It showed that the first option of non-blocking 1 is not exact.** With the flag on, a container recreated at a new firmware version does run the install: the script skips only when its marker equals the active version (`tools/firmware-on-boot.sh:21–25`). The second option stands: name the exception.
- **It raised four points this section lacked.** They are non-blocking 6 to 9 below.
- **It named the lines that change back if the owner declines part 4 or part 5 of Amendment 2:** `README.md:137` and `BIBLE.md:456`, `:2053` and `:2112`.
- **One of its points is not taken.** Story:160 still says the handoff doc counts five files. That line is a planning note in a record, and the handoff doc's own row now carries the correction.
- **Its account of the gate and of staging matches this section's.**

**Blocking 1, as it now stands.** This replaces the finding's second bullet and its asked change above. The rest of the finding stands.

- The relay holds the JSON as the letter has it. What the graph changed since is in no other copy of the node's JSON, so after an offload the store's entry is the only whole copy.
- The graph's change entries do record those changes, value by value: a rename and each changed field with what it was and what it is (`src/operations/catalog/graph/update-node.js:331–332`), a section added (`add-to-concept.js:257`), a schema changed (`_properties.js:951`), kept as JSON on the entry (`src/operations/changes.js:154`). No tool turns entries back into a node's JSON.
- **Asked change:** in the three places (`BIBLE.md:2058`, ADR:491, `ledger/2026-12-01-offload-can-lose-node-content.md:19`), say that the relay has the JSON as the letter has it, and that what the graph changed since is not there. Say where it is: in the offloaded entry, and value by value in the graph's change entries, from which nothing rebuilds a node today. The wording is the Implementer's; the next round re-derives it.

**Non-blocking, on from round 2's five.**

6. **ADR:503 marks three statements as Drafting. Five more carry no mark:** ADR:186, :202, :221, :262 and :263. Round 1's non-blocking 20 named only three, and the table above has that point as "Done". ADR:186 is the one `BIBLE.md:2078` and `:2092` lean on. Optional: mark them too, or say which statements the three are.
7. **`docs/SELF_ONTOLOGY_DESIGN_HANDOFF.md:5`** names the LMDB's row of §2 and not the Neo4j row (`:26`, "restorable in full from a neo4j backup"), which §30 now conditions. Its `:4` covers it. Optional.
8. **`engineering-team/CHANGELOG.md:133`** says "The line and the file's length are unchanged (190)", where the row has just said the line's words changed. It means the count of lines. Optional.
9. **ADR:485** names direct-local callers and then reads "the owner or an admin", and `BIBLE.md:2055` has "The owner and admins". The ledger row (`:13`) names all three. Optional.

## Round 2 verdict, after the independent check

**CHANGES_REQUESTED**

---

## Round 3 — 2026-12-01

**Diff:** `git diff 0401e9da8..HEAD` (one commit, `4869888e9`). HEAD `4869888e9`. 7 files, all `.md`; 28 lines added, 15 removed.
**How it was done:** as in round 2. Each fix is checked as a fresh claim, from commands, the wording this review asked for included. Three more phrases that came from this review say more than the code bears out (non-blocking 1 to 3). None of them calls a copy safe that isn't.
**Line numbers** in this section are at `4869888e9`. In BIBLE.md the lines after `:2058` are three lower than in round 2, and in the ADR the lines after `:491` are four lower.
**Written by appending.** Rounds 1 and 2 above are as they were committed (`0401e9da8`).

### Quality gates (round 3, run by reviewer)

- [x] `npm test`, on the clean tree at `4869888e9`, before anything was written. `npm run gate:status -- --label reviewer-lmdb-1-r3`:
  `20261201T170222Z-45352-8da9 [reviewer-lmdb-1-r3] started 2026-12-01T17:02:22.074Z on 4869888e — FAIL, exit 1, 8990 passed, 55 failed, 659 skipped, 485/485 suites; failed: router-stream-limit-on-connect, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr`
  - It started at 17:02:22Z and finished at 17:08:31Z. The power log has no sleep or wake between the two, and the laptop was charging. Its `git` field: commit `4869888e9…`, not dirty.
  - **Compared suite by suite with the base's record** `20261201T071608Z-89660-2eb4`: the same 485 suites; none differs in verdict, passed, failed or skipped; the same 9 fail and 29 skip; totals equal (8990, 55, 659). The two records name the same 54 failing tests, and both logs name the 55th, ES23, on `micromark` in both.
  - Three messages differ once paths are evened out: two in a port number or in where the text is cut, and ES9 in which of its calls it names (`p3` in the base, `p2` here). Each carries the same `micromark` error. The causes are round 1's.
  - **No regression.** The base's record and log are still the session's own.
- [x] `bash scripts/harness-lint.sh` before this section was written: `harness-lint: clean (0 violations)`, exit 0. After it was appended, lint reports one violation, L1 for this story: the review now passes and the story's status is still "Approved". The session's flip to Done clears it.
- [x] Line budgets: CLAUDE.md is untouched, 190 of 190. The changelog row for round 2's edit to it is reworded (`engineering-team/CHANGELOG.md:133`).
- [x] Docs only: 7 files, each `.md`. No secret-shaped string in the 28 added lines.
- [x] Cross-references. The one relative link on an added line resolves. No heading changed. The new pointers land where they say: "(§11)" at `BIBLE.md:2059` on `export nostr` (`:623`), "(§6)" at `:2061` on `import nostr` (`:362`), and §8's pointer (`:456`) on "Write / derive path" (`:2053`).
- [x] **Staging has not moved since round 2.** `git fetch origin staging` at 2026-12-01T17:11Z: `origin/staging` is still `0f5044831`. Its 11 files and this branch's 23 share none, and `git merge-tree --write-tree origin/staging HEAD` merges clean. The merged tree's suites were not run.

### Round 2's blocking finding, re-derived

The sentence is replaced in its three places, by the same three bullets in each: `BIBLE.md:2058–2061`, ADR:491–495 and `ledger/2026-12-01-offload-can-lose-node-content.md:19–22`. Each clause was tried against the code.

| Clause | Tried against | Result |
|---|---|---|
| A node whose letter is in the instance's own relay "has there the JSON as the letter has it" | A graph write leaves the letter as it is (`src/operations/catalog/graph/update-node.js:324–327`). A letter `export nostr` signs carries the JSON, read through the store when the tag is offloaded (`src/operations/catalog/export/_letters.js:170–181`) | True |
| "What the graph changed since the letter is not there": a graph write signs nothing, until `export nostr` sends a new letter | `update-node.js:324–327`; ADR graph-operations-first-slice/0021, Decision 15; `BIBLE.md:623`, where `export nostr` sends to the instance's own relay | True |
| Those changes "are in the offloaded entry" | The offload writes the tag's value as it is that day (`src/api/tapestry-key/index.js:255`, `:345`) | True |
| "and value by value in the graph's change entries" | `update-node.js:331–332`; `src/operations/changes.js:150–154` | True of the writes it cites, and not of every graph write (non-blocking 1) |
| "from which nothing rebuilds a node today" | No operation under `src/operations` reads change entries back into a node | True |
| "A node with no letter has its JSON nowhere else" | `src/operations/catalog/lifecycle/_seed.js` | True but for a node the firmware made (non-blocking 3) |
| "A node `import nostr` made has it nowhere else on the instance", and the relay it was read from may still hold its letter | `BIBLE.md:362`; `src/operations/catalog/import/nostr.js:246` | True when another relay was read (non-blocking 2) |
| ADR:495, how to read "only copy": "its only whole copy, for every node but one whose letter in the instance's own relay still matches it" | The three bullets above it | It follows from them |

**Resolved.** A node changed since its letter is no longer said to have its JSON in the relay, which is what round 2 blocked on. The three places agree. Where the new text is inexact, it says that content is in fewer places than it is.

### The three nearby lines of the BIBLE

- **§8 (`BIBLE.md:456`):** "On the instance, only a signed letter in its own relay holds that content whole anywhere else, and it holds it as it was when the letter was signed." It agrees with §29.
- **"Where it lives" (`:2047`):** the offloaded entry "is then the content's only whole copy, unless a signed letter in the instance's own relay still matches it". It agrees with ADR:495.
  - On the derive pass it says: "Nothing runs one on its own, with one exception". That holds. The pass has two callers, the Dashboard's button (`ui/src/pages/Dashboard.jsx:589`) and the firmware install's last pass (`src/firmware/install.js:1330–1340`). Only the boot script runs the install with nobody asking (`docker/entrypoint.sh:354–357`; `tools/firmware-on-boot.sh`).
- **The first obligation's status (`:2076`):** the same words as `:2047`.
- All three leave out the firmware's files (non-blocking 3), and `:2047` gives the boot install's condition a little short (non-blocking 4).

### Round 2's nine smaller points

| # | The change | Result |
|---|---|---|
| 1 | `BIBLE.md:2047` and ADR:516 name the exception | Done. See above |
| 2 | ADR:468: "Two rules inside decisions change", and what part 6 adds | Done. It matches ADR:503, :504 and :507 |
| 3 | ADR:517, a line for the two edits | Done |
| 4 | `ledger/2026-12-01-lmdb-called-the-cache-in-docs.md:13`: "That text is the owner's to change, on Loom. Nothing has been written there." | Done. Its second sentence is not verified |
| 5 | "on the instance", and "The relay it was read from may still hold its letter" (`BIBLE.md:2061`, ADR:494, the ledger row's `:22`) | Done. See non-blocking 2 |
| 6 | ADR:507: a rule in place of a count | Done, and the rule holds (below) |
| 7 | `docs/SELF_ONTOLOGY_DESIGN_HANDOFF.md:5` names §2's row for neo4j (`:26`) | Done. Its new sentence agrees with `BIBLE.md:2115` |
| 8 | `engineering-team/CHANGELOG.md:133`: "The paragraph is still one line, and the file still 190 lines." | Done |
| 9 | ADR:485 and `BIBLE.md:2055` name all three kinds of caller | Done (`src/middleware/routeAccess.js:475–476`, `:12`) |

**Point 6, checked against Decisions 1 to 10 (ADR:166–264).**

- The ADR has two marks, Owner and Drafting (ADR:163–164). Twelve lines of the ten decisions carry Owner: ADR:170, :173, :179, :180, :192, :198–200, :203, :219, :226 and :227.
- Three unmarked lines quote him, each with its source on the line: ADR:202 (his deck), :204 (his glossary) and :242 (Decision 7 and his glossary). That is the case the rule's second half provides for. The other quotations on unmarked lines are of the BIBLE and of names.
- Every other unmarked line is the drafting's own wording, ADR:186 among them, which `BIBLE.md:2081` and `:2095` lean on.
- So "read every unmarked statement of Decisions 1 to 10 as **Drafting**" gives nothing of his to someone else. It settles nothing: Drafting is the weaker mark, and those lines were accepted with the ADR.

### Amendment 2, whole

- **Its opening (ADR:466–468) says truly what changed and when.** Round 2 found one sentence wrong and nine smaller points, six of the nine touch the amendment, and its text was changed in place because it had no acceptance (ADR:4).
- **It still changes only what it says.** The round's diff of the ADR has four hunks, all inside Amendment 2: the opening, part 3, the line on marks in part 6, and two lines of part 7. The text the owner accepted is untouched.
- **Nothing the ADR leaves open is settled.** Decision 13's ten points are still listed as open (`BIBLE.md:2092–2101`), the offload routes' fate among them (`:2100`).
- **Part 7's list** now covers every edit to §29 (ADR:515–517).

### The offload, in every place that speaks of it

- **The places:** `README.md:137`; `BIBLE.md:456`, `:2047`, `:2053–2061`, `:2076` and `:2100`; ADR:485–497 and :535; the ledger row; the epic's `:26`.
- **They say one thing.** Don't offload, on any instance. The owner, an admin or a direct-local caller can. A recreated container loses the store, and the next derive writes over the entry. After an offload the entry is the content's only whole copy, unless a letter in the instance's own relay still matches it. What the routes become is open, and the guard is code.
- ADR:535 has "the owner or an admin" for the Dashboard's button, which is who the button shows to (`ui/src/pages/Dashboard.jsx:520`).

### The story's log and the limits

- **Story:183** says what round 2 found and what changed. Each clause matches the diff: the three places, §8 and two more lines of §29, and nine points, most of them inside Amendment 2.
- **Limits.** Docs only. No open question is settled. Nothing from R1 to R6. Nothing secret. No file shows a write to an instance or to Loom, and no file could.

### Round-3 findings

**Blocking**

None.

**Non-blocking**

Points 1 to 3 are of one kind. Each says an offloaded node's content is in fewer places than it is, so a reader who trusts them is more careful than the code needs. All three are in part 3 of Amendment 2 as well as in the BIBLE and the ledger row. They are cheapest to change before the owner accepts it: after that, the ADR's text changes only by another amendment.

1. **`BIBLE.md:2059`, ADR:492 and the ledger row's `:20`: "value by value in the graph's change entries" is not so for every graph write.**
   - It holds where an entry carries `was` and `now`: `update-node.js:331–332`, `add-to-concept.js:257–259`, `remove-from-concept.js:225–226`, `update-concept.js:162`, `_properties.js:951`.
   - `lifecycle seed-firmware` changes nodes that have letters and signs nothing (`src/operations/catalog/lifecycle/_seed.js:565–572`), and its one entry names the nodes without their values (`:698–704`). A concept's renamed core nodes are named the same way (`update-concept.js:164`).
   - The words came from this review (round 2's check). Optional: "for most writes value by value".
2. **`BIBLE.md:2061`, ADR:494 and the ledger row's `:22`: a node `import nostr` made "has it nowhere else on the instance".** With no relay named, the import reads the instance's own relay (`src/operations/catalog/import/nostr.js:246`), and the letter is there. The bullet's second sentence half says so. Optional: "made from another relay".
3. **`BIBLE.md:2060`, ADR:493 and the ledger row's `:21`: "A node with no letter has its JSON nowhere else."**
   - A node the firmware made can have its JSON written again from the firmware's files. `lifecycle seed-firmware` signs nothing (`_seed.js:33`; `BIBLE.md:446`), compares each node with what the files give (`:345–352`), and can write that back (`:565–568`).
   - The short forms leave the files out too: `BIBLE.md:456`, `:2047`, `:2076` and ADR:495.
   - Optional: add "or the firmware's files".
4. **`BIBLE.md:2047`: "at a start that finds its firmware not installed at the active version".** The script also goes by a marker of its own (`tools/firmware-on-boot.sh:21–25`). So the first start after the flag is set installs again over firmware that was installed by hand. Optional: "not recorded as installed at the active version".
5. **`BIBLE.md:2059`: "a graph write changes the node and signs nothing, until `export nostr` sends a new letter"** can be read as if a graph write signed after that. ADR:492 has it exactly: "the letter differs from the node until `export nostr` sends a new one". Optional.

**Harness friction**

1. **`roles/reviewer.md` step 10, again.** Non-blocking 1 to 3 are phrases this review supplied in rounds 1 and 2, taken word for word. The step speaks only of the later round, so it catches them a round late. A possible addition to it: the Reviewer tries its own wording against cases before asking for it, or names the fact and gives no wording.

### Not verified (round 3)

- **Anything on Loom,** as before, and so the ledger row's "Nothing has been written there".
- **The owner's words** at the two gates since round 2, and that he has accepted neither amendment, which ADR:4 says.
- **That nothing was written to an instance.** The instances were not read again.
- **Letters signed by anything but `export nostr` after an offload.** The first bullet was tried for a letter signed before an offload, and for one `export nostr` signs.
- **The merged tree's suites,** as in round 2. Staging has not moved since.
- **The base's gate record and log** are the session's. The author's own run was not used.

### What rests on the owner's acceptance

This verdict is for the docs as they stand. It is not the owner's acceptance of either amendment, which ADR:4 says he has not given.

- **Four lines give a rule in Amendment 2's form, and change back if he declines it.**
  - `README.md:137`, `BIBLE.md:456` and `:2053` give Decision 9's rule with no condition (part 4).
  - `BIBLE.md:2115` gives the backup sentence its two conditions (part 5).
  - Under the rule as he accepted it, the instruction today is the same wherever the store is on no volume and in no backup, which is every instance the repo's compose files make (`docker-compose.yml:35–39`).
- **The rest is fact,** about today's code or about what three instances returned. It stands whichever way he decides. If an amendment were withdrawn, the lines that name it would need another pointer: `BIBLE.md:2053` and `:2069`, the handoff doc's `:195` and the epic's `:26`.
- **If the branch is merged before he decides,** the BIBLE carries those four lines on an amendment that is still waiting. ADR:4 is the one place that says so, and it is to change when he accepts.

### On PASS (same commit, applied by the session)

- [ ] Story `**Status:**` flipped to `Done` in place. (the session applies this)
- [ ] Completion detection performed, with the result in the chat and never in this file. (the session applies this)

## Round 3 verdict

Round 2's blocking finding is resolved in its three places, and its nine smaller points are answered. The gate equals the base. Five non-blocking points remain. Three of them say an offloaded node's content is in fewer places than it is, which errs toward care, and none of the five blocks.

**PASS**

### Round 3: independent check

Applied (workflow 5, "Optional: an independent check before the commit"). The same read-only checker worked in the same two stages: its own audit of the round-3 diff, made without sight of this round's section, and then an audit of the section. Each of its points was checked here against the sources. Nothing above is changed. Where this block differs from the text above, this block replaces it.

- **It found nothing it would block on,** in either stage.
- **It found two errors in "What rests on the owner's acceptance", and both hold.** They are corrected below.
- **It showed that the optional wording of non-blocking 3 would put a wrong statement into the docs,** and that holds too. The wording is withdrawn below.
- **It raised three points this section lacked, and all three hold.** They are non-blocking 6 to 8 below.
- **It took the optional wordings of non-blocking 1 and 2 as true.** Both are replaced below all the same, by wording tried against more cases.
- **Its account of the gate, the lint and staging matches this section's.**

**What rests on the owner's acceptance, corrected.** This replaces that section's second and third bullets. Its first stands: four lines give a rule in Amendment 2's form.

- **Nine lines outside the ADR name one of its amendments,** and would need another pointer if that amendment were withdrawn. The section named four: `BIBLE.md:2053` and `:2069`, the handoff doc's `:195` and the epic's `:26`. The other five: `engineering-team/CHANGELOG.md:133`, the story's `:173` and `:183`, `ledger/2026-12-01-lmdb-called-the-cache-in-docs.md:17` and `ledger/2026-12-01-offload-can-lose-node-content.md:29`. The search behind the four was cut off at twenty lines, and left out the changelog and the story.
- **Four places say the amendments are still waiting, and not one:** ADR:4, ADR:466, ADR:497 and the story's `:183`. The BIBLE does not say it. When the owner accepts, ADR:4 changes, and ADR:466's sentence on what the Date line says changes with it.

**The non-blocking points, as they now stand.** All are optional. Each asked wording was tried against the cases named with it, and is still a fresh claim for whoever applies it (roles/reviewer.md, step 10).

1. **Change entries** (`BIBLE.md:2059`, ADR:492, the ledger row's `:20`). The finding stands. "For most writes" is withdrawn, since "most" is a count nobody made.
   - Asked wording: "and, where the write recorded them, value by value in the graph's change entries".
   - It claims nothing of a write that records no values, so it holds for `graph update-node` and for `lifecycle seed-firmware` alike.
2. **A node `import nostr` made** (`BIBLE.md:2061`, ADR:494, the ledger row's `:22`). The finding stands. "Made from another relay" is withdrawn: a letter read from another relay can be in the instance's own relay too, brought by the router or a sync (`BIBLE.md:185`, `:203`).
   - Asked wording, for the bullet's head: "**A node whose letter is not in the instance's own relay,** such as one `import nostr` made from another relay,". The rest of the bullet stays.
   - Tried against an import from another relay, an import from the instance's own, and a letter that is in both.
3. **What the firmware's files give** (`BIBLE.md:2060`, ADR:493, the ledger row's `:21`; the short forms at `BIBLE.md:456`, `:2047`, `:2076` and ADR:495). The finding is restated, and its asked wording is withdrawn.
   - `lifecycle seed-firmware` keeps a node that was edited. Its outcome is `kept` (`src/operations/catalog/lifecycle/_seed.js:362`, `:369`; ADR graph-operations-first-slice/0037:205; `BIBLE.md:540`). So the files give a node's JSON as the firmware has it, and never what was changed on the instance.
   - "Or the firmware's files", with no more, would say that an edited firmware node's JSON is in the files. That is round 2's blocking finding again, in the unsafe direction, and this time the wording was this review's.
   - Asked wording: leave the bullets and the short forms as they are, and add a fourth bullet in the three places: "**Outside Neo4j, the LMDB and the relay,** the firmware's files can give the JSON of one of the firmware's own nodes, as the firmware has it, and a backup made before the offload has the JSON of each node the graph then held, as it was then. Neither has what was changed on the instance since."
   - It names two places and does not say they are the only two.
   - Tried against a firmware node nobody edited, one edited and kept, and one whose files are at a newer version than the node; and against a backup made before the offload, a node made after that backup, and a backup made after the offload, which the wording leaves out.
4. **The boot install's condition** (`BIBLE.md:2047`). The finding stands. "Not recorded as installed at the active version" is withdrawn: it doesn't say recorded by what.
   - Asked wording: "at each start once the control panel answers, unless the instance reads as installed and the boot script's own marker holds the active version".
   - Tried against the script's five ends (`tools/firmware-on-boot.sh:15–40`): installed with the marker at the active version; installed with no marker; installed with the marker at another version; not installed; a control panel that never answers.
5. **`BIBLE.md:2059`, the loose sentence.** The finding stands. Asked wording, which is ADR:492's: "a graph write changes the node and signs nothing, and the letter differs from the node until `export nostr` sends a new one (§11)".
6. **New. ADR:507's rule dates some statements a day early.**
   - The legend says a Drafting position was accepted "round by round on 2026-11-30" (ADR:164), and the ADR marks three lines "(**Drafting,** new at Architecture.)" (ADR:255, :261, :264).
   - At least four unmarked statements are also new at Architecture: the second sentence of ADR:193, and ADR:236, :259 and :263. The handoff doc has none of them. Under the rule they read as plain Drafting.
   - Nothing changes in what is accepted, since his acceptance of the ADR confirms both kinds (ADR:164). The section above answered that, and not the date.
   - Asked wording, added to the rule: "Some were first written in this ADR, as Decision 7 says of the name 'the value table', and those are new at Architecture."
7. **New. A backup made before the offload** holds the content too, as the graph had it then. `BIBLE.md:456` says that on the instance "only a signed letter in its own relay holds that content whole anywhere else".
   - A backup holds a dump of the graph (`src/operations/catalog/lifecycle/_store.js:26`) and is kept on the data volume (`_store.js:22`; `docker-compose.yml:38`). One made after the offload does not carry the tag's content (`src/operations/catalog/lifecycle/_common.js:29`).
   - It is the kind of non-blocking 1 to 3: the docs say the content is in fewer places than it is. The bullets and the other short forms leave it out as well.
   - Asked wording: the fourth bullet of non-blocking 3 covers it.
8. **New. ADR:464 still heads the amendment "after review round 1",** and its opening says round 2 corrected it in place. The heading alone dates the text to round 1. Nothing links to the heading.
   - Asked wording: "## Amendment 2 (2026-12-01, after review round 1; corrected in place since)", with the rest of the heading as it is.

**If any of these is taken,** the amendment's text changes again where points 1 to 3 and 6 touch it, so its opening (ADR:466) needs a clause for round 3 and the story's log a line. This verdict is for the docs at `4869888e9`.

**Harness friction, on from round 3's one.**

2. **Friction 1, a further case.** The wording of non-blocking 3 was written into a finding without being tried against an edited node, and the independent check caught it, not the Reviewer. The addition proposed in friction 1 would have: try a wording against cases before asking for it.

The "On PASS" items above stand, unticked, for the session.

## Round 3 verdict, after the independent check

The verdict is unchanged. Nothing blocks. Eight non-blocking points stand, all optional: four say an offloaded node's content is in fewer places than it is (1 to 3 and 7), and four are small points of wording and dating (4 to 6 and 8).

**PASS**

### On PASS, applied by the session (2026-12-01)

- [x] Story `**Status:**` flipped to `Done` in place, in this review's commit.
- [x] Completion detection performed. Its result is in the chat, and not in this file.

---

## Round 4 — 2026-12-01

**Diff:** `git diff ebab024be..HEAD` (one commit, `d5a05104f`). HEAD `d5a05104f`. 4 files, all `.md`; 15 lines added, 10 removed.
**What it is:** the eight optional wordings of round 3's independent-check block, applied before the owner accepts the amendments. The independent check did not run this round.
**Line numbers** in this section are at `d5a05104f`. In BIBLE.md the lines after `:2061` are one lower than in round 3, and in the ADR the lines after `:494` are one lower.
**Written by appending.** Everything above is as it was committed (`ebab024be`), the session's block included.

### Quality gates (round 4, run by reviewer)

- [x] `npm test`, on the clean tree at `d5a05104f`, before anything was written. `npm run gate:status -- --label reviewer-lmdb-1-r4`:
  `20261201T175145Z-51383-99cf [reviewer-lmdb-1-r4] started 2026-12-01T17:51:45.514Z on d5a05104 — FAIL, exit 1, 8990 passed, 55 failed, 659 skipped, 485/485 suites; failed: router-stream-limit-on-connect, operations/export/markdown-links, operations/export/nostr-agent-through-cli, operations/export/nostr-letters, operations/export/nostr-links, operations/export/nostr-own, operations/export/nostr-send, operations/export/nostr-shared-concepts, operations/export/nostr`
  - It started at 17:51:45Z and finished at 17:58:10Z. The power log has no sleep or wake between the two. The laptop was on battery by 17:55Z. Its `git` field: commit `d5a05104f…`, not dirty.
  - **Compared suite by suite with the base's record** `20261201T071608Z-89660-2eb4`: the same 485 suites; none differs in verdict, passed, failed or skipped; the same 9 fail and 29 skip; totals equal (8990, 55, 659). The two records name the same 54 failing tests, and both logs name the 55th, ES23, on `micromark` in both.
  - The same three messages differ as in round 3: two in a port number or in where the text is cut, and ES9 in which of its calls it names (`p3` in the base, `p0` here). Each carries the same `micromark` error.
  - **No regression.** The base's record and log are still the session's own.
- [x] `bash scripts/harness-lint.sh` before this section was written: `harness-lint: clean (0 violations)`, exit 0. After it was appended: `harness-lint: clean (0 violations)`. The story has been Done since round 3's commit.
- [x] Docs only: 4 files, each `.md`. No secret-shaped string in the 15 added lines. CLAUDE.md is untouched, 190 of 190.
- [x] Cross-references. The one relative link on an added line resolves. One heading changed, the amendment's (ADR:464), and nothing links to it.
- [x] **Staging has moved again.** `git fetch origin staging` at 2026-12-01T17:58Z: `origin/staging` is `014638fcb`, three commits on from round 3's (PR #233, graph-operations-first-slice #49).
  - It brought two new files, a story and a Proposed ADR. Since the base, staging has 13 files and this branch 23, and they share none. `git merge-tree --write-tree` merges clean.
  - The new ADR says `tapestryJson` three times, for the full document that ADR 0020a describes. This branch's ADR keeps that use of the word (ADR:173, :190). It names nothing else this story ratifies.
  - The merged tree's suites were not run.

### The eight wordings, in place

Each asked wording was compared with the docs by script, in every place its point names, and then read in its place with the sentences around it.

| # | Where | As asked? | Read in place |
|---|---|---|---|
| 1 | `BIBLE.md:2059`, ADR:492, the ledger row's `:20` | Word for word | True. It claims nothing of a write that recorded no values |
| 2 | `BIBLE.md:2061`, ADR:494, the ledger row's `:22` | Word for word. The ledger row has no bold, like its other bullets | True. A node whose letter is in both relays falls under the first bullet |
| 3 | A new fourth bullet: `BIBLE.md:2062`, ADR:495, the ledger row's `:23` | Word for word. No bold in the ledger row | True of the firmware's files. Its backup clause says too much in one case (non-blocking 1) |
| 4 | `BIBLE.md:2047` | Word for word | True (`tools/firmware-on-boot.sh:15–40`). It agrees with `BIBLE.md:446` |
| 5 | `BIBLE.md:2059` | Word for word | True. It is now the ADR's sentence |
| 6 | ADR:508 | Word for word, with the ADR's double quotes around the name | True: ADR:236 says it of itself |
| 7 | No edit of its own | As asked | Point 3's bullet covers it |
| 8 | ADR:464 | Word for word | True |

**The three places agree.** `BIBLE.md:2059–2062`, ADR:492–495 and the ledger row's `:20–23` hold the same four bullets. No earlier wording is left in the story's docs.

### The short forms against the fourth bullet

- **The four short forms are as they were:** §8 (`BIBLE.md:456`), "Where it lives" (`:2047`), the first obligation's status (`:2077`) and the amendment's "read: its only whole copy" line (ADR:496).
- **On Neo4j, the LMDB and the relay they agree with the bullets.** Outside those three they now differ to the letter: they say "only" and "anywhere else", and the fourth bullet names two more places (non-blocking 2).

### The amendment's opening and heading, and the story's log

- **The heading (ADR:464)** says "corrected in place since", which is so: in rounds 3 and 4.
- **The opening's new sentence (ADR:466):** round 3 did leave eight optional points, each answered by a wording. Five of them changed the amendment: 1, 2, 3, 6 and 8. "At the owner's word" is not verified.
- **Story:185:** each clause matches the diff. The eight are applied as the review words them, in BIBLE §29, Amendment 2 and the ledger row, and point 7 needed no edit. The owner's words it quotes are not verified.

### Nothing else changed

- **The ADR's diff has five hunks, all inside Amendment 2** (ADR:464, :466, :492, :494–495, :508). Its lines 1 to 463 equal `ebab024be`'s, so Amendment 1 is untouched. Above Amendment 1 it equals the text the owner accepted (`cdfef75eb`) but for line 4 and a blank line at its end.
- **The other three files** are BIBLE.md (`:2047`, `:2059`, `:2061–2062`), the story (`:185`) and the ledger row (`:20`, `:22–23`).
- **Limits.** Docs only. No open question is settled: Decision 13's ten points are still listed as open (`BIBLE.md:2093–2102`). Nothing from R1 to R6. Nothing secret. No file shows a write to an instance or to Loom.

### Round-4 findings

**Blocking**

None.

**Non-blocking**

1. **The fourth bullet's backup clause says more than a backup holds, in one case** (`BIBLE.md:2062`, ADR:495, the ledger row's `:23`).
   - It reads: "a backup made before the offload has the JSON of each node the graph then held". That is not so for a node whose tag was already offloaded when the backup was made, by an earlier offload. A backup does not carry an offloaded tag's content (`src/operations/catalog/lifecycle/_common.js:29`).
   - It is the one clause of this round that errs toward "has" and not toward "lost". The wording is this review's, and the case was not among the six it was tried against.
   - **Why it does not block.** It takes two offloads with a backup between them. Read for one node and that node's offload, the sentence gives the right answer. The backup says in words what it lacks, when it is made and when it is restored (`src/operations/catalog/lifecycle/_jobs.js:192`, `:237`, `:420`). ADR:500 and `BIBLE.md:2116` say the same.
   - **Asked wording, optional,** for the clause in the three places: "a backup has the JSON of each node whose `json` tag was inline when the backup was made, as it was then".
   - Tried against: one offload with a backup before it; a backup made after the offload; a node made after the backup; two offloads with a backup between them; a tag edited after the backup; a node with no `json` tag. It is still a fresh claim for whoever applies it.
2. **The short forms and the fourth bullet differ to the letter** (`BIBLE.md:456`, `:2047`, `:2077`; ADR:496, next to the bullet at ADR:495).
   - The short forms err toward care, §8 points at the bullets, and round 3's block asked for them to be left as they are.
   - No change asked. If they are tidied later, let them point at the bullets in place of restating them, which adds no claim.

**Harness friction**

1. **Round 3's friction 1, a third case.** An asked wording that was tried against six cases missed a seventh (non-blocking 1). Trying a wording against cases lowers the rate and does not end it, and no independent check read this round.
2. **Staging moved during the review again,** as OPEN.md row `2026-11-13-review-has-no-origin-drift-check` records. The files are disjoint and the trial merge is clean.

### Not verified (round 4)

- **Anything on Loom,** as before.
- **The owner's words** since round 3, which ADR:466 and the story's `:185` lean on, and that he has accepted neither amendment.
- **That nothing was written to an instance or to Loom.** The instances were not read again.
- **The merged tree's suites.** Staging's nine commits are not in this worktree, and no run was made on a merge.
- **The base's gate record and log** are the session's. The author's own run was not used.
- **The second line of the session's block above,** on completion detection.

Nothing is flipped on this verdict: the story has been Done since round 3's commit.

## Round 4 verdict

The eight wordings are in the docs as they were asked for, in every place, and the gate equals the base. One clause of them, this review's own, says too much about a backup in a case that takes two offloads, and it does not block. What rests on the owner's acceptance is as round 3's check block has it.

**PASS**
