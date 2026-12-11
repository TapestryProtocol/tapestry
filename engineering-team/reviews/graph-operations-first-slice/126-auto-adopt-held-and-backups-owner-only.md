# Review: Story 126, the automatic adopt runs as a held caller, and a backup's upload and download are owner-only

**Reviewer:** a Claude agent acting as Reviewer. It wrote none of the diff.
**Date:** 2026-12-11

## Round 1

**Diff:** `git diff origin/staging...492aa230d` (the design commit `1fd72310d`, the tests `0909cbac7`, the build `492aa230d`).
**Verdict:** CHANGES_REQUESTED, nothing blocking.

### Quality gates

- [x] The reviewer read ADR 0126 (Decisions 1 and 2, the owner's ruling on Q1, Amendment 1), story 126 and its test plan, ADR 0124 Amendment 1, `protected.js`, `write.js`'s `writeStep`, `graph adopt` and `_adopt.js`'s `adoptOne`, `import/_letters.js`'s `record` and `guardOf`, `changes.js`'s `byOf`, `http.js`'s `callerOf` and `gate`, `cli.js`'s `LOCAL`, `index.js`'s `callOperation`, the program's `defaultDeps()` and both call sites of `deps.adopt`, and the whole diff.
- [x] The held flag was traced from the program's caller through `callOperation` (`{ ...context }`), `adopt.run`, `applyWrite` and its one retry (same context), `writeStep` (`isGuarded`), and every `apply` `adoptOne` calls (`create-element`, `add-to-concept` with tolerate, `create-element` for the external source, `add-relationship` for SOURCED_FROM), each given `ctx` whole. Nothing rebuilds the program's caller from its role. `runAfterAnswer` gets only the after-work, and graph adopt registers none. The change entry goes through `byOf`, which records `role` and `pubkey` only, so the flag never reaches an entry (AH5 checks it), and the answer carries no caller.
- [x] Nothing else is newly held. The internal command passes `LOCAL` (`cli.js:36`, frozen, no flag); HTTP builds its caller from the session (`http.js` `callerOf`), never from the body; the auto-adopt switch records `{ role, pubkey }` only (`store.js:63`); migrate's job rebuilds `{ role, pubkey }` from its run record. No outside caller can set `held`. A forged `held: false` changes nothing, since `isGuarded` reads only `held === true` and then the role.
- [x] Backups: `download-backup` and `upload-backup` are `owner-only`; the route table takes access from the declarations (`routeTable.routeAccessEntries`), so the central check answers an admin 403 before the operation runs; the list route hides them; the external CLI reads the list, so it hides them too. No static mount serves the lifecycle store (`bin/control-panel.js` mounts `dist`, `public` and `generated`). `GET /api/backups/download` reads the same folder but sends only a top-level `.zip`, so it can't reach `<id>/identity/*`. It does send the customer backups' zips to admins today (finding 6).
- [x] Suites on the branch: the new `auto-adopt-held` 10 passed; `adopt` 69; `protected-outside-write-path` 27; `upload-backup` 12; `download-backup` 8; `help-matches-answers` 24; `auto-adopt-engine` 45; `auto-adopt-wrapper` 13; lifecycle `auto-adopt` 13 and `auto-adopt-results` 14; `owner-assistant-backup` 13. All passed.
- [x] 27 mutations of the production code and docs, one at a time, each reverted with `git checkout -- <file>`: 23 killed, 4 survived (one equivalent). Table below. The worktree is clean afterwards.
- [x] A scratch probe outside the worktree (finding 1).
- [x] No person's name or task id in the diff or the commit messages; each commit ends with the `Co-Authored-By` line. Nothing under `src/operations/rules/`, `src/firmware/`, `firmware/`, `docs/GRAPH_RULES.md` or `src/operations/catalog/lifecycle/_seed.js` changed.
- [ ] The full gate was not run by the reviewer, and nothing ran against a live instance.

### Findings

1. **should-fix.** `src/operations/catalog/graph/_adopt.js:239`: graph adopt's item path records the author's event with `L.record(tx, event, { own, caller })`, with no `guarded`. `record`'s own guard (`_letters.js` `guardOf`, ADR 0124 Decision 2) reads `ctx.guarded`, so it is off for every caller graph adopt passes, the program's held caller and an admin alike. The write path's judge in `writeStep` sees only `adoptOne`'s own changes, never what the recording touched: a new AUTHORS from the author's person node, the referencers a merged placeholder moves, a claim's `from`.
   - **The probe.** Graph adopt's seed; the owner makes `protected`, marks beagle, and puts the seed author's person node (made by a local adopt of Mini Rex) into beagle. An admin's `import nostr` of Angora (by the same author, watched into pet) answers `protected`. The program's `adopt` of the same item answers `adopted`, path `item`, and an admin's `graph adopt` does too. Each writes a new AUTHORS from a node the owner protects, which ADR 0124's ruling counts as a change to it.
   - **Scope.** It was there before this diff for an admin's graph adopt. The program now gets the same hole, since it is held "as an admin's graph adopt is" (Decision 1). So the story's ACs hold, but Decision 1's aim, that the automatic adopt is no way around the guard, holds only for the watched concept and the item's own node.
   - **Fix.** Pass `guarded: PC.isGuarded(ctx.caller)` (and no ruling, since adopt takes none) to `L.record` at `_adopt.js:239`, so a held recording throws `protected-concept` inside the item's transaction, and add the probe as a test, for the program and for an admin. The refusal's words would then say `import nostr would change …` and "the same import", which `heldDetail` trims the same way. Or file it as a follow-up row naming both callers.
2. **should-fix.** ADR 0126 doesn't say it replaces the owner's ruling of 2026-11-08 that let admins download a backup. That ruling is ADR `graph-operations-foundation/0002` Decision 12 ("admins may download the assistant's secret key and restore the key and the admin list"), recorded as an amendment to ADR `security-auth-exposure/0005`. OPERATIONS.md (`:1225`) now says 0126 replaces it, which is true, but the ADR's header names 0002 only under "Builds on". 0002's header has no "Amended by" line for 0124 (restore) or 0126 (download, upload), and 0005's header still says admins may download the key. **Fix:** add "Amends: ADR graph-operations-foundation/0002 Decision 12 (the owner's ruling of 2026-11-08) for `download-backup` and `upload-backup`" to 0126's header and a sentence in Decision 2. Add a pointer line under 0002's header (naming 0124 for restore and 0126 for the two), and correct 0005's header line, as 0002 Decision 12 did for 0005.
3. **should-fix.** `src/operations/catalog/graph/adopt.js:241`: the admin's words in `heldDetail` have no test. M11 replaced them with a different sentence and every suite passed; AD69 checks only the outcome and reason. AH2's `!/ruling/` check catches drift in `heldWords` for the program's words only. If `heldWords`' ask stops starting " Stop, " or its "and it cites no ruling." changes, an admin's detail again asks for a ruling that graph adopt can't take, and no test fails. **Fix:** in AD69, assert the admin's detail names `graph adopt takes no ruling` and `the command inside the instance`, and has no `ruling set to` or `send the same`. Better, have `heldWords` return its parts (what, why, ask) so adopt needn't trim words with a regex.
4. **should-fix.** `docs/GRAPH_OPERATIONS_CATALOG.md:222` still says "Who may call: the owner and admins, as every lifecycle operation built so far is declared." Five lifecycle operations are owner-only now (line 56 of the same file says so). The `seed-firmware` row (`:231`) still says "for the owner and admins". It was stale since 0124; this diff edits the section and should fix it.
5. **nit.** `OPERATIONS.md:1225` (a line this diff rewrote) says an admin gets "403 `not-allowed`". Over HTTP the central check answers 403 with no `code` (ADR 0124 Amendment 1, item 1; `auth.js` `refuse`). The CLI's skill says it correctly.
6. **nit.** ADR 0126 Consequences (`:57`) and OPERATIONS.md say the instance's keys leave it only through the owner. That holds for the lifecycle store. `GET /api/backups/download` still gives admins the customer backups' zips, which with `includeSecureKeys` carry customers' relay `nsec`s from secure storage (`customerManager.js` ~855–887). Story 125's branch makes that route owner-only. Name the dependency, or qualify the sentence until 125 merges.
7. **nit.** ADR 0126 Consequences (`:57`): "An admin can't put a backup in the store". An admin's `lifecycle backup` puts one there, as Decision 2 says. Say "upload one into the store or download one".
8. **nit.** M14: dropping the held detail's closing "Nothing changed." survives. M25: removing both backups from SKILL.md's new owner-only section survives, because AH12's pattern also matches the list at `SKILL.md:251`. Check each place separately if both should hold.

