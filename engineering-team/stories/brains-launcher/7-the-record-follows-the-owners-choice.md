# Story 7: The record follows the owner's choice

**Status:** Done
**Created:** 2026-12-26
**Type:** Feature
**Epic:** `brains-launcher`
**Book:** `engineering-team/audits/private-by-default/book.md`
**Depends on:** story 3. It takes effect once brains run ADR `security-auth-exposure/0012`'s owner's route.

## Background

A brain is one hosted Tapestry instance. Its owner changes read access from inside it, and that saved choice wins there.
An update or a restore writes the brain's files again from the launcher's record, so the record has to learn what the
owner chose (ADR 0003, point 7). Start fresh deletes the brain's data, the saved choice with it, and so does a Retry of a
brain that never ran. A brain that starts over with empty data starts private; its owner opens it again from inside.

## User-facing description

As the owner of a brain that I closed, I want it to come back closed after a fresh start, so that I don't have to remember
to close it again.

## Acceptance criteria

- [ ] **AC-1 The launcher asks in time.** It asks a running brain for its read access before an update, before a destroy,
      and before its data is deleted. It asks from inside the container.
- [ ] **AC-2 The owner's choice is written down.** Given the answer comes from the owner's saved choice, then the record
      takes that mode and both upgrade marks are cleared, whichever of the two values it is. The same update writes the new
      value to the brain's files.
- [ ] **AC-3 Nothing else changes the record.** An answer from any other source leaves it alone, and so does a brain that
      can't answer or gives an answer that makes no sense. Neither case ever turns a brain public or private.
- [ ] **AC-4 It never blocks.** No answer stops an update, a destroy or a fresh start. The update's output names each brain
      whose answer differs from its record, says so when it records the owner's choice, and names each that couldn't answer.
- [ ] **AC-5 A brain that starts over starts private.** Before the launcher deletes a brain's data, for whatever
      reason, it sets the record to private and clears both upgrade marks. So a brain created after that starts private,
      and so does one that is restored after a deletion that stopped halfway. That holds
      whatever the record said and whatever the brain last answered. The brain's other choices stay. Its owner opens it
      again from inside.
- [ ] **AC-6 The runbook says how current the record is.** It says when the launcher asks, that its page shows the last
      answer in between, that a brain that can't be asked keeps its record, and that a brain that starts over starts
      private.

## Concepts touched

None.

## Out of scope

- Changing the owner's saved choice from the launcher. The launcher only reads it.
- Following the owner's publish switch in the same way.
- Data removed outside the launcher is outside this story: the launcher does not look for it.

## Open questions

None.

## Linked artifacts
- ADR: `engineering-team/decisions/brains-launcher/0003-the-registry-holds-each-brains-choices.md`
- Test plan: `engineering-team/stories/brains-launcher/7-the-record-follows-the-owners-choice.test-plan.md`
- Review: `engineering-team/reviews/brains-launcher/7-the-record-follows-the-owners-choice.md`
