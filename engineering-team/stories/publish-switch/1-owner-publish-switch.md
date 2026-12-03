# Story 1: The owner's switch for publishing to outside relays

**Status:** Approved
**Created:** 2026-12-02
**Type:** Feature

## Background

Whether a Tapestry instance sends its events to relays other than its own is set only by
`BRAINSTORM_PUBLISH_LOCAL_ONLY`, in the container's environment or `brainstorm.conf`, read by `isPublishLocalOnly()`
(`src/api/publish-policy/index.js`) and surfaced by `GET /api/publish-policy` as `allowExternalPublish`. No page changes
it. An owner who wants their Assistant's profile on outside relays, or wants an instance kept private, needs a shell
on the server and a container recreate. The Assistant profile page says "This instance is set to publish locally
only…" and offers no way to change it.

A Tapestry instance is a local-first personal knowledge graph (BIBLE §30). Whether its contents stay private or are
shared is its owner's choice, and that choice can change. So the flag is no longer only an operator's safeguard for a
test box (ADR `event-tagging/0002`).

Loom task G6.7, from proposal P-175, in David's words: "an owner-only switch. And I think somewhere in settings, such
as at /tapestry/settings/relays, would make more sense than to put it on my Tapestry Assistant's page." ngit issue
`8c5a6972` asks for the same switch.

What makes the switch a guarantee today, and what doesn't:
- Every server-side publisher already asks `isPublishLocalOnly()` at publish time, except that
  `src/api/dlist-curation/index.js` keeps its own copy of it.
- The browser asks `/api/publish-policy` once per page load, keeps the answer for the life of the page, and publishes
  outside anyway when it can't read it (`ui/src/utils/nostrPublish.js`). A switch on a settings page would read as a
  promise this doesn't keep.
- The strfry router and the negentropy syncs never ask. That is story 2.

The brains launcher keeps each brain's `BRAINSTORM_PUBLISH_LOCAL_ONLY` line across restores and rolls (brains-launcher
#2). Its ADR (`brains-launcher/0002`) already says that once this switch exists, its value wins over the environment
and the launcher's line only sets a new brain's starting point. So this story doesn't change the launcher.

**Settled with David before drafting (2026-12-02):** the owner's switch wins over the environment and `brainstorm.conf`;
the operator's value is the starting point until the owner first uses the switch. (ngit issue `8c5a6972` proposed the
reverse, an operator lock. Not chosen.)

## User-facing description

As the owner of a Tapestry instance, I want a switch in Settings → Relays that decides whether my instance sends its
events to outside relays, so that I choose whether what I make stays on my own relay or is shared, without a shell on
the server.

## Acceptance criteria

- [ ] **AC-1: The switch.** Given the owner is signed in, when they open `/tapestry/settings/relays`, then they see a
      "Publish to outside relays" switch showing the instance's current state. When they change it and confirm, then
      the page shows the new state, and `GET /api/publish-policy` answers with it on the next request, with no
      restart. Before the change takes effect, the owner is told:
      - turning publishing on: it isn't retroactive (what was made while it was off stays on this instance), and from
        then on new events also go to outside relays;
      - turning it off: what has already been published can't be recalled.
- [ ] **AC-2: Where the value lives, and what wins.** Given the owner has set the switch, then the value is in the
      instance's `settings.json`, survives a container restart and a launcher restore, and wins over
      `BRAINSTORM_PUBLISH_LOCAL_ONLY` in the environment or `brainstorm.conf`, either way. Given the owner has never set
      it, then the instance behaves exactly as today: the environment, then `brainstorm.conf`, where only the exact
      string `true` means local-only, else publishing outside.
- [ ] **AC-3: Only the owner.** Given a caller who is not the owner (an admin, a customer, a signed-in guest or a
      signed-out visitor), when they try to change the value by any route, `PUT /api/settings` and
      `DELETE /api/settings/*` included, then they are refused and the value doesn't change. A direct-local caller on
      the instance keeps the right, as for the admin list. An admin sees the current state on the Relays page with
      "Only the owner can change this" and no working switch.
- [ ] **AC-4: Server-side publishes obey it at once.** Given the owner has just changed the switch, then the next
      server-side publish follows the new value with no restart: the Assistant's profile, duty menu, relay list,
      self-map and identification taggings; the DList curation header and update; and the export operation.
- [ ] **AC-5: Browser publishes obey it, and fail closed.** Given a page opened before the owner changed the switch,
      when it next publishes, then it follows the new value without a reload. Given the browser can't read the policy,
      then it sends nothing to outside relays, and the publish report says it was kept on this instance.
- [ ] **AC-6: The Assistant page points to it.** Given the instance is local-only, when the owner views their
      Assistant's profile page (`/assistant/profile`), then the local-only line links to the switch on Settings →
      Relays. Anyone else who sees that line gets no link. The Assistant page hosts no switch.

## Concepts touched

None. This is instance configuration; no concept, element or firmware definition changes.

## Out of scope

- **The router, the negentropy syncs and the legacy kind-10040 publish routes obeying the switch** — story 2.
- Changing the brains launcher. Its line stays a new brain's starting point (ADR `brains-launcher/0002`).
- Showing the state outside Settings (beside the avatar menu, for instance) and asking the question during first-run
  setup (ngit issue `8c5a6972` items 3, `d6398202`).
- Which outside relays are used when publishing is on. Each publisher's relay list stays as it is.
- Republishing what was made while local-only, after the owner turns publishing on.
- An operator lock that keeps the owner from turning publishing on (decided against, above).

## Open questions

None open. The precedence question the Loom task left for the ADR was settled with David before drafting (above).

## Linked artifacts

- ADR: `engineering-team/decisions/publish-switch/0001-the-owners-switch-lives-in-settings-json.md`
- Test plan: `engineering-team/stories/publish-switch/1-owner-publish-switch.test-plan.md`
- Review: `engineering-team/reviews/publish-switch/1-owner-publish-switch.md` (round 1: CHANGES_REQUESTED — the publish-policy docs contradict the code)
