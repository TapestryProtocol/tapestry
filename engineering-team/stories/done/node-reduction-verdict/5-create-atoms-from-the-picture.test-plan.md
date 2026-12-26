# Test Plan: Story 5 — create-atoms-from-the-picture

**Story:** `engineering-team/stories/done/node-reduction-verdict/5-create-atoms-from-the-picture.md`
**ADR:** `engineering-team/decisions/done/node-reduction-verdict/0004-one-create-atoms-control-on-two-tabs.md`
**Date:** 2026-12-25
**Status:** Approved (by the owner, 2026-12-25: "Approved. Proceed.", with installing the project's listed packages)

## Coverage map

19 new tests, as approved, and one that gains two sentences. One more was added since ("Added while building").

| Criterion | Tests | File | Level |
|---|---|---|---|
| AC1, the button | WA-U15 (who gets it, where it stands, from either concept), WA-U16 (none of the dashed Atoms are this concept's), WA-U17 (when it isn't offered; the link stays) | `test/word-atoms.test.js` | page |
| AC2, the confirmation | WA-U18 (the card, its order, the concept in bold, nothing made), WA-U19 (a word of one concept), WA-U20 (another concept chosen with the card open), WA-U21 (Cancel, Esc, late counts) | same | page |
| AC3, once they are made | WA-U22 (one change, the toast, solid, nothing says "proposed", the other concept), WA-U27 (there already), WA-U28 (another concept chosen meanwhile) | same | page |
| | WRP12 (the word's whole page is read again, so "Delete {name}…" is checked anew) | `test/tapestry-explorer-word-relationships.test.js` | whole page |
| AC4, refusals | WA-U29 (each refusal, from the dry run and from the change), WA-U30 (can't be reduced any more), WA-U31 (no answer; the gate) | `test/word-atoms.test.js` | page |
| AC5, nothing else changes | `test/tapestry-explorer-node-reduction.test.js` and CW13 of `test/tapestry-explorer-change-lib.test.js`, **without an edit** | as they are | page, unit |
| | WRP13 (the card on "Node reduction" doesn't get the new sentence) | `test/tapestry-explorer-word-relationships.test.js` | whole page |
| | WA-U3, as it is (opening the tab sends reads alone); WA-U15, WA-U20, WA-U21 (nor does choosing a concept, or cancelling, send a change) | `test/word-atoms.test.js` | page |
| ADR Decision 3, the words | WA-L2 gains AT14 and AT15 | `test/word-atoms-lib.test.js` | unit |

The ADR's five points under "Settled here":

| Point | Test |
|---|---|
| 1. The whole word is read again | WRP12, WA-U22 |
| 2. The button stays away until the answer is in | WA-U23 |
| 3. The focus goes to the picture's title | WA-U24 |
| 4. A preview on a proposed Atom or value closes | WA-U25 |
| 5. A dragged proposed Atom returns to its place, and the rest stays as it was | WA-U26 |

## Edge cases

- [x] The read after the change fails: the tab says so, and "Try again" draws the Atoms (WA-U23).
- [x] That read still finds none: the button is offered again (WA-U23).
- [x] The counts come after "Cancel" (WA-U21).
- [x] A word with no name (WA-U19).
- [x] A role that is missing (WA-U15).
- [x] **By eye, at implementation,** in a browser on the built app over a stand-in server: the button, the card, the refusals and the picture once made, in Light and Dark, at 1,280 px and 390 px, with the focus, Esc and the preview. At 390 px the page scrolls sideways, as every Explorer page does: it is never narrower than 760 px.
- [ ] **On the owner's instance,** after a push: a word there that can be reduced and has no Atoms. That one makes real Atoms, which can't be taken out yet, so the owner does it or says yes first.

## Added while building

- **WA-U32:** a dashed Atom opened while the word is being read again closes too. Seen failing with that line of code taken out.

## Added after review round 1

The owner approved the two fixes on 2026-12-25 ("Approve. Proceed."), as in the ADR's Amendment 1.

| Point of Amendment 1 | Tests |
|---|---|
| 1. The word read again closes the card or the panel | WA-U33; WRP14, on the whole page, through "Restore firmware's version…" |
| 1. One whose change is out stays, and "Try again" then counts first | WA-U35 |
| 2. Counts asked for before are never shown after | WA-U34 |
| 3. The focus goes to the title only when nothing else has it | WA-U36 |
| (a gap the review named) the focus after a failed read and "Try again" | WA-U37 |

Before the fix WA-U33 to WA-U36 and WRP14 fail, each at the point it names, and WA-U37 passes. **Faults put in on purpose** in the fix: eleven, one at a time. Ten were caught. The other, a count sent for a press already cancelled, is why WA-U34 gained its last case, and is caught now. `test/tapestry-explorer-word-relationships.test.js` also serves the restore, `seed-firmware`.

## Harness changes

- **`test/helpers/jsxRender.js`** now counts an element's `key` as part of its place outside a list too, so a new key mounts it afresh, as React does. "Seen from" relies on that, and without it WA-U20 and WA-U28 pass on a build that loses the card. The 118 suites that use this helper or the files this story changes give the same results before and after, but for this story's own tests.
- **`test/word-atoms.test.js`**: the stand-in server answers `create-atoms`, and gives the word its Atoms once a change is sent. The outlet has `refreshWord`. The page draws the real toast. Each ref records its focus.
- **`test/tapestry-explorer-word-relationships.test.js`**: its page can be given a role, its calls keep their body, and it serves the read an owner's page sends for a word of its own.

## Existing gaps this leaves

- **W2 of `test/tapestry-explorer-lib.test.js`** fails from the moment AT14 and AT15 are added until the product team's words file has them. The ADR puts both in one pull request.
- **What `create-atoms` makes** is story 2's, with its own suite. "The same Atoms as from Node reduction" rests here on the same call with the same input.

## Test infrastructure

- Node's built-in runner, no running stack, no firmware needed. Fixtures: `test/helpers/wordAtomsFixtures.js`, unchanged.

## How to run

```
node test/word-atoms.test.js
node test/word-atoms-lib.test.js
node test/tapestry-explorer-word-relationships.test.js
node test/tapestry-explorer-node-reduction.test.js
node test/tapestry-explorer-change-lib.test.js
```

## Verification

On 2026-12-25, on `f3924cd` with this phase's changes. 19 tests fail, each for want of the button or the words. WRP13 passes already: it is there to keep "Node reduction" as it is.

```
word-atoms: 14 passed, 17 failed                          (WA-U15 to WA-U31: no "Create its Atoms…" on the tab)
word-atoms-lib: 21 passed, 1 failed                       (WA-L2: WORDS.AT14 is undefined)
tapestry-explorer-word-relationships: 13 passed, 1 failed (WRP12: the picture offers no "Create its Atoms…")
tapestry-explorer-node-reduction: 33 passed, 0 failed
tapestry-explorer-change-lib: 63 passed, 0 failed
```

**A rough build, thrown away.** Since those tests all stop at the missing button, I wrote the feature roughly in a copy of the repo, to be sure they can pass. All of them did, and "Node reduction"'s suite passed without an edit. Of the 118 suites, it added one failure, W2, as under "Existing gaps this leaves". That code is not on this branch.

**Faults put in on purpose.** Forty, one at a time. The first run missed five. Four showed gaps, which WA-U19, WA-U23, WRP13 and the helper's change now close. The fifth can't be told apart by a reader: it closes the preview of any Atom, and before they are made every Atom in the picture is a proposed one.

**Not run:** the full gate. The project's packages aren't installed on this machine, and nine of the 118 suites fail for want of them, before this phase's changes too: `check-elements`, `check-json-schemas`, `check-nodes`, `list-nodes`, `owner-assistant-score-surfaces`, `owner-assistant-setup-ask-link`, `owner-assistant-which-screens`, `tapestry-explorer-appearance-a11y` and `tapestry-explorer-rl2`. Implementation runs it all once they are installed.
