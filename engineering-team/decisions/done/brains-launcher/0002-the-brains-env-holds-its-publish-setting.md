# ADR 0002: The brain's own `.env` holds its publish setting

**Status:** Accepted
**Date:** 2026-12-02
**Story:** `engineering-team/stories/brains-launcher/2-keep-the-publish-setting.md`
**Superseded in part by:** ADR `brains-launcher/0003` (2026-12-26, proposed): the Decision (Option A) and the consequence
that a hand edit to `.env` survives a roll. The launch-form box, the local-only default, the raw-string rule and the rule
that only the JSON value `true` turns outside publishing on all stand.

## Context

The launcher writes each brain's `.env` from `renderBrain` (`deploy/launcher/lib/render.js:8`), which always sets
`BRAINSTORM_PUBLISH_LOCAL_ONLY: 'true'` (line 24). The tapestry app treats only the exact string `true` as local-only
(`src/api/publish-policy/index.js:31`), and reads the container's environment before `brainstorm.conf`.

Three paths write `.env` again:
- **create** (`deploy/launcher/backends/compose.js:108`), for a new brain;
- **restore** (`compose.js:124`), used for restoring a destroyed brain (`brains.js:203`), retrying a failed brain that has
  run (`brains.js:159`), and **every roll** (`brains.js:257`). Restore already carries one value over from the old
  `.env`: `NEO4J_PASSWORD`, read with `readEnv` (`compose.js:100`).
- **create after purge**, which deletes the brain's folder, `.env` included, first: retrying a failed brain that never
  ran (`brains.js:162`, `purgeFirst`), and starting fresh (`brains.js:225`).

The launch form is `deploy/launcher/public/index.html:27`, posted by `page.js:211` as `{ slug }` to `POST /api/brains`,
which passes only `parsed.slug` on (`deploy/launcher/lib/http.js:67`). The Retry button posts `{ slug }` too
(`page.js:110`).

Constraint from the story: an owner who edits the line in `.env` by hand keeps that value through rolls and restores.
Until G6.7 ships, that edit is the only way to change a running brain.

No concepts are touched; this is deploy configuration. The concept-graph orientation step does not apply.

## Options considered

### Option A — The brain's `.env` is the record; every rewrite carries its value over
Create takes the launch form's choice. Restore keeps the value already in `.env`, as it keeps `NEO4J_PASSWORD`. A create
after purge reads the value before the purge and writes it back.
- Pros: a hand edit to `.env` survives, as the story requires. One place holds the value, the same place the brain reads
  it from. Matches the existing `NEO4J_PASSWORD` pattern. A brain from before this story needs nothing done.
- Cons: the launcher can't list each brain's setting without reading each `.env`. Nothing needs that today.

### Option B — The launcher's registry holds the setting
Add `publishOutside` to the brain's registry record (`deploy/launcher/lib/registry.js`) at create, and pass it to
`renderBrain` on every write.
- Pros: the launcher knows every brain's setting, and could show it on the page.
- Cons: a hand edit to `.env` is overwritten by the registry's value at the next roll, which fails the story's third
  criterion. Two places would hold the value, and they can disagree. Existing records need a migration or a default.

### Option C — Leave the variable out of the launcher's `.env`
Stop rendering the line and let the brain's own setting decide.
- Pros: the launcher stops owning a brain-level setting.
- Cons: the brain has no other place for it until G6.7 stores it in `settings.json`, so every brain would publish
  outside (the app's default), the opposite of the runbook's choice.

## Decision

We chose **Option A** because it is the only one under which a hand edit survives a roll, and it reuses the pattern
restore already has for `NEO4J_PASSWORD`. The value is carried over as the raw string, not reread as a boolean, so
whatever the brain reads today is what it reads after.

## Consequences

- An owner's choice, made at launch or by a one-time `.env` edit, lasts until they change it.
- A retry and a fresh start keep the brain's earlier choice, and the request's box is never consulted for them. The
  Retry and Start fresh buttons send no box. Launching from the form under the name of one's own failed brain also
  takes the retry path (`brains.js:148`), so the box ticked or left there is ignored too: a retry never changes the
  setting. Changing it after launch stays with G6.7.
- A brain that failed before its first `.env` was written (the launcher restarted while it was still queued, and
  `reconcile()` marked it failed) has no value to keep, so its retry launches local-only. That loses a tick in the safe
  direction.
- When G6.7 stores the owner's switch in `settings.json`, that value wins over the environment, and this line only sets
  a new brain's starting point. Nothing here needs undoing then.
- A malformed or missing field in the create request means local-only. Only the JSON value `true` turns publishing
  outside on, so a bad client can't widen a brain's reach by accident.
- **Firmware reinstall required?** No.

## Implementation notes

- `deploy/launcher/lib/render.js` — `renderBrain` takes `publishLocalOnly`, a string, defaulting to `'true'`, and
  writes it as `BRAINSTORM_PUBLISH_LOCAL_ONLY`. Nothing else in the function changes.
- `deploy/launcher/backends/compose.js`:
  - `create({ slug, ownerPubkey, imageTag, publishLocalOnly = 'true', onPhase })` passes it to `renderBrain`.
  - `restore` passes `publishLocalOnly: env.BRAINSTORM_PUBLISH_LOCAL_ONLY ?? 'true'` from the `readEnv` it already
    does, beside `neo4jPassword`.
  - A new verb, `readPublishLocalOnly(slug)`, returns the raw value from `.env`, or `null` when there is no `.env` or no
    line. Add it to the verbs list in the file's header comment, and update `create`'s line there.
- `deploy/launcher/lib/brains.js`:
  - `create(owner, slug, { publishOutside = false } = {})`. A new brain gets `publishLocalOnly: publishOutside ? 'false'
    : 'true'`.
  - `runCreate` with `purgeFirst` calls `backend.readPublishLocalOnly(slug)` before `backend.purge(slug)`, and passes
    that value, or `'true'` when it is `null`, to `backend.create`. This covers Retry of a brain that never ran and
    Start fresh.
  - Restore paths need no change: the backend carries the value.
- `deploy/launcher/lib/http.js:67` — pass `{ publishOutside: parsed?.publishOutside === true }` to `brains.create`.
- `deploy/launcher/public/index.html` — an unticked checkbox `#publish-outside` in the launch form, labelled "Publish to
  outside relays", with a line under it: "Your brain's Assistant profile and the other events it publishes also go to
  public relays. Left unticked, they stay on your brain's own relay."
- `deploy/launcher/public/page.css` — `label.check` lays the box and its label out on one line, and
  `label.check input { flex: none; }` keeps the page-wide `input` rule (`flex: 0 1 14rem`) from stretching the box.
  Added after review round 1.
- `deploy/launcher/public/page.js:211` — post `{ slug, publishOutside: <the box's checked> }`. Retry (line 110) stays
  `{ slug }`.
- `deploy/RUNBOOK.md` — the "Do new brains publish outside?" row: local-only stays the default; a launch can tick
  "Publish to outside relays"; a brain keeps its value, including a hand edit to `.env`, through rolls and restores.
  "Run one brain yourself" is unchanged.
- Only `staging` carries the launcher; no other long-lived branch needs a port.
- Tests (Phase 3's lane): `render.test.js`, `compose.test.js`, `brains.test.js` and `http.test.js` cover these; the
  fake backend in `deploy/launcher/test/brains.test.js` gains `readPublishLocalOnly`.

## Out of scope

- Showing a brain's setting on the launcher page, and changing it from the launcher after launch.
- The owner's switch in Tapestry's Settings → Relays, and making the router and syncs obey the setting (G6.7).
