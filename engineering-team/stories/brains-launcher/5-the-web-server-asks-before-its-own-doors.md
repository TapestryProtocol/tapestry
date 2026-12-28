# Story 5: The web server asks before the doors it serves itself

**Status:** Done
**Created:** 2026-12-26
**Type:** Feature
**Epic:** `brains-launcher`
**Book:** `engineering-team/audits/private-by-default/book.md`
**Depends on:** story 3, and ADR `security-auth-exposure/0012`'s check route

## Background

A brain is one hosted Tapestry instance. The app has a gate of its own. The relay and the database paths are the web
server's to guard, so ADR `security-auth-exposure/0012` Decision 4 has it ask the app's check
route first.

**Condition for merging:** `staging` holds the check route. The web server and the app are in one image, so they arrive
together.

## User-facing description

As the owner of a private brain, I want the relay and the database paths to follow the same rule as the pages, so that
private means the whole brain.

## Acceptance criteria

- [ ] **AC-1 It asks first.** A request for the relay path or a database path, over WebSocket or plain HTTP and under any
      method, goes through only when the check route says that this caller may read the brain. A refused caller gets 401, and
      nothing behind the door is contacted. A door answers 401 to a browser too.
- [ ] **AC-2 It fails closed.** When the app is down, is too slow, or gives any answer that isn't a yes, the door stays
      shut, even if that answer names another path.
- [ ] **AC-3 The app judges the real caller.** The question carries the caller's own headers, so the app gives the
      answer it would give that caller on any other request.
- [ ] **AC-4 A public brain keeps its doors.** On a public brain, the relay and the database paths answer as they did while
      the app is up. An error from the relay or the database reaches the caller unchanged.
- [ ] **AC-5 One file for every brain.** The web server's file is the same for a private and a public brain, and reads
      no read-access setting. A test fails when it gains a path that goes past the app and doesn't ask, or a directive on
      the test's refused list. A brain publishes no port on the host.
- [ ] **AC-6 The brain's own jobs still work.** Pulling a class thread works on a private brain. The runbook says that the
      optional search service, off by default on a brain the launcher makes, can't index a private brain until it has a way
      in of its own.

## Concepts touched

None.

## Out of scope

- The database's address at the root of a brain's name, which is the edge's to guard.
- What the relay accepts and answers on a public brain.
- A way in for the search service.
- Ending a connection that is already open when a brain is closed.

## Open questions

None.

## Linked artifacts
- ADR: `engineering-team/decisions/security-auth-exposure/0012-a-brain-is-private-and-every-door-asks-one-policy.md`
- Test plan: `engineering-team/stories/brains-launcher/5-the-web-server-asks-before-its-own-doors.test-plan.md`
- Review: `engineering-team/reviews/brains-launcher/5-the-web-server-asks-before-its-own-doors.md`
