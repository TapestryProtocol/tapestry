# Build Audit: An owner-only safety switch lets firmware be changed on the owner's own instance

**Book:** `engineering-team/audits/firmware-safety-switch/book.md`
**Date:** 2026-12-22
**Branch / commit range:** The book is eight PRs into `staging`, each a plain merge commit. Each PR's diff is `git diff <merge>^1 <merge>`:

| PR | Merge | Merged (UTC) | What |
|---|---|---|---|
| TapestryProtocol/tapestry#513 | `1972ecbc5` | 2026-12-20 01:03 | The Loom spec and the four stories' breakdown |
| #514 | `060262ca2` | 2026-12-20 01:45 | Story 1's story and ADR 0001 |
| #517 | `10a739e1d` | 2026-12-20 04:35 | Story 1's code |
| #519 | `6431022b0` | 2026-12-20 06:48 | Story 2's story and ADR 0002 |
| #525 | `e02e492bb` | 2026-12-20 19:26 | Story 2's code |
| #531 | `89bbc8624` | 2026-12-20 22:20 | Story 3's story, design addition and ADR 0003 |
| #562 | `d56c556f3` | 2026-12-21 21:08 | Story 3's code |
| #564 | `9aff4d8b6` | 2026-12-22 03:17 | Story 4's story, design addition and ADR 0004 |
| #573 | `47d5e4a44` | 2026-12-22 03:30 | Story 4's code |

Across the last eight: 152 files, 24,985 lines added, 738 removed. Stories 1 to 3 reached `main` in the promotion TapestryProtocol/tapestry#569 (2026-12-22 00:37 UTC). Story 4 (#564, #573) is on `staging` only.
**Provenance:** Acceptance-frame. The frame is the "Done when" of Loom epic A12.15's spec (`docs/loom/A12.15.md`), which David confirmed by merging #513. The approved design is `docs/superpowers/specs/2026-12-19-firmware-safety-switch-design.md`.
**Confidence:** high. The frame is the owner's own, every story went through all five phases with the owner at each gate, and the code is on `staging` with every CI check green. Two parts were never seen working on a deployed instance: safety off, and story 4's cards and restore (§ 4 row 12).

> The as-built record: what firmware safety *is* now. It proposes nothing; `prd-seed.md` does that.

## 1. What shipped

