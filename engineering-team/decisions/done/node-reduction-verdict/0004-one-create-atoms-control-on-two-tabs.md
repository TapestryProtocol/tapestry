# ADR 0004: One control creates a word's Atoms, on two tabs

**Status:** Accepted (by the owner, 2026-12-25: "Approved. Proceed.", with its new wording and the five points under "Settled here")
**Date:** 2026-12-25
**Story:** `engineering-team/stories/done/node-reduction-verdict/5-create-atoms-from-the-picture.md`
**Builds on:** ADR `node-reduction-verdict/0002` (Decisions 8 and 9: the button, its card and their words), ADR `node-reduction-verdict/0003` (Decision 5: the tab).
**Supersedes in part:** ADR `node-reduction-verdict/0003`: "creating Atoms from this tab" in its "Out of scope". Its three reads and its picture stay as they are.

## Context

The story puts "Create its Atoms…" on a word's Graphical View. No server change is needed. `graph create-atoms` takes the word alone and makes the Atoms of all its concepts, and `graph describe-atoms`, which the tab reads already, says whether the word has Atoms (`state`) and can be reduced (`reducible`).

### What exists

| Need | What there is | What it lacks |
|---|---|---|
| The button, the card, the failure panel | `Atoms` in `NodeReductionTab.jsx` | It is private to that file, and draws the section's heading and results too |
| The dry run, the write, the focus, the toast | `useCreateAtoms`, same file | The same. It assumes the tab goes blank while it reads again |
| Who may | `canChange('owner-and-admins', role)`; `role` is in the word page's outlet | Nothing |
| Reading again with the picture kept | `refreshWord()` in the outlet raises `version`, and the tab's `describe-atoms` read follows it | Nothing |

### Facts that shape it

- **The picture stays while it is read again.** "Node reduction" shows bars then, so its button goes at once. Here the old answer, "no Atoms", stands until the new one lands, and would offer the button again.
- **The head's "Delete {name}…" depends on the word having no Atoms.** Its check is sent again when the word is read again, and not when `describe-atoms` alone is.
- **The preview panel keeps what it was given.** One open on a proposed Atom would go on calling it proposed.
- **"Seen from" mounts the picture afresh** (`SeenFrom` is keyed by the concept), so state kept in it is lost when another concept is chosen.
- **The picture has no heading "Its Atoms"** to take the focus once they are made, and the line over it can be empty.

## Options considered

### Option A: move the control into a file of its own, which both tabs use

- **Pros:** one set of words, counts, refusals and focus rules. A fix reaches both tabs.
- **Cons:** `NodeReductionTab.jsx` changes, though nothing its reader sees does.

### Option B: a second copy in `WordGraphical.jsx`

- **Pros:** "Node reduction" isn't touched.
- **Cons:** two confirmations for a write that can't be undone, free to drift apart.

### Option C: a button here that opens "Node reduction" with its card open

- **Pros:** the least code.
- **Cons:** the reader leaves the picture, which is what the story is to spare them. The card there couldn't name the concept shown.

## Decision

We chose **Option A**. The write can't be undone yet, so there should be one confirmation to keep right. The suite that covers it on "Node reduction" then guards the move: it must pass without an edit.

### Decision 1: the shared file

`ui/src/pages/explorer/CreateAtoms.jsx`, new, takes from `NodeReductionTab.jsx`:

- **`useCreateAtoms({ nodeKey, name, known, onReadStatus, again, answer })`**, as it is, with one addition. It also returns `settling`: true from the moment the Atoms are made, or found there already, until the next `answer` comes in.
- **`CreateAtoms({ making, name, offered, covers, notReducible })`**, the panel, the button and the card out of `Atoms`. The button stands when `offered` is true, `settling` is false, and there is no card or a failed one.
  - `covers`, a node or null, stands in the card between the counts (CH362) and the warning (CH363).
  - `notReducible`, `{ sentence, action }` or null, takes CH368's place for the refusal `not-reducible`. It goes to `ChangeFailure` as its `sentence` and `action`.

"Node reduction" gives neither of those two. It keeps its heading, its results, X297 and its own read.

### Decision 2: the tab

- `WordGraphical` holds `useCreateAtoms`, above `SeenFrom`. So a card, or a write that is out, outlives a change of concept, and the card's sentence then names the concept now shown.
- **`offered`** is `canChange('owner-and-admins', role)`, `state` `proposed` and `reducible` `passes`. `unchecked` doesn't offer it.
- **`covers`** is AT14 when `describe-atoms` names more than one concept, else null.
- **`known`** is `describe-atoms`' concepts, **`again`** is `refreshWord`, and **`answer`** is the `describe-atoms` answer.
- The control stands between the line over the picture and the picture's own controls. It is drawn only when the picture is.

