# Story 11: The launch page in skin 1

**Status:** Draft, awaiting the owner's approval. The page and its tests were written before that approval.
**Created:** 2026-12-28
**Type:** Feature
**Epic:** `brains-launcher`
**Book:** none
**Depends on:** story 10.

## Background

The launcher serves one page, in three files: `index.html`, `page.js` and `page.css`. The Tapestry design system has a new
version of the page. A browser check of that version found 16 faults, some of which today's page has too. This story
brings the new page in with the faults fixed. The launcher's server code and its API do not change.

## User-facing description

As someone who launches and looks after brains, I want the page to show what is happening and keep my place while a brain
starts, so that I can act on a brain without guessing what the page did.

## Acceptance criteria

- [ ] **AC-1 The time is right.** The minutes of a launch move while the page reads the status. A launch of 30 minutes or
      more shows its time. After Retry the time counts from the press.
- [ ] **AC-2 Destroy says what is true.** The question for a failed brain does not call it running. It gives both things
      that can happen to the data, because the list does not say whether the brain ever ran.
- [ ] **AC-3 Rows change in place.** Focus, typed text, the caret, an open question and the scroll of an open log survive a
      change to any brain, and the first launch.
- [ ] **AC-4 Each failure has its own words.** The page tells apart an extension that did not sign, a launcher it could not
      reach, a launcher that refused, and an action that was taken while the list could not be read. A failed read signs
      nobody out. A key taken off the list is told so, and that nothing changed.
- [ ] **AC-5 One press, one signature.** An action that waits for a signature cannot be pressed again, and the page says what
      it is waiting for.
- [ ] **AC-6 A question can be left by keyboard.** Escape closes it from any place in it. The focus goes back to the control
      that opened it, with a ring. The error in Start fresh is tied to its field.
- [ ] **AC-7 It reads well at every width.** From 320 to 1440 pixels wide, no thread crosses a word or runs through a stopped
      brain, an address breaks at a dot or a hyphen first, no text is under 14px, a name of 30 wide letters is shown whole,
      and the ring on Copy can be seen in light and dark.

- [ ] **AC-8 Each action sends what it should.** Sign in, Launch, Destroy, Restore, Start fresh, Retry and Details each send
      one request, signed for its URL, method and body, and the page then shows what the launcher answered. The screen of a
      key that is not on the list can sign in again.
- [ ] **AC-9 A late signature gets its own words.** The launcher takes a signature for 60 seconds, by the date in it. The page
      dates each one by the device's clock when it asks. It measures how long signing took with a timer that setting the
      clock does not change. A signature that took longer, or that never came, is not sent, and holds nothing up. The page
      says so and offers the same action again by name. An event that is not what the page asked for, or whose date is over
      a minute from the device's time, is not sent either. When the launcher does not accept a signature, the page names the
      device's clock only if the date on that same answer is over a minute from it. Nothing about the time is kept for the
      next press, so once the clock is set the next press works. When the page reads the list by itself, it says what the
      signature is for, and it never asks for two of these at once. Launch, Destroy, Start fresh and Retry cost two
      signatures each and Restore costs one, or two when an update was to make that brain private.
- [ ] **AC-10 A message goes when it is no longer true, and not before.** This holds for a row, for the name field, and for a
      refusal whose brain is gone from the list. When no answer came to an action, the page looks whether it was done after all.
- [ ] **AC-11 A row says what is true of its brain.** That includes a Destroy that failed, a brain past the time to restore
      it, and details that were read before the brain changed. The time left to restore is rounded down, and
      a number of days can be up to an hour too long. Only a brain that runs is called open to anyone.
- [ ] **AC-12 The page leaves the person's place and text alone.** A finished launch does not take the focus from someone who
      types the next name, and a pasted name keeps every letter. On a narrow page, the message that a brain is running covers
      no control.
- [ ] **AC-13 A slow answer does no harm.** A read that hangs is given up, the other reads go on, and an older answer never
      undoes a newer one.
- [ ] **AC-14 Another key ends the session.** The page sends nothing that another key than the signed-in one has signed. It
      goes back to the front door, and says which key signed and what was not done. It also names each action that was sent before and never answered. The same happens when the launcher's
      answer comes back under another key. Nothing of the first key's stays on the page, and nobody is signed in until they
      press Sign in.

There are fourteen criteria, more than the usual five, because the page is one file. The first seven come from the first
browser check, and the rest from three reviews of the page that followed.

## Concepts touched

None. This is the launcher's page in `deploy/`.

## Out of scope

- The launcher's server code and API. The page cannot tell whether a failed brain ever ran, or how many days the data of
  a running one will be kept, because the list does not say. It knows that a Destroy failed only when it was open while the launcher tried.
- A way to sign out. The page has none.
- The design system's own copy of the page.

## Linked artifacts
- ADR: none. The page keeps its three files, its calls and its lack of a build step.
- Test plan: `engineering-team/stories/brains-launcher/11-the-launch-page-in-skin-1.test-plan.md`
- Review: not done
