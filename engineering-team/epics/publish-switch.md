# Epic: The owner's publish switch

**Status:** Done
**Book:** `engineering-team/audits/publish-switch/book.md`
**Loom:** G6.7 (`https://loom.brainstorm.world/t/G6.7`), capability G6 "Personal and agent-owned instances", milestone M6.

Whether an instance sends its events to relays other than its own has been deployment configuration only:
`BRAINSTORM_PUBLISH_LOCAL_ONLY`, read from the container's environment and then `brainstorm.conf`
(`src/api/publish-policy/index.js`). This epic gives the instance's owner a switch for it in Settings → Relays, stored
in the instance's `settings.json`, and gives "local-only" one meaning everywhere an event can leave the instance.

## Stories

1. `engineering-team/stories/done/publish-switch/1-owner-publish-switch.md` — the switch, its storage, the server's and
   the browser's publishes, and the Assistant page's link.
2. `engineering-team/stories/done/publish-switch/2-router-and-syncs-obey.md` — the router, the negentropy syncs and the
   legacy kind-10040 routes obey it.

Both land on one branch, `G6.7-owner-publish-switch`, in one pull request for G6.7 (David, 2026-12-02).
