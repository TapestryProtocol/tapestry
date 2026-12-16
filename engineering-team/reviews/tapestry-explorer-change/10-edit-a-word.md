# Review: Story 10 — Edit a word: its name, description and fields, and a value from another concept

**Reviewer:** Claude (acting as Reviewer)
**Date:** 2026-12-15
**Diff:** `git diff nousclawds4/staging...A12.8-edit-a-word` (head 2a6765898; story commits d4cf5ba4d … 9d854c1c5, staging merge 27dacbb69, impl d93598f8f, test fixes 2a6765898). Reviewed in a detached worktree of 2a6765898.

## Quality gates (run by reviewer, not trusted)

- [x] **Every Explorer suite** (`node test/tapestry-explorer-*.test.js`, judged by exit code): 66 of 66 exit 0. Among them edit-word 18/18, edit-word-lib 11/11, change-lib 44/44, delete-node 15/15, wiring 11/11, lib 8/8.
- [x] **The server suites, one by one**, each exit 0:

  | Suite | Result |
  |---|---|
  | write-path-after-commit | 8/8 |
  | refresh-from-graph | 10/10 |
  | refresh-after-write | 10/10 |
  | describe-section | 9/9 |
  | update-node / -beside / -shared / -agent-through-cli | 47/47, 27/27, 13/13, 1/1 |
  | create-element | 44/44 |
  | add-to-concept / -tolerate | 60/60, 19/19 |
  | memberships-shared | 27/27 |
  | write-path | 13/13 |
  | element-schemas | 16/16 |
  | writes-refuse-set-links | 8/8 |
  | lifecycle/cache-counts | 7/7 |
  | help-matches-answers | 24/24 |
  | catalog-counts | 15/15 |

- [x] `bash scripts/harness-lint.sh`: clean (0 violations).
- [x] **`npm test`, stack-free** (`BRAINSTORM_BASE_URL` and `CONCEPT_GRAPH_URL` at `http://127.0.0.1:59999`, a closed port; something non-Tapestry answers on :7778 on this machine):
  - Branch: `20261215T234752Z-707765-6cc2 [review10-branch] … on 2a676589+dirty — FAIL, exit 1, 12747 passed, 292 failed, 542 skipped, 720/720 suites` (the "+dirty" is the two `node_modules` symlinks the worktree needs).
  - Staging baseline (f56f01af4, the staging commit 27dacbb69 merged): `20261215T235812Z-1117907-4d44 [review10-base] … on f56f01af+dirty — FAIL, exit 1, 12677 passed, 296 failed, 542 skipped, 714/714 suites`.
  - **Compared suite by suite:** no suite fails on the branch that passes on staging. Staging fails 47 suites, the branch 45: the same 45, plus delete-concept and delete-concept-agent-through-cli on staging only (slow under load; they pass on the branch). No suite has more failed tests on the branch than on staging (operational-direction has one fewer). The shared failures are this machine's: among them a `micromark` package missing from the shared `node_modules` (list-node-links, the export suites), and suites that need tools or services the machine lacks.
- [ ] `npm run test:playwright`: not run; the browser check below stands in for it.
- [x] _Lint, typecheck, build: not configured._ (The UI was built with `vite build` into a scratch folder for the browser check; it built clean.)

## Spec adherence

| Criterion | Verdict | Evidence |
|---|---|---|
| AC1 Who sees the control | met | EP1–EP3, EL1–EL2, DS1–DS9; browser: a reader without rights gets no control, no head row and no `describe-section` request; firmware's Rover shows CH251 in CH3's place |
| AC2 The form | met, one gap (non-blocking 3) | EP4, EP16, EL4–EL7; browser: in place, no modal, URL unchanged, `h2.h4` CH15, focus on Name, "required" under name, slug row with CH17, Esc leaves it open, Cancel returns focus to CH3 |
| AC3 A value from another concept | met | EP5, EP8, EP15 (no element-valued field exists on brain-fresh, so not seen in a browser) |
| AC4 Saved, and shown at once | met | EP6–EP10, EL8–EL9, WA1–WA8, RF1–RF10, RW1–RW10; browser: canned `updated` closes the form, toast CH33 with CH34 and Close, focus back on CH3 |
| AC5 An emptied field | met | EP6, EP8, EL8 |
| AC6 Fields that need a change | met | EP11, EL9; browser: CH43 + CH44 edit form + "Save anyway", two `aria-invalid` inputs, focus on the first, "Save anyway" resent the same body with `tolerate: true` |
| AC7 Any other refusal | met | EP12–EP14, RW7; browser: `bad-name` gives CH254 under Name, no panel, focus on Name; unreached gives CH52 with "Try again" |
| AC8 Another author's word | met | EP15, EL1, DS2 |
| AC9 Looks and reach | met | EP18 and my own comparison with EditWord.dc.html's CSS (below); browser: Light and Dark, 1280 and 760 px, no target under 44 px, no sideways scroll, nothing red but the panel, rows stack under 1024 px |

## ADR adherence

