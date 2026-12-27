# Test Plan: Story 7: The record follows the owner's choice

**Story:** `engineering-team/stories/brains-launcher/7-the-record-follows-the-owners-choice.md`
**ADR:** `engineering-team/decisions/brains-launcher/0003-the-registry-holds-each-brains-choices.md`
**Date:** 2026-12-26
**State:** Planned before the code.

## Coverage map

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| AC-1 | a running brain is asked before an update, a destroy and a purge, from inside its container | `deploy/launcher/test/brains.test.js` | integration |
| AC-1 | the question is one command inside the container, to the app's own port | `deploy/launcher/test/compose.test.js` | unit |
| AC-2 | the owner's choice, private or public, is recorded, clears both marks, and is written in the same update | `deploy/launcher/test/brains.test.js` | integration |
| AC-3 | an answer from another source, no answer, and an answer that makes no sense leave the record alone | `deploy/launcher/test/brains.test.js` | integration |
| AC-3 | each kind of answer reads as valid or as no answer, and none throws | `deploy/launcher/test/compose.test.js` | unit |
| AC-4 | no answer stops nothing, and the output names each difference and each silence | `deploy/launcher/test/control.test.js` | integration |
| AC-5 | a brain its owner closed comes back private after a destroy and a fresh start | `deploy/launcher/test/brains.test.js` | integration |
| AC-5 | a stopped brain that is started fresh isn't asked, and uses its record | `deploy/launcher/test/brains.test.js` | integration |
| AC-6 | the runbook says when the launcher asks | `test/brains-launcher-repo.test.js` | unit |

## Edge cases

- A brain on an image that has no such route.
- A brain that is stopped when it is destroyed.
- The owner changes the choice while the update is running. The next question finds it.

## Test infrastructure

- The launcher's own suites, with a stand-in for Docker that plays the brain's answer.

## How to run

```
npm --prefix deploy/launcher test
node test/brains-launcher-repo.test.js
```

## Verification

The pull request for this change records the run: the tests for new behaviour fail on the code before it, and all of them pass with it.
