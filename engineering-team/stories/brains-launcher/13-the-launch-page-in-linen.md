# Story 13: The launch page in Linen

**Status:** Draft, awaiting the owner's approval. The page and its tests were written before that approval.
**Created:** 2026-12-29
**Type:** Feature
**Epic:** `brains-launcher`
**Book:** none
**Depends on:** story 12.

## Background

The Tapestry design system has two looks, which it calls skins. Skin 1 is Kilim: a yellow ground, leaning bars and thick
threads. Skin 2 is Linen: white sheets on a pale ground, with fine threads. The launch page has only Kilim today. This story
adds Linen and makes it the look the page starts in. Kilim stays in the same stylesheet, for a choice between the two that
comes later.

## User-facing description

As someone who launches and looks after brains, I want the page in the quiet look, so that the names and states of my brains
are what I see first.

## Acceptance criteria

- [ ] **AC-1 The page starts in Linen.** It follows the computer's light or dark setting, as before.
- [ ] **AC-2 Kilim is still whole.** With `data-skin="1"` on the page it draws exactly as it did before this story.
- [ ] **AC-3 The drawing follows the look.** The threads, sheets and outlines are drawn for the skin the page has at that
      moment. In both looks the thread stops at a stopped brain and starts again after it.
- [ ] **AC-4 The sizes of story 12 hold in Linen.** Two numbers differ: sentences are 15.5px, and small text starts at 13px.
- [ ] **AC-5 The launcher still serves three files.** The page loads no font, picture or style from anywhere else.
- [ ] **AC-6 Nothing else changes.** Every word, state and action is as it was. At 320, 390, 700, 820 and 1440 pixels wide, in
      light and dark, no thread touches a word and nothing is wider than the window.

## Concepts touched

None. This is the launcher's page in `deploy/`.

## Out of scope

- A way to choose the look on the page, and any memory of that choice.
- The launcher's server code and API, and what the page does.
- Linen for parts that this page does not have.

## Linked artifacts
- ADR: none. The page keeps its three files. `page.js` changes only in what it draws.
- Test plan: `engineering-team/stories/brains-launcher/13-the-launch-page-in-linen.test-plan.md`
- Review: not done
