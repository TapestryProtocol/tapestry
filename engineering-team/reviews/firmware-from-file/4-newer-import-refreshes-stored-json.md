# Review: Story 4 — A newer import shows the file's values, not the old ones

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-16
**Round:** 1
**Diff:** `git diff 01e9ce3fe 3ec4f47b3` (implementation commit 3ec4f47b3 on `firmware-from-file-reimport-stale-cache`; tests in 01e9ce3fe; ADR in 3c588e174)
**Contract:** the story (AC1–AC5, owner decision 1, the Implementer's `## Deviations`); ADR firmware-from-file/0003 (Accepted, with the owner's four decisions); the test plan beside the story; the owner's ruling, passed on by the caller, that each `refreshFromGraph` call is wrapped so a throw becomes a `failed` node and a committed import never answers an error because of it.

**The bar (from the caller):** this goes to staging before a session today where three people import hand-built firmware files into their own graphs. Block on what could hurt a real import: content that exists only in the stored copy destroyed (BIBLE §30), a committed import answering an error, a node rebuilt wrongly or missing from both `cacheRebuilt` and `cacheNotRebuilt`, cost on big imports, the dialog's words.

## Quality gates (run by reviewer, not trusted)

- [x] **`npm test`, fenced (the verdict run):** `20261216T151816Z-812613-9cc5 [reviewer-ffff4-fenced] … on 3ec4f47b+dirty — FAIL, exit 1, 13203 passed, 33 failed, 664 skipped, 745/745 suites`. "+dirty" is the `node_modules` symlink alone.
  - **The fence:** a `docker` that always fails first on PATH, `DOCKER_HOST=unix:///nonexistent.sock`, `BRAINSTORM_BASE_URL=http://localhost:1 TAPESTRY_CONTAINER=no-such-container TAPESTRY_PORT=1`, all in a private network namespace (`unshare -rn`, loopback up). Nothing outside the process could be reached.
  - **The ten failing suites, sorted:**

    | Suite | Fenced run | Cause |
    |---|---|---|
    | `operations/help-matches-answers` | 23 passed, 1 failed (HM2) | **This diff** (blocking 1). HM2 passes alone on the base 3c588e174 and fails alone on 3ec4f47b3, both fenced. |
    | `operations/graph/describe-node` | 3 passed, 15 failed | "the harness timed out after 100000 ms" while a second gate ran beside it. Alone and fenced: 18 passed, 0 failed. |
    | `operations/graph/delete-set` | 30 passed, 1 failed | Same timeout. Alone and fenced: 31 passed, 0 failed. |
    | `operations/graph/delete-concept` | 57 passed, 1 failed | Same timeout. Alone and fenced: 58 passed, 0 failed. |
    | `operations/graph/delete-concept-agent-through-cli`, `batch-agent-through-cli` | 0/2 and 2/1 | Same timeout. Both passed in the unfenced run below. |
    | `create-concept-duplicate-check` | 3 passed, 2 failed | Needs a live stack, and the fence gives none. It passed unfenced against the container. |
    | `assistant-taggings-publish`, `operations/graph/firmware-from-list`, `container-apt-refresh` | 1, 1 and 8 failed | They fail the same way in the unfenced run too, on code this diff doesn't touch: an assistant module scan, a rules-file diff, and a `docker` that isn't the suite's stub. |

