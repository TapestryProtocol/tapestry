# Story 4: A newer import shows the file's values, not the old ones

**Status:** Approved
**Created:** 2026-12-15
**Type:** Bug

## Background

Story 3 (import a newer version of a tapestry) lets a person import a newer version of a tapestry they already imported, and the file's version replaces theirs. The graph part works. But a round-trip check on 2026-12-15, between two fresh scratch instances, found that **the element's stored Tapestry JSON keeps the old values**. That is the element's entry in the cache table (BIBLE §29, "tapestryCache"). The Explorer's element page and the field read it uses show what is stored there, so they show the old values. Nothing in the import's answer or the dialog warns about it.

**The observed case.** On instance A, Eagle's wingspan was edited from 200 to 220 and its description changed. A exported the tapestry and B imported the newer file.
- B's dry run said 1 to change ("Eagle: tags"), and the import ran.
- B's graph then held wingspan 220 and the new description.
- B's Explorer page and field read for Eagle still showed wingspan 200 and the old description.
- A reproduction on Sparrow gave the same result: the graph said wingspan 30, the field read said 22.

**What was reported as the cause (for the Architect to confirm, not a design):** after the commit, the import rebuilds each changed node's stored JSON starting from the entry already stored, so the old values win. A first import is fine because a new node has no stored entry yet. An Explorer edit rebuilds the stored JSON from the graph instead (ADR tapestry-explorer-change/0020), which is why editing the element once repairs it.

**Why now.** On 2026-12-16 three people will hand-build firmware in the Explorer, export it, and import each other's files. A second, newer file is likely the same day. Without this fix, everyone who imports the second file sees stale values in the Explorer and gets no warning. It is the worst of the issues the round-trip check found.

**Who is affected:** anyone who imports a newer version of a tapestry they already hold, and then reads it in the Explorer or through the field read. That includes agents and the command line.

**Workaround until this ships.** After importing a newer file, open each element the dry run listed as changed and save it once. Any edit rebuilds its stored JSON from the graph, even one that gives a value the graph already holds. The edit form sends only the fields you change, so a stale form doesn't write old values back.

## User-facing description

As one of the people passing firmware back and forth, I want an import of a newer version to show the file's values everywhere I read them, so that the Explorer never shows me an old version of something the graph has already updated.

As the owner of the instance, I want that import to leave alone anything my instance holds only in its cache (content that exists nowhere else, so part of the self, BIBLE §29/§30) unless the file speaks for it. If it can't keep that content, I want it to say so plainly instead of dropping it quietly.

## Acceptance criteria

- [ ] **AC1: Changed elements show the file's values.** **Given** an instance that already imported a tapestry file, and a newer file in which some elements' fields differ, **when** the newer file is imported, **then** every changed element's field read and Explorer page show the file's values. In the observed case that is Eagle with wingspan 220 and the new description. The person does not have to edit or save anything first.
- [ ] **AC2: Unchanged elements are untouched.** **Given** the same newer import, **then** for every element the import counts as unchanged, the stored Tapestry JSON is exactly what it was before the import: the same content, the same updated time and the same stamp.
- [ ] **AC3: A no-change import changes no stored JSON.** **Given** an instance that already holds a file's version, **when** that same file is imported again, **then** no node's stored Tapestry JSON changes (content, updated time and stamp all as before), and the answer says no stored JSON was rebuilt.
- [ ] **AC4: Cache-only content is not lost silently.** **Given** a changed element whose stored entry holds content that exists nowhere else on the instance, and which the file does not speak for, **when** the newer file is imported, **then** after the import that content is still there. Otherwise the import's answer and the dialog name that element and say its content was kept rather than rebuilt, or could not be kept. The content is never dropped without a word.
  - *Cache-only content, defined from BIBLE §29 ("What a write does after it commits", "Whose content is lost"):* a value the LMDB holds that the graph doesn't. Two examples:
    - an entry an earlier offload wrote, whose node's `json` tag is now only an `lmdb:` pointer, so the store holds the only copy of that JSON;
    - an entry written by hand through the owner-only store write, which the derive step did not write. A section added there exists in no graph node.
  - Today no instance read holds either, and the offload routes refuse every caller. So the test builds such an entry on purpose.
- [ ] **AC5: The answer says what it rebuilt.** **Given** a real (not dry-run) import, **then** its answer lists the nodes whose stored Tapestry JSON it rebuilt. When it could not bring one in line with the graph (the rebuild failed, or the entry was kept under AC4), the answer names that node and warns that the node's stored JSON may differ from the graph. The Import from file dialog shows that warning in plain words, naming the elements and saying how to repair them (the workaround above, or whatever the fix provides). When every changed node was rebuilt, the dialog shows no warning.

## Concepts touched

