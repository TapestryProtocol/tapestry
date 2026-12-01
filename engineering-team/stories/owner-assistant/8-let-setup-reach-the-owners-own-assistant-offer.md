# Story 8: Let an owner reach Account Setup's offer of their own Tapestry Assistant from /setup, before the ask

**Status:** Done
**Created:** 2026-12-01
**Type:** Bug

## Background

Story 5 (Loom G5.9.e) put the owner's offer, "Get a Tapestry Assistant of my own", on Account Setup's Create your account page (`/setup/create-account`). It kept the offer optional, as ADR [owner-assistant/0005](../../decisions/owner-assistant/0005-tell-the-two-assistants-apart-by-a-public-field-a-session-flag-and-one-word-rule.md) decision 6 decides:
- before the ask, step 1 "Create your account" stays done, because the SBA counts as the owner's assistant;
- the Setup Alert doesn't count it;
- no owner is prompted after an upgrade.

`/setup` gives the done step the SBA sentence: "This instance's Second Brain Assistant acts for you, until you get a Tapestry Assistant of your own." But `/setup` draws every done step as plain text, not a link. That rule comes from setup-status-and-alert #1, where a done card had nothing left to do. That story also left out "any link from a done card back to" its page.

So an owner who opens `/setup` reads the hint and can't act on it. The offer can be reached only by typing `/setup/create-account`, or from the ask panel on Edit Assistant Profile (`/assistant/profile/edit`). On 2026-12-01 the owner tried the ask on staging and couldn't find the button on `/setup`.

This is Loom G5.9.h. It is assigned to the owner. It is numbered 8, after G5.9.f's story 7 (see the epic's numbering note).

## User-facing description

As an instance's owner who hasn't asked for a Tapestry Assistant of their own, when I open `/setup` and read that the Second Brain Assistant acts for me "until you get a Tapestry Assistant of your own", I want that step to take me to where I can get one, so that I don't have to know the page's address or find the panel on Edit Assistant Profile.

## Acceptance criteria

The owner's state is ADR 0005 decision 2's: *before the ask* while their own assistant is still the SBA; *with a slot that can't be read* when sign-in says their own key slot can't be read; *after the ask* once they hold a key of their own.

**The way in.**
- [ ] **AC-1.** Given the owner before the ask is signed in, and step 1 is done, when they open `/setup`, then step 1's row is a link to `/setup/create-account`. One click on it opens the page with the "Get a Tapestry Assistant of my own" button. The row carries the chevron (›) that the not-done rows carry.
- [ ] **AC-2.** Given the owner's key slot can't be read, step 1's row on `/setup` is the same link. The page it opens says why their slot can't be read, as it does today.

**The step stays done.**
- [ ] **AC-3.** In AC-1 and AC-2, step 1 still reads done:
  - the ✓ marker, the "Done" badge, and the screen-reader prefix "Done: ";
  - the SBA sentence, word for word.

  The progress line ("{n} of 3 complete") counts it, and the Setup Alert's count doesn't change. No new words are added anywhere.

**Everyone else's `/setup` is unchanged.**
- [ ] **AC-4.** Every other done row on `/setup` stays plain text, with no link and no chevron. That covers:
  - steps 2 and 3 for the owner before the ask;
  - step 1 for the owner after the ask;
  - every done step for an admin and for a customer.

  Not-done steps, and the unmarked steps shown while sign-in resolves or to a signed-out visitor, link as they do today.

**The linked row looks like a link.**
- [ ] **AC-5.** In both themes, the linked done row answers hover with the border and background the not-done rows use. It shows the same focus ring when reached by keyboard. Plain done rows still answer no hover, as today.

**Nothing else changes.**
- [ ] **AC-6.** The suites that pin `/setup` still pass: `owner-assistant-which-screens`, `setup-status`, `owner-assistant-score-surfaces`, and the appearance suites. `npm test` fails only the environmental suites it fails on a clean tree, and the UI builds.