- [x] **`npm test`, first run (not fenced): INTERRUPTED by me.** `20261216T150207Z-425036-76d4 [reviewer-ffff4] … on 3ec4f47b+dirty — INTERRUPTED by SIGINT, exit 130, no totals (interrupted), 743/745 suites`. I stopped it because the two suites still running, `tl-weighted-sum-method` and `tl-certainty-method`, were running `docker exec tapestry curl -X POST …/refresh-all-pinned-tags` against a live container. This run wrote to that container (Harness friction 1).
- [x] **The story's suites and their neighbours** (both runs agree; counts from the fenced run):

  | Suite | Result |
  |---|---|
  | `operations/import/file-rebuild-list` (new) | 11 passed, 0 failed |
  | `operations/import/file-rebuild-answer` (new) | 14 passed, 0 failed |
  | `operations/import/file-rebuild-fresh` (new) | 7 passed, 0 failed |
  | `operations/import/file-rebuild-links` (new) | 4 passed, 0 failed |
  | `operations/import/file-rebuild-kept` (new) | 5 passed, 0 failed |
  | `operations/import/file-rebuild-set-deriver` (new) | 3 passed, 0 failed |
  | `tapestry-import-file-dialog` (new) | 5 passed, 0 failed |
  | `operations/import/file`, `file-round-trip`, `file-update`, `file-overlap` | 13, 16, 12, 9 passed, 0 failed |
  | `operations/export/file`, `file-contents` | 13, 17 passed, 0 failed |
  | `operations/graph/refresh-from-graph`, `refresh-after-write` | 10, 10 passed, 0 failed |
  | `operations/graph/update-node`, `add-to-concept`, `create-element` | 47, 60, 44 passed, 0 failed |
  | `operations/graph/element-schemas`, `loops-sweep` (the suites that load `set.js`) | 16, 41 passed, 0 failed |

- [x] **UI build:** `vite build` of `ui/` into a scratch folder: built clean (42 s). The dialog compiles; the folder was removed.
- [x] **`bash scripts/harness-lint.sh`:** `harness-lint: clean (0 violations)`.
- [x] **Trial merge of `nousclawds4/staging`** (fetched; tip 259c14070) into 3ec4f47b3 in a throwaway worktree: clean, with no conflicts. Staging brings 4 commits, all new ledger files. The worktree was removed.
- [ ] `npm run test:playwright`: not run. The dialog's new behaviour is pinned stack-free by DW1–DW5, and the Playwright spec's mocked answer (`cacheOutOfDate: 0`, no new fields) renders no warning by DW5's path.
- [x] _Lint not configured — skipped._
- [x] _Typecheck not configured — skipped._
- [x] _Build not configured — skipped._ (The UI build above is the only build.)

## Spec adherence

