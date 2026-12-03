# Story 2: The router, the syncs and the legacy kind-10040 routes obey the switch

**Status:** Done
**Created:** 2026-12-02
**Type:** Feature

## Background

Story 1 gives the owner a switch for publishing to outside relays. "Local-only" must then mean that nothing of this
instance's leaves it, not only the app's own event-by-event publishes. Today these never check the policy (inventory
taken 2026-12-02 on `staging` `e2cc19b51`):

- **The strfry router** (`src/api/strfry/routerConfig.js`, run by supervisord). Each enabled stream with direction `up`
  or `both` sends every local event matching its filter to its relays. The config is rewritten from
  `router-state.json` on every boot, and on each save, toggle, restart and restore from the Relays page. Five of the
  seven presets upload (`setup/router-presets.json`): `dcosl`, `trustedLists`, `WoT` and `treasureMaps` both ways,
  and `trustedAssertions` up only. All are off until the owner turns one on, and the page's new-stream form starts at
  `both`.
- **Negentropy syncs.** A sync run from the Relays page (`POST /api/strfry/negentropy-sync` and its stream variant)
  can be `up` or `both`. Saved presets can be too (`negentropyPresets.js`), and the scheduled task
  `syncNegentropyPresets` runs them every six hours once enabled. A `both` sync passes no `--dir`, so strfry uploads.
- **The legacy kind-10040 routes**: `POST /api/publish-signed-kind10040`, `POST /api/create-and-publish-kind10040`
  (both run `bin/brainstorm-create-and-publish-kind10040.js`) and `POST /api/publish-kind10040-event`
  (`src/algos/nip85/publish_nip85_10040.mjs`), used by the legacy `public/pages/*.html`. They send to the NIP-85 and
  general-purpose relays.

Re-checked 2026-12-03 on this branch after story 1: nothing else on the server sends outside without asking. The
scheduled downloads (`syncPersonal`, `syncProfiles`, `syncWoT`, the batch sync, the search-index refresh) all run
`--dir down`. `POST /api/publish-kind30382` writes the owner's scores only to this instance's relay, and they reach
outside relays through the router's `trustedAssertions` preset, so AC-1 covers them.

**Settled with David (2026-12-02):** while local-only is on, uploading streams, syncs and presets go download-only.
Nothing the owner saved is refused or lost, so turning local-only off restores them as they were. (ngit issue
`8c5a6972` proposed refusing to save or run them. Not chosen.)

## User-facing description

As the owner of a Tapestry instance, when I keep my instance local-only, I want nothing of mine to leave it, including
through the router and the syncs, so that the switch means what it says.

## Acceptance criteria

- [ ] **AC-1: The running router.** Given local-only is on, then the running router sends no events out: a `both`
      stream only downloads, and an `up` stream sends nothing. When the owner turns local-only on, the running router
      stops sending within a few seconds, with no other action from them. When they turn it off, each stream runs in
      the direction they saved.
- [ ] **AC-2: The router at boot and on every change from the page.** Given local-only is on, when the container
      starts, or the owner saves, toggles, restarts or restores the router from the Relays page, then the router it
      starts obeys AC-1, and the streams' saved directions are kept unchanged.
- [ ] **AC-3: Syncs and presets.** Given local-only is on, when a negentropy sync runs, from the Relays page, a saved
      preset or the scheduled task, then nothing is uploaded: a `both` sync runs as `down`, and an `up` sync sends
      nothing and answers that it was skipped because the instance is local-only. Saved presets keep their directions.
- [ ] **AC-4: The legacy kind-10040 routes.** Given local-only is on, then the three kind-10040 routes send only to this
      instance's own relay, and their answers say so.
- [ ] **AC-5: The page says why.** Given local-only is on, then the Relays page's router and sync sections say that
      uploads are paused while the instance is local-only, and each uploading stream and preset shows it runs
      download-only for now.

## Concepts touched

None. Relay configuration only.

## Out of scope

- The switch itself, its storage and the browser and server publishers — story 1.
- `public/kg/`, a stale built SPA bundle that is still served and publishes without asking the policy; the orphaned
  scripts `src/manage/negentropySync/syncDCoSL.sh` and `src/pipeline/batch/negentropySync.sh`; the unreferenced
  `setup/strfry-router-tapestry.config`; the bare-metal systemd router config `setup/strfry-router-install.config`; and
  `src/algos/nip85/publish_nip85_30382.js`, which sends to outside relays without asking but is reached only through
  `publishNip85_deprecating.sh`, which nothing calls (found in story 1's review).
  Each gets an `OPEN.md` row: remove or gate them in their own change.
- Changing which relays the presets name, or their default directions.

## Open questions

None open.

## Linked artifacts

- ADR: `engineering-team/decisions/done/publish-switch/0002-uploads-run-download-only-while-local-only.md`
- Test plan: `engineering-team/stories/done/publish-switch/2-router-and-syncs-obey.test-plan.md`
- Review: `engineering-team/reviews/done/publish-switch/2-router-and-syncs-obey.md`
