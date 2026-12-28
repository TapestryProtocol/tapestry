# Story 8: The page and the runbook say that a new brain is private

**Status:** Done
**Created:** 2026-12-26
**Type:** Doc
**Epic:** `brains-launcher`
**Book:** `engineering-team/audits/private-by-default/book.md`
**Depends on:** stories 4, 5 and 6

## Background

A brain is one hosted Tapestry instance. The launcher's page and `deploy/RUNBOOK.md` told people that what is in a brain
can be read by anyone with its URL, and to put nothing private in one yet. This story replaces those words once they are no
longer true.

**Condition for merging:** the web server's and the edge's checks are live on the host, and story 4's check has passed on a
private brain there.

## User-facing description

As a member of the team about to launch a brain, I want the page to tell me who will be able to read it, so that I know
what I can put in it.

## Acceptance criteria

- [ ] **AC-1 The page.** It says that a new brain can be read only by its owner and the admins they add, that the people who
      run the server can still read it, and that the owner can open it from inside. The old warning is gone.
- [ ] **AC-2 The runbook.** Its opening says the same, and that a brain set to public is open to anyone with its address.
      What it says about brains being isolated from each other, and about whoever has root on the host, stays.
- [ ] **AC-3 The steps still work.** Where the runbook has someone open the database's browser page, or try a brain from
      outside, it says to sign in first, or to expect a refusal.
- [ ] **AC-4 No page disagrees.** No other current document or page in the repo still says that anyone can read a new
      hosted brain. `docs/CONFIGURATION.md` says that the relay path and the database paths ask too on a brain the launcher
      makes, and what to assume on any other install. Finished stories, records and audits stay as written.

## Concepts touched

None.

## Out of scope

- Any change to what a door answers.

## Open questions

None.

## Linked artifacts
- ADR: `engineering-team/decisions/brains-launcher/0003-the-registry-holds-each-brains-choices.md`
- Test plan: `engineering-team/stories/brains-launcher/8-the-words-say-a-new-brain-is-private.test-plan.md`
- Review: `engineering-team/reviews/brains-launcher/8-the-words-say-a-new-brain-is-private.md`