### Decision 3: words

Family AT, the words of this tab.

| Id | Where | Text |
|---|---|---|
| AT14 | in the card, after CH362, when the word has several concepts | "This makes the Atoms for all of its concepts, not only **{concept}**." |
| AT15 | under CH366, in place of CH368, with the link "Node reduction" (X198) after it | "{name} can't be reduced now." |

In use as they are: CH27 and CH360 to CH367.

### Settled here

These weren't in the design the owner approved first. He approved them with this ADR.

1. **After making them, the tab reads the whole word again,** not the Atoms alone, so that "Delete {name}…" in the head follows.
2. **The button stays away until that answer is in** (`settling`), so it is never offered twice.
3. **The focus goes to the picture's title** once the new answer is drawn. `PictureCard` gains an optional `titleRef`, which makes its title able to take the focus. Its other users don't pass it and don't change.
4. **A preview panel open on a proposed Atom or value closes** when the Atoms are made. One open on any other node stays.
5. **A proposed Atom the reader had dragged goes back to its place** when it turns solid, since it is a new node with a key of its own. The word, the frame, the zoom and the scroll stay as the reader left them.

## Consequences

- **Enables:** seeing what would be made and making it in one place.
- **Constrains:** a change to the button, the card or a refusal now touches two tabs. Both suites say so.
- **The tab is no longer read only.** The header comments of `WordGraphical.jsx` and `WholePicture.jsx` that say "Nothing is written" change: the drawing still writes nothing, the tab does.
- **On an instance without the concepts and types Atoms need,** which is every one but david.tapestry.ninja, the button leads to CH367. That is so on "Node reduction" today.
- **Firmware reinstall required?** No.

## Implementation notes

- **New:** `ui/src/pages/explorer/CreateAtoms.jsx`.
- **Changed:** `NodeReductionTab.jsx` (uses it), `WordGraphical.jsx` (Decision 2), `PictureCard.jsx` (`titleRef`), `explorerWords.js` (AT14, AT15), `explorer-graphical.css` (the control's space in the card, in line with the text over the picture). The card keeps its classes in `explorer.css`.
- **The words file, in the same pull request,** since W2 of `test/tapestry-explorer-lib.test.js` holds every string of `explorerWords.js` to it: AT14 and AT15 in its 5.24, the family's range in its two lists, and the note over CH360 that says where the button stands.
- **The design guide,** in "A word's Graphical View": "The tab has no control that changes the graph." gives way to what the button does.
- **Tests (Phase 3):**
  - `test/word-atoms.test.js` gains the tab's tests. Its helper's outlet needs `refreshWord`, and its stand-in server an answer to the POST. WA-U3 stands: opening the tab sends reads alone.
  - `test/word-atoms-lib.test.js` WA-L2 gains AT14 and AT15.
  - `test/tapestry-explorer-node-reduction.test.js` and CW13 pass with no edit. That is AC5's evidence.
  - `test/tapestry-explorer-wiring.test.js` needs none: `create-atoms` is on its list, and `useChange.js` still sends every POST.

## Out of scope

- Anything on the server, and what `create-atoms` makes.
- Story 4's names and page.
- Using this control anywhere else, such as Health Audit's sub-tab "Node reduction".

## Amendment 1 (approved by the owner, 2026-12-25, from the review: "Approve. Proceed.")

**The card could ask for a yes to counts that were no longer the word's.** The page can read the word again under an open card, as after "Restore firmware's version…" in its head or a change of firmware safety. Decision 2 speaks only of a change of concept.

1. **When the word is read again, a card or a failure panel that is open goes.** Nothing is sent, and no focus moves. One whose change is out stays until that answer comes. If none comes, its "Try again" asks for the counts first. `useCreateAtoms` gains `reading`, which changes each time the word is read again; the Graphical View gives it the outlet's `version`.
2. **Counts asked for before the word was read again are never shown after it.** A press made while they are still out waits for them, then asks for its own.
3. **Once the Atoms are made, the focus goes to the title only when nothing else has it,** in place of "Settled here", point 3. A reader who has moved on, to the search box for one, stays there.

**On "Node reduction"** points 1 and 2 change nothing: it gives no `reading`, and its "Check again" closes the card already. Point 3 holds for its heading too, since the two tabs share the focus rules (Option A). Its suite passes without an edit.
