# Test Plan: Story 3: The registry holds a brain's choices

**Story:** `engineering-team/stories/brains-launcher/3-the-registry-holds-a-brains-choices.md`
**ADR:** `engineering-team/decisions/brains-launcher/0003-the-registry-holds-each-brains-choices.md`
**Date:** 2026-12-26
**State:** Planned before the code.

## Coverage map

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| AC-1 | a launch records private and writes it to `.env` | `deploy/launcher/test/brains.test.js` | integration |
| AC-1 | the form has no box for it, and a request that names a read access is ignored | `deploy/launcher/test/http.test.js` | integration |
| AC-2 | update, restore and a retry that keeps the data write what the record holds, and a brain that starts over writes private | `deploy/launcher/test/brains.test.js` | integration |
| AC-2 | a brain whose container is missing is started from files written from its record | `deploy/launcher/test/compose.test.js` | integration |
| AC-2 | choices survive a reload, a status change and a patch of another field | `deploy/launcher/test/registry.test.js` | unit |
| AC-2 | every variable the launcher writes for a brain is named in the template | `deploy/launcher/test/render.test.js` | unit |
| AC-3 | a missing or unknown read access throws before a file is written or a container touched | `deploy/launcher/test/render.test.js` | unit |
| AC-3 | a publish setting that isn't text on one line throws before a file is written | `deploy/launcher/test/render.test.js` | unit |
| AC-3 | a record holding both upgrade dates is refused | `deploy/launcher/test/render.test.js` | unit |
| AC-3 | an upgrade date that contradicts readAccess is refused | `deploy/launcher/test/render.test.js` | unit |
| AC-3 | Start fresh and Retry validate choices before deleting data | `deploy/launcher/test/brains.test.js` | integration |
| AC-4 | an old record in each status becomes private, dated, with its publish setting | `deploy/launcher/test/brains.test.js` | integration |
| AC-4 | a second start changes no byte of the registry file | `deploy/launcher/test/brains.test.js` | integration |
| AC-4 | in the real server, the marks are on disk before the control socket answers | `deploy/launcher/test/control.test.js` | integration |
| AC-4 | with a registry it can't write, the launcher exits and answers nothing | `deploy/launcher/test/control.test.js` | integration |
| AC-4 | H3: the roll script takes the lock, brings the checkout and the timer up to date, then the edge, then rolls and prunes | `test/brains-roll-script.test.js` | integration |
| AC-5 | an old record whose name is on the list becomes public, dated; no record has both dates | `deploy/launcher/test/brains.test.js` | integration |
| AC-5 | an empty list keeps no brain open and logs it; a missing or invalid list or non-object launcher.json throws | `deploy/launcher/test/config.test.js` | unit |
| AC-5 | when nothing needs marking, the keep-open list is neither read nor logged | `deploy/launcher/test/brains.test.js` | unit |
| AC-5 | a `launcher.json` that can't be read stops the launcher, and nothing is marked | `deploy/launcher/test/control.test.js` | integration |
| AC-5 | a missing, invalid or unknown keepPublicAtUpgrade stops adoption before marking any record | `deploy/launcher/test/brains.test.js` | integration |
| AC-5 | a listed name that is live and already marked is accepted, logged, and left unchanged | `deploy/launcher/test/brains.test.js` | integration |
| AC-5 | the list is changed after the marking, and no record changes at the next start | `deploy/launcher/test/brains.test.js` | integration |
| AC-5 | after the marking and an update, the brain on the list starts with public and the other with private | `deploy/launcher/test/brains.test.js` | integration |
| AC-6 | each marked brain has its sentence on its row | `deploy/launcher/test/http.test.js` | integration |
| AC-6 | before its own update a closed brain's row says that it will be set to private at its next update | `deploy/launcher/test/http.test.js` | integration |
| AC-6 | a failed marked brain's row says it becomes private when started again with Retry | `deploy/launcher/test/http.test.js` | integration |
| AC-6 | a stopped marked brain's row says it becomes private when it is restored | `deploy/launcher/test/http.test.js` | integration |
| AC-6 | after its own update a closed brain's row says that the update set it to private | `deploy/launcher/test/http.test.js` | integration |
| AC-6 | the update names the brains closed and the brains left open, also when it stops early or its pull fails | `deploy/launcher/test/control.test.js` | integration |
| AC-6 | the list's last column says it, with the date | `deploy/launcher/test/control.test.js` | integration |
| AC-7 | a hand edit is replaced at the next write, and the log names the line without its value | `deploy/launcher/test/brains.test.js` | integration |
| AC-8 | the password is carried across, and the registry file never holds it | `deploy/launcher/test/registry.test.js` | unit |
| AC-9 | a create and a restore finish when only the health check answers a stranger | `deploy/launcher/test/compose.test.js` | integration |

## Edge cases

- A record whose `.env` is missing or can't be read. The marking of the others goes on.
- A name on the list in another letter case. It doesn't match.
- A registry where some records have choices already. Only the others change.
- An update with no marked brain. It prints nothing about marks.

## Test infrastructure

- The launcher's own suites, with their stand-in for Docker.
- The real `server.js` as a child process, with temporary folders.

## How to run

```
npm --prefix deploy/launcher test
node test/brains-launcher-repo.test.js
```

## Verification

The pull request for this change records the run: the tests for new behaviour fail on the code before it, and all of them pass with it.