- **No reinstall undoes a firmware edit without saying so first.** The older install route reads the edits before it runs and stops with a list of them (409 `firmware-edited`). It runs anyway only when asked to undo them (`undoFirmwareEdits`), or skips itself and runs seed-firmware alone when asked to keep them (`keepFirmwareEdits`). The boot install asks to keep them, so an instance with edits still starts. The Settings → Firmware page shows the stop, with no undo control. *Story 1.*
- **The owner's safety switch.** It is on by default, and also whenever `settings.json` can't be read. It is kept in `settings.json` as `firmwareSafety: { on }`, behind its own routes, `GET` and `PUT /api/firmware-safety`. Only the owner flips it, signed in as the owner or from the instance itself. The owner, admins and the instance read it. Turning it back on keeps every edit. *Story 2.*
- **With safety off, the graph operations open firmware's concepts, memberships, set links and nodes** to everyone who can write: the owner, the admins, and agents signed in as either. A change to what firmware's code looks up by name (`KERNEL`'s concepts and relationship types, and the two reference supersets) is refused `load-bearing` unless the call passes `acceptBreaking: true`. With safety on, each firmware refusal adds one line about the switch. No answer says safety is off. *Story 2.*
- **The Explorer follows the switch.** The switch is in the Explorer's account menu, for the owner to flip and for admins to see. Firmware's rows, forms and controls open and close with it, and a refusal from a firmware lock reads the switch again. With safety on, firmware's locks say why in the approved words. *Story 3.*
- **The load-bearing confirm in the Explorer.** A load-bearing delete or edit shows a card saying what stops working, and "anyway" sends it again with `acceptBreaking`. Deletes answer `loadBearing` on would-delete and deleted. An edit's refusal names each field the save changes, `fields`. *Story 4.*
- **"Restore firmware's version…"** stands on each edited firmware node's own page, for the owner, with safety on or off. It runs seed-firmware with `take: [<node>]`, plus `takeRelationships` for a membership that was taken out. A moved membership gets "Move it back to {set}" through move-element. A new owner-only read, `lifecycle firmware-edits`, lists what firmware's next install would change, for one node or the whole graph. *Story 4.*

## 2. Epics & stories rolled up

### Epic: `firmware-safety-switch`

| Story | Delivered | Status | Review |
|---|---|---|---|
| #1 reinstall-stops-for-firmware-edits (A12.15.a) | The older install's stop, its two inputs, the boot install's keep, the Settings page's stop panel | Done | `reviews/firmware-safety-switch/1-reinstall-stops-for-firmware-edits.md`: rounds 1 to 3 CHANGES_REQUESTED, round 4 PASS, two fix checks |
| #2 safety-switch-and-firmware-guards (A12.15.b) | The switch, its routes, and every graph operation's firmware guard following it, with `load-bearing` and `acceptBreaking` | Done | `reviews/firmware-safety-switch/2-safety-switch-and-firmware-guards.md`: round 1 PASS, round 2 CHANGES_REQUESTED, round 3 PASS |
| #3 explorer-switch-and-firmware-controls (A12.15.c) | The switch in the Explorer's menu, and firmware's rows and controls following it | Done | `reviews/firmware-safety-switch/3-explorer-switch-and-firmware-controls.md`: rounds 1 and 2 CHANGES_REQUESTED, rounds 3 to 13 PASS apart from round 5 (CHANGES_REQUESTED) |
| #4 load-bearing-confirm-and-restore (A12.15.d) | The load-bearing cards, "Restore firmware's version…", "Move it back", the read `lifecycle firmware-edits` | Done | `reviews/firmware-safety-switch/4-load-bearing-confirm-and-restore.md`: round 1 CHANGES_REQUESTED, round 2 PASS, then the staging smoke test |

Loom A12.15 and its four tasks are done, each "verified, weakly": no teammate other than the owner approved the PRs.

## 3. As-built inventory

Derived from the eight PRs' diffs.

- **User-facing:**
  - **Routes:** `GET` and `PUT /api/firmware-safety` (`src/api/firmware-safety/index.js`, registered in `src/api/index.js:673-674`, its access in `src/middleware/routeAccess.js`). `POST /api/firmware/install` gains `keepFirmwareEdits` and `undoFirmwareEdits`, and the answers 409 `firmware-edited`, 500 `edits-unreadable` and 200 `skipped` (`src/api/firmware/installRoute.js`). The general settings routes never write `firmwareSafety` (`src/api/settings/settingsApi.js`).
  - **Operations:** a new read, `GET /api/tapestry/lifecycle/firmware-edits` (`node?`, `first?`), owner-only. The catalog's lifecycle count goes from 10 to 11 (`docs/STACK.md`, `docs/GRAPH_OPERATIONS_CATALOG.md`). Seed-firmware gains `takeRelationships`.
  - **Graph operations that follow the switch:** delete-node, delete-set, delete-concept, update-node, update-concept, move-element, remove-from-concept, unlink-set, describe-concept, describe-section, list-element-moves and list-set-links, through `src/operations/catalog/graph/_firmwareSafety.js` and the shared helpers `_concepts.js`, `_dispositions.js`, `_memberships.js`, `_properties.js`, `_removal.js` and `_setTarget.js`. `src/operations/refusal.js` passes `loadBearing` and `fields` through, and `src/operations/openapi.js` documents them.
  - **Explorer:** the menu's switch (`FirmwareSafetyGroup.jsx`, `FirmwareSafetyContext.jsx`, `ui/src/components/BrainstormUserMenu.jsx`), the lock line (`LockLine.jsx`), the restore (`RestoreFirmware.jsx`, `useRestoreFirmware.js`, `useFirmwareEdits.js`), and 23 more of the Explorer's files: 29 in all. Two pure libraries: `src/lib/explorerSafety.js` (new) and `src/lib/explorerChange.js`, with their words in `src/lib/explorerWords.js` and the alias `@tapestry/explorerSafety` in `ui/vite.config.js`.
  - **Settings → Firmware page:** the stop's panel and its list (`ui/src/pages/settings/FirmwareExplorer.jsx`, `ui/src/api/firmware.js`).
  - **Boot:** `tools/firmware-on-boot.sh` asks the install route for `keepFirmwareEdits`.
- **Domain:**
  - **No concept definition changed, and no firmware reinstall is needed** (each ADR's Consequences).
  - **Firmware edits are read from the change entries,** crossed with seed-firmware's plan (`src/operations/catalog/lifecycle/_edits.js`, ADR 0001 and its Amendment 2's table of change kinds). `_edits.js` is a sixth file that may read the firmware folder (ADR 0001 Amendment 1).
  - **The installed-firmware graph's list no longer counts as a use** for delete-set and delete-concept while safety is off (ADR 0002 Amendments 1 and 2).
- **Data & contracts:**
  - `settings.json` gains `firmwareSafety: { on: <boolean> }`. With no key, safety is on (`source: "default"`).
  - New answer fields: `loadBearing` on load-bearing deletes, `fields` on load-bearing update-node refusals, `firmware` on every 200 answer of the three deletes (ADR 0003 Amendment 1), and the read's `{ count, nodes, relationships, first, more, wouldAdd }`.
  - No event kind changes, and nothing new is published.
  - The design: the Explorer guide's subsection "Firmware safety, and firmware's own items (A12.15)", decisions 50 to 58 and 72 to 76, words CH320 to CH358, and the drawing `FirmwareSafety.dc.html`. The two design additions went through the product team's design phase.
- **Tests:** 11 new files, from `test/operations/firmware-install-stops-for-edits.test.js` to `test/tapestry-explorer-restore-firmware.test.js`, and re-aimed cases across about 30 more (41 test files in all). About 24 suites matched a lock's words exactly; ADR 0002 re-aimed them to the added line.

## 4. Deviations from intent

| # | Specified (anchor) | Built | Type | Rationale (source) | Product impact | Carry-forward |
|---|---|---|---|---|---|---|
| 1 | Frame 1: with safety on, everything behaves "exactly as … today, except that a firmware refusal adds one line about the switch" | That, plus: firmware's locks in the Explorer say why in seven reworded sentences; CH339 replaces CH54 on a lock refusal; a firmware delete's answer says "the next firmware install puts it back", on a real delete only | intentional-change | The design addition for story 3 (decisions 50 to 58), approved at its gate; story 2's Deviations | With safety on, an Explorer reader sees new words at firmware's locks, not new behaviour | — |
| 2 | Frame 2: with safety off, firmware's concepts, memberships, set links and nodes can be changed | Opened, with these still guarded: `KERNEL` changes (confirm or `acceptBreaking`), `firmware-prunes` until A10.53, graph-rule items, other authors' memberships and links, protected concepts, and `made-elsewhere`, `reserved-key`, `firmware-slug`, `firmware-unlisted`. create-concept's note on a firmware concept still says its properties are refused | interpretation | The epic's guardrails; story 2's Deviations (the note: an answer may not mention safety, L9d) | An owner with safety off still meets these refusals. The outdated note misleads an agent | Row `2026-12-20-create-concept-firmware-note-outdated` |
| 3 | Stories 2 and 3 as one rollout | Between #525 and #562 (2026-12-20 19:26 to 2026-12-21 21:08 UTC), on `staging` only, safety off would have opened firmware rows in the Explorer with no lock words | constraint-discovered | ADR 0002 Consequences, "The Explorer opens partly before story 3": three reads turn straight into controls | None seen: safety was never turned off on `staging`, and `main` got stories 1 to 3 together in #569 | — |
| 4 | Frame 4: a change to what `KERNEL` names "needs a confirm in the Explorer, or an acceptance input from an agent" | Agents: `acceptBreaking`. Explorer: cards on load-bearing deletes and edits. A slug change is load-bearing for agents, but the Explorer's rename never changes a slug. A delete is accepted only for a `loadBearing` case the card words | interpretation | Story 4's Out of scope and Deviations (review round 1, finding 4) | A case the words don't cover meets the refusal (CH54 with its code) instead of a card | The load-bearing list should agree with A10.87's (ADR 0002, ADR 0004) |
| 5 | Frame 4: the load-bearing items are locked | A kernel concept's header that the installed-firmware list doesn't name is deletable, with safety on or off. The installed-firmware graph has no lock, and deleting it makes every graph write refuse `firmware-unlisted` | constraint-discovered | ADR 0002 Consequences: both gaps predate this book; AC-1 forbids a new refusal with safety on | An owner, admin or agent can break their instance's writes in one delete | Rows `2026-12-20-unlisted-kernel-header-deletable`, `2026-12-20-installed-firmware-graph-unlocked` |
| 6 | Frame 5: "No reinstall undoes a firmware edit without saying so first" | True for edits the graph operations record. Not seen: an edit made while the older install runs, and edits through routes outside the graph operations (the older pages' write routes, Cypher by hand), which leave no change entry | constraint-discovered | ADR 0001 Consequences | An owner who edits firmware through an older page can still lose it to the older install | — |
| 7 | Frame 5: seed-firmware keeps the edits | It does. While edits are present, firmware parts new in a version come in unsigned until A10.53 adds signing, so the older strfry pages won't show a new firmware concept until export nostr sends its letter | constraint-discovered | ADR 0001 Consequences | A new firmware concept is missing from the older pages on an instance with edits | A10.53 retires the older install, its stop and both inputs |
| 8 | Out of scope: publishing the owner's firmware edits | Export nostr can send an opened firmware edit | constraint-discovered | ADR 0002 Amendment 2 | Latent: it needs safety off and an export | Row `2026-12-20-export-sends-opened-firmware-edits` |
| 9 | Frame 6: "The owner can restore firmware's version of a node they edited" | Each node's own page, one node at a time, owner only. A taken-out membership comes back with its node; a moved one gets "Move it back to {set}". Not built: a deleted item's return (the next install does it), a whole renamed concept in one restore, a restore for admins. A claim (a `b` tag) can't be named in `takeRelationships`; it comes back with its node's tags. A restore leaves a rename's sections kept beside | interpretation | Story 4's open questions 1 and 3 (owner, as recommended); ADR 0004 § 5c; story 4's Deviations; review round 1, finding 12 (the owner's decision) | Undoing a concept's rename takes a restore on each node it changed, and the sections kept beside stay renamed | Row `2026-12-22-restore-leaves-rename-beside` |
| 10 | Frame 6 | A restore is a seed-firmware run: it takes the lifecycle lock (deploy-safety reports it as an install) and is refused `busy` while another lifecycle run holds the lock | constraint-discovered | ADR 0004 Consequences | A restore during an install or import waits for it | — |
| 11 | Story 3: CH4, "Add a field to {concept}", follows the switch | Not built: CH4 belongs to story `tapestry-explorer-change` #17, approved and not built. AC-4 has a narrow limit when the switch's read fails while safety is off | deferred | ADR 0003, deviations (a) and (b), ratified at the Architecture gate | None until story 17 ships | Story 17's ADR takes `locked` for CH4 and CH276 |
| 12 | Frames 2 and 6, as seen working | Safety was never turned off on a deployed instance. Story 4's cards and restore were never seen live, and AC-12's Light, Dark, narrow and focus-outline looks were never checked in a browser. Story 3's AC-13 looks were checked in a browser harness | deferred | Story 4's review, quality gates ("They wait for the staging smoke test") and its staging smoke test, which couldn't show the cards with safety on | The behaviour is tested in suites only | Check by eye, § 6 |
| 13 | — (found in passing) | "Save anyway" (story `tapestry-explorer-change` #20) resends the body it last sent, not what the form holds; "Move it back"'s label doesn't hold the word's name | constraint-discovered | Story 4's Deviations; review round 1, finding 17 | A reader who edits after "Save anyway" shows can save the older text | Rows `2026-12-22-save-anyway-sends-the-older-body`, `2026-12-22-move-back-label-not-in-name` |

**Undocumented work:** none. Every file in the eight diffs traces to a story, an ADR decision or amendment, a design addition or a review round. These are bookkeeping that follow from them: `docs/STACK.md` and the catalog's counts, `test/registry.js`, the test plans and the ledger rows.

## 5. Quality state at close

- **Test gate at close:** `npm test` was not run. On this Mac it writes to the live agent-memory instance (ledger row `2026-11-14-harness-points-tests-at-agent-memory`). In its place:
  - **The full gate is CI's.** All seven checks passed on every build PR: #517, #525, #562 and #573 (run 50961992030 on `4107f05e9`, whose tree is `47d5e4a44`'s).
  - **Story 4's merged tree, locally,** through the safe wrapper with curl and docker stubbed and every endpoint dead: `20261222T025943Z-77200-b782` PASS, 7,568 passed, 0 failed, 96 skipped across 438 suites, both MCP suites included.
  - **The close's own tree:** the close gate below.
- **Close gate (step 10):** `20261222T035131Z-86384-06cd [firmware-safety-switch-book-close] started 2026-12-22T03:51:31.409Z on 9cfb4944+dirty — PASS, exit 0, 432 passed, 0 failed, 0 skipped, 16/16 suites`.
  - It ran over the close's tree, after the book's flip and the epic's Done.
  - **It was a scoped gate, not the full one:** the suites that read the ledger, the audits and the epics (harness-lint, harness-stats, ledger-row-ids, rollup-scanners, session-start), and the book's eleven new suites.
  - It ran through the safe wrapper, with curl and docker stubbed, every endpoint dead and HOME an empty folder. No stub was hit.
  - A first try named the suites with a `test/` prefix the driver adds itself, so none loaded: `20261222T035123Z-86227-651d`, FAIL, 16 suites failed to load. It tested nothing.
  - `bash scripts/harness-lint.sh` was clean (0 violations).
- **Deploys:** each build PR's "Deploy to Staging" run succeeded. Story 4's, run 50963635101, took 1 min 39 s. Its smoke test is in story 4's review: tiers 1 to 3 and 5 clean, apart from `get-user-data`'s known 504; the new read answers in about 0.43 to 0.52 s warm as the owner, with no edits on `staging`; the pages draw with no console errors. Safety stayed on.
- **Production:** stories 1 to 3 since #569. Story 4 waits for the owner's promotion.
- **Epic close-out (step 9), done in part.** `firmware-safety-switch` is flipped Done, as lint L2 requires of a Closed book. **Its folders stay outside `done/`**: 11 open ledger rows, `docs/loom/A12.15.md` and the headers of 25 suites point into them. Disposition: § 7 F7.
- **Known open issues:** none blocking. Every review's last round passed with no open finding. The ledger rows in § 4 and § 6 are open.
- **Debt the ADRs logged:**
  - Every reinstall scans the `GraphChange` label once; an index on `keys` (P-181) would make it cheaper (ADR 0001).
  - The older install's stop, both its inputs and the boot script's input go with the older path at A10.53 (ADR 0001).
  - The load-bearing table should agree with A10.87's list (ADRs 0002 and 0004).
  - Caching the edits read, if a node's page shows its cost (ADR 0004). On `staging`, with no edits, the read took about half a second.

## 6. Carry-forward register

- [ ] Check story 4's cards and restore by eye, with AC-12's Light, Dark, narrow and focus-outline looks: on a scratch stack, or on `staging` with safety off at the owner's word (§ 4 #12).
- [ ] Turn safety off on a deployed instance and run the owner's first use through: move one of relationship type's elements between its sets, then restore it (§ 4 #12; the epic's "Why it matters").
- [x] Promote story 4 (#564, #573) to `main`, at the owner's word. *Done 2026-12-22 04:34 UTC, in the promotion TapestryProtocol/tapestry#578 (`cdadc9980`). Ticked at the close of `concept-sets-workspace`.*
- [ ] The load-bearing list and A10.87's list of what the code requires of firmware agree (§ 4 #4; ADRs 0002, 0004).
- [ ] A10.53 retires the older install with its stop and inputs, and signs what seed-firmware writes (§ 4 #7; ADR 0001).
- [ ] The two pre-existing gaps: rows `2026-12-20-unlisted-kernel-header-deletable` and `2026-12-20-installed-firmware-graph-unlocked` (§ 4 #5).
- [ ] Export sending opened edits: row `2026-12-20-export-sends-opened-firmware-edits` (§ 4 #8).
- [ ] create-concept's outdated note: row `2026-12-20-create-concept-firmware-note-outdated` (§ 4 #2).
- [ ] A restore and a rename's sections kept beside: row `2026-12-22-restore-leaves-rename-beside`, the owner's call (§ 4 #9).
- [ ] "Move it back"'s label: row `2026-12-22-move-back-label-not-in-name`, for the product team (§ 4 #13).
- [ ] "Save anyway" sends the older body: row `2026-12-22-save-anyway-sends-the-older-body` (§ 4 #13).
- [ ] Story 3's four review-round-13 rows: `2026-12-21-delete-press-rule-uncased-parts`, `2026-12-21-sets-late-already-gone-toast`, `2026-12-21-sets-stand-in-toast-reason`, `2026-12-21-toast-clear-sentences-name-call`.
- [ ] The refused-upload drain suite's leftover stub: row `2026-12-22-drain-suite-leaves-reader-stubbed`.
- [ ] CH4 and CH276 follow `locked` when story `tapestry-explorer-change` #17 is built (§ 4 #11; ADR 0003).
- [ ] Edits made through the older pages or by hand aren't counted (§ 4 #6; ADR 0001).
- [ ] Not picked, for the product team: a record of who flipped the switch and when (the design's approach 2), and restoring a whole renamed concept in one go (story 4's open question 1).

## 7. Process findings (harness)

`scripts/harness-stats.sh` at retro time:
- This book had 76 phase commits.
- Its four review files had 22 rounds in all: 4, 3, 13 and 2. Eight were CHANGES_REQUESTED, and every story's last round passed.
- Every story ran story to review on the day it started (0 days).
- Across the harness: 521 reviews decided, a 1% final kick-back rate, a re-review churn of 4 stories; 106 books closed.

Story 3's 13 rounds sit well above the seven of the book before it (`tapestry-explorer-concept-headers-only`).

| # | Finding | Source | Terminal state |
|---|---|---|---|
| F1 | After a PASS, nothing bounds further fix rounds. Story 3 first passed at round 3, then ran ten more rounds. Each found new small findings, fixed before the PR on "Fix findings first"; round 5 asked for changes, for two regressions a fix round made. The owner then said to open the PR after round 13. The book before this one ran seven rounds | Story 3's review, rounds 3 to 13; the owner's "Yes, open its PR after round 13" | New OPEN.md row `2026-12-22-pass-rounds-have-no-stop` (meta). Ports to Direction mode: no; its stopping rule ends at a PASS |
| F2 | The page suites' stand-ins and render harness can't see a control remount or focus sent to a control that's gone (story 3, probe E; story 4, RF2b pins the structure instead), and a stand-in's `recheck` that never moves the switch let story 3's finding 15 past every case | Story 3's review, round 1 and round 2 friction; story 4's review, round 2 friction | Recurrence note on OPEN.md row `2026-11-29-stateless-stand-ins-miss-ui-races` (meta), added at this close |
| F3 | A scoped gate whose hand-built suite list came out empty (an unquoted zsh glob) read `Overall: PASS — 0 passed … across 0 suites`. The gate runner prints PASS for an empty list | Story 4's review, round 2 friction | Recurrence note on OPEN.md row `2026-11-21-scoped-gate-lists-built-by-hand` (meta), added at this close |
| F4 | Story 4's looks (AC-12) were left to the staging smoke test, which can't show the cards with safety on. The book closes with them unseen in a browser | Story 4's review, quality gates; its smoke test | Recurrence note on OPEN.md row `2026-12-21-ui-close-unseen-in-browser` (meta), added at this close |
| F5 | This Mac's local gate: `failure-answers-walk` and `describe-node` fail while `~/.tapestry/lmdb` exists; the MCP suites need `clients/mcp/node_modules` in a worktree; review copies have no `.git`, so the session that copies a round in commits it; suites print summaries in different shapes | Stories 1, 3 and 4's reviews, friction | Declined as a harness change: the safe wrapper and these copies are local tools outside the repo, under the open row `2026-11-14-harness-points-tests-at-agent-memory`. This Mac's memory notes take the MCP fact at the close-out |
| F6 | Review round 1 and the Implementer's deviation shared a wrong premise (that a claim ref is accepted). The tests-first fix showed it is refused | Story 4's review, round 1, finding 10; its fix round | Declined: the harness worked. Tests first caught it, and the deviation was corrected before the owner ratified it |
| F7 | The epic's folders can't move to `done/` without leaving open ledger rows, the Loom spec and suite headers pointing at nothing, so step 9 is done in part again | This close, § 5 | Recurrence note on OPEN.md row `2026-09-20-epic-retirement-breaks-suite-paths` (meta), added at this close |
| F8 | ADR 0001's notes told the Implementer to rebuild a stale bundle folder, `public/kg/assets` | Story 1's review, friction 1 | Declined: it came from the Architect's own assumption, not an orientation doc, as the reviewer recorded |
| F9 | A review section that ends at a CHANGES_REQUESTED verdict must have no "On PASS" heading after it | Story 2's review, rounds 1 and 2; story 3's, round 2 | Declined as a new row: already open as OPEN.md row 28 (meta), no new fact |
| F10 | The ADR PR #564 waited on two CI flakes, L2 and then CF18 twice. OPERATIONS § 15's no-rerun rule held, and the owner said "Merge 564 anyway" | #564's runs | Declined as a harness finding: each flake has its own fix, not yet on `staging`, and the rule worked as written |