No concept is added or changed. The story touches how an import treats the stored copies of existing firmware concepts' nodes. Handles are per instance (`39998:<the instance's assistant key>:<slug>`), so they are named here, not written out:

- **element** (a list item): the elements a newer file changes, such as Eagle and Sparrow. Their stored Tapestry JSON is what goes stale.
- **set**, **property**, **concept header**: other node kinds a newer file can change. They are covered by AC1 and AC2 the same way where they carry a stored JSON.

## Out of scope

- **The derive step re-stamping a hand-written entry as its own** (ledger `2026-12-15-derive-restamp-launders-cache-only-content`). That is a separate, broader bug that touches every derive pass, not just the import. This story must not make it worse, and whether to fold it in is open question 2.
- **Any other import behaviour from story 3:** matching, what changes, what is never deleted, the preview. Those stand as built.
- **The other round-trip findings:** making a tapestry, adding a property, or putting an element into a set from the Explorer; the empty change entry on a no-change import; property slugs keeping the exporting instance's hash; refusal text colours.
- **Repairing instances already stale today.** After this ships, a stale element still needs one edit (the workaround) unless the fix happens to repair it on the next import.
- **The temporary Explorer export and import buttons** (branch `A12-temp-explorer-export-import`). The fix belongs in the import itself, which every caller uses.

## Owner decisions

1. **A membership change counts as a change (2026-12-16).** If a newer file puts an existing element into a set, or takes it out, while its own content stays the same, that element counts as changed and its stored Tapestry JSON is rebuilt. AC2's "unchanged" means own content and links both unchanged.

## Open questions

**For the Architect:**

1. **Keeping cache-only content (BIBLE §29/§30).** The constraint: a re-import must not silently drop cache-only content the file doesn't speak for. How the import tells the stored entry's facts it may rebuild from the graph apart from content that exists only in the store, and what it does with the latter (keep it, carry it across, or refuse and warn), is the Architect's call. ADR tapestry-explorer-change/0020's refresh already has a guard that keeps such entries. Say whether the import shares it.
2. **The launder bug (ledger `2026-12-15-derive-restamp-launders-cache-only-content`).** Today's import is one of the derive passes that re-stamps a hand-written entry as the derive step's own, after which the next refresh drops what only that entry held. Does this fix stop the import doing that, and does it depend on the ledger item being fixed first, or fold it in? Recommend to the owner which.
3. **When the file does speak for it.** If a changed node's `json` tag here is an `lmdb:` pointer and the file brings inline JSON, story 3's rule says the file's version replaces this instance's. Does the old stored content then go without a word, or is it reported? No instance holds such an entry today.
4. **Nodes whose links changed but whose own content didn't.** A node's stored JSON also records which sets and concepts it belongs to. If a newer file puts an existing, otherwise unchanged element into a set, is that element's stored JSON rebuilt, and does AC2's "unchanged" mean "own content and links both unchanged"? Decided: yes to both (owner decision 1); the Architect says how.

## Linked artifacts
- ADR: `engineering-team/decisions/firmware-from-file/0003-newer-import-refreshes-stored-json.md`
- Test plan: `engineering-team/stories/firmware-from-file/4-newer-import-refreshes-stored-json.test-plan.md`
- Review: `engineering-team/reviews/firmware-from-file/4-newer-import-refreshes-stored-json.md` (round 1, CHANGES_REQUESTED, 2026-12-16)
- Round-trip report (scratch, may be cleared): `/tmp/claude-1000/s/600391402919/scratchpad/a12io-roundtrip/REPORT.md`; reproduction `repro-stale-cache.sh` beside it.
- Story 3: `engineering-team/stories/firmware-from-file/3-import-a-newer-version.md`
- Book: `engineering-team/audits/firmware-from-file/book.md`

## Deviations

- **A refresh that throws is a failed node, never an error answer (owner's call on the test plan's ambiguity 3).** `refreshCopies` in `src/operations/catalog/import/file.js` wraps each `refreshFromGraph` call in a `try`: a throw becomes a `failed` entry in `cacheNotRebuilt` with the error as `why`. The ADR assumed the call never throws; this makes that true at the call site, so a committed import always answers success. An outcome other than `refreshed`, `kept` or `none` (none exists today) is also reported as `failed`, so nothing slips out of both lists silently. No test covers either; none was asked for.
- **OPEN.md row 139's note went into the launder ledger item.** The ADR's Consequences ask for a note on OPEN.md row 139 (`import file` now refreshes with `fromGraph`). The numbered table is frozen, so the note sits in `ledger/2026-12-15-derive-restamp-launders-cache-only-content.md`, beside the required edit dropping `import file` from the passes that launder, and names row 139.
- **The stale-indirect-lists follow-up is not logged here.** Owner decision 4 logs it with Loom A10.20.c, which is outside this worktree; no ledger row was added for it.
- **Names follow Decision 1 strictly.** A changed node's name is the file's `nameOf(node)`, not the plan's `nameOf(n) || held.name`; a reused node's is its name here, `null` when it has none. Either may leave a node shown by its key in the dialog where a fallback name existed.
