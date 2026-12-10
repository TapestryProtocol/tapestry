# Story 18: The task reads that answer process command lines are the owner's side's

**Status:** Done
**Created:** 2026-12-10
**Type:** Bug (security / exposure), shipped as an owner-approved hotfix
**Epic:** `security-auth-exposure`
**Source:** the error-answer audit of story 14 (route by route, 2026-12-10)

## Background

Two reads in the route table were open to anyone (`PUBLIC_READ`) and answer the command lines of the server's processes:

- `GET /api/task-watchdog/orphaned-processes` runs `ps aux` on each request and answers, for each process it does not
  track, the process's full command line.
- `GET /api/task-dashboard/state` answers the state file `systemStateGatherer.js` writes, whose process section holds
  the full command line of each matching process.

A command line holds whatever its program was started with: paths, relay addresses, public keys of the people a job is about,
and any argument a script passes. None of that is a visitor's to read. The pages that use these reads are the
owner's monitoring pages under `/manage`.

## The change

Both entries in `src/middleware/routeAccess.js` become `OWNER_READ`: the owner, admins and direct-local callers reach
them, and a visitor gets 401 before the handler runs. Nothing else changes: the other task reads stay public, and the
handlers are untouched.

This is the smallest change that closes the two reads. Story 14 sets the rule for what any answer may hold, and may
also take the command lines out of these answers for the owner's side.

## Acceptance criteria

- [x] AC-1: the table gives both routes `owner` access, kind `read` (P1, P2).
- [x] AC-2: a visitor is refused 401 on both, and the handler is not reached (P3, P4).
- [x] AC-3: a direct-local caller still reaches both (P5).
- [x] AC-4: the other task reads keep their public access (P6).
- [x] AC-5: story 8's public-read fixture no longer lists the two reads, and its note says why; the sweep suites pass.

## Tests

`test/task-process-reads-owner.test.js` (P1 to P6), in the gate's registry. Before the change P1 to P4 fail; after it
all six pass, with `admin-action-sweep`, `admin-action-sweep-access`, `admin-action-sweep-named` and
`default-deny-mutations`. The tests and the change ship in one commit, as story 8's named suite did.

## Out of scope

- What the answers hold for the owner's side (story 14).
- The shell scripts that start `cypher-shell` themselves (stories 15 and 16).
