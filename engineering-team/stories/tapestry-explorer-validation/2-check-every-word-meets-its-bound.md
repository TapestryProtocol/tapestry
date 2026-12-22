# Story 2: "Check every word" meets its 4 s bound on the owner's instance

**Status:** Done
**Created:** 2026-12-21
**Type:** Bug

**Epic:** `tapestry-explorer-validation` (#2), `engineering-team/epics/tapestry-explorer-validation.md`
**Loom:** none. A bug, kept in the repo's own tracker. Branch `fix/check-every-word-speed`.
**Source:** ledger row `2026-12-22-check-every-word-slow-owner-instance`, opened by story 1's last check (TapestryProtocol/tapestry#572). The owner said "Start the story" on 2026-12-21, after the diagnosis below.

## Background

Story 1 gave the Nodes tab a button, "Check every word", and ADR `tapestry-explorer-validation/0001` Decision 8 bounds it: every mark of the owner's 3,036 words within 4 s. On david.tapestry.ninja, with 3,040 words, it took 9,509 ms on the first press and 9,082 ms on the second. The marks are right, and the page shows its progress and stays usable meanwhile.

**The cause, found on 2026-12-21** (Planning evidence): the server works each JSON Schema out again and again while it checks the words, and it does so on its one JavaScript thread, so requests wait for each other.
- **It forgets schemas it still needs.** It keeps the last 32 it prepared for checking. The owner's words use 67, so one full check prepares schemas about 300 times.
- **It reads a schema's whole text again for every check of every word.** The concept word's is 34 KB, and nearly every word is checked against it.

Story 1's local measure could not show the first, because its test graph held only 21 concepts.

Affected: the owner and admins of any instance whose words use more than 32 JSON Schemas, and to a lesser degree everyone who opens the Nodes tab, a concept's Elements table or a word's page, since all three check words the same way.

## User-facing description

As an instance's owner or one of its admins, I want "Check every word" to finish within a few seconds on an instance the size of the owner's, so that I can find what is broken in the graph without waiting on it.

## Acceptance criteria

- [ ] **Each JSON Schema is worked out once.** Given words that between them use more JSON Schemas than the owner's 67, when every word is checked, 100 at a time, then the server reads and prepares each JSON Schema once, however many words it checks. When every word is checked again and no JSON Schema has changed, it prepares none.
- [ ] **The marks do not change.** Given the same graph and the same Tapestry JSON, then every word's answer is the same as before this story, field for field: its row, its checks, their order, their outcomes, causes, problems and findings. That holds for a word that passes, one that fails, one with no Tapestry JSON, one whose Tapestry JSON can't be read, and one whose JSON Schema can't be used. It holds on the Nodes tab, in a concept's Elements table and on a word's own page alike.
- [ ] **A changed JSON Schema counts at once.** Given a JSON Schema changed after a check, when its words are checked again, then their marks follow the changed JSON Schema. What the server keeps is about JSON Schemas only, never a word or a mark (D57), and it has a limit.
- [ ] **It meets the bound on the owner's instance.** Given david.tapestry.ninja running this story's code, when "Check every word" is pressed twice in one visit, then every mark arrives within 4 s each time, and the counts add up to its words. If either press misses, the figures go to the owner, who decides what follows; this story does not change the bound. Read after a nightly update, on the owner's yes. *(Read on 2026-12-22: the first press missed and the second held. The owner left the first press after a restart out of the bound: "On the owner's instance" below.)*

## Concepts touched

The story reads this firmware concept and writes none. The handle takes the instance's assistant key, which code resolves at runtime and never hardcodes (house rule).

- `39998:<SBA>:json-schema`: JSON Schema. Each word is checked against the JSON Schema nodes of its concepts.

## Out of scope

- **`list-words` counting its total on every page.** The 16 pages take about 2.2 s one after another on the owner's instance. It is the next lever if criterion 4 misses, and a story of its own, since it changes what that read answers.
- The placement graph's two statements, which the ledger row suspected. They cost almost nothing there (Planning evidence).
- How many requests the page sends at once, the size of a batch, and everything the page shows.
- Keeping any mark or verdict between visits (D57, D59).
- A bound for graphs larger than the owner's, and the size of the owner's server.

## Open questions

1. **Path.** Under Standard a bug may skip Architecture when the fix is obvious. This draft keeps it, as an amendment to ADR `tapestry-explorer-validation/0001`: how much the server keeps is a decision ADR `tapestry-explorer-read/0007` made, and three reads share it. So: Architecture, Test Design, Implementation, Review.
2. **Book.** This epic's book, `tapestry-explorer-nodes-validation`, closed on 2026-12-20. As with `tapestry-explorer-read` stories 9 to 11, this story is listed in the epic and opens no book of its own.
3. **Whether this alone reaches 4 s is not proved.** The Product Owner's estimate is 3 to 4 s, because the Neo4j reads and `list-words`' pages remain. Criterion 4 settles it on the instance.

## Planning evidence

**On this Mac, 2026-12-21, no stack touched.** The server's own check code, given made-up graph rows, the owner's real word-to-concept lists and stand-in JSON Schemas (word's at its real size). JavaScript time for all 3,036 words, later checks, with the first check in brackets:

| | every word passes word's JSON Schema | every word fails it |
|---|---|---|
| Today | 1,224–1,250 ms (1,404) | 1,775–1,912 ms (2,166) |
| Remembering every JSON Schema, still reading each text again | 692–710 ms (914) | 1,216–1,288 ms (1,610) |
| Both causes removed, in a trial held in memory | 66–69 ms (280) | 570–649 ms (944) |

The answers were identical in all three. The owner's words are nearer the first column: on 2026-12-19, 93 of 2,933 failed word's.

**On david.tapestry.ninja, 2026-12-22 02:49 UTC, on the owner's yes,** one probe of 239 reads as Zeus:
- `check-nodes` with 100 keys, alone, asked a second time: a median of 424 ms (253–567). Four at once: 880–955 ms each.
- A light request that takes 39 ms waited up to 136, 172 and 198 ms while a `check-nodes` ran, and 1,084 ms once.
- `list-words` alone: a median of 137 ms.
- The placement graph's two statements: 43–51 ms, against 44 ms for an empty query sent the same way.
- `check-nodes`' other four statements took 137–168 ms each, by a route that also plans each statement first. What they cost inside `check-nodes` is not known.

The records and scripts are in the main checkout's `tmp/explorer-nodes-validation/speed/`.

## Implementation evidence

**The measure before Review (ADR `tapestry-explorer-validation/0001` Decision 10), 2026-12-21, on this Mac, no stack touched.** `check-nodes`' JavaScript for all 3,036 words, 100 a call, four full checks, on staging's code (`9aff4d8b6`) and on this branch's, side by side. The word-to-concept lists are the owner's; the rows and the JSON Schemas are stand-ins, word's at its real size. Reads and compiles are counted from outside the code. The script is the main checkout's `tmp/explorer-nodes-validation/speed/measure.js`.

| | Staging's code | This story's |
|---|---|---|
| Every word passes word's JSON Schema: first check | 1,450 ms, 323 compiles, 6,713 reads | 305 ms, 67 compiles, 67 reads |
| Later checks | 1,251 to 1,283 ms, 299 compiles, 6,713 reads | 82 to 97 ms, none, none |
| Every word fails it: first check | 2,124 ms, 343 compiles, 9,646 reads | 930 ms, 68 compiles, 3,000 reads |
| Later checks | 1,837 to 1,917 ms, 319 compiles, 9,646 reads | 574 to 627 ms, none, 2,933 reads |

- **Every answer is the same:** in each row pair, all four checks of both builds give one hash.
- **What still reads and compiles when every word fails** is the older-schema test, which the ADR leaves as it is: one read of firmware's `word` schema for each failing word (2,933), and its one compile. On the owner's instance 93 words of 2,933 failed word's JSON Schema on 2026-12-19. It runs only for those that fail on their word types, and none of the 93 did.
- **The suites, 2026-12-21,** each through the safe wrapper with an empty HOME: the four tests that failed pass, and so do all 14 of `check-nodes`' and all 19 of `check-elements`'. 354 suites ran: every one under `test/operations/`, and every other that names what changed. 353 pass. The other, `cli-files-agent-through-cli`, failed its CF18 (a file that grows while it is sent) with ten suites running at once, and passes alone on this code and on the code before it. The full `npm test` runs in CI, never on this Mac.
- **Criterion 4 was open at Review.** These are the server's JavaScript alone, not the time on the owner's instance, which came after the merge (below).

## After the merge

**On staging (2026-12-22, UTC).** The owner said "Merge once green", and TapestryProtocol/tapestry#577 merged as `955e0061a` once its CI had passed. The safe-to-merge check said safe.
- **The deploy:** run 50985778332 succeeded, 05:58:24 to 06:00:01.
- **The smoke test passed.** The pages and public APIs answered 200, apart from `get-user-data`'s known 504, and search found hits. The same 293 operation paths are served.
- **"Check every word",** 537 words, on two presses: "Passes 344", "Fails 193", "Could not be checked 0", as on 2026-12-20. Every mark arrived in 2,473 ms on the first press after the deploy and 662 ms on the next, against 1,361 and 708 ms before the fix. Why the first was slower isn't known: its first `list-words` page, which the fix doesn't touch, took 784 ms against 343 ms. Staging's 537 words are too few to show the gain.

**On the owner's instance, david.tapestry.ninja (2026-12-22, 08:07 to 08:09 UTC).** On the owner's yes to two presses, in a Chrome session signed in there, about three minutes after its nightly restart. The page it served was built from staging's `3a3e6c303`, which holds the merge. Every request was a read, and there were no console errors.

| | Bound | Before the fix | First press | Second press |
|---|---|---|---|---|
| Every mark | 4,000 ms | 9,509 and 9,082 ms | **7,857 ms, missed** | **3,752 ms, held** |
| `check-nodes`, median of 32 | 500 ms | 822 and 833 ms | 432 ms (223 to 1,618) | 333 ms (136 to 370) |
| `list-words`, median of 16 | 300 ms | 506 and 462 ms | 254 ms (162 to 1,670) | 169 ms (122 to 233) |

- **The marks are the same as before the fix,** on both presses: "All 29,737", "Passes 2,429", "Fails 611", "Could not be checked 0". 2,429 and 611 add up to its 3,040 words.
- **The first press missed, so the figures went to the owner,** who left the first press after a restart out of the 4 s bound (2026-12-22, ADR `tapestry-explorer-validation/0001` Amendment 4). The bound applies from the second press on.
- **What isn't proved:** that the first press was slow because the server was warming up. It fits, but it is one press. The second press held by 248 ms, and is one reading too.

**On production.** The fix reached `main` with another session's promotion, TapestryProtocol/tapestry#583 (`897c2db40`, 2026-12-22 06:33 UTC). "Check every word" was not timed there.

The records are in the main checkout's `tmp/explorer-nodes-validation/`, in `staging-timing/2026-12-22.md` and `owner-instance/2026-12-22.md`.

## Deviations

- **The page was reloaded between the two presses on the owner's instance,** where criterion 4 says both come in one visit. The server keeps its JSON Schemas across visits, and the page keeps no marks (D57), so the second press checked every word again either way.

- **The measure is a new script, `measure.js`, not `bench5.js` with its changes taken out,** as Decision 10 names it. `bench5.js` changes `_check.js`'s text as it loads, to count compiles, and those lines are gone. `measure.js` has the same rows, words and stand-in schemas, counts reads and compiles from outside, and hashes every full check, not the first alone.

- **Criterion 1's "once" has three exceptions,** each in the ADR's Decision 9 or its "Left as it is". Two are read again for each check: a json tag that is an LMDB reference, and one that can't be read as a JSON Schema. The third is firmware's own `word` schema, read again for each word that fails the concept word's JSON Schema on its word types. A schema that compiles is compiled once in the first and the third too. And past 256 JSON Schemas in use, the one least recently used is worked out again when it is next met.

## Linked artifacts

- ADR: [0001-marks-on-the-nodes-tab.md](../../decisions/tapestry-explorer-validation/0001-marks-on-the-nodes-tab.md), Amendment 3 (Decisions 9 and 10) and Amendment 4 (the first press after a restart), with ADR `tapestry-explorer-read/0007` Amendment 4
- Test plan: [2-check-every-word-meets-its-bound.test-plan.md](2-check-every-word-meets-its-bound.test-plan.md)
- Review: [2-check-every-word-meets-its-bound.md](../../reviews/tapestry-explorer-validation/2-check-every-word-meets-its-bound.md) (round 3, PASS, 2026-12-21; criterion 4 was read after the merge, 2026-12-22)
