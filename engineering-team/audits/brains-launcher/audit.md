# Build Audit: A team member launches their own brain

**Book:** `engineering-team/audits/brains-launcher/book.md`
**Date:** 2026-12-02
**Branch / commit range:** `b078b81a4^..8244ee1b6` on `staging` (the first launcher commit through the merge of
TapestryProtocol/tapestry#244)
**Provenance:** Acceptance-frame
**Confidence:** high. Every frame item was checked on the droplet, and story 2's criteria were checked there again on
2026-12-02.

## 1. What shipped

- An internal launcher at `tapestry.ninja`. An allowlisted team member signs in with a nostr key, picks a name, and gets
  their own Tapestry instance at `<slug>.tapestry.ninja`, owned by that key and starting blank. —
  `stories/done/brains-launcher/1-launch-a-brain.md`
- Destroy keeps a brain's data for a seven-day grace week; restore brings it back; the owner can start fresh early. A
  brain that never ran is removed outright. — story 1
- Every push to `staging` that changes what a brain runs builds the images and rolls every brain, one at a time, stopping
  at the first that doesn't come back. — story 1, ADR 0001 amendments 1 and 2
- The droplet comes back from a reboot with no hands. — story 1
- Neo4j Browser can connect to a brain through Caddy at `/browser/` with `bolt+s://`. — story 1 review, "Added after
  the first merge"
- A launch can tick "Publish to outside relays". A brain keeps its publish setting, a hand edit to `.env` included,
  through every roll, restore, retry and fresh start. — `stories/done/brains-launcher/2-keep-the-publish-setting.md`

## 2. Epics & stories rolled up

### Epic: `brains-launcher`
| Story | Delivered | Status | Review |
|---|---|---|---|
| #1 launch-a-brain | The launcher, the edge stack, the per-brain compose template, the CLI, the roll, the reaper, and the self-hoster changes to the entrypoint | Done | `reviews/done/brains-launcher/1-launch-a-brain.md` (PASS) |
| #2 keep-the-publish-setting | The brain's `.env` holds its publish setting; the launch form's box (Loom G6.6) | Done | `reviews/done/brains-launcher/2-keep-the-publish-setting.md` (round 1 CHANGES_REQUESTED, round 2 PASS) |
| doc lane: launcher-volume-check-args | The destroy test reads whole arguments, so a temp folder starting with `v` can't fail it | Done | `reviews/done/brains-launcher/launcher-volume-check-args.md` (PASS) |

## 3. As-built inventory

- **User-facing:**
  - The launcher page (`deploy/launcher/public/`): sign in with NIP-07; a launch form with a name and the "Publish to
    outside relays" box; each of the signer's brains with Destroy, Restore, Retry and Start fresh.
  - The signed launcher API (`deploy/launcher/lib/http.js`): `POST /api/brains`, `GET /api/brains/<slug>/status`, and
    destroy, restore and purge routes. It answers 401 for bad or stale signatures, 403 off the allowlist, and
    named refusals for a bad or reserved slug or a full cap.
  - The CLI (`deploy/launcher/cli.js`) and the runbook (`deploy/RUNBOOK.md`).
  - On every instance, not just brains: `GET /api/ready` (new and public), and `/api/owner-info` reports the real npub.
- **Domain:** no concepts touched; no firmware change; no firmware reinstall. A brain installs firmware on its own
  first boot.
- **Data & contracts:**
  - Each brain's `.env` (`deploy/launcher/lib/render.js`), including `BRAINSTORM_PUBLISH_LOCAL_ONLY` (ADR 0002).
  - The launcher's registry of brains (`deploy/launcher/lib/registry.js`).
  - `deploy/templates/brain.compose.yml`: one network, Redis and Neo4j, plus volumes, per brain. No published ports.
  - Edge: Caddy with on-demand TLS for `*.tapestry.ninja` and its own certificate for `www` (`deploy/edge/`).
  - `.github/workflows/publish-image.yml`: builds both images on a push to `staging` whose paths a brain runs, then
    rolls, then prunes.
  - The entrypoint sizes Neo4j from the container's memory limit when one is set, and is unchanged when none is.

## 4. Deviations from intent

| # | Specified (anchor) | Built | Type | Rationale (source) | Product impact | Carry-forward |
|---|---|---|---|---|---|---|
| 1 | Spec: a launch is `running` in under three minutes | 8 to 10 minutes; the page says 15 is the limit | constraint-discovered | The firmware install is real work on a cold Neo4j, timed at 402 to 487 s; three times the heap made no difference (ADR 0001 Consequences). The owner accepted it on 2026-11-04. | A person waits several minutes on their first launch | A shared pre-built starting point (ADR 0001 Consequences) |
| 2 | Frame: "one roll takes all three forward"; ADR 0001: brains ride `main` | Brains follow `staging`, and only a push that changes what a brain runs rolls them | intentional-change | ADR 0001 amendments 1 (Vinney asked, Avi chose) and 2 (Avi asked), 2026-11-08 | A team member's brain changes with every relevant `staging` merge | — |
| 3 | Frame: nothing about outside publishing; the runbook chose local-only for every brain | Story 2: a launch chooses, and the brain keeps its choice through rolls and restores | added-beyond-scope | Before story 2 every roll rewrote the line to `true`, undoing any hand edit (story 2; ADR 0002) | An owner can have a brain whose Assistant profile reaches public relays | Changing it after launch from the brain's own Settings is Loom G6.7 |
| 4 | Frame: the owner can reach their brain's data | Neo4j Browser at `/browser/`, with Bolt through port 443 | added-beyond-scope | Story 1 review, "Added after the first merge"; ADR 0001 Consequences | The owner can query their graph directly | — |
| 5 | Story 1 AC 10: honest about reach | A brain's contents are public to anyone with its URL; the page and runbook say so | interpretation | ADR 0001 Consequences; story 1 Out of scope | Nothing in a brain is private | Making a brain's contents private (story 1 Out of scope) |

**Undocumented work**
- `95d3ad3ae` and `96e7ee6a6` (2026-11-06): the image workflow can be run by hand on `staging`, with a changelog row.
  No story or ADR text covers it; ADR 0001's amendment 1, two days later, mentions only a hand run on `main`. It is
  small, and the changelog row says what it does.

## 5. Quality state at close

- Test gate over this close's tree, after the flip and the epic close-out (worktree, `node_modules` linked to the main
  checkout): `20261203T031510Z-88284-de31 … on e2cc19b5+dirty — FAIL, exit 1, 9157 passed, 103 failed, 605 skipped,
  492/492 suites`. Every suite this book owns passes: `brains-launcher-service` 159/159, `brains-launcher-repo` 31/31,
  `score-auto-sync` 6/6, `harness-lint` 85/85. The close changes only docs, four comment lines and folder moves, so
  none of the 18 failing suites can come from it:
  - the eight `operations/export/*` suites: `micromark` is missing (OPEN.md row `2026-12-03-main-checkout-lacks-micromark`);
  - `router-stream-limit-on-connect`: macOS `sed` (story 1 review);
  - eight live-tier suites (`unified-tag-index`, `event-less-create-set`, `break-a-goal-into-pieces`,
    `sessions-read-the-brain`, `the-proposal-loop`, `teach-it-what-matters`, `trusted-dictionary`,
    `site-trust-signals`): they run against the local `:7778` stack, which serves the main checkout (OPEN.md row
    `2026-09-20-live-tier-fails-on-stale-stack`);
  - `operations/lifecycle/migrate-job` K3 and K4 (backup and restore count by the rule's index walk): not attributed
    here beyond that the close's diff can't reach them.
- Launcher suite: 159 of 159 at story 2's PASS; the root gate runs it through `test/brains-launcher-service.test.js`.
- Live checks on 2026-12-02 (story 2): a brain launched with the box ticked answered `allowExternalPublish: true`, and
  still did after a destroy and restore. The roll after the merge left david, avi and vinney at `false`.
- Accepted, not changed (story 1 review): anyone with write access to the repo can read the droplet's root key from a
  branch workflow; `appleboy/ssh-action@v1` is a movable third-party tag; re-running an old workflow run moves every
  brain back to old code (the runbook warns).
- Open rows: `2026-11-16-launcher-tests-leave-temp-folders` (the launcher tests leave 104 temp folders a run, and a long
  `TMPDIR` breaks `control.test.js`).
- Debt from ADRs: one brain filling the shared disk affects all of them, and the disk floor is checked only before a
  create (ADR 0001).

## 6. Carry-forward register

- [ ] The owner's outside-publishing switch in a brain's Settings → Relays, and the router and syncs obeying it — Loom
  G6.7 (§4 #3; story 2 Out of scope). Both stories passed review on branch `G6.7-owner-publish-switch` (2026-12-03); its book is closing; not yet on `staging`.
- [ ] A shared pre-built starting point, to bring a first launch under the original three minutes (§4 #1).
- [ ] Making a brain's contents private (§4 #5; story 1 Out of scope).
- [ ] Story 1's other out-of-scope items: the MCP-or-CLI question for agents, the social switch, a second backend,
  backups and monitoring, a page for stopped brains, per-brain version pinning, and editing the allowlist from the page.
- [ ] Showing a brain's publish setting on the launcher page (ADR 0002 Out of scope).
- [ ] Disk: a per-brain limit, or a floor checked beyond create (ADR 0001 Consequences).
- [ ] The droplet's root key readable from a branch workflow, and the movable `appleboy/ssh-action@v1` tag (story 1
  review, accepted; sibling deploy workflows share it).
- [ ] The launcher tests' temp folders — OPEN.md row `2026-11-16-launcher-tests-leave-temp-folders`.

## 7. Process findings (harness)

`scripts/harness-stats.sh` at the retro: 373 reviews decided, kick-back rate 0%, churn 3; books 13 open and 99 closed;
median story cycle time 0 days. This book's three reviews: two PASS on the first round, one (story 2) on the second.

| Finding | Source | Terminal state |
|---|---|---|
| The review brief and the test plan shared one unchecked claim, that the root gate and CI don't run the launcher suite; the round-1 review repeated it | Story 2 review, round 2 "Harness friction" 1 and R2-1 | declined: the Reviewer's rule to run the gates and not trust them is what caught it in round 2, and the test plan was corrected then. A new rule would restate that one. |
| A worktree whose `node_modules` links to the main checkout fails 8 `operations/export/*` suites on a missing `micromark`, and every reviewer re-attributes them by hand | Story 2 review, round 1 "Harness friction" 2 | OPEN.md row `2026-12-03-main-checkout-lacks-micromark` |
| The local `:7778` stack's live-tier suites fail a different set on each run, on diffs that can't reach the stack | Story 2 review, round 2 "Harness friction" 2 | OPEN.md row `2026-09-20-live-tier-fails-on-stale-stack` (already open; this is another occurrence, added there) |
| The doc-lane worktree's `node_modules` link shows as untracked | Volume-check review, "Harness friction" 1 | OPEN.md row `2026-11-16-route-walk-needs-node-modules` (dispositioned by that review) |
| harness-lint calls a doc-lane review "predates the numbering convention" | Volume-check review, "Harness friction" 2 | OPEN.md row `2026-11-16-lint-mislabels-doc-lane-reviews` (dispositioned by that review) |

Does any of it port to the other flow? The micromark row and the live-tier row affect a Direction-mode Gate 4 the same
way: a Director reading the gate must tell environmental failures from real ones. Both rows say so.
