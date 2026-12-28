# Story 6: The edge asks before the database's root address

**Status:** Done
**Created:** 2026-12-26
**Type:** Feature
**Epic:** `brains-launcher`
**Book:** `engineering-team/audits/private-by-default/book.md`
**Depends on:** story 5

## Background

A brain is one hosted Tapestry instance. The edge stands in front of every brain on the host. One door is the edge's to
guard: the address at the root of a brain's name that the database's browser page connects to. ADR
`security-auth-exposure/0012` Decision 4 has the edge ask the brain first.

**Condition for merging:** every running brain is on an image that holds the check route. An older image can't answer the
question.

## User-facing description

As the owner of a private brain, I want the database's address at the root to follow the same rule as the rest, so that no
door is left out.

## Acceptance criteria

- [ ] **AC-1 It asks first.** A WebSocket at a brain's root address reaches the database only when that brain's check
      route answers 204. Any other answer gives 401, and the database is not contacted.
- [ ] **AC-2 It fails closed.** When the brain doesn't answer the question, the database is not contacted.
- [ ] **AC-3 The app judges the real caller.** The question carries the caller's own headers, so the app gives the
      answer it would give that caller on any other request.
- [ ] **AC-4 The rest is unchanged.** Every other request goes to the brain's web server as before, with no question asked
      by the edge. On a public brain, the database's browser page connects as before. On a private brain, the database's
      browser page connects only from a browser signed in to that brain, and a client with no session is refused.
- [ ] **AC-5 One file for every brain.** The edge's file names no brain and reads no read-access setting.
- [ ] **AC-6 An update brings the new file in.** Given the edge's file changed, when the brains have rolled, then the running
      edge loads it without a restart, and the update checks that the edge still answers. A file that the edge refuses,
      or one with no site in it, stops the update before anything on the host changes. A load that fails leaves the running edge as it was and fails
      the update. An update that fails earlier doesn't touch the edge's configuration. An unchanged file changes nothing.

## Concepts touched

None.

## Out of scope

- The doors inside the brain: story 5.
- The database's own login, which stays.

## Open questions

None.

## Linked artifacts
- ADR: `engineering-team/decisions/security-auth-exposure/0012-a-brain-is-private-and-every-door-asks-one-policy.md`
- Test plan: `engineering-team/stories/brains-launcher/6-the-edge-asks-before-the-root-address.test-plan.md`
- Review: `engineering-team/reviews/brains-launcher/6-the-edge-asks-before-the-root-address.md`
