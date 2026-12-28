# Test Plan: Story 10: A new brain on firmware v2

**Story:** `engineering-team/stories/brains-launcher/10-a-new-brain-on-firmware-v2.md`
**ADR:** none
**Date:** 2026-12-28

## Coverage map

Every file is in `deploy/launcher/test/`, and every test is a unit test.

| Criterion | Test name | Test file |
|---|---|---|
| AC-1 | #10: new brains are on firmware v1 by default, with no setup addresses | `config.test.js` |
| AC-1 | #10: a v2 default loads with its addresses, and the packs and texts may be empty | `config.test.js` |
| AC-1 | #10: a bad firmware or address is refused by its key, without the address, and a reload keeps the last good config | `config.test.js` |
| AC-2, AC-3, AC-6 | #10: a launch takes its firmware from the config, and is v1 by default | `brains.test.js` |
| AC-2, AC-3 | #10: start fresh takes the firmware the config names now, in both directions | `brains.test.js` |
| AC-2, AC-3 | #10: a retry that deletes the data takes the firmware the config names now, and one that keeps it does not | `brains.test.js` |
| AC-2, AC-3, AC-4 | #10: an update, a reconcile, a destroy and a restore leave an existing v1 brain on v1 | `brains.test.js` |
| AC-2 | #10: any firmware but v1 and v2 throws before a file is written | `render.test.js` |
| AC-3 | #10: a v2 record writes the firmware, no install at start, and the config's four addresses | `render.test.js` |
| AC-3 | #10: a v1 record, or one with no firmware, writes v1, the install at start, and four empty addresses | `render.test.js` |
| AC-3 | the template passes the entrypoint its variables | `render.test.js` |
| AC-3 | #10: an update of a v2 brain writes the addresses the config holds now | `brains.test.js` |
| AC-4 | #10: a hand edit of the firmware in .env is replaced from the record, with the notice | `brains.test.js` |
| AC-5 | #10: a v2 launch says it takes a minute or two, and a v1 launch says what it said | `compose.test.js` |
| AC-6 | #10: list names the firmware of a v2 brain, and leaves a v1 brain's line as it was | `control.test.js` |

The restart in AC-4 is checked by reading, since no test here starts a container.

## How to run

```
node --test "deploy/launcher/test/*.test.js"
```

## Verification

Each test above fails on the code before this change and passes with it.
