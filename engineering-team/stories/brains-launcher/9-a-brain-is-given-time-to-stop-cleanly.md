# Story 9: A brain is given time to stop cleanly

**Status:** Draft
**Created:** 2026-12-26
**Type:** Bug
**Epic:** `brains-launcher`
**Book:** `engineering-team/audits/private-by-default/book.md`
**Depends on:** nothing. It can land before or after the epic's other stories.

## Background

A brain is one hosted Tapestry instance. Its main container runs several programs under a process manager, which stops
them in order. `docker/supervisord.conf` says how long each may take, and the database has the longest wait: 120
seconds. A program with no wait of its own gets the manager's default, 10 seconds. The manager stops one program at a
time and waits for each before the next, so a whole stop can take as long as all the waits together. Docker has a wait of
its own for the whole container, and that one has to be longer than their sum.

This story is about stopping cleanly, and has no part in who can read a brain. It is in this book because the book
reopened the epic.

## User-facing description

As the owner of a brain, I want its database to finish its work before the container goes down, so that every update
begins from a clean stop.

## Acceptance criteria

- [ ] **AC-1 The container's wait is the longer one.** Given the brain template, when its main container is stopped,
      then Docker waits up to 210 seconds. That is at least 15 seconds more than the sum of the waits in
      `docker/supervisord.conf`, counting 10 for a program that sets none. The 15 seconds are for the process manager
      itself. The Redis container keeps Docker's default.
- [ ] **AC-2 The two files can't drift apart.** Given someone raises a wait or adds a program in
      `docker/supervisord.conf`, and the sum no longer fits the template's allowance, then a test fails until the template
      is raised too.
- [ ] **AC-3 Every command keeps to it.** Given any launcher command or host script that stops, replaces or removes
      a brain's container, then it passes no shorter wait of its own.
- [ ] **AC-4 A quick stop stays quick.** Given a brain whose programs stop in time, then an update takes no longer than
      its programs need. Nothing sleeps or waits a fixed time.
- [ ] **AC-5 The runbook says so.** In `deploy/RUNBOOK.md`, the row "Update every brain" says how long a brain is given to
      stop.

## Concepts touched

None. This is deployment configuration for the launcher in `deploy/`.

## Out of scope

- The waits inside the container. `docker/supervisord.conf` is read and stays as it is.
- The brain's other services.
- Backups of a brain.

## Open questions

- Does the process manager stop one program at a time, and wait for each? The pull request confirms it from the manager's
  own documentation or source, with the link.
- When a brain that was started without the allowance is replaced, does Docker use the old container's wait or the new
  definition's? The pull request answers this from Docker's own documentation, with the link. It also says what to look
  for at the first update.

## Linked artifacts
- ADR: none. The fix is one value in the template and changes no earlier decision, so Architecture is skipped
  (`engineering-team/workflows/0-intake.md`).
- Test plan: `engineering-team/stories/brains-launcher/9-a-brain-is-given-time-to-stop-cleanly.test-plan.md`
- Review: (filled in after Review phase)
