# Story 10: A new brain on firmware v2

**Status:** Done
**Created:** 2026-12-28
**Type:** Feature
**Epic:** `brains-launcher`
**Book:** none
**Depends on:** story 3.

## Background

A brain is one hosted Tapestry instance. The launcher keeps a record of each brain's choices and writes the brain's files
from it. Every record says firmware v1, which installs itself at the first start. The app also runs firmware v2: nothing
installs at the start, and the owner installs from the Set up page inside the brain, from addresses the server is given
(`docs/first-install/README.md`).

## User-facing description

As the operator of the launcher, I want to choose the firmware that new brains start on, so that a new brain can be on v2
while every existing brain stays as it is.

## Acceptance criteria

- [ ] **AC-1 The config names it.** `launcher.json` takes `newBrainFirmware` (`v1`, the default, or `v2`), `setupWarp`,
      `setupWefts`, `setupPacks` and `setupTexts`. A bad value is refused with a message that names the key and holds no
      address. With `v2`, `setupWarp` and `setupWefts` must be set.
- [ ] **AC-2 A brain takes it when its data starts empty.** That is a first launch, Start fresh, and a Retry that deletes
      the data. An update, a restore, a reconcile, a destroy and a Retry that keeps the data leave the record's firmware
      alone. A record that names no firmware is read as v1 and is not rewritten. Any other value is refused.
- [ ] **AC-3 The files follow the record.** A v2 brain's `.env` has `TAPESTRY_FIRMWARE=v2`,
      `TAPESTRY_FIRMWARE_ON_BOOT=false` and the four addresses the config holds when the file is written. A v1 brain's has
      what it had, with `TAPESTRY_FIRMWARE=v1` and four empty addresses, which the app reads as unset.
- [ ] **AC-4 A hand edit is replaced.** An update replaces a hand edit of `TAPESTRY_FIRMWARE` from the record and says so.
      The first update after this change prints no such notice for an existing brain. It restarts each one once, because
      the container's settings have new lines.
- [ ] **AC-5 The launch says what is true.** A v2 launch says that it takes a minute or two. A v1 launch says what it said.
- [ ] **AC-6 The list shows it.** `cli.js list` ends a v2 brain's line with `firmware v2`. A v1 brain's line is unchanged.

## Concepts touched

None. This is deployment configuration for the launcher in `deploy/`.

## Out of scope

- Moving an existing brain to v2.
- A choice of firmware on the launcher's page.
- Installing for the owner.
- Hosting the files.

## Linked artifacts
- ADR: none. The firmware is already one of the choices ADR `brains-launcher/0003` keeps in the record.
- Test plan: `engineering-team/stories/brains-launcher/10-a-new-brain-on-firmware-v2.test-plan.md`
- Review: `engineering-team/reviews/brains-launcher/10-a-new-brain-on-firmware-v2.md`
