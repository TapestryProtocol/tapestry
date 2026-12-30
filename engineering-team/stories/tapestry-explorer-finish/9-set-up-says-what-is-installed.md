# Story 9: Set up says what is installed

**Status:** Built, waiting for the owners' approval
**Created:** 2026-12-30
**Type:** Bug

## Background
Once the firmware and the foundation are in, the Set up page says "Your brain is ready to use. You can add knowledge packs now or later." The page has not checked that a brain is ready. It has read that two pieces are installed. The sentence also stands while a pack is still being written, and when the instance offers no pack at all.

An instance that offers no pack still shows a "Knowledge packs" card, which asks the reader to add one and then says there are none. A pack the page has no words for shows its name with nothing under it.

## User-facing description
As an instance's owner, I want the Set up page to say what it has read, so that I know what is installed and what I can do next.

## Acceptance criteria
- [ ] Given both pieces are in the graph and neither is still installing, then the page says the firmware and the foundation are installed and the Explorer can be opened.
- [ ] Given a pack is installing, then the page does not say the brain is ready to use, and the pack shows its own progress.
- [ ] Given the instance offers no pack, then the page says nothing about packs, before the two pieces are in and after.
- [ ] Given a pack the page has no words for, then the page says it has no description of this pack.
- [ ] Given the Dogs pack, then its own description shows as before.

## Concepts touched
None.

## Out of scope
- Descriptions that come with a pack from the server.
- The sentence the page opens with, before the two pieces are in.
- The button at the foot of the page, which opens Home.

## Open questions
None.

## Linked artifacts
- ADR: none
- Test plan: [`9-set-up-says-what-is-installed.test-plan.md`](./9-set-up-says-what-is-installed.test-plan.md)
