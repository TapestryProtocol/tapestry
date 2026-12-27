# Story 4: A check from outside says whether a brain is private

**Status:** Draft
**Created:** 2026-12-26
**Type:** Feature
**Epic:** `brains-launcher`
**Book:** `engineering-team/audits/private-by-default/book.md`

## Background

A brain is one hosted Tapestry instance. Some of its doors are the web server's and the edge's to guard, so no test
inside the app can answer for them. ADR `security-auth-exposure/0012` Decision 9 asks for a check that runs
against a running brain, over the network, as its owner would want it checked.

It changes nothing by itself, and no service runs it.

## User-facing description

As the owner of a brain, I want one command that takes my brain's address and tells me whether it is private, so that I
don't have to take the setting's word for it.

## Acceptance criteria

- [ ] **AC-1 One address is enough.** Given a running brain's address, when the check runs with nothing else, then it asks
      each door that ADR 0012 Decision 9 names, and a sample of the pages and the API, as a stranger, and prints one line
      for each.
- [ ] **AC-2 Three answers.** Each line says `closed`, `open` or `unknown`. `closed` is only the answer a private brain
      gives: a 401, or for a page the redirect to its sign-in page. `open` is a success with a body, or an accepted
      WebSocket. Anything else is `unknown`. An `unknown` fails the check, and its line names the address and the status.
- [ ] **AC-3 A verdict to act on.** It can be told to expect a private brain, which is the default, or a public one. The
      last line says pass or fail and the exit code agrees. With no ready brain at the address it says so and gives a code
      of its own.
- [ ] **AC-4 What stays open is open.** It also checks that the health check, the sign-in status, `robots.txt` and the
      sign-in page answer.
- [ ] **AC-5 As the owner.** Given the owner's session, it runs the stranger checks first (for whichever expected mode was
      given) and then checks that every door answers the owner and that a request from another site is refused with that
      session. It refuses plain `http://` unless the host is loopback. The session is never printed.
- [ ] **AC-6 It leaves nothing behind.** It stores nothing on the brain (its relay write check sends an event with an
      invalid signature), follows no redirect and calls no other host. In public mode it omits `/api/profiles` so an open
      brain is not asked to look up a profile on outside relays.

A `PASS` is about strangers on the network; whoever runs the host is outside what it checks.

## Concepts touched

None.

## Out of scope

- Closing a door.
- Running the check on a schedule.

## Open questions

None.

## Linked artifacts
- ADR: `engineering-team/decisions/security-auth-exposure/0012-a-brain-is-private-and-every-door-asks-one-policy.md`
- Test plan: `engineering-team/stories/brains-launcher/4-a-check-from-outside.test-plan.md`
- Review: (filled in after Review phase)