## Concepts touched

None. No concept, schema, firmware or wire-format change.

## Out of scope

- **The Create your account page's own done row.** It is the page the link leads to, and it stays plain text.
- **A link from any other done step to its page,** for anyone. setup-status-and-alert #1 left those out, and they stay out.
- **The Setup Alert, the shared setup status and `src/api/setup/status.js`.** Step 1 stays done, as story 5 decided.
- **The ask itself, and the Edit Assistant Profile panel.** Both are as story 5 left them.
- **The owner whose SBA key is missing.** Step 1 isn't done for them, so its row is already a link.

## Why no ADR

Under Standard, a bug may skip Architecture when the fix is obvious. ADR owner-assistant/0005 decision 6 already chooses the owner's state for step 1's SBA sentence: before the ask, or with a slot that can't be read. This story links the row in exactly those states, so the row that promises "until you get a Tapestry Assistant of your own" leads to the page that offers one. It extends decision 6 without changing it. It also lifts setup-status-and-alert #1's "a done card is not a link" for this one row and these two states only.

## Open questions

None. At intake on 2026-12-01 the owner chose:
- the whole row as the link (not a link inside the sentence, and not a new link line);
- the link for a slot that can't be read too;
- Bug under Standard, with Architecture skipped.

## Deviations

Judgement calls made in Implementation. None changes ADR 0005's decisions.

- **The page alone makes the linked row answer hover; the stylesheet is unchanged.** The approved test plan first expected the hover rule `.bs-setup-step.is-done:hover` to be narrowed to `div` rows. That change failed three regression tests in the appearance book: `appearance-setting` T1 and T4, and `appearance-setting-light` T1. They hold every unscoped rule in `ui/src/styles.css` to a baseline frozen on 2026-10-31, so AC-6 could not pass with it. The work went back to Test Design. On 2026-12-01 the owner chose the page-only fix over teaching those suites a named exception. So the linked row leaves off the row's own class `is-done`, which in the stylesheet only switches a done card's hover off, and gets the not-done rows' hover and focus. Its ✓, its "Done" badge and "Done: " still say done (AC-3). The suite was amended to read a row as done by those marks (commit `7234c8335`; the test plan's § Amendment).
- **One test of the owner's state for the sentence and the link.** `sbaActsForOwner(user)` in `ui/src/pages/setup/Index.jsx` names the test `doneSentence` already made: before the ask, or with an unreadable slot. Both the SBA sentence and the link now use it, so the row links exactly when it promises a Tapestry Assistant of the owner's own.
- **Workflow 4's first step, a baseline `npm test` before coding, was the Test Design run.** The full gate ran at Test Design (run `20261201T071739Z-94440-affb`, the test plan's Verification), and again in full after the change (run `20261201T125518Z-10646-14c3`: the nine environmental suites, plus `seed-firmware` SF2 on the harness's 100-second timeout, which passed 40 of 40 alone). The review's run on the clean tree, `20261201T135823Z-70614-556d`, failed only the nine environmental suites.

## Linked artifacts

- Loom task: G5.9.h
- Decision: [ADR owner-assistant/0005](../../decisions/owner-assistant/0005-tell-the-two-assistants-apart-by-a-public-field-a-session-flag-and-one-word-rule.md) decision 6 (no new ADR; see Why no ADR)
- The story that put the offer there: [5-say-which-assistant-each-screen-means.md](./5-say-which-assistant-each-screen-means.md)
- The rule this lifts for one row: [setup-status-and-alert #1](../done/setup-status-and-alert/1-setup-shows-where-you-stand.md)
- Test plan: [8-let-setup-reach-the-owners-own-assistant-offer.test-plan.md](./8-let-setup-reach-the-owners-own-assistant-offer.test-plan.md)
- Review: [8-let-setup-reach-the-owners-own-assistant-offer.md](../../reviews/owner-assistant/8-let-setup-reach-the-owners-own-assistant-offer.md)
