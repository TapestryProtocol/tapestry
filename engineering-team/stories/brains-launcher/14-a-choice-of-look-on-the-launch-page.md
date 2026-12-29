# Story 14: A choice of look on the launch page

**Status:** Draft, awaiting the owner's approval.
**Created:** 2026-12-29
**Type:** Feature
**Epic:** `brains-launcher`
**Book:** none
**Depends on:** story 13.

## Background

The launch page carries two looks in its stylesheet and script: Linen (`data-skin="2"`, the default since story 13) and
Kilim (`data-skin="1"`). Today the page is fixed to Linen by an attribute written in `index.html`. Visitors should be
able to choose between the two looks in their own browser, keep that choice across reloads, and see it from the first
paint without changing anything else on the page.

## User-facing description

As someone who launches and looks after brains, I want to choose between Linen and Kilim on the launch page, so that the
page opens in the look I prefer without reloading or losing my place.

## Acceptance criteria

- [ ] **AC-1 Two named choices, Linen default.** The page offers **Linen** and **Kilim** under the label **Look**. Linen
      is the default. These three words are the only new words on the page.
- [ ] **AC-2 Kept in this browser only.** The choice is stored in `localStorage` under `tapestry_look` with the values
      `linen` and `kilim`. Any other stored value, or blocked storage, falls back to Linen. Nothing is sent to the
      server when the page loads or when the look changes.
- [ ] **AC-3 Shown from the first paint.** `<html>` carries the chosen `data-skin` before the page first draws, so a
      visitor who chose Kilim does not see Linen flash first. No security header is weakened. Without scripts at all,
      the page stays Linen.
- [ ] **AC-4 Quiet radio group at the foot of the page.** A `role="radiogroup"` control labelled by **Look** sits in a
      `<footer>` after `<main>`, present signed out, on the not-listed screen, and signed in with zero, one, or several
      brains. It uses small type from each skin's scale, draws strictly from each skin's existing tokens in light and
      dark (no new colour, font, corner radius, or shadow), gives each choice at least 40px height on wide screens and
      44px on narrow screens, supports arrow keys with announced selection and visible focus, and stays on one line with
      no sideways scroll at 320px wide.
- [ ] **AC-5 Switching keeps everything on screen.** Choosing a look updates `data-skin`, the stored value, and the
      background thread/bar drawing immediately with no reload. The list of brains, open details and log scroll
      position, typed launch name and checkbox, any open confirmation question and its typed input, and keyboard focus
      stay as they were.
- [ ] **AC-6 Nothing else changes.** Apart from the new control, no markup moves and no words change. With nothing
      stored, every state of the page draws as it did after story 13.

## Concepts touched

None. This is the launcher's page in `deploy/`.

## Out of scope

- Carrying the chosen look from the launch page into a brain.
- Any change inside a brain or under `ui/`.
- Changing the launcher's server code, headers, or API.

## Linked artifacts
- ADR: `engineering-team/decisions/brains-launcher/0004-look-choice-and-first-paint-on-the-launch-page.md`
- Test plan: `engineering-team/stories/brains-launcher/14-a-choice-of-look-on-the-launch-page.test-plan.md`
- Review: not done
