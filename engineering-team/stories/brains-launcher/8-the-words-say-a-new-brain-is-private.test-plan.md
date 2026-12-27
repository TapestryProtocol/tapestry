# Test Plan: Story 8: The page and the runbook say that a new brain is private

**Story:** `engineering-team/stories/brains-launcher/8-the-words-say-a-new-brain-is-private.md`
**ADR:** `engineering-team/decisions/brains-launcher/0003-the-registry-holds-each-brains-choices.md`
**Date:** 2026-12-26
**State:** Planned before the code.

## Coverage map

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| AC-1 | the page has the new sentence and not the old one | `deploy/launcher/test/http.test.js` | integration |
| AC-2 | the runbook's opening has the new sentences, and keeps what it says about isolation and root | `test/brains-launcher-repo.test.js` | unit |
| AC-3 | the runbook's steps for the database page and for a try from outside say to sign in, or to expect a refusal | `test/brains-launcher-repo.test.js` | unit |
| AC-4 | no current document or page has the old sentence | `test/brains-launcher-repo.test.js` | unit |

## Edge cases

- Finished stories, records and audits are left out of the search on purpose. The test lists what it leaves out.

## Test infrastructure

- Text checks only. That the words are true rests on story 4's check, run on a private brain before the merge.

## How to run

```
node test/brains-launcher-repo.test.js
npm --prefix deploy/launcher test
```

## Verification

The pull request for this change records the run: the tests for new behaviour fail on the code before it, and all of them pass with it.
