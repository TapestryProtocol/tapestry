# Test Plan: Story 9: A brain is given time to stop cleanly

**Story:** `engineering-team/stories/brains-launcher/9-a-brain-is-given-time-to-stop-cleanly.md`
**ADR:** none
**Date:** 2026-12-26
**State:** Planned before the code.

## Coverage map

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| AC-1, AC-2 | the brain template gives the main container longer to stop than the waits inside it add up to | `test/brains-launcher-repo.test.js` | unit |
| AC-3 | no launcher command stops a brain with a shorter wait than the template's | `deploy/launcher/test/compose.test.js` | unit |
| AC-4 | by reading: the change adds no sleep and no fixed wait | none | review |
| AC-5 | by reading: the runbook's line | none | review |

## Edge cases

- The first test reads both files and adds up the `stopwaitsecs` of every program, with 10 for a program that sets none.
  The allowance has to be at least 15 seconds more than the sum. It fails if it finds no program or no allowance, so a
  renamed key can't pass.
- A command that passes a longer wait than the template's is allowed.
- The host scripts in `deploy/host/` are read along with the launcher's own commands.

## Test infrastructure

- The launcher's own suites, with their stand-in for Docker that records each command.
- The two files, read from the repo. No container is started.

## Mutations to try

| Break | The test that must fail |
|---|---|
| Remove the allowance from the template | the brain template gives the main container longer to stop than the waits inside it add up to |
| Set it to 150 seconds, which covers the longest wait and not the sum | the same |
| Add a program with no `stopwaitsecs` | the same |
| Raise the database's `stopwaitsecs` to 200 and leave the template | the same |

## How to run

```
npm --prefix deploy/launcher test
node test/brains-launcher-repo.test.js
```

## Verification

The pull request for this change records the run: the test of the template fails on the code before it, and all of
them pass with it. The test of the launcher's commands may pass before the change too, since it guards against a
shorter wait being added. The pull request also lists each command of AC-3 with the wait its container gets.