- [x] Files match the implementation notes; the one helper `_refresh.js` and `firmwareEnumerated` are recorded deviations.
- [x] Layering: `afterCommit` runs in `applyWrite` only, after `attempt` resolves, so it runs once, outside the vanished-node retry, never on a refusal or a `held` (both throw out of `attempt`), and never in `writeStep` (batch). A throw is logged and apply's data answered (`src/operations/write.js:51–72`).
- [x] `update-node`, `create-element`, `add-to-concept` each declare the hook. `create-element`'s answer has no `cacheOutOfDate`, so `refreshed()` returns it unchanged; `update-node` and `add-to-concept` change only `cacheOutOfDate` and the note's cache sentence, and lose the old "until cache rebuild (to come)" sentence. `name-in-use` gains `concepts: [c]` only.
- [x] No new dependencies.

**Principle 4, read in the code.** `refreshFromGraph` (`src/lib/tapestry-derive.js:209–233`) keeps the entry untouched when any json tag is `lmdb:` (all tags checked, not only the first) or when an entry exists whose `rebuiltFrom` does not start with `derive:` (unstamped included). It never calls `store.remove`; it replaces by one `put` after the deriver has returned, so a throw anywhere before the put leaves the old entry. A failed refresh answers `failed`, and the save still answers `updated`. All as Decision 2 says. But see non-blocking finding 1: the stamp is not proof of what the entry holds.

## Concept-graph integrity
- [x] No handles written; no concept definition changed; no firmware reinstall needed.
- [x] No SBA pubkey or any 64-hex literal in the diff (searched).

## Things tests can't catch
- [x] No secrets, no debug logging, no commented-out code.
- [x] Reads for readers without rights: `WordFields` sends `describe-section` only when `canChange('owner-and-admins', role)`; the read itself is `access: 'owner-and-admins'` (DS6). No write path is reachable without rights.
- [x] Race accepted in the ADR (two saves' refreshes landing out of order).

## House rules check
- [x] Concept Graph API authority respected; no new tooling.

## Product-guide adherence
- [x] Words verbatim: CH3, CH16, CH21, CH22, CH33, CH46, CH49, CH51, CH250–CH258 and CH44oneEdit match the words file's rows character for character.
- [x] Looks against the drawing's own CSS (EditWord.dc.html, FieldProblems.dc.html), not the ADR's restatement: the head row (`:95`), the why line (`:100–101`), the edit head (`:118`), `.inp` (`:22–23`), the text area padding (`:150`), `.ew-pair` (`:30`), `.ew-line` (`:31`), the foot (`:176–177`), the narrow rule (`:40–45`) and the panel (`FieldProblems:64–67`) all match in value; the browser's computed styles agree (inputs 44 px, `0 12px`, 1 px `--muted-foreground`, 6 px radius, card ground; foot `8px 16px 16px` with a hairline; why line `0 16px 12px`). Two small differences, neither binding: the text area keeps story 4's `rows={3}` where the drawing has 2, and the failure panel's title-to-sentence gap is the shared panel's `--space-2` where the drawing has `--space-1` (story 4's rule, not this diff's).

## Deviations awaiting the owner

**(a) Fields that firmware's form of ENUMERATES fills stand read-only — pending owner. Sound.** AC2 already asks for it ("an enumerated field whose source is a set or firmware's form of one stays as the card reads it"), and the ADR's own note foresaw that `describe-concept` gives such a property `enumerates: null`. Without this the row would be a free text input whose every value but a typed `tapestry:` key `enumerated-value-allowed` refuses. The alternative, a real chooser, needs the firmware link's source concept surfaced through `describe-concept` or `describe-section` — a change beyond this story. What (a) costs: from 2026-12-16, when firmware is built by hand in the Explorer, any such field can only be set from the command line. It is untested (non-blocking finding 2).

**(b) `describe-section` resolves an `lmdb:` json tag through the store — pending owner. Sound.** BIBLE §29's pointer convention says a reader resolves `lmdb:<key>` through `tapestry-resolve`, so for such a word the pointer's target is its JSON, not a cache view of it; `update-node` reads it the same way. Never reading the store would make the read and the write disagree (a control `update-node` refuses, or none where it accepts). DS9's parity holds the two equal on a phantom `lmdb:` node. What (b) costs: the read's description has to say "the store only where update-node reads it", which it does. On the instances read 2026-12-01 no json tag is offloaded, so today it is never reached.

## Findings

### Blocking
None.

### Non-blocking
1. **`src/lib/tapestry-derive.js:225` and `src/lib/derivers/word.js:69` — a derive-stamped entry can still hold what the graph does not, and the refresh then drops it (principle 4).** The ordinary derive (`deriveByKey`: `POST /api/tapestry-key/derive/:key`, `derive-all` that firmware install and the Dashboard call, `import file`) builds on the stored entry when it has a `word` block and restamps it `derive:<Label>`. So an entry written through `POST /api/tapestry-key/:key` keeps its own content under a `derive:` stamp after one such pass, and the next `update-node`, `create-element` or `add-to-concept` replaces it from the json tag. I reproduced this stack-free with the suite's own child (`test/helpers/refreshFromGraphChild.js`): a `manual-edit` entry holding a section `notes` → refresh answers `kept` (good) → `deriveByKey` → stamp `derive:ListItem`, `notes` still there → refresh answers `refreshed`, `notes` gone. So ADR 0010 Decision 2's "So the refresh destroys nothing that exists only in the LMDB" (ADR line 168) is not true as stated, nor BIBLE §29's status "met for what the derive step writes". Why not blocking: the code is exactly the owner-approved guard; the only writer of such content is the owner-only POST route, which no page calls; the instances read on 2026-12-01 had no store entries; and the pre-existing seed-firmware refresh and publish hook already remove derive-stamped entries before deriving. Asked: an OPEN.md row (or a Loom task) for the owner — the root fix is in `deriveNode`, which should not restamp `derive:` an entry whose base was a non-derive entry (for example keep its `rebuiltFrom`, or stamp `derive:<Label>+kept`), so the refresh's guard keeps seeing it; and correct ADR 0010 line 168 and BIBLE §29's status line when that lands.
2. **`src/operations/catalog/graph/describe-section.js` (`firmwareEnumerated`) and `src/lib/explorerChange.js` `editRows`' `readOnly` — deviation (a) has no test.** No suite names `firmwareEnumerated` or `readOnly`; the test plan flagged it to the Architect as untested. Optional: a DS case over a seed with a firmware ENUMERATES link (story 119's fixture) and an EL case for `readOnly`.
3. **`ui/src/pages/explorer/EditWordFields.jsx:269` and `:319` — a required field that is a chooser, or read-only, shows no "required" caption.** AC2: "A field the JSON Schema … requires carries the caption 'required' under its name". The chooser row's `th` carries only CH255, the read-only row's nothing. EditWord draws only an optional chooser, so where the second caption goes is undrawn. Optional: CH16[1] under CH255 for a required chooser.
4. **`ui/src/pages/explorer/WordFields.jsx:290` and `:402` — CH258 does not go when "Seen from" changes.** The words file's CH258 row and design decision 49 say the line goes when the reader "changes 'Seen from'"; the story's deviation entry lists only a building save or leaving the page. The line stays true across the switch (the stored copy is still unbuilt), so it misleads no one. Optional: clear `unbuilt` in the same effect that closes the form on a switch, or record the difference in the deviation entry.
5. **`ui/src/pages/explorer/EditWordFields.jsx:173` — "Save anyway" resends the body of the refused save, not the form as it now stands.** That is ADR Decision 6 and AC6 ("sends the same change"), but a field the reader fixed after the refusal and before pressing "Save anyway" is then not sent, and the form closes. Worth a line in the guide or a later story.
6. **Design decision 49 (CH258) is still headed "For the owner's review"** in `product-team/guides/tapestry-explorer-design-guide.md:3593`, with no "Decided by the owner" line, though its words are built and tested. If the owner approved it at the gate, the guide should say so.

