# Build Audit: The whole graph's Node Reduction

**Book:** `engineering-team/audits/graph-node-reduction/book.md`
**Date:** 2026-12-27
**Branch / commit range:** one merge to `staging`: TapestryProtocol/tapestry#660 (`586176cee`)
**Provenance:** Acceptance-frame
**Confidence:** high. The work is merged, and was checked on both instances after it arrived there

> The as-built record. It proposes nothing.

## 1. What shipped

| Frame bullet | How it is met |
|---|---|
| The page says which words are reduced, ready, not ready yet, or part of a concept's structure | A headline, a count for each of the four states, and each word's state in the table — `stories/graph-node-reduction/1-node-reduction.md` |
| It says what is in the way, and how many words each reason stops | "What is in the way": each reason, the words it stops, and how many of those have no other reason. A count opens those words |
| It names each word, with its reasons, and leads from a ready word to where its Atoms are created | A row for each word, with the fields or concepts behind each reason, and "Graphical View" on a ready or reduced word's row |

## 2. Epics & stories rolled up

### Epic: `graph-node-reduction`
| Story | Delivered | Status | Review |
|---|---|---|---|
| #1 node-reduction | The Node Reduction sub-tab and its read | Done | `reviews/graph-node-reduction/1-node-reduction.md` (PASS, one round) |

The epic's folders are under `done/` since this close.

## 3. As-built inventory

- **User-facing:** `/explorer/health-audit/node-reduction`, for the whole graph. With a tapestry in view it keeps its placeholder. The command `tapestry graph check-reduction-states`.
- **Contracts:** new, `GET /api/tapestry/graph/check-reduction-states`, up to 100 words, for the owner and admins. It only reads.
- **Server code:** new, `check-reduction-states.js`, `_readinessFacts.js` and `_reductionState.js` in `src/operations/catalog/graph/`. `_readiness.js`, which also decides whether Atoms may be created, keeps its rules and now takes its facts from a source.
- **Screen code:** new, `src/lib/explorerNodeReduction.js`, and `NodeReduction.jsx`, `useNodeReduction.js` and `useWordBatches.js` in `ui/src/pages/explorer/`. Node Status sends its words through `useWordBatches.js` too. A table's spec may name one more filter, `also`.
- **Words and design:** HA57 to HA74, section 5.28 of the words file, and the sub-tab in the design guide.
- **Domain:** no concept definition changed. No firmware reinstall is needed.
- **Dependencies:** none added.

## 4. Deviations from intent

| # | Specified (anchor) | Built | Type | Rationale (source) | Product impact | Carry-forward |
|---|---|---|---|---|---|---|
| 1 | The first mockup had no way from the page to creating Atoms | A link to the word's Graphical View, where "Create its Atoms…" stands | intentional-change | The owner's comment on the mockup, 2026-12-25 | A ready word is two presses from being reduced | none |
| 2 | While it checks, the mockup listed only the words checked so far | Every word is listed from the start, with "Not checked yet" | intentional-change | No row moves under the reader's hand (ADR 0001 Decision 5, approved 2026-12-26) | Matches Node Status | none |
| 3 | The mockup showed the reasons found on the owner's instance | Seven more reasons can show | constraint-discovered | The rules can give them, and no word may be left without a reason (ADR 0001 Decision 3) | None of them occurred on either instance | none |

**Undocumented work:** none.

## 5. Quality state at close

- **Test gate over the closed tree:** `20261227T095306Z-28250-53a6` on 92198d2f, PASS, 15268 passed, 0 failed, 661 skipped, 857/857 suites. Only this line has changed since.
- **At the review:** `20261226T040314Z-19529-62f4` on ca6477920, PASS, 15148 passed, 0 failed, 657 skipped, 846/846 suites. All of #660's checks passed too.
- **On the instances,** in a signed-in browser from outside, read-only:

| | staging, 2026-12-26 | david.tapestry.ninja, 2026-12-27 |
|---|---|---|
| Words | 749 | 3,272 |
| Reduced | 1 | 1 |
| Ready | 11 | 50 |
| Not ready yet | 122 | 1,698 |
| Part of a concept's structure | 615 | 1,523 |
| The reason that stops the most | A value is empty or isn't text: 54 | A JSON Schema it is checked against doesn't validate: 1,587 |
| Sampled words that match their own check in full | 27 of 27 | 27 of 27 |
| Every word checked, from opening the page | 16.3 s | 19.2 s (the story allows 30 s) |

- **Not verified:** a real screen reader; production (tapestry.brainstorm.world); `npm run test:playwright`, which doesn't cover it.
- **Known debt:** what a word's Atoms say is read word by word, so the page slows once several hundred words are reduced (ADR 0001, Consequences).
- **Known fault, left:** a word deleted between the list and its check is given the wrong reason until the page is reloaded (review, non-blocking 1).

## 6. Carry-forward register

- [ ] Mend what stops the most words: on david.tapestry.ninja 255 words wait only for a JSON Schema that doesn't validate. In a sample of 35 JSON Schemas, each of the 27 that failed did so only because its word types don't name it a validation tool (story 1, Out of scope)
- [ ] How to reduce a list, which stops 1,184 words there and is the only reason for 62 (story 1, Out of scope)
- [ ] Creating Atoms for many words at once (story 1, Out of scope)
- [ ] Whether the words of a concept's structure should ever be reduced (story 1, Out of scope)
- [ ] This page's results on the Overview, whose Reduction line says only how many are reduced (story 1, Out of scope)
- [ ] Joined reads of Atoms, before several hundred words are reduced (ADR 0001, Consequences)
- [ ] The database stats, and all four sub-tabs for one tapestry (row `2026-12-22-health-audit-tab-holds-placeholder`)

## 7. Process findings (harness)

| Finding | Source | Terminal state |
|---|---|---|
| The first full gate failed on a suite of another area, whose stylesheet reader can't read a space inside `:is()`. It cost a second run | Review 1, gates | declined: the suite named the selector it couldn't read, and running every suite that reads `explorer.css` after a style change finds it in under a minute |
| Every test passed on a first drawing with names run into the text under them and two wrong colours | Test plan, Verification | declined: the plan's step to look at the page beside the mockup is there for this, and it found them |

`scripts/harness-stats.sh` at this close: 546 reviews decided, a 2 % kick-back rate, 113 books closed and 20 open, this one counted as closed.