### Mutations

| # | Mutation | Where | Result |
|---|---|---|---|
| M1 | Drop the held clause in `isGuarded` | `protected.js` | killed (AH1, AH2, AH3, AH4) |
| M2 | `held === true` becomes a truthy check (accepts `"true"`, 1) | `protected.js` | survived, equivalent: only the program sets the flag, to `true` |
| M3 | Any `held` value holds (held: false too) | `protected.js` | killed (AH13) |
| M4 | Honour `held` only for a caller that isn't local | `protected.js` | killed (AH1, AH2) |
| M5 | Drop `held` from the program's caller | `auto-adopt/index.js` | killed (AH1, AH2) |
| M6 | The program's `held` as the string `'true'` | `auto-adopt/index.js` | killed (AH1, AH2) |
| M7 | The program's caller role `admin` | `auto-adopt/index.js` | killed (AH1, AH5) |
| M8 | The trim's regex no longer matches " Stop, " (wording drift) | `adopt.js` | killed (AH2) |
| M9 | Drop the second trim ("and it cites no ruling.") | `adopt.js` | killed (AH2) |
| M10 | Flip which words the program and an admin get | `adopt.js` | killed (AH2) |
| M11 | Change the admin's words | `adopt.js` | **survived** (finding 3) |
| M12 | No `heldDetail`: the guard's words as before | `adopt.js` | killed (AH2) |
| M13 | `heldDetail` never sees the caller | `adopt.js` | killed (AH2) |
| M14 | Drop the detail's closing "Nothing changed." | `adopt.js` | **survived** (finding 8) |
| M15 | The code constant `'protected'` for `'protected-concept'` | `adopt.js` | killed (AH2) |
| M16 | `download-backup` back to `owner-and-admins` | `download-backup.js` | killed (AH11, D1, D6, D8) |
| M17 | `upload-backup` back to `owner-and-admins` | `upload-backup.js` | killed (AH11, U1, U11) |
| M18 | Drop `download-backup`'s owner-only sentence | `download-backup.js` | killed (AH12) |
| M19 | Drop `upload-backup`'s owner-only sentence | `upload-backup.js` | killed (AH12) |
| M20 | Drop `lifecycle auto-adopt`'s sentence | `auto-adopt.js` | killed (AH12) |
| M21 | Drop `lifecycle auto-adopt-results`' sentence | `auto-adopt-results.js` | killed (AH12) |
| M22 | Drop graph adopt's description sentence | `adopt.js` | killed (AH12) |
| M23 | The program's item words lose the automatic-adopt clause | `adopt.js` | killed (AH2) |
| M24 | README drops `upload-backup` from the owner-only line | `clients/cli/README.md` | killed (AH12) |
| M25 | SKILL's owner-only section drops both backups | `clients/cli/skill/SKILL.md` | **survived** (finding 8) |
| M26 | `held` on the context, not the caller | `auto-adopt/index.js` | killed (AH1, AH2) |
| M27 | A held item throws and stops the sweep | `adopt.js` | killed (AH2, AH3) |

Score: 23 of 27 killed; of the 4 survivors, M2 is equivalent, M11 is finding 3, M14 and M25 are finding 8.