- [x] **AC1** (changed elements show the file's values): RF1 replays the 2026-12-15 round trip through the real `update-node`, `export file`, `import file` and `list-node-fields`, and passes. The changed set case passes too (RF2, RA2, SD2–SD3).
- [x] **AC2** (unchanged untouched: content, updated time, stamp): RF3 checks every other entry byte for byte, and that the store was written for the changed key alone; RA1 and RL5.
- [x] **AC3** (same file twice: no stored JSON changes; the answer says none rebuilt): RF4 (no store write at all), RA3, RL6.
- [x] **AC4** (cache-only content is not lost silently): KP1 (unstamped hand-written entry), KP2 (a non-`derive:` stamp, kept and never re-stamped) and KP3 (an `lmdb:` pointer meeting inline JSON: the graph takes the file's version, the offloaded entry is kept and reported `kept`).
- [x] **AC5** (the answer says what it rebuilt; the dialog warns): RA8, RA9, RA14, KP4, KP5 for the answer; DW1–DW5 for the dialog.
- [x] **Owner decision 1** (a membership change counts as a change; a link-only node is not "to change"): LK1–LK4, RA4–RA6.
- [x] **The owner's ruling on throws** (`file.js:451`): each call is wrapped, and a throw is a `failed` entry with its error as `why`. If the derive module will not load, every listed node is `failed` (RA14). An outcome that is not `refreshed`, `kept` or `none` is reported `failed` (`file.js:453`). No test makes `refreshFromGraph` itself throw, because it catches everything, so the wrap is only a second guard. I read it, and it is right.
- [x] No criterion dropped. No behaviour beyond the story and ADR.

## ADR adherence

- [x] **Decision 1:** `rebuildList` (`_file.js:444`) is pure and exported. It keeps the ADR's order (made, changed, then the ends of `rels`, `relsRemoved`, `restores`), lists each key once, skips an end with no key here, leaves out `relsChanged`, and takes names from the plan. The Deviation (a changed node's name is the file's `nameOf`, with no fallback to the name here) is Decision 1's literal reading. At worst a node is shown by its key.
- [x] **Decision 2:** `refreshCopies` (`file.js:439`) replaces `deriveCopies`. It runs one call at a time in order, and `none` goes in neither list. `deriveByKey` is no longer called from the import. The `registerAll` call is gone, since `refreshFromGraph` registers the derivers itself.
- [x] **Decision 3:** `set.js` honours `fromGraph` with the same two-line shape as `word.js`. The default path is unchanged (SD1).
- [ ] **Decision 4:** the fields, the dialog and `cacheOutOfDate` are as the ADR says. The dialog names each node not rebuilt, by name or else by key, grouped by outcome, and shows nothing when every node was rebuilt. But the result description's new wording breaks the catalog's own help check (blocking 1).
- [x] **Decision 5 and Consequences:** the ledger item now drops `import file` from the passes that launder, and carries the row-139 note (Deviation: OPEN.md's table is frozen). BIBLE §29 "What a write does after it commits", `docs/TAPESTRY_GRAPH_FILE.md` step 9 and the answer, and the catalog row are all updated. I checked each against the code.
- [x] No new dependency. The files changed are the ADR's implementation-note files.

## Concept-graph integrity

- [x] No concept definition changes, and no handle is written. No firmware reinstall is needed (ADR Consequences).
- [x] No SBA pubkey literal is added (checked in the diff).
- [x] Orientation: no stack was used. The code reads no concept by handle.

## Things tests can't catch

- [x] **BIBLE §30 (never destroy what exists only in the store).** Every write in step 9 goes through `refreshFromGraph`'s guard. It keeps an `lmdb:`-tagged node's entry and any entry not stamped `derive:` before any derive runs. It never removes first, and a derive that throws leaves the old entry. A `derive:` entry is rebuilt from the json tag and `tapestryOwnSections`. That is exactly what a first import or seed-firmware's refresh builds for the same node, so a refreshed node can't come out worse than a freshly imported one. The only loss is the ADR's stated residual: an entry an earlier derive pass already laundered to `derive:`. Only `POST /api/tapestry-key/:key` writes such an entry, and no page calls it.
- [x] **A committed import answering an error.** Step 9 can't throw through `refreshCopies`. `landedOf` (`file.js:163`), which runs after it, could still throw on a failed read and answer an error for a committed import. That was so before this story and is not caused by the refresh (non-blocking 4).
- [x] **A node missing from both lists.** The only way out of both lists is `none`: no node has the key, no deriver takes the node's labels, or the deriver built nothing. Both derivers always build. So a listed node with a word, set, property, header or schema label is always in one list.
- [x] **Cost on big imports.** Per listed node: the same `findByKey` and derive as before, plus one json-tag read and one `store.get`. The list also adds reused nodes and restored links' far ends (firmware supersets), each derived once. Each derive still judges schemas with no shared judge, as `deriveByKey` did before, so the cost per node is unchanged in kind. The answer grows by one `{ key, name }` per node rebuilt. Nothing here scales worse than the old step 9.
- [x] **Reused (another author's) nodes.** Their stored entry is rebuilt, and `deriveNode` sets `tapestryJsonUpdatedAt` on them. That is local bookkeeping, which export drops (`DROP_PROPERTIES`) and the import's `differences` never compares, so story 3's "never changed" still holds for the node's content.
- [x] No secrets, no debug logging, no commented-out code.
- [x] Concurrency: the refresh runs after the commit, one node at a time, and every write is a single `store.put`. Nothing new here.

## House rules check

- [x] Concept Graph API authority: not applicable (no concept read by handle).
- [x] No new lint, typecheck or build tooling.

## Product-guide adherence (the dialog's words)

- [x] **The treatise vocabulary ruling.** The ruling paragraph is not in this worktree's design guide. It is on branch `explorer-treatise-wording` (`product-team/guides/tapestry-explorer-design-guide.md`, "2026-12-16, the owner's ruling"), which I read. The new text says "node" and "nodes", which is right: the import's list holds sets, properties, concept headers and elements alike. It never says "element" or "instance" for a member of a concept or a set. "This instance" is the words file's T50 (one installation). No relation word from the ruling appears.
- [ ] **"Stored copy" is not a term the words file defines.** The defined words are Tapestry JSON and the Tapestry LMDB (T46). The ADR itself says "stored copy". Non-blocking 2.

## Findings

### Blocking

1. **`src/operations/catalog/import/file.js:62` (the `result.description`): the gate's HM2 check fails, and it fails only with this diff.** The new text gives the items of the two lists as brace shapes: "cacheRebuilt lists those rebuilt from the graph, `[{ key, name }]`; cacheNotRebuilt those it could not bring in line, `[{ key, name, outcome, why }]`". HM2 (`test/operations/help-matches-answers.test.js:295`) reads every brace in a result description as keys of the answer's top level. `key`, `name`, `outcome` and `why` aren't top-level keys, so it fails with "not there: import file: ["key","name"] in { key, name }" and the same for the second shape. Run alone and fenced, HM2 passes on the base 3c588e174 and fails on 3ec4f47b3. CI's `stack-free` check runs this suite, so the branch can't go to staging green as it stands. **Ask:** in `result.description`, say what each item holds without braces, for example "cacheRebuilt lists each node rebuilt from the graph, by key and name; cacheNotRebuilt each it could not bring in line, by key, name, outcome and why, outcome being …". The schema already declares the item shapes. I checked that wording in a throwaway copy of 3ec4f47b3, fenced: `help-matches-answers` 24 passed, 0 failed, and `file-rebuild-answer` 14 passed, 0 failed. Then re-run `node test/operations/help-matches-answers.test.js` and the `file-rebuild-answer` suite: RA13 checks that the description names both fields. `docs/TAPESTRY_GRAPH_FILE.md` can keep its shapes, because HM2 reads only the operations' own texts.

### Non-blocking

1. **`ui/src/pages/tapestries/ImportFromFile.jsx:71–72` and `docs/TAPESTRY_GRAPH_FILE.md:137`: the repair advice for a failed node works only for elements.** "To repair one, open it in the Explorer and save it once" holds for a node `graph update-node` takes. It refuses sets, concept headers, JSON schemas and properties (`update-node.js:60`, `made-elsewhere`). Only `update-node`, `add-to-concept` and `create-element` rebuild from the graph (`graph/_refresh.js`). So for a failed set or concept header the advice leads nowhere, and I found no other way to repair one. A failed outcome needs a derive that throws (a Neo4j or LMDB error), so it is rare. When it does happen it is likely to hit every listed node, sets included. The wording is ADR 0003 Decision 4's. Suggested follow-up: say "open it in the Explorer and save it once" only for nodes `update-node` takes, and for the rest say that the stored copy may be out of date, with no repair offered. Or give a repair path for sets.
2. **`ImportFromFile.jsx:71, 79`: "stored copy"** is not a defined term. The words file has "Tapestry JSON" (stored in the Tapestry LMDB, T46). Optional: "The Tapestry JSON stored for these N nodes …". This follows the ADR's own phrase, and the ruling does not cover it.
3. **`src/lib/tapestry-derive.js:137`: after a successful `store.put`, a failed `tapestryJsonUpdatedAt` write reports the node `failed`** although its entry was rebuilt. This is the safe direction (it over-warns). Noted only.
4. **`src/operations/catalog/import/file.js:163`: `landedOf` can still turn a committed import into an error answer** if its read fails. This predates the story, which did not ask for a change here. A `try` like `refreshCopies`'s would close it.
5. **Decision 5's residual stands:** a laundered `derive:` entry is rebuilt and its cache-only content goes. The ledger item `2026-12-15-derive-restamp-launders-cache-only-content` stays OPEN for it, as the owner decided.
6. **Owner decision 4's follow-up (stale indirect lists, logged with Loom A10.20.c)** is outside this worktree, as the Deviation says. I did not verify it.

### Harness friction

1. **A plain `npm test` on this machine wrote to a live container named `tapestry`.** My first run followed the role's and the brief's "run `npm test`" with no fence. In it, `relationship-primitives` and `event-less-create-set` wrote to that container's graph through `docker exec` (their own teardown is designed to remove what they add). `tl-weighted-sum-method` and `tl-certainty-method` changed its `/var/lib/brainstorm/settings.json` and ran `refresh-all-pinned-tags` inside it. When I interrupted the run, the gate SIGKILLed those suites, so their `finally` never restored settings.json. Already open as `ledger/2026-11-13-live-suites-have-no-off-switch.md`. I added today's recurrence there, with the new part (an interrupted run skips the restore) and the fence that held. The container's state is reported to the caller to check and repair. I did not touch it.
2. **The vocabulary ruling the caller cites is not on this branch.** It lives on `explorer-treatise-wording` only, so a Reviewer on this branch can't find it by the path given. No row: it lands when that branch merges.

## Verdict

**CHANGES_REQUESTED**

The behaviour is right. The diff matches the story, the ADR and the test plan, and every new and neighbouring suite passes. The never-destroy guard governs every write in step 9. A committed import can't answer an error because of a refresh. Every listed node ends up in exactly one list, or in neither for the documented `none` case. The one blocker is the one-sentence wording fix to the result description that the gate's help check demands (blocking 1). Round 2 needs only that line, HM2 and RA13 re-run, and this review's checks of it.

## Round 2

**Diff:** `git diff 71c05ec41 022b75d28` (implementation commit 022b75d28). One line, `src/operations/catalog/import/file.js:62`: in `result.description`, the two brace shapes became plain words ("cacheRebuilt lists each node rebuilt from the graph, by key and name; cacheNotRebuilt each it could not bring in line, by key, name, outcome and why, outcome being kept … or failed …"). It is the round-1 suggestion word for word. The schema, the code and every other text are unchanged.

**Checked as a fresh claim (role rule 10).** The new sentence matches the schema's item properties: `key` and `name` for `cacheRebuilt`; `key`, `name`, `outcome` (enum `kept`, `failed`) and `why` for `cacheNotRebuilt`. The description still names both fields by key in the top shape, which HM1 and RA13 need.

**Gates.** Per the coordinator, round 2 ran only these four suites, one at a time, each `timeout 300 node <file>`. Each ran fenced as in round 1 (a `docker` that always fails first on PATH, `DOCKER_HOST` pointed at nothing, a private network namespace). No `npm test` and no multi-suite run.

| Suite | Result at 022b75d28 |
|---|---|
| `test/operations/help-matches-answers.test.js` | 24 passed, 0 failed (HM2 passes; it failed at 3ec4f47b3) |
| `test/operations/import/file-rebuild-answer.test.js` | 14 passed, 0 failed |
| `test/operations/import/file.test.js` | 13 passed, 0 failed |
| `test/operations/import/file-rebuild-fresh.test.js` | 7 passed, 0 failed |
| `bash scripts/harness-lint.sh` | clean (0 violations), after the story's review link was reworded to carry no verdict word (L14) |

No full-gate run id is quoted for round 2. Round 1's fenced run (`20261216T151816Z-812613-9cc5`) stands for everything but this one line, and HM2 was its only failure caused by the diff.

**A real round trip (run by the main session, reported to me; I did not run it).** Two fresh scratch stacks with 3ec4f47b3 deployed. First import. Then four newer files in turn: a changed element description and field, a changed concept description, an element added to a set, and a new element in the set. After each import, the second instance's field reads, concept description and set elements matched the first instance's. A repeat import changed and rebuilt nothing. No node came back not-rebuilt, and there were no server errors. The round-2 change is description text only, so that run covers the behaviour at 022b75d28 too.

**Round-1 non-blocking items** stand as written: the repair advice for a failed set or concept header, "stored copy", `landedOf`, and the ADR's stated leftover risk. None blocks.

### Verdict (round 2)

**PASS**

### On PASS (same commit)

- [x] Story `**Status:**` set to `Done` in place.
- [x] Completion detection: the book `firmware-from-file` is not complete (its "fresh clone" and "from a URL" bullets are open). Reported in the hand-off, not here.
