# A kernel concept's header that the installed-firmware list doesn't name can be deleted, with firmware safety on or off

**Id:** 2026-12-20-unlisted-kernel-header-deletable
**Type:** bug
**Opened:** 2026-12-20 (story firmware-safety-switch #2, ADR firmware-safety-switch/0002 § Consequences)
**Status:** OPEN
**Done:** —

delete-concept's firmware lock asks whether the installed-firmware list names the concept's header (`K.isFirmware`). A header at one of the kernel's slugs (`KERNEL.slugs` in `src/lib/installedFirmware.js`) that the list doesn't name, such as one made before the instance had a list, isn't firmware's by that test. So delete-concept deletes it while firmware safety is on, and the load-bearing check, which runs only past the lock with safety off, never sees it either. Every write that needs that concept then refuses `not-installed` until the next firmware install makes it again.

One case differs: when the list names the concept's other parts (its core nodes) but not its header, delete-concept with safety on refuses `in-use`, because the list counts as a use while safety is on (ADR 0002 Amendment 2 item 1). With safety off, that delete goes through.

This gap is from before the safety switch, which left it alone on purpose: AC-1 of story firmware-safety-switch #2 allows no new refusal with safety on, and a check with safety off alone would be stricter than safety on. The fix shape is a refusal for a kernel concept's address whatever the list says, decided in a story of its own (it changes what safety on refuses).

**Pointer:** `engineering-team/decisions/firmware-safety-switch/0002-safety-switch-opens-firmware-guards.md`, Consequences, "Follow-ups and limits"; `src/operations/catalog/graph/delete-concept.js`.
