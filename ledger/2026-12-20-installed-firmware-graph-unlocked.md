# The installed-firmware graph has no lock: deleting it makes every graph write refuse firmware-unlisted

**Id:** 2026-12-20-installed-firmware-graph-unlocked
**Type:** bug
**Opened:** 2026-12-20 (story firmware-safety-switch #2, ADR firmware-safety-switch/0002 § Consequences)
**Status:** OPEN
**Done:** —

The installed-firmware graph (`39999:<SBA>:installed-firmware`, the list `src/lib/installedFirmware.js` reads) isn't named on its own list, so none of firmware's four locks covers it, with firmware safety on or off. Deleting it leaves the instance with no list, and every graph write then refuses `firmware-unlisted` until `installed-firmware-list` runs again.

This gap is from before the safety switch and outside it. The switch's only change near it: while firmware safety is off, delete-set's and delete-concept's `in-use` check doesn't count the list's naming an address as a use (ADR 0002 Amendment 1 item 1, as Amendment 2 item 1 limits it). With safety on, the list counts as a use, as before. The fix shape is a guard of its own for the list's node, whatever the switch says.

**Pointer:** `engineering-team/decisions/firmware-safety-switch/0002-safety-switch-opens-firmware-guards.md`, Consequences, "Follow-ups and limits"; `src/lib/installedFirmware.js` `listAddress()`.
