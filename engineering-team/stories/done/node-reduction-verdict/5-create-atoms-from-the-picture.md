# Story 5: Create a word's Atoms from its picture

**Status:** Done
**Approved:** David, 2026-12-25: "Approved. Proceed.", to the design as laid out in the session, with its two new sentences
**Created:** 2026-12-25
**Type:** Feature

**Epic:** `node-reduction-verdict` (#5), `engineering-team/epics/node-reduction-verdict.md`
**Book:** `engineering-team/audits/node-reduction-verdict/book.md` (acceptance frame, last bullet, added with this story)
**Loom:** none. The owner decides whether to file one.
**Builds on:** `node-reduction-verdict` #2, which creates a word's Atoms from the tab "Node reduction", and #3, which draws them on the word's tab "Graphical View".

A string marked *(new words)* binds: the owner approved it with the story.

## Background

A word's Graphical View shows, dashed, the Atoms the word would get. To make them the owner has to leave the picture for Advanced, "Node reduction". He asked on 2026-12-25:

> "Add "Create its Atoms…" to a word's Graphical View, reusing the button and confirmation from the Node reduction tab. The confirmation should say it covers all of the word's concepts, not only the one shown."

**Why the confirmation needs more here.** A word's Atoms are made once, for all its concepts together. "Node reduction" is about the whole word, so its confirmation has nothing to add. The Graphical View draws one concept's part, so its reader could take the confirmation to be about that part alone.

**What this reverses.** Story 3 kept creating Atoms off this tab, in two places: the first line of its "Out of scope", and the last sentence of its AC8, "Nothing in the tab changes the graph." The design guide says the same of the tab. All three give way to this story. The rest of story 3 stands.

## User-facing description

As the owner or an admin looking at the Atoms a word would get, I want to create them from the picture, knowing that it makes them for all of the word's concepts, so that I needn't go to another tab to do it.

## Acceptance criteria

- [x] **AC1. The button.** Given a word that can be reduced and has no Atoms, when the owner or an admin opens its Graphical View, then "Create its Atoms…" stands under the line over the picture, whichever concept the word is seen from. It stands there too when none of the dashed Atoms are this concept's. Nobody else is offered it. Nor is it offered for a word that has Atoms, that can't be reduced, or whose check didn't run. A word that can't be reduced keeps its link to "Node reduction".

- [x] **AC2. The confirmation.** Pressing the button asks first, as on "Node reduction": the same title, the same three counts for the whole word, the same warning, "Create its Atoms" and "Cancel". For a word of several concepts it also says "This makes the Atoms for all of its concepts, not only **{concept}**." *(new words)*, naming the concept the word is seen from. A word of one concept doesn't get that sentence. Nothing is made until "Create its Atoms" is pressed.

- [x] **AC3. Once they are made.** The word has the same Atoms that "Node reduction" would have made, in each of its concepts. The toast is the one "Node reduction" shows. The picture stays and is drawn again from the graph, so the dashed Atoms turn solid, the button is gone, and the line over it reads as for any word with Atoms. Nothing on the page still calls an Atom proposed. Choosing another concept in "Seen from" shows the Atoms made there.

- [x] **AC4. When it is refused.** A refusal, or no answer, shows the same panel and the same words as on "Node reduction", with one exception. For a word that can't be reduced any more, "Check again" would name a button this tab doesn't have. So it says "{name} can't be reduced now." *(new words)*, with the link to "Node reduction", which says why.

- [x] **AC5. Nothing else changes.** On "Node reduction" the button, the confirmation, the toast and the refusals read and act as before. Opening the Graphical View, choosing another concept, and cancelling still change nothing in the graph.

## Concepts touched

As in story 2, whose operation does the writing. Each handle takes the instance's assistant key, resolved at runtime.

- `39998:<SBA>:atom`, `39998:<SBA>:tapestry-value`: each Atom and value made is an element of one. When this was written, only david.tapestry.ninja had them. Staging has them since later that day (see Evidence). On an instance without them the button leads to the refusal that names what is missing, as on "Node reduction".

## Out of scope

- **Making the Atoms of one concept alone.** The graph makes a word's Atoms together.
- **Naming the word's other concepts in the confirmation.** It says "all of its concepts". "Seen from" lists them.
- **Any change to what is made, or to when a word can be reduced.** Both stay as story 2 has them.
- **Taking Atoms out again,** and creating those of many words at once.
- **Names for Atoms in lists, and a page for a value node.** That is still story 4.

## Open questions

None. Two calls were stated in the approved design:

1. **This is #5, though the folder's next number is 4.** The epic, story 3 and ADR 0003 all call the names for Atoms "story 4".
2. **"Node reduction" doesn't get the new sentence,** since it shows no single concept.

## Deviations

- **A preview opened on a dashed Atom while the new Atoms are being read closes too** (WA-U32). The ADR's "Settled here", point 4, speaks only of one open when they are made. AC3 says nothing on the page still calls an Atom proposed, and that one would have.

## Evidence

**On staging (2026-12-25, UTC).** The story merged into staging at 14:51:32 UTC as `82cb7a0ab` (TapestryProtocol/tapestry#647).
- **Before the merge:** CI passed on `15a4f0767`, the six `stack-free-part` jobs and `stack-free` (run 51798834540). Staging's safe-to-merge check was not run first, as it should have been. Asked 38 seconds after the merge, before the restart, staging answered safe.
- **The deploy:** run 51802569665 succeeded. The smoke test passed, apart from `get-user-data`'s expected 504.
- **Before the import:** the owner saw the button on a word's Graphical View. Pressing it led to the refusal that names the two concepts and three relationship types staging didn't have (AC4).

**What staging was given.** At 19:10:34 UTC the owner imported a tapestry file with `import file` (change `a62838d2-8ed0-4a30-946b-1780379be7b0`).
- **What it added:** 9 nodes and 5 relationships, with 9 links restored. It changed no node and removed no relationship.
- **The nodes:** *atom* (`536c3def-b2f3-481d-bc3d-7e46fff542bc`) and *tapestry value* (`1197487e-fbd9-4ee7-8e09-e9d369c16fd8`) with their supersets, the three relationship types in the set "relationship types for reduction", and the tapestry "Atoms and tapestry values", which lists them.
- **How it differs from david.tapestry.ninja:** neither concept has a placeholder validation node, and the descriptions are not the owner's own.

**The first Atoms there.** At 19:12:01 UTC the owner pressed "Create its Atoms…" for "nostr.wine" (`71614d40-58f5-4cb1-a84b-4daad8216d5c`), a word of the concepts *nostr relay* and *word* (change `bfa1ab41-f5fb-4bb2-9551-ce742b873a59`). The graph was then read with the command-line client, as an admin.
- **Every concept got its Atoms (AC3).** There are 6 Atoms, three in *nostr relay* and three in *word*, and 6 value nodes, all new. A dry run before the press had given the same counts.
- **The links.** Each Atom has one relationship of each of the three types. The Atoms are elements of *atom*, and the values of *tapestry value*.
- **The Atoms hold the same data.** The JSON rebuilt from them matches the word's own, and fits both its JSON Schemas.
- **Again changes nothing.** A dry run after the press answered `already-atomized`.

**Not checked on a live instance:** how the page looked, which only the owner saw. That covers the confirmation's new sentence (AC2) and the picture drawn again in place (AC3). The change entry doesn't say which of the two tabs the button was pressed on.

## Linked artifacts
- ADR: `engineering-team/decisions/done/node-reduction-verdict/0004-one-create-atoms-control-on-two-tabs.md`
- Test plan: `engineering-team/stories/done/node-reduction-verdict/5-create-atoms-from-the-picture.test-plan.md`
- Review: `engineering-team/reviews/done/node-reduction-verdict/5-create-atoms-from-the-picture.md`