### Harness friction
1. The shared `node_modules` this machine's worktrees symlink lacks `micromark` (`src/lib/markdownLinks.js`), which fails `operations/graph/list-node-links` and the export suites on any branch; a machine gap, not this branch's.

## Browser check (brain-fresh, read-only)

Deployed this branch's freshly built UI and `src/` under `flock` as the Implementer did, and drove it with Playwright, owner rights stubbed in the browser, every GET proxied to the container's loopback, every non-GET answered by the script and never sent (14 recorded: update-node and story 7's delete-node dry runs). Screens in `/tmp/claude-1000/s/600391402919/scratchpad/r10browser/`.

| Check | Result |
|---|---|
| Reader without rights on an own word | no CH3, no head row, no `describe-section` request |
| Owner on firmware's Rover (dog) | no CH3; CH251 verbatim; `margin 0; padding 0 16px 12px` |
| Owner on an own word (car) | CH3 at the head's right end; 12 rows; name and description "required"; focus on Name |
| Light/Dark × 1280/760 | no target under 44 px; no sideways scroll; nothing red; rows stack at 760 |
| Esc / Cancel / Enter | Esc leaves the form; Cancel closes and focuses CH3; Enter in Name submits |
| Canned invalid-fields (2 fields) | CH43, CH44 edit form, "Save anyway"; both inputs `aria-invalid`; resent with `tolerate: true` |
| Canned updated | form closes; toast CH33, "See the change", "Close"; focus on CH3 |
| Canned bad-name | CH254 under Name; no panel; focus on Name |

Not seen in a browser: the chooser (no field on brain-fresh takes another concept's elements), another author's word with a section kept beside (CH21, CH22), a real save and its refresh (no writes allowed).

## Verdict
**PASS**

The diff matches the story, ADR 0010 and the test plan; every new and touched suite passes; the full gate's failures are the machine's (same as staging). Deviations (a) and (b) are sound and await the owner. Non-blocking finding 1 should reach the owner as a follow-up before principle 4's guard is relied on for POSTed entries.

## On PASS (same commit)
- [ ] Story `**Status:**` not flipped yet: deviations (a) and (b) await the owner, and the review is not committed (the caller commits). Flip it to `Done` in the review commit once the owner accepts both.
- [ ] Completion detection: reported in chat, not here.
