# Tapestry Operations — tapestry.brainstorm.world

> **Audience:** the active team running Tapestry's reference deployment at `tapestry.brainstorm.world`.
> **Prerequisite reading:** [BIBLE.md](./BIBLE.md) — what tapestry *is* and how it works. This file documents the specifics of *our* deployment that aren't useful to other operators forking the codebase.

**Last updated:** 2026-12-25

---

## Table of Contents

1. [Deploy targets](#1-deploy-targets)
2. [Branches](#2-branches)
3. [CI/CD workflows](#3-cicd-workflows)
4. [Branch protection rulesets](#4-branch-protection-rulesets)
5. [Droplets and empirical measurements](#5-droplets-and-empirical-measurements)
6. [Spinning up a new sandbox droplet](#6-spinning-up-a-new-sandbox-droplet)
7. [Active team and branch ownership](#7-active-team-and-branch-ownership)
8. [Active tracking issues](#8-active-tracking-issues)
9. [Operational gotchas we've hit](#9-operational-gotchas-weve-hit)
10. [Task queue (BullMQ behind /api/run-task)](#10-task-queue-bullmq-behind-apirun-task)
11. [Conf templates are the source of truth for fresh containers](#11-conf-templates-are-the-source-of-truth-for-fresh-containers)
12. [Reconciliation — four independent tasks (story #23 / ADR 0020)](#12-reconciliation--four-independent-tasks-story-23--adr-0020)
13. [Task scheduling — generalized scheduler (story #22 / ADR 0019)](#13-task-scheduling--generalized-scheduler-story-22--adr-0019)
14. [Local dev loop (inside-container source edits)](#14-local-dev-loop-inside-container-source-edits)
15. [CI test gate (PRs to staging/main)](#15-ci-test-gate-prs-to-stagingmain)
16. [Backups — lifecycle backup and restore (graph-operations-foundation #2 / ADR graph-operations-foundation/0002)](#16-backups--lifecycle-backup-and-restore-graph-operations-foundation-2--adr-graph-operations-foundation0002)
17. [Migrations — lifecycle migrate (graph-operations-foundation #3 / ADR graph-operations-foundation/0003)](#17-migrations--lifecycle-migrate-graph-operations-foundation-3--adr-graph-operations-foundation0003)
18. [Workflow rules: pinned actions, token permissions, deploy environments](#18-workflow-rules-pinned-actions-token-permissions-deploy-environments)

---

## 1. Deploy targets

Four long-lived branches, four Digital Ocean droplets, four CI/CD workflows:

| Branch | Workflow | Target | Purpose |
|--------|----------|--------|---------|
| `main` | `deploy-tapestry.yml` | `tapestry.brainstorm.world` | Production. PRs merge here only after staging verification. (Was `brainstorm.world` until 2026-07-10, when that name moved to the **NosFabrica** codebase — Tapestry's reference deployment is now `tapestry.brainstorm.world`, served from the same droplet `159.203.150.156`.) |
| `staging` | `deploy-staging.yml` | `staging.brainstorm.world` | Pre-production verification. PRs from feature branches land here first. |
| `feature-magic-carpet` | `deploy-magic-carpet.yml` | `magic-carpet.brainstorm.world` | Long-lived sandbox for Matthias's bounty-system work. |
| `feat/tags` | `deploy-tags.yml` | `tags.brainstorm.world` | Long-lived sandbox for the tagging feature work (NIP-85 profile-tagging UX). Succeeds the retired `feat/pubkey-tagging-target` (re-forked from `staging` 2026-06-19). |

> **Decommissioned September 2026:** the `feat/communities` (`communities.brainstorm.world`) and `feat/curate` (`curate.brainstorm.world`) sandboxes were retired — their Digital Ocean droplets were deleted (expensive to maintain, unused). The **branches are retained as archives** (Avi's communities work; the Curate app) — see [§2 Retired branches](#2-branches). `deploy-communities.yml` is removed (`deploy-curate.yml` was never merged past its own branch), and the `DEPLOY_*_COMMUNITIES` / `DEPLOY_*_CURATE` repo secrets are removed.

Each workflow reads secrets named `DEPLOY_HOST_<NAME>`, `DEPLOY_USER_<NAME>`, `DEPLOY_SSH_KEY_<NAME>` where `<NAME>` is `TAPESTRY`, `STAGING`, `MAGIC_CARPET`, or `TAGS`. Each deploy job names its target's GitHub environment, which is where the three belong ([§18.3](#183-deploy-environments)). (The `TAPESTRY` secrets superseded `BRAINSTORM` in the 2026-07-10 cutover; they carry the same `159.203.150.156` host/user/key.)

### Standard branch promotion flow

```
feat/foo (off staging)
    → PR → staging        → CI deploys to staging.brainstorm.world
    → verify on staging
    → PR → main            → CI deploys to tapestry.brainstorm.world
    → source feature branch auto-deleted
```

**Long-lived sandbox branches** (currently `feature-magic-carpet` and `feat/tags`, plus any future additions) follow the same convention: fork from `staging`, deploy to their own droplet via a dedicated `deploy-<name>.yml` workflow, and eventually merge back via the standard `<branch> → staging → main` path. New sandboxes get a row added to the deploy-target table above when they're stood up, plus a row in [§5 "Droplets and empirical measurements"](#5-droplets-and-empirical-measurements).

For Matthias's sandbox: he PRs from his fork's `magic-carpet` branch into our `feature-magic-carpet`. Merging deploys to `magic-carpet.brainstorm.world`. Code on `feature-magic-carpet` is **not** intended for production until promoted via the standard `feature-magic-carpet → staging → main` path.

---

## 2. Branches

In addition to the four deploy-target branches:

| Branch | Status | Owner | Purpose |
|--------|--------|-------|---------|
| `feature-relay-discovery` | parked | Vinney | Holds the Relay Discovery feature for continued development. Briefly merged via PR #35 (2026-04-19), pulled back via PR #46/#47 (2026-04-24). Awaiting Vinney's rework. |
| `feature-tapestry-discovery` | WIP | Vinney | Stacked on `feature-relay-discovery`. Open as PR #32, parked. |

### Retired branches

- `refactor-paths` — was the dev/prod branch before the 2026-04-20 reorg. Deleted; its content lives in `main`.
- `brainstorm-search` — was the dev/prod branch for the retired `nous-clawds4.tapestry.ninja` instance. Deleted.
- `feat/pubkey-tagging-target` — original sandbox branch for the tagging feature, deployed to `tags.brainstorm.world`. Retired 2026-06-19 in favor of `feat/tags` (re-forked clean from `staging`); fully merged into `staging` at retirement (0 unique commits), so nothing was lost. `deploy-tags.yml` was repointed to `feat/tags`.
- `develop` — Vinney's pre-reorg integration branch. Deleted 2026-04-26 after confirming with Vinney; its only unique content vs `main` was a redundant `.pi/` gitignore entry that `main` already had. The role it once served (integration branch) is now filled by `staging`.

**Decommissioned sandboxes (droplet deleted, branch retained as an archive — NOT deleted):**

- `feat/communities` — communities / decentralized-lists sandbox (Avi), was deployed to `communities.brainstorm.world`. **Decommissioned September 2026:** the Digital Ocean droplet was deleted (expensive to maintain, unused). The **branch is kept as an archive** (~156 unique commits of Avi's work, cited by the `protocols/` drafts), so it is *not* in the "candidate cleanup" list — see `scripts/long-lived-branches.txt`. `deploy-communities.yml` and the `DEPLOY_*_COMMUNITIES` secrets are removed.
- `feat/curate` — Avi's Curate-app sandbox, was deployed to `curate.brainstorm.world`. **Decommissioned September 2026:** droplet deleted. **Branch kept as an archive.** Its `deploy-curate.yml` never merged past the sandbox branch; the `DEPLOY_*_CURATE` secrets are removed.

---

## 3. CI/CD workflows

GitHub Actions workflows in `.github/workflows/`. All four follow the same SSH-action pattern:

1. Restore `docker-compose.yml` to repo version (`git checkout --`)
2. Pull latest code from the corresponding branch
3. Apply production port remap (`sed` to `127.0.0.1:8080:80`)
4. Rebuild and restart (`docker compose up -d --build`), with `PACKAGES_REFRESH` set to the ISO week (below)
5. Prune old images

The first deploy to a new droplet takes 5–15 minutes (the strfry C++ Redis patch builds from scratch). Subsequent deploys take ~80 seconds on a warm Docker layer cache.

**The weekly package refresh** (story `container-apt-refresh` #1, ADR `container-apt-refresh/0001`). Every deploy sets
`PACKAGES_REFRESH` to the ISO week, `date -u +%G-W%V`, such as `2026-W47`. The brains' build in `publish-image.yml`
does the same. The Dockerfile's refresh step, between the npm installs and `COPY .`, is keyed by it.
- **Which deploy refreshes.**
  - The first deploy of each ISO week to a target also brings the image's Ubuntu packages up to date. Weeks start on
    Monday at 00:00 UTC.
  - So does any deploy that changes a step above the refresh, whatever the week. A changed step reruns every step
    after it, so a change to any of these brings a refresh with it:
    - `package.json` or `package-lock.json`;
    - `ui/package.json` or `ui/package-lock.json`;
    - `nip50-proxy/package.json`;
    - a file under `patches/strfry-redis/` or `patches/strfry-router/`;
    - the Dockerfile above the refresh step.
  - Every other deploy that week finds the step cached and runs as before.
- **What it changes.** It runs `apt-get full-upgrade` from Ubuntu's own sources only. NodeSource's Node and Neo4j's
  5.26.10 stay as installed, and the build fails if either moves.
- **What it costs.**
  - It costs the upgrade, not a rebuild: strfry, Neo4j and the npm installs stay cached. The deploy log prints
    `packages refresh <week>: <n> to upgrade`.
  - Each refresh re-applies everything since the cached first package step was built. So the first refresh on a
    target, or the first after a long gap, takes longest.
  - Measured on Ubuntu's snapshot archive, the upgrade levels off: 12 packages and 117 MB after a week, about 100
    packages and 170 MB after six months, mostly OpenJDK.
  - That adds about one to three minutes to the deploy.
- **How to tell beforehand.** A deploy refreshes if any of these holds:
  - its target has had no successful deploy since Monday 00:00 UTC
    (`gh run list --workflow <deploy file> --status success --limit 1`);
  - its container's marker names an earlier week;
  - the merge changes one of the files above (`gh pr diff <number> --name-only`). For the Dockerfile, only a change
    above the refresh step counts.
- **The marker.** `docker exec tapestry cat /etc/tapestry/packages-refresh` prints three lines: `week=`,
  `refreshed_at=` (UTC) and `upgraded=`, the number of packages the upgrade installed or upgraded.
- **When Ubuntu's archive can't be reached.** `apt-get update --error-on=any` fails the build, the run goes red, and the
  running container keeps serving. The next deploy tries again. So does a re-run, after the safe-to-merge check.
- **The sandboxes.** `feat/tags` and `feature-magic-carpet` deploy from their own branches' copies of the Dockerfile
  and their workflow. So they refresh only once their branch takes this change. Until then, refresh them by hand
  (§3.1, recipe 3).

These are the **deploy** workflows (push-triggered). The others are the pull-request **test gate** and the live link checks' weekly run (both in [§15](#15-ci-test-gate-prs-to-stagingmain)), the main-source guard (`guard-main-source.yml`), and the brain-image publisher (`publish-image.yml`, [§18](#18-workflow-rules-pinned-actions-token-permissions-deploy-environments)).

Every workflow follows four rules that `npm test` holds: actions pinned to a commit, declared token permissions, a named environment on each deploy job, and no `pull_request_target` trigger outside the main-source guard. See [§18](#18-workflow-rules-pinned-actions-token-permissions-deploy-environments).

### 3.1. Refreshing a container's packages by hand

**Before any recipe.**
- Each one runs on the target's server, in `/opt/tapestry`.
- Each one recreates or restarts the container, as a deploy does, so run the safe-to-merge check against that instance
  first ([docs/SAFE_TO_MERGE.md](./docs/SAFE_TO_MERGE.md)).
- Running one on a shared server is the owner's call.

1. **A target whose branch has the refresh step.** This refreshes now, without waiting for next week:

   ```bash
   cd /opt/tapestry
   export PACKAGES_REFRESH="$(date -u +%G-W%V)-by-hand-$(date -u +%d%H%M)"
   docker compose up -d --build
   docker image prune -f
   docker exec tapestry cat /etc/tapestry/packages-refresh
   ```

   - It takes a few minutes. It lasts until the next deploy, which builds from this week's own refresh:
     - **If a deploy has already refreshed this week,** the droplets' BuildKit still holds that refresh, since
       `docker image prune` leaves the build cache alone. The next deploy reuses it, and the container goes back to
       its packages. The exception is a deploy that changes a step above the refresh (§3), which runs the step again.
     - **If none has,** the next deploy runs the step again.
   - So a fix that can't wait for next week's refresh needs this recipe again after each later deploy that week whose
     log doesn't print `packages refresh`.

2. **Resetting the cached package step,** for when the weekly refresh has grown slow. This is a full rebuild from a
   fresh `ubuntu:22.04`:

   ```bash
   cd /opt/tapestry
   export PACKAGES_REFRESH="$(date -u +%G-W%V)"
   docker compose build --pull --no-cache tapestry
   docker compose up -d
   docker image prune -f
   ```

   - It takes 10–25 minutes. The containers keep serving until `up` recreates them.
   - Use it only on a branch whose Dockerfile pins strfry (`ARG STRFRY_REF`): `staging`, `main` and `feat/tags`.
   - Not on `feature-magic-carpet`. It clones strfry's default branch, and its patch script predates the loud-failure
     fix of 2026-05-04. So a no-cache build there can silently bring in a different strfry, or one without the Redis
     patch.

3. **A target whose branch doesn't have the step yet,** such as `feat/tags` and `feature-magic-carpet` on 2026-11-21.
   This upgrades the running container in place, then restarts it, so that every process, NGINX included, loads the
   new files:

   ```bash
   docker exec tapestry sh -c 'set -e; o="-o Dir::Etc::SourceParts=- -o Acquire::Retries=3"; \
     apt-get $o update --error-on=any; \
     apt-get $o -o Dpkg::Options::=--force-confdef -o Dpkg::Options::=--force-confold \
       -y --no-remove -o APT::Get::Always-Include-Phased-Updates=true full-upgrade; \
     rm -rf /var/lib/apt/lists/*'
   docker restart tapestry
   docker exec tapestry dpkg-query -W nginx neo4j
   ```

   - It reads Ubuntu's own sources only, as the build step does, so Node and Neo4j stay as installed.
   - `--force-confold` keeps the NGINX config the entrypoint edits at start.
   - NGINX isn't under supervisord; the entrypoint starts it. So `docker restart` is what loads the new binary.
   - It lasts until the container is next recreated, since the next deploy builds from the cached, older image.

---

## 4. Branch protection rulesets

Two rulesets (Settings → Rules → Rulesets) protect the long-lived branches, and an Actions policy keeps `main`'s source guard running (below). GitHub keeps them in the repository's settings, not in its files, so a move to a new owner can leave them behind: this repo had no rulesets after the move of 2026-10-23 (see [ledger/2026-10-28-repo-move-follow-ups.md](./ledger/2026-10-28-repo-move-follow-ups.md)). Their definitions are kept in [`.github/rulesets/`](./.github/rulesets/), with the commands to recreate them. **Read the live settings, not this section, for what is enforced today.**

**`restrict-deletions`** targets `main`, `staging`, `feature-magic-carpet` and `feat/tags` with two rules:

- **Restrict deletions** — prevents the auto-delete-head-branches setting from removing long-lived branches when they're the *head* of a promotion PR. (See gotcha #1 below.)
- **Block force pushes** — prevents history rewrites that would lose collaborator work and invalidate CI/CD's record of which SHA was deployed.

**`main-requires-pr-before-merging`** targets the default branch, `main`, with two rules and no bypass actors:

- **Pull request before merging**, with 0 approving reviews.
- **Required status checks:** `stack-free` (the `Test` workflow) and `main-source-guard` ([`guard-main-source.yml`](./.github/workflows/guard-main-source.yml): only `staging`, `promote/*` and `hotfix/*` may open a PR into `main`). While either is missing or failing, the merge state is `BLOCKED` (OPEN.md rows 155 and 256).

**`allow-pull-request-target-for-main-source-guard`** is an Actions policy (Settings → Actions → Policies), not a ruleset. It lets `guard-main-source.yml`, found by its path, run on `pull_request_target`, and on no other event. It covers no other workflow. From 2026-12-02 GitHub blocks that event in a public repository unless an Actions policy that applies there allows it (GitHub's guide "Securely using pull_request_target", § "Default policy for pull_request_target"). Without the policy the guard never runs, and every PR into `main` stays `BLOCKED`. Its definition is with the rulesets', in [`.github/rulesets/`](./.github/rulesets/). Three things keep it right:

- It finds the guard by its path, so a PR that moves or renames `guard-main-source.yml` changes the policy too. Until the rename is on `main`, the policy lists both paths, since `main`'s copy at the old path is the one that runs.
- Its rule lists the only events a workflow it covers may run on, so it keeps that path. With no path it would cover every workflow, and every other one would stop: the deploys, the image publisher, the test gate and the weekly link checks.
- It says nothing about other workflows. GitHub's docs don't say whether the default block still applies to the repository's other workflows once this policy exists, so a new `pull_request_target` workflow needs its own review against GitHub's guide, and its own decision about the policy. `test/workflow-hardening.test.js` holds that line in the repo: it fails any workflow but the guard that runs on the event ([§18.4](#184-pull_request_target-the-main-source-guard-only)).

**When `main-source-guard` ends in `startup_failure`.** The run has no job and no log: GitHub refused to start the workflow, and the PR waits on a check that never came. On 2026-11-16 a scheduled brownout of the default policy above did this to three runs, and held promotion #96 for about two hours ([ledger row](./ledger/2026-11-16-main-guard-blocked-by-github-policy.md)). The run's annotation names the cause. First see that the policy is still there and still names the guard's path; Policy insights, under Policies, lists the runs a policy blocked. A startup failure can't be re-run (`gh run rerun` answers "This workflow run cannot be retried"). Once the cause is gone, close the PR and reopen it: that is a new `pull_request_target` event, and the guard runs again. Taking the check out of the ruleset is the owner's decision, not a way past the block.

`staging` has neither a PR rule nor required checks: it permits direct pushes, and `/cycle-staging` merges on the deploy-safety check, not on the PR's CI. Making `stack-free` required there is a separate operator decision.

Short-lived feature branches (`feat/*`, `fix/*`, `chore/*`) are NOT protected; they're auto-deleted by GitHub on merge — desired behavior for keeping the branch list tidy.

---

## 5. Droplets and empirical measurements

### Production: `tapestry.brainstorm.world` (`159.203.150.156`)

- 32 GB RAM, AMD, 8 vCPU, 400 GB storage, Ubuntu 24.04
- Behind host nginx + Certbot SSL; Docker stack binds to `127.0.0.1:8080`
- **This is the former `brainstorm.world` prod droplet.** On 2026-07-10 the `brainstorm.world` name was handed to the **NosFabrica** codebase (now served from a separate host, `74.208.86.220`); this droplet was repurposed as Tapestry's reference deployment under `tapestry.brainstorm.world` (same box, same Neo4j volume). Cutover = new host-nginx `server_name` + Certbot cert for `tapestry.brainstorm.world`, `.env` `DOMAIN_NAME=tapestry.brainstorm.world`, and the `DEPLOY_*_TAPESTRY` secrets (`deploy-tapestry.yml`).

### Pre-prod: `staging.brainstorm.world`

- (specs to be filled in — sized to match prod for accurate verification)

### Sandbox: `magic-carpet.brainstorm.world`

- (specs to be filled in — sized for a small WoT-user count)

### Sandbox: `tags.brainstorm.world`

- (specs to be filled in)
- Behind host nginx + Certbot SSL; Docker stack binds to `127.0.0.1:8080`
- Stood up 2026-05-12; first CI/CD deploy via `deploy-tags.yml` ran successfully against PR #119.
- 2026-06-19: deploy source repointed from `feat/pubkey-tagging-target` to `feat/tags` (re-forked from `staging`). Same droplet/secrets; `deploy-tags.yml` gained a `git fetch origin` so the existing `/opt/tapestry` checkout could switch to the never-before-fetched branch under `set -e`.

### Sandbox: `communities.brainstorm.world` — DECOMMISSIONED (September 2026)

- **Droplet deleted** (expensive to maintain, unused). Branch `feat/communities` retained as an archive; `deploy-communities.yml` + `DEPLOY_*_COMMUNITIES` secrets removed (see §2). Was stood up 2026-05-14 — the reference walk-through for §6, and where the §9.9 SSH brute-force incident was first hit.

### Sandbox: `curate.brainstorm.world` — DECOMMISSIONED (September 2026)

- **Droplet deleted.** Branch `feat/curate` retained as an archive; `DEPLOY_*_CURATE` secrets removed (see §2). Was stood up 2026-05-15.

### Empirical RAM/disk on production (April 2026)

2.6M profiles, 30M FOLLOWS relationships:

| Component | Measured RAM | Disk | Notes |
|---|---|---|---|
| Meilisearch | 5.6 GB | 10.7 GB | 2.6M profiles + WoT score fields for 3 POVs |
| Neo4j (inside tapestry) | 2-3 GB | 3.6 GB | 2.46M NostrUser nodes, 30.5M relationships |
| strfry (inside tapestry) | 0.5-1 GB | LMDB | Memory-mapped, benefits from OS page cache |
| Redis | 4 MB | — | Queue is nearly empty when consumer keeps up |
| nostr-search-api | 31 MB | — | Lightweight Node.js process |
| Node.js (Express, nip50-proxy, consumer) | ~0.5 GB | — | Inside tapestry container |
| OS | 1-2 GB | — | Kernel, buffers, page cache |
| **Total** | **~10 GB** | — | Of 31.3 GB available |

The dynamic allocation formula in `docker/entrypoint.sh` is universal — see [BIBLE.md §15 "Memory Architecture"](./BIBLE.md#memory-architecture) for the formula table.

---

## 6. Spinning up a new sandbox droplet

> For a team member's own instance on the shared `tapestry.ninja` box, use the launcher instead: [deploy/RUNBOOK.md](./deploy/RUNBOOK.md).

End-to-end procedure for adding a new long-lived sandbox to the deploy fleet. The reference walk-through is `feat/communities` → `communities.brainstorm.world` on 2026-05-14; sub-sections call out gotchas hit during that run. (That sandbox has since been decommissioned — §2 — but the procedure below is unchanged and still current.)

### 6.1. Pre-flight (off-droplet)

1. **DNS** — add an `A` record for `<name>.brainstorm.world` → droplet IP **first**. Certbot won't issue until the name resolves, and propagation can take minutes.
2. **Branch** — the long-lived branch you'll deploy from should already exist on origin, forked from `staging` per §1.
3. **Droplet** — provision the DO instance. Size to purpose: sandboxes that load the full WoT graph need ~32 GB; lightweight feature work can run smaller. Ubuntu 24.04 LTS.

### 6.2. GitHub setup

1. **Workflow file** — add `.github/workflows/deploy-<name>.yml` on the target branch. Mirror `deploy-tags.yml` and substitute the branch name, secret suffix, environment name, and droplet-name comment. The deploy job names the target's environment with an `environment: <name>` line, the secret suffix in lower case with hyphens for underscores ([§18.3](#183-deploy-environments)); `npm test` fails without it. Do **not** push yet — pushing triggers the first deploy, which fails until secrets are set and the droplet is ready.
2. **Environment and its secrets** — in Settings → Environments, create the environment `<name>` and limit its deployment branches to the target branch (Deployment branches and tags → Selected branches and tags). Then prepare three placeholders as secrets of that environment, not of the repository (values filled in from the droplet in §6.3 step 3):
   - `DEPLOY_HOST_<NAME>` — droplet IP or hostname
   - `DEPLOY_USER_<NAME>` — typically `root`
   - `DEPLOY_SSH_KEY_<NAME>` — the **private** key generated on the droplet

### 6.3. On the droplet

1. **System packages.** Use Docker's official `docker-ce` only — **do not** also install Ubuntu's `docker.io`. Mixing the two breaks Docker daemon DNS in unpredictable ways (symptoms: `EAI_AGAIN` on npm installs inside containers, `sudo: unable to resolve host <container-id>`).
   ```bash
   apt update && apt upgrade -y
   install -m 0755 -d /etc/apt/keyrings
   curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
   chmod a+r /etc/apt/keyrings/docker.asc
   echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" > /etc/apt/sources.list.d/docker.list
   apt update
   apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin nginx certbot python3-certbot-nginx git
   ```

2. **SSH hardening.** Do this **before** generating the deploy key. Within minutes of a fresh droplet booting, brute-force bots find port 22 and start saturating sshd. Default `MaxStartups 10:30:100` then randomly drops new unauth'd connections — including legitimate ones from GitHub Actions deploys (see §9.9).
   ```bash
   # Disable password auth (deploys and humans both use keys)
   cat > /etc/ssh/sshd_config.d/99-disable-password.conf <<'EOF'
   PasswordAuthentication no
   KbdInteractiveAuthentication no
   EOF
   sshd -t && systemctl reload ssh

   # Install fail2ban with a basic SSH jail
   apt install -y fail2ban
   cat > /etc/fail2ban/jail.d/sshd.local <<'EOF'
   [sshd]
   enabled = true
   port = 22
   maxretry = 5
   findtime = 10m
   bantime = 1h
   EOF
   systemctl enable --now fail2ban
   ```

3. **Deploy SSH key.**
   ```bash
   ssh-keygen -t ed25519 -f ~/.ssh/tapestry_<name> -N ""
   cat ~/.ssh/tapestry_<name>.pub >> ~/.ssh/authorized_keys
   cat ~/.ssh/tapestry_<name>       # paste into DEPLOY_SSH_KEY_<NAME>
   ```
   Now fill in the three `DEPLOY_*_<NAME>` secrets in the target's environment in GitHub.

4. **Clone and check out the target branch.**
   ```bash
   git clone https://github.com/TapestryProtocol/tapestry.git /opt/tapestry
   cd /opt/tapestry
   git checkout <branch>
   ```

5. **`.env` file** — all three vars from `.env.example` are required. Skipping any of them causes silent runtime failures rather than a hard stop:
   ```
   OWNER_PUBKEY=<your_hex_pubkey>
   NEO4J_PASSWORD=<strong_password>
   ADMIN_PUBKEYS=<your_hex_pubkey>     # same as OWNER_PUBKEY by convention
   DOMAIN_NAME=<name>.brainstorm.world
   ```
   `ADMIN_PUBKEYS` only emits a `WARN` from docker-compose when missing — don't take that as benign.

6. **Nginx + SSL.**
   ```bash
   cat > /etc/nginx/sites-available/<name>.brainstorm.world <<'EOF'
   server {
       listen 80;
       server_name <name>.brainstorm.world;
       location / {
           proxy_pass http://127.0.0.1:8080;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
       }
   }
   EOF
   ln -sf /etc/nginx/sites-available/<name>.brainstorm.world /etc/nginx/sites-enabled/
   rm -f /etc/nginx/sites-enabled/default
   nginx -t && systemctl reload nginx
   certbot --nginx -d <name>.brainstorm.world
   ```

7. **Port remap, then first start.** The `sed` is **required** before the first `docker compose up`. Nginx already owns `:80`, so without the remap Docker can't bind and containers stay in "Created" state — neo4j and brainstorm never start, nginx returns 502. The CI/CD workflow runs this `sed` on every deploy (idempotent), but the first manual bring-up is on you:
   ```bash
   sed -i 's/"80:80"/"127.0.0.1:8080:80"/' docker-compose.yml
   docker compose up -d --build
   ```
   First build takes 5–15 minutes (strfry's C++/Redis patch compiles from scratch). Subsequent CI/CD deploys warm-cache to ~80 seconds, and the first deploy of each ISO week also refreshes the Ubuntu packages, a few minutes more ([§3](#3-cicd-workflows)).

### 6.4. Verify and finalize

1. **Service health.** All four services should report `Up`:
   ```bash
   docker compose ps                            # tapestry, tapestry-redis, nostr-search-meili, nostr-search-api
   curl -sI https://<name>.brainstorm.world     # expect 200, briefly 502 if Express is still booting — see §9.5
   ```

2. **Push the workflow.** `deploy-<name>.yml` lives only on the target branch (Actions on non-default branches only run for pushes to that branch). Pushing the workflow file *is* a push to the branch, which triggers the first CI/CD deploy. That run is the validation: it should idempotently re-pull, re-`sed`, and reach the same healthy state in ~80 seconds.

3. **Update this document.** Add rows to §1 (deploy targets) and §5 (droplets and empirical measurements). Per §1's note this is a documented convention.

---

## 7. Active team and branch ownership

| Person | GitHub | Role | Active branches |
|--------|--------|------|-----------------|
| **David Strayhorn** | `wds4` | Architect and co-maintainer | `staging` and `main` |
| **Avi Burra** | `aburra16` | Co-maintainer | `staging` and `main` |
| **Vinney Cavallo** | `vcavallo` | Contributor | `staging` and `main`; `feature-relay-discovery`, `feature-tapestry-discovery` (PR #32 parked) |
| **Matthias DeBernardini** | `matthiasdebernardini` | Contributor | works from his fork (`matthiasdebernardini/magic-carpet-v2`); PRs into `feature-magic-carpet` |

[MAINTAINERS.md](./MAINTAINERS.md) says who can merge and how decisions are made. Any of the first three can promote `staging` to `main`, and they keep the two close.

Universal credits and contributor list lives in [BIBLE.md §20 "People"](./BIBLE.md#20-people).

---

## 8. Active tracking issues

- **#63 — Meilisearch upgrade.** Currently pinned at `getmeili/meilisearch:v1.12` (v1.12.8). Panics on certain queries (`q=primal`, `q=prima`) due to a milli interner u16 overflow. Workaround in place at `nostr-search/src/search.js` (catches the panic and returns a friendly notice in place of a 500). Real fix is a Meilisearch upgrade — verify index compatibility, plan a reindex from strfry, and remove the workaround. Deferred until time for the Docker rebuild and reindex window.

---

## 9. Operational gotchas we've hit

### 9.0. Publish policy — external-publish guard (`BRAINSTORM_PUBLISH_LOCAL_ONLY`)

The app publishes signed events to public relays by default. The owner can keep a deployment on its own relay with the **"Publish to outside relays"** switch on **Settings → Relays** (publish-switch ADR 0001, after event-tagging ADR 0002):

- **Default (nothing set): publishes externally.** There is **no migration**; existing deployments keep their behaviour.
- **The switch wins.** It is stored in `settings.json` on the data volume (`publishPolicy.allowExternalPublish`). Once the owner has used it, `BRAINSTORM_PUBLISH_LOCAL_ONLY` (container env, or the deployment's `brainstorm.conf`) no longer decides anything there; the variable is only the starting point for an instance whose switch was never used.
- **Check a deployment's posture:** `curl -s <host>/api/publish-policy` → `allowExternalPublish:false` means local only; `source` says what decided it (`owner`, `configuration`, `default`, or `unreadable` for a broken `settings.json`, which keeps everything local).
- The browser asks before every publish and **fails closed**: an unreadable policy keeps the event local. Server publishers (the Assistant's publishes, DList curation, `export nostr`) ask the same reader. The strfry router's streams and the negentropy syncs obey it too (uploads run download-only while local-only; saved directions are kept), and the legacy kind-10040 routes send to the own relay only. A few unused leftovers listed in CONFIGURATION still don't ask, so treat it as the instance's publish policy rather than a network egress firewall. Full reference: [docs/CONFIGURATION.md → Publish policy](./docs/CONFIGURATION.md#publish-policy-external-publish-guard).

### 9.1. `gh` CLI defaults to the upstream fork

A checkout may carry these remotes:
- `origin` → `TapestryProtocol/tapestry` (what we actually push to; it moved there from `nousclawds4/tapestry`, whose address GitHub redirects. A checkout cloned from ngit names this remote `github` and keeps `origin` for ngit)
- `upstream` → `Pretty-Good-Freedom-Tech/brainstorm` (the original project)

Some checkouts also carry the pre-move repo as a remote, `nous-clawds4` → `nous-clawds4/tapestry`.
- **It is not the deploy target.** The droplets are meant to follow `TapestryProtocol/tapestry`.
- **It keeps its GitHub Actions and its deploy secrets.** Its deploy workflows fire on pushes to the long-lived deploy
  branches in `scripts/long-lived-branches.txt`, the archived `feat/communities` and `feat/curate` included, so never push
  those branches to it. Feature branches may be mirrored there.
- **PR and issue numbers restarted at #1** on `nousclawds4/tapestry`, and the move to `TapestryProtocol/tapestry` kept them. Earlier PR and issue references in this file,
  links and bare `#N` alike, are the old repo's, where they live.
- **`gh repo set-default`** is stored per checkout, against a remote name. A checkout moved with `git remote set-url
  origin …` follows to the new repo. One where the old repo kept the `origin` name still names it. Re-running
  `gh repo set-default TapestryProtocol/tapestry` is safe either way.

`gh repo view --json nameWithOwner` returns the upstream, so `gh pr create`, `gh pr list`, `gh issue ...` all silently target the wrong repo and either fail or return empty.

**Fix:** always pass `--repo TapestryProtocol/tapestry` to every `gh` command, or run `gh repo set-default TapestryProtocol/tapestry` once to fix it permanently.

### 9.2. 2026-04-24: auto-delete-head-branches deleted `staging`

After merging a `staging → main` promotion PR, GitHub's "Automatically delete head branches" setting kicked in and deleted `staging` (the PR's head branch).

**Recovery:** `git push origin origin/main:refs/heads/staging` to recreate `staging` at `main`'s HEAD.

**Permanent fix:** the `restrict-deletions` ruleset added in the same session (see §4 above) prevents recurrence on long-lived branches. Even with auto-delete enabled at the repo level, GitHub honors the ruleset.

### 9.3. 2026-04-25: NIP-05 prod registration confused volume vs. host filesystem

When first registering `brainstorm@brainstorm.world` via the NIP-05 endpoint added in PR #50/#51, David edited `/var/lib/brainstorm/settings.json` *on the droplet host* — but the brainstorm process inside the container reads from the `tapestry-data` Docker named volume mounted at `/var/lib/brainstorm/` *inside the container*. Different filesystems entirely.

**Recovery:** find the volume's host mountpoint with `docker volume inspect tapestry_tapestry-data --format '{{.Mountpoint}}'` (typically `/var/lib/docker/volumes/tapestry_tapestry-data/_data/`) and `mv` the file into it.

**Documented for future maintainers:** [BIBLE.md §15 "Editing settings.json on a deployed droplet"](./BIBLE.md#editing-settingsjson-on-a-deployed-droplet) was added in response to this incident — the gotcha pattern is universal even though we hit it specifically while registering `brainstorm@brainstorm.world`.

### 9.4. GitHub PR head-ref stuck state after retargeting base

After retargeting a PR's base branch via `gh pr edit --base <new>`, subsequent pushes to the head branch can fail to sync with the PR — GitHub's `refs/pull/<N>/head` stays at the pre-retarget SHA. Symptoms: branch ref on origin updates correctly, but `gh api pulls/<N>` shows stale `head.sha`, `mergeable=false`, `mergeable_state=dirty`. No `synchronize` events fire in the PR timeline. `gh pr update-branch`, close/reopen, retargeting again — none of these recover it.

**Workaround:** close the stuck PR and open a fresh one from the same branch → same base. The new PR picks up the actual branch state immediately. Preserve the original body and add a note referencing the stuck PR number.

Hit this on PR #29 → replaced with PR #35 on 2026-04-19.

### 9.5. Post-deploy 502 flicker until brainstorm Express binds

Both `deploy-staging.yml` and `deploy-tapestry.yml` run `docker compose up -d --build` and exit as soon as the compose command returns. That means CI reports "deploy succeeded" the moment the **container** starts — not when the brainstorm Node process inside it has finished booting (Neo4j driver init, Redis connection, Express middleware, etc., add a few seconds).

In that window, nginx is up but its upstream isn't, so requests get **502 Bad Gateway**. The cycle is short — observed 5–30 s across the runs we've watched (#82, #81, #84, #85 across staging and main) — but it's long enough that a naive smoke test fired right after `gh run watch` returns will get false 502s.

**Recipe for autonomous post-deploy verification:** poll an actual API endpoint (not just `/`, which can flicker between cached static-shell 200s and upstream 502s) until you see **3 consecutive 200s**. Bash:

```bash
streak=0; attempts=0
until [ $streak -ge 3 ] || [ $attempts -ge 90 ]; do
  attempts=$((attempts+1))
  code=$(curl -s -o /dev/null -w '%{http_code}' "$H/api/get-user-counts?pubkey=<known-pk>")
  if [ "$code" = "200" ]; then streak=$((streak+1)); else streak=0; fi
  sleep 2
done
```

For human users hitting the site immediately after a deploy: refresh once or twice. The flicker resolves on its own.

**Post-stability 502s were the row 325 crash (diagnosed and fixed 2026-09-19).** For a long time this section read that "the brainstorm process can briefly cycle once more after first appearing stable" — first noted on #88, then seen again on later deploys where a 502 burst opened *after* the 3×200 poll, mid-smoke. That reading is **withdrawn**: it was not a spontaneous restart. `handleGetUserData` (`src/api/export/users/queries/userdata.js`) crashed the Express process whenever its first Cypher call hit a Neo4j that had not finished binding — an undefined identifier on its error branch turned a `ServiceUnavailable` into an unhandled `ReferenceError`, Node exited, supervisor restarted it, and nginx served 502s until it rebound. Fixed in PRs #681/#682 (OPEN.md row 325). **The durable guard is a Neo4j-readiness gate, not a retry:** after the 3×200 HTTP poll, do not fire any Cypher-backed call until Neo4j is answering — poll `get-user-counts` until `verifiedFollowerCount` is non-null on 3 consecutive polls (it returns `null` while Neo4j is down, a number once it is up; ~40 s after container start on the production deploy where it was timed). `docs/SMOKE_TEST.md` Tier 1 carries the gate and the exact recipe.

**Long-term fix candidate:** the deploy script could `curl --retry` an API endpoint as a final step before exiting, so CI doesn't report success until brainstorm is actually serving. Not yet done — left as a separate operational improvement.

### 9.6. 2026-05-03: SESSION_SECRET rotated on every container start, invalidating all cookies

While verifying the Redis-backed session store landed in #90, we noticed users were still being logged out on every deploy — even though Redis correctly persisted session data across container rebuilds. The actual root cause: `docker/entrypoint.sh` regenerated `SESSION_SECRET="$(openssl rand -hex 32)"` unconditionally on every container start. Each `docker compose up -d --build` recreates the brainstorm container; `entrypoint.sh` re-ran; secret rotated; every existing user cookie failed signed-validation; express-session treated cookies as absent → users logged out, despite Redis still holding the session data.

**Fix (PR #92):** persist `SESSION_SECRET` to `/var/lib/brainstorm/session.secret` on the `tapestry-data` volume. Generate-once-and-store, read on subsequent starts. To force-rotate after a security incident: delete the file; every active session ends on the next container start.

**Lesson:** when fixing a "session persistence" UX, both the *store* (where data lives) and the *secret* (which validates cookies referencing that data) need to survive container rebuilds. Either alone is insufficient.

### 9.7. 2026-05-13: engineering-team scaffolding on main but not on staging

While preparing a new 5-phase engineering-team flow off `staging`, we discovered `engineering-team/` (templates, roles, workflows, README), `AGENTS.md`, and the engineering-team section of `CLAUDE.md` existed on `main` but not on `staging` — about 850 lines of agent-workflow scaffolding silently absent from the pre-production branch. Tracing it back: [PR #111](https://github.com/nous-clawds4/tapestry/pull/111) (commit `4acbe321` — "Add claude 'engineering team' concept") was merged directly to `main`, bypassing staging. All subsequent `staging → main` promotions carried staging's diff *into* main but never the reverse direction — git merges are one-way — so the two branches drifted by exactly that scaffolding.

**Recovery:** one-shot sync PR — branch off `main`, PR back into `staging`, merge. The diff was purely additive on the staging side (main had files staging didn't), so no conflicts. ([PR #122](https://github.com/nous-clawds4/tapestry/pull/122) recorded this for the first occurrence; `deploy-staging.yml` runs but the redeploy is a no-op for running services since only docs/scaffolding moved.)

**Mechanism for prevention:** all changes — *even docs and scaffolding* — should go through the standard `staging → main` flow. The cycle-staging and cycle-prod skills assume parity between the two long-lived branches; landing directly on main breaks that assumption silently. If parity drift is suspected, `git diff --stat origin/main origin/staging` from a fresh checkout reveals it immediately.

### 9.8. 2026-05-14: sandbox instance had list headers but no items

On `tags.brainstorm.world` we noticed the DLists/Concepts for `tag` and `nostr-user-tag` (kind 39998 headers) were present, but no elements (kind 39999) — the UI showed empty lists. The droplet had run firmware install (so headers were correct), but element events published from users on *other* instances (`brainstorm.world`, local dev, etc.) never reached this droplet's strfry.

**Why:** each Tapestry instance's strfry is self-contained. `publishEverywhere` writes to the publishing instance's local strfry plus configured external relays — it does **not** broadcast into every other instance's strfry. A sandbox instance only sees UGC originating on itself unless it opts in to cross-instance mirroring.

**Fix options:**
- One-shot: `docker compose exec tapestry strfry sync wss://dcosl.brainstorm.world --filter '{"kinds":[9998,9999,39998,39999]}' --dir down`
- Continuous: enable the `dcosl` router preset in `/tapestry/settings/relays` (both-direction, kinds 9998/9999/39998/39999).

**Mental model:** see [BIBLE.md §14 "Router Presets"](./BIBLE.md#router-presets). `dcosl.brainstorm.world` is *not* a canonical pool — it's just another instance's public-facing relay that's a convenient pull target if you want shared list state across our deployments.

### 9.9. 2026-05-15: SSH brute-force bots starved CI/CD on the new communities droplet

Avi's first push to `feat/communities` triggered the deploy workflow, but `appleboy/ssh-action` failed at the SSH handshake with `read: connection reset by peer`. Not an auth failure — the connection was being **reset by sshd before authentication ran**.

The droplet was being swarmed by SSH brute-force bots from minutes after boot. With sshd's default `MaxStartups 10:30:100`, once 10 unauthenticated connections are in-flight, sshd starts dropping new ones randomly. The auth log was full of `Invalid user dbus-helper`, `Invalid user pakchoi`, `Connection reset by authenticating user root`, plus repeated `error: beginning MaxStartups throttling` / `drop connection #N from [...] past MaxStartups`. Fail2ban was not installed (`systemctl is-active fail2ban` returned `inactive`). The GitHub Actions deploy connection had the bad luck of arriving during a throttle window and was dropped.

**Recovery for this droplet:** install fail2ban, disable password auth — the same steps now baked into [§6.3 step 2](#63-on-the-droplet). Within minutes fail2ban's banlist grew, MaxStartups throttling stopped firing, and the next deploy ran cleanly.

**Lesson:** any droplet on the public internet on port 22 will be swarmed within minutes of boot. Manual `ssh` retries hide the problem (a person retries until they get lucky); CI/CD has no retry, so it surfaces it. Hardening must happen **before** the deploy SSH key is generated, not after — otherwise the first CI/CD run after key setup is the lottery ticket. The other deploy droplets (prod, staging, magic-carpet, tags) escaped this so far either because they were stood up before the current bot pressure, or because they had hardening applied ad-hoc; the audit checklist below confirms which.

**Audit checklist for existing droplets.** Run this once across all four existing deploy droplets (`brainstorm.world`, `staging.brainstorm.world`, `magic-carpet.brainstorm.world`, `tags.brainstorm.world`) to catch any that are missing the hardening now baked into §6.3 step 2.

On each droplet:

```bash
# 1. Status check — three signals, all should pass
echo "=== $(hostname) ==="
echo "fail2ban: $(systemctl is-active fail2ban 2>/dev/null)"
sshd -T | grep -E "^(passwordauthentication|kbdinteractiveauthentication)"
echo "Recent SSH abuse signals (last 1 hour):"
journalctl -u ssh --since "1 hour ago" --no-pager 2>/dev/null \
  | grep -cE "MaxStartups|Invalid user" || true
```

A droplet passes if:
- `fail2ban: active`
- `passwordauthentication no` and `kbdinteractiveauthentication no`
- The MaxStartups/Invalid-user count is low (single digits/hour is background noise; hundreds/hour means the droplet is currently saturated)

If a droplet **fails** one of the first two checks, apply the hardening from §6.3 step 2 — the exact same commands work on a running droplet (they take effect on `systemctl reload ssh` and `systemctl enable --now fail2ban`). No reboot or downtime needed. Verify with the same script afterward.

If a droplet shows high abuse counts in the third check but the first two pass, fail2ban is doing its job — the abuse traffic is being banned faster than it can saturate sshd. No action needed.

**Tracking:** add a row to §8 "Active tracking issues" when starting the audit; remove it once all four droplets pass. The audit doesn't need to be scheduled — it's a one-time backfill; new droplets are protected by §6.3 step 2 going forward.

### 9.10. 2026-07-19: unauthenticated write-surface exposure + Neo4j credential leak (closed)

Two related exposures, confirmed **live** on staging *and* production by read-only probes 2026-07-19:

- `GET /api/neo4j/run-query?cypher=` ran server-side **unauthenticated**, shelled out to `cypher-shell` with the Neo4j password interpolated into the command string, and returned the password in the error body — an internet-reachable **credential leak + shell-injection RCE**.
- The auth middleware's "localhost bypass" treated *all* nginx-proxied traffic as local (on a droplet every request arrives proxied from `127.0.0.1`), so the entire `/api/normalize/*` + `/api/neo4j/query` **write** surface — which mints events signed by the Second Brain Assistant (SBA) and can `DETACH DELETE` the graph — was reachable unauthenticated.

**Fix (shipped to staging + prod + `feat/tags`):** `run-query` deleted; the bypass now requires loopback peer **and** no `X-Forwarded-For`/`X-Real-IP` (so proxied = remote, and a spoofed `XFF: 127.0.0.1` is still remote); the middleware is **default-deny for mutations** (`POST/PUT/PATCH/DELETE` → 401 unless the exact path is on a two-entry public allowlist). Full as-built record: `engineering-team/audits/security-auth-exposure/audit.md`.

**Operator companion — rotate the leaked Neo4j password.** ✅ done on all three instances 2026-07-20. **The method that worked, and the trap that didn't:**

```bash
# Rotate on the Neo4j the APP uses — the in-container one — then point config at it. cypher-shell signs in with
# the container's own NEO4J_PASSWORD (still <OLD>) or asks for it; type the ALTER at its prompt, so neither password
# is on a command line:
docker exec -it -e NEO4J_USERNAME=neo4j tapestry cypher-shell
#   neo4j@neo4j> ALTER CURRENT USER SET PASSWORD FROM '<OLD>' TO '<NEW>';
#   neo4j@neo4j> :exit
# cypher-shell keeps what was typed, both passwords included, in its history file; delete it:
docker exec tapestry rm -f /root/.neo4j/.cypher_shell_history
# set /opt/tapestry/.env  NEO4J_PASSWORD=<NEW>  (entrypoint re-renders /etc/brainstorm.conf on start)
docker exec tapestry supervisorctl restart brainstorm    # or: docker compose up -d
```

**Do NOT rotate via the web Neo4j Browser at `:7474`.** It can reach a *different* instance/droplet than the app's in-container Neo4j — during this rotation that caused a cross-instance mix-up where the app got "unauthorized due to authentication failure" because config held the new password but the Neo4j the app actually talks to still had the old one. Always rotate through `docker exec tapestry cypher-shell` so you're changing the same database the app uses.

**Lesson:** the deploy `sed` only remaps `80:80` → `127.0.0.1:8080`; every other Docker-published port (`7474`/`7687`/`8687` Neo4j, `7778` control-panel API, `7700` Meili, `3069` nostr-search-api) stays on `0.0.0.0` and is internet-reachable. Nothing external needs them. **Firewalled 2026-11-02** — DO Cloud Firewall `tapestry-web` (22/80/443 only) on staging, prod, tags and magic-carpet (OPEN.md #66). A new droplet must be added to it too (full runbook in `engineering-team/audits/security-auth-exposure/book.md` § Companion). Use a **DO Cloud Firewall, not `ufw`** — Docker rewrites iptables ahead of ufw, so `ufw deny 7687` is silently bypassed; a network-layer firewall filters before the packet reaches the droplet.

### 9.11. 2026-11-02: public `/api/neo4j/query` could fetch URLs as the local operator (closed)

Found live on staging and production 2026-11-02. Public reads ran in a READ session (writes blocked by Neo4j), but
`apoc.load.*` and `LOAD CSV` are reads that fetch URLs from inside the container, where a loopback request with no
forwarding header counts as the trusted local operator (§9.10's fix). So an anonymous caller could read owner-only
routes, the cloud metadata address, and the server's config; `TERMINATE TRANSACTIONS` also ran for anyone.

**Fix (shipped to staging, prod, `feat/tags`, `feature-magic-carpet` 2026-11-03):** a public query is planned
(EXPLAIN) and runs only as a plain read; Neo4j's `internal.dbms.cypher_ip_blocklist` refuses loopback, link-local,
private and IPv6-local addresses. Story `security-auth-exposure/12`; book `audits/neo4j-query-public-reads/`.

**Check after any Neo4j upgrade** (ledger row `2026-11-03-neo4j-upgrade-plan-tests`): the blocklist setting is
`internal.*`, so confirm the new version still accepts it under strict validation, and re-run
`test/neo4j-query-public-reads.test.js` with its live class against the new version.

---

## 10. Task queue (BullMQ behind /api/run-task)

**Story #13 / ADR 0010.** Phase 1 of a multi-phase migration that routes `/api/run-task` through a real durable queue. Feature-flagged off by default in this phase — flip on per deployment after smoke confirms.

### 10.1 Feature flag

`TASK_QUEUE_ENABLED` in `/etc/brainstorm.conf` controls whether `/api/run-task` enqueues jobs through BullMQ or runs the legacy direct-spawn path.

- `TASK_QUEUE_ENABLED=true` (default since story #17 / ADR 0015) — `/api/run-task` enqueues per-task BullMQ jobs; in-process Workers consume them; `launchChildTask.sh` still spawns the work (its pgrep guard remains as belt-and-suspenders). BullBoard UI mounts at `/admin/queues` (owner-only).
- `TASK_QUEUE_ENABLED=false` — legacy direct-spawn. Zero queue dependency. **This is the rollback path** — flip the flag in the template (or, for an in-container hotfix, in `/etc/brainstorm.conf`), `supervisorctl restart brainstorm`, and the queue is out of the picture. One task does not fall back: the tagging gap-filling pass, `reconcileTaggingEdges`, is refused with the flag off (503 `QUEUE_UNAVAILABLE`, §12.8), since the direct spawn would skip its queue and its `neo4j-heavy` wait.

When the flag is on and Redis is unreachable, `/api/run-task` returns `503` with body `{success: false, error: "task queue (Redis) unreachable", code: "QUEUE_UNAVAILABLE"}` so monitoring can distinguish this failure from 4xx client errors or 5xx unhandled exceptions.

### 10.2 BullBoard UI (operator queue inspector)

When the flag is on, BullBoard is mounted at `https://<host>/admin/queues` behind **owner-only auth** (`requireOwnerOnly`; ADR graph-operations-first-slice/0125 Decision 3). Story #18 / ADR 0016 had widened it to admins; ADR 0125 made it the owner's alone again, since its router retries, removes and pauses jobs. The owner's signed-in session gets full access: view queues, retry / remove / **pause** jobs. An admin gets 403, and a caller with no session, a direct-local one included, gets 401. The board shows per-task queues with active / waiting / completed / failed counts.

The admin-management endpoints (`/api/admin/list|add|remove`) deliberately use a stricter owner-only gate; admins cannot promote or remove other admins. Only the owner can change the admin list.

> **Be careful.** Retry / remove / pause directly affect running calculations. The board title says "owner only" as a reminder.

**Dashboard shortcut** (story #19 / ADR 0017). The Tapestry dashboard at `/tapestry` displays an "🛠️ Admin tools" panel for owner + admin sessions, with one-click links to BullBoard (`/admin/queues/`) and the Neo4j Browser (env-aware URL from `/api/status:neo4jBrowserUrl`). The panel is hidden entirely for non-owner / non-admin / unauthenticated visitors; an admin who follows its BullBoard link gets 403, since BullBoard is the owner's alone. BullBoard's own header also carries a `← Tapestry Dashboard` back-link, closing the navigation loop. Operators don't need to type `/admin/queues/` directly anymore.

### 10.3 Per-task concurrency config

Server-side file at `/etc/brainstorm-task-queue.json`:

```json
{
  "defaultConcurrency": 1,
  "concurrencyByTask": {
    "calculateCustomerGrapeRank": 1
  }
}
```

Unset = `defaultConcurrency`. Phase 1 ships with everything at `1` to match today's effective serial behavior; the operator tunes upward task-by-task after observing real load.

A future sibling story will introduce a shared "Neo4j-heavy class" concurrency cap across multiple task types (cross-task serialization) — that's tracked separately and out of scope for phase 1.

### 10.4 Drain / pause for maintenance

To pause all incoming jobs during planned maintenance (e.g., a Neo4j restart):

1. Open BullBoard at `/admin/queues`.
2. Click each queue's **Pause** button. Jobs in `active` complete; new submissions land in `waiting` and don't dispatch.
3. Perform maintenance.
4. Click each queue's **Resume** button. Queued jobs dispatch in order.

To drain a queue (kill all waiting jobs for one task without affecting active ones), use the queue's "Clear waiting" button in BullBoard.

A faster alternative for full deployments: flip `TASK_QUEUE_ENABLED=false`, `supervisorctl restart brainstorm`. The legacy direct-spawn path absorbs new submissions; the queued jobs remain in Redis (AOF-persisted) and resume when the flag flips back on.

### 10.5 Redis persistence

`docker-compose.yml` runs Redis with `--appendonly yes --appendfsync everysec`. Queued jobs survive `docker restart tapestry-redis` and container updates. No adverse interaction with the strfry-stream-consumer (which uses `blpop` on `strfry:events`) — AOF only adds an on-disk append per list operation.

### 10.6 Cross-task resource-class concurrency caps

**Story #15 / ADR 0013.** Story #13 introduced per-task queues with per-task concurrency caps — sufficient to serialize against same-task contention but not across different task names. Triggering `calculateOwnerGrapeRank` and `calculateOwnerPageRank` back-to-back will still run them concurrently because they live in different per-task queues. This subsection covers the additional cross-task layer.

Requires `TASK_QUEUE_ENABLED=true` (§10.1). When the flag is off, the legacy direct-spawn path runs and resource-class tags have no effect.

#### The `resourceClass` registry tag

Tasks in `src/manage/taskQueue/taskRegistry.json` opt into cross-task serialization by adding a top-level `resourceClass` string, e.g.:

```json
{
  "name": "Calculate Owner GrapeRank",
  "resourceClass": "neo4j-heavy",
  "categories": ["algorithms", "owner"],
  ...
}
```

Tasks without the tag are unaffected — they continue to use story #13's per-task concurrency only.

The **initial tag set** shipped with this story is the owner trio:
- `calculateOwnerHops`
- `calculateOwnerPageRank`
- `calculateOwnerGrapeRank`

These are the three Neo4j-heavy tasks the operator demonstrated the cross-task pain with on `brainstorm.world`. Extend the set operationally by editing the registry and restarting the control panel.

#### The `resourceClassCaps` config key

Per-class concurrency caps live in `/etc/brainstorm-task-queue.json` as a sibling key to story #13's `concurrencyByTask`:

```json
{
  "defaultConcurrency": 1,
  "concurrencyByTask": {},
  "resourceClassCaps": {
    "neo4j-heavy": 1
  }
}
```

Cap default for `neo4j-heavy` is **1** — one Neo4j-heavy task at a time, the strictest interpretation matching the demonstrated pain. Raise to `2` (or higher) per environment if Neo4j proves it can handle concurrent heavy ops; lower to `0` (after a future enhancement) is not currently supported — a missing cap entry treats the class as cap=1 with a warning.

#### Tagging a new task

1. Edit `src/manage/taskQueue/taskRegistry.json`. Add `"resourceClass": "<class-name>"` to the entry.
2. If `<class-name>` is new, edit `/etc/brainstorm-task-queue.json` and add an entry to `resourceClassCaps` with a numeric cap. (Untagged class = warning + cap=1 fallback.)
3. `supervisorctl restart brainstorm`.
4. Trigger the task. Inspect `/var/log/brainstorm/taskQueue/events.jsonl` for `phase=resource_class_*` events to confirm the wrap is active.

#### Observability — `events.jsonl` phase tokens

Resource-class lifecycle events are written to the same `events.jsonl` that bash `emit_task_event` uses (Node-side equivalent at `src/utils/structuredEvents.js`). Three phase tokens to grep for:

- `resource_class_wait_begin` — task waiting for a slot. Metadata: `resourceClass`, `cap`, `jobId`.
- `resource_class_wait_end` — wait resolved. Metadata: `resourceClass`, `wait_seconds`, `outcome` (`"acquired"`, `"timeout"`, or `"abandoned"` when a task's job gate gave the wait up: a waiting gap-filling pass taken out of line, §12.8), `jobId`.
- `resource_class_released` — task done, slot returned. Metadata: `resourceClass`, `held_seconds`, `jobId`.

Quick operator check: "why hasn't my task started?" →
```bash
tail -f /var/log/brainstorm/taskQueue/events.jsonl | grep resource_class
```

#### The `RESOURCE_CLASS_WAIT_TIMEOUT` failure mode

If a task waits longer than the configured `acquireTimeoutMs` (default **4 hours** — longer than any single heavy-task expected duration), the wait rejects with an Error whose `.code === 'RESOURCE_CLASS_WAIT_TIMEOUT'`. BullMQ marks the job failed. A scheduled run's job then appears in BullBoard's `failed` tab with the error message containing `RESOURCE_CLASS_WAIT_TIMEOUT`. An on-demand job is removed when it fails, so it does not stay in the `failed` tab: one that `/api/run-task` adds (every task's, `removeOnFail`), and for the tagging gap-filling pass also one that the panel's Run or the confirm route lines up (§12.8). The corresponding `events.jsonl` entry, there for both, is a `TASK_ERROR` event with `metadata.outcome: "timeout"`.

This should be rare. If it fires, something upstream is stuck (e.g., a single heavy task running for >4 hours). Operator action: investigate the holder, manually clear the Redis hash if needed: `docker exec tapestry-redis redis-cli DEL taskQueue:resource-class:neo4j-heavy:holders`.

#### Composes additively with story #13

- Per-`(taskName, pubkey)` jobId dedup → unchanged.
- Per-task concurrency from `concurrencyByTask` → unchanged.
- Resource-class semaphore wraps the Worker callback BEFORE `processor.processJob` runs.

For a tagged task with `concurrencyByTask: 2` and `resourceClassCaps.neo4j-heavy: 1`: the **effective** concurrency is the more restrictive of the two (here, 1 — one per class regardless of per-task budget).

## 11. Conf templates are the source of truth for fresh containers

Story #16 / ADR 0014. Until 2026-05-21 the Docker entrypoint regenerated `/etc/brainstorm.conf` from an 80-line heredoc embedded in `docker/entrypoint.sh`. `config/brainstorm.conf.template` was consulted only by the bare-metal install path and had silently drifted to be missing ~25 of the variables the heredoc carried — including story #13's `TASK_QUEUE_ENABLED=false`, which never reached any fresh Docker container until an operator manually added the line.

After story #16, the contract for fresh containers is:

> **`config/brainstorm.conf.template` is the single source of truth for `/etc/brainstorm.conf`.** The entrypoint renders the template via `tools/render-conf-template.js` at every container start; the heredoc is gone.

### What this means for the operator

- **Adding a new feature flag or env var.** Edit `config/brainstorm.conf.template`, commit, rebuild the image. The next container that starts gets the new line in `/etc/brainstorm.conf` automatically — no entrypoint.sh edit needed.
- **The renderer fails the boot loudly on a missing env var.** If the template references `${SOME_NEW_VAR}` and the entrypoint never exports it, the container's boot fails with `RenderError: missing env vars in brainstorm.conf.template: SOME_NEW_VAR`. This is by design — better than silently emitting `SOME_NEW_VAR=""` and discovering it at runtime. When adding a template variable, also add the corresponding `export` to `docker/entrypoint.sh` (currently exports `OWNER_PUBKEY`, `ADMIN_PUBKEYS`, `NEO4J_PASSWORD`, `DOMAIN_NAME`, `RELAY_URL`, `BRAINSTORM_MODULE_BASE_DIR`, `BRAINSTORM_NODE_BIN`, `SESSION_SECRET`, `OWNER_NPUB`).
- **`brainstorm-task-queue.json` follows the conditional-copy pattern.** Its template at `config/brainstorm-task-queue.json.template` is copied to `/etc/brainstorm-task-queue.json` only if the destination does not already exist. Operator edits to the live JSON survive container restarts (unlike `/etc/brainstorm.conf`, which is regenerated unconditionally on every boot).

### The trap — edits inside a running container are lost on restart

The entrypoint **unconditionally overwrites** `/etc/brainstorm.conf` on every container start. This matches the prior heredoc behavior; story #16 did not change it.

If you `docker exec tapestry sed -i ... /etc/brainstorm.conf` to flip a flag (the pattern used during story #15's `TASK_QUEUE_ENABLED` rollout — see §10.1), your edit lasts **until the next container restart**. To make an edit persist:

1. **Repo-level (recommended).** Edit `config/brainstorm.conf.template`, commit, rebuild the image. Fresh containers and restarts both pick it up.
2. **Operator-level (long-running containers).** Use the `if grep -q ...; else docker exec ... >> ...` recipe below for an in-container append, then **also** update the template so the next deploy doesn't reintroduce the old value.

```bash
# Append-if-absent recipe (use inside a running container):
docker exec tapestry bash -c '
  if grep -q "^export FOO=" /etc/brainstorm.conf; then
    echo "FOO already set"
  else
    echo "export FOO=value" >> /etc/brainstorm.conf
    echo "appended FOO"
  fi
'
# This wins only until the next restart, when the template re-renders.
```

### A value the conf can't hold, or a conf bash can't parse, stops the boot

Story `security-auth-exposure` #11 / ADR `security-auth-exposure/0006`. Every shell script and the control panel `source` this file, and bash prints a line it can't parse, secret and all, to stderr, which lands in the logs. So the entrypoint now refuses to start in two cases, and neither message prints a value or a line:

- **`` RenderError: NEO4J_PASSWORD contains a character the config file can't hold safely (" $ ` \ or a line break); refusing to render ``.** A value the entrypoint substitutes (the nine variables it exports, above) holds one of those five characters, which bash would end the string on, expand, or run as a command. Change the value; for `NEO4J_PASSWORD`, change it in Neo4j too. Any other character is fine.
- **`[check-conf-syntax] /etc/brainstorm.conf is not valid bash near line N`**, then `[entrypoint] FATAL: /etc/brainstorm.conf failed its syntax check`. The rendered file doesn't parse, which means the template itself is broken. Bash reports an unclosed quote at the file's last line, not the line that opened it.

**What this doesn't cover:** a hand edit inside a running container (see the trap above) is never checked. A bad edit there reaches the shell scripts' logs until the next restart, when the file is re-rendered and checked. To check an edit before anything sources it, make it in a copy that keeps the file's mode (`cp -p /etc/brainstorm.conf /tmp/brainstorm.conf.new`, edit that), run `bash /usr/local/lib/node_modules/brainstorm/tools/check-conf-syntax.sh /tmp/brainstorm.conf.new` inside the container, then write it back over the original with `cat /tmp/brainstorm.conf.new > /etc/brainstorm.conf` (which keeps the original's owner and its 664 mode) and delete the copy, since it holds the secrets. Bare-metal installs, which copy the template once, run neither check.

### Drift sentinels

`test/entrypoint-template-rendering.test.js` carries two drift sentinels that fail npm test if:
- A `<<CONFEOF` heredoc reappears in `docker/entrypoint.sh` (T7 — re-introducing a second source of truth).
- The `render-conf-template.js` invocation count moves off exactly one (T8 — second write-path, or lost integration).

A future reviewer who sees these tests fail should stop and ask whether the change is reintroducing the very drift class story #16 closed.

## 12. Reconciliation — four independent tasks (story #23 / ADR 0020)

Reconciliation repairs drift between strfry (canonical nostr event store) and the Neo4j social graph (FOLLOWS / MUTES / REPORTS from kind 3 / 10000 / 1984). Story #23 **superseded** the single `reconciliation.sh --mode` engine — whose eager full-graph `DISTINCT u.pubkey ... ORDER BY u.pubkey SKIP/LIMIT` rater-pagination hit Neo4j's `transaction.total.max` and crashed `reconcileAll` at 32M edges — with **four independent task scripts**, each tuned to its own guarantee. The legacy `reconciliation` registry key was **removed**. §12.8 documents a separate reconcile for `TAGS` (`reconcileTaggingEdges`, ADR `tagging-edges/0002`), which follows the relay per tagging address and shares none of this diff/apply machinery.

| Task | Script | Scope | Mechanism | `neo4j-heavy`? |
|---|---|---|---|---|
| `reconcileRecent` | `reconcileRecent.sh` | authors with an event in a bounded, overridable recency window (default 6h) | streamed parameterized `WHERE u.pubkey IN $list` over the recent set | yes |
| `reconcileNetwork` | `reconcileNetwork.sh` | a parameterized trusted network (`influence ≥ cutoff` and/or `hops ≤ N`) | full strfry dump → converter `--filterAuthorsFile` (network set from Neo4j) → streamed extractor | yes |
| `reconcileAll` | `reconcileAll.sh` | **truly all** (~32M FOLLOWS edges) | reactive-streamed Neo4j → TSV + Node strfry→TSV + `LC_ALL=C sort -u` + `comm` **merge-join** + APOC apply | yes |
| `reconcileAuthor` | `reconcileAuthor.sh` | one author (`--pubkey <hex>`) | streamed one-element `IN` query | **no** (stays responsive for interactive triggers) |

All four reuse the existing diff (`calculate{Mutes,Reports,Follows}Updates.js`) and APOC apply commands. Each emits structured events under its **own** `taskName` (fixes #22 OBS-2 — `/api/scheduled-tasks/history?taskId=reconcileX` resolves per task) with a `trap`-based terminal-on-failure (fixes #22 OBS-1 — a crash never reads as perpetually "running"). The three bulk sweeps serialize via the `neo4j-heavy` semaphore (ADR 0013).

### 12.1 `reconcileRecent` — bounded recency window

```bash
RECONCILE_RECENT_MAX_RECENCY_SECONDS=21600   # default 6h (env / brainstorm.conf)
reconcileRecent.sh --recency 3600            # per-run override (1h)
```

Lookback = `min(now − watermark + RECONCILIATION_OVERLAP_SECONDS, max_recency)`. **No watermark ⇒ just the max-recency window; NEVER a bootstrap full pass** (the previous engine's runaway). Drift older than the window is `reconcileNetwork`'s / `reconcileAll`'s job.

Watermark at `/var/lib/brainstorm/pipeline/reconciliation/state.json`; advanced on success only.

### 12.2 `reconcileNetwork` — parameterized trusted network

Reconciles a configurable **trusted network**, defined by a Neo4j property predicate. Two parameters; both ANDed when both given:

```bash
reconcileNetwork.sh                             # default: influence ≥ 0.05 (verified)
reconcileNetwork.sh --influence 0.05            # verified
reconcileNetwork.sh --hops 3                    # within 3 follow-hops of the owner
reconcileNetwork.sh --influence 0.1 --hops 2    # both, ANDed
```

The default cutoff reads `VERIFIED_FOLLOWERS_INFLUENCE_CUTOFF` from `/etc/graperank.conf` (default `0.05`) — the same threshold the rest of the system uses for "verified."

**SAFETY GUARDS** (enforced in the script regardless of caller): refuses `influence ≤ 0` (selects every user), `hops ≥ 999` (the disconnected sentinel — also selects every user), or no substantive constraint. Without those, the predicate would degenerate into an unconstrained full scan — the exact workload that crashed `reconcileAll`.

### 12.3 `reconcileAll` — truly all, sorted merge-join

The complete oracle / incident-recovery sweep. **Mutes/reports** use the per-pubkey path (bounded by their small scale, ~190k/170k). **Follows** uses a **sorted merge-join** at 32M-edge scale:

1. `extractFollowsToTSV.js` streams the full Neo4j FOLLOWS to a TSV via reactive `subscribe` (no eager operator, bounded transaction memory).
2. `strfryToKind3Events.sh` dumps all kind-3; `kind3EventsToFollowsTSV.js` streams events to a parallel TSV (`rater\tratee` per p-tag, lowercased, 64-hex-filtered).
3. `LC_ALL=C sort -u -T ${BASE_DIR}` external-sorts both files.
4. `comm -23` emits adds (strfry-only); `comm -13` emits deletes (Neo4j-only).
5. `awk` converts to APOC apply JSON; existing apply commands run.

**Bounded memory regardless of graph size.** Target: **< 1h** at 32M edges; staging-measured runtime after the jq → Node converter optimization: **~14 minutes**. Schedule weekly in a low-traffic window (registry timeout is 8h safety margin).

For incident recovery (drift the incremental sweep wouldn't catch — partial write, botched migration, direct Neo4j surgery), trigger `reconcileAll` manually.

### 12.4 `reconcileAuthor` — single author

```bash
reconcileAuthor.sh --pubkey <64-hex>
```

Scope is exactly one author. **No watermark, no GDS reprojection** (single-author change doesn't warrant either). Intentionally **NOT `neo4j-heavy`** — a tiny point repair that stays responsive for interactive triggers and never queues behind a sweep. (The profile-page / API trigger surfaces are a separate follow-up story; the engine is delivered here.)

### 12.5 Config (`/etc/brainstorm.conf`)

- `RECONCILIATION_OVERLAP_SECONDS` (default `3600`) — safety window re-scanned on top of `reconcileRecent`'s watermark. Re-scanning is idempotent.
- `RECONCILE_RECENT_MAX_RECENCY_SECONDS` (default `21600` = 6h) — the bounded cap.

### 12.6 Observability

Per-task structured events in `${BRAINSTORM_LOG_DIR}/taskQueue/events.jsonl`:
- `TASK_START` / `TASK_END` / `TASK_ERROR` under each task's **own** `taskName` (OBS-2 fix).
- `TASK_ERROR` on **every** non-zero exit path via a script-level `trap` (OBS-1 fix).
- Per-phase `PROGRESS` with `added`, `deleted`, `edge_counts_before`/`after`, `duration`.

Human log: `${BRAINSTORM_LOG_DIR}/reconciliation.log` (per-phase + extractor/converter step traces).

### 12.7 Deprecated / removed (story #23)

- The legacy `reconciliation` registry task key was **removed**. Use the four explicit task keys.
- The `reconciliation.sh --mode` engine is **superseded** by the four scripts; the file remains on disk as dead code (clean-removal is a tracked follow-up).
- The `getCurrentFollowsFromNeo4j_working.js` / `_working2.js` cruft variants are **removed**.
- The eager-pagination `getRaterCount()` / `getRaters()` functions are **removed** from all three Neo4j extractors; `--authorsFromDir` is now required.
- The host `systemd/reconcile.timer` remains **deprecated** (bypasses queue + semaphore); confirm `systemctl is-enabled reconcile.timer` is disabled. Unit-file removal is a tracked follow-up.

### 12.8 `reconcileTaggingEdges` — the tagging gap-filling pass (tagging-edges #2 / ADR tagging-edges/0002)

Brings the graph's `TAGS` relationships (BIBLE §6) into agreement with this instance's relay. The first run is the backfill; later runs repair drift. `neo4j-heavy` (it waits behind scoring runs, and they wait for it); 30-minute time-out. Script: `src/pipeline/tagging-edges/reconcileTaggingEdges.sh`, which takes a kernel `flock` on `/var/lib/brainstorm/tagging-edges/pass.lock` and `exec`s the Node runner, so two passes never run at once.

**Running it.** The panel's **Run a pass now** (below), for the owner or an admin (tagging-edges #6, ADR `tagging-edges/0006`; `POST /api/tagging-edges/pass/run`, body `{}`). It asks nothing. The server refuses it plainly, and lines up nothing, while a pass is busy: waiting (lined up, a scheduled run whose time has come, or held behind scoring for the `neo4j-heavy` lock) or running (409 `pass-busy`); while the task queue is off, Redis is not ready or the queue cannot be read (503 `QUEUE_UNAVAILABLE`); and when the start cannot be recorded (500 `record-unavailable`, below). Each start is its own job, `reconcileTaggingEdges-<12 hex>`, so no request joins a pass already lined up, or one that is ending: a Run in the few seconds after a pass ends lines up a new pass, which runs once the ending one's job is gone. The Task Explorer and `POST /api/run-task?taskName=reconcileTaggingEdges` still start one. Since 2026-10-10 run-task starts any task only for the owner, an admin or a direct local call (the route table, `src/middleware/routeAccess.js`: no session → 401, any other session → 403). For this pass run-task answers as Run does, each answer with a `message` the Task Explorer shows: it also refuses a request from another site (403 `cross-site request refused`, direct local calls included) and refuses while a pass is busy (409 `pass-busy`), and it records a direct local call's start as a local call. With the task queue off (§10.1) this pass is refused, 503 `QUEUE_UNAVAILABLE`: it no longer takes the legacy direct spawn, which skipped the queue and the `neo4j-heavy` wait. It takes no arguments. Locally, restart `brainstorm` first (`docker exec tapestry supervisorctl restart brainstorm`) so the registry entry, the routes and the boot hook load, and build the UI for the Dashboard's constraints list. Do not run the wrapper by hand: it passes the lock check but skips the `neo4j-heavy` wait (a hand-run of the Node file without the pass's lock is refused: the check wants an exclusive flock on `pass.lock` itself on fd 9, and compares inodes, ADR `tagging-edges/0002` C20). The check reads the inode from the kernel's `/proc/<pid>/fdinfo` `ino:` line, which Linux prints from 5.14: on an older host kernel every start is refused.

**Stopping it.** The panel's **Stop**, for the owner or an admin, shown while some busy pass has no stop asked for (`POST /api/tagging-edges/pass/stop`). It opens a prompt first, which says what happens to each busy pass; Cancel sends nothing. Either may stop the other's pass. A stop acts on exactly the passes its prompt showed (the body's `targets`, each `{ key, state }` from the status's `control.busy`, below): when what is busy has changed since the prompt opened (a waiting pass began running, or another lined up) it is refused, 409 `prompt-out-of-date`, and changes nothing; so is a stop with nothing left to stop (409 `nothing-to-stop`), one of a pass that was starting and had not written its first record within 3 s (409 `pass-not-reachable`), and, while the queue cannot be read, one of anything but the live pass (503 `QUEUE_UNAVAILABLE`). A pass that lines up after a stop is not covered by it. A stop never changes a schedule entry or the real-time path's switch, and there is no force-stop.
- **A waiting pass** is taken out of line: it never starts, writes nothing and leaves no report, so the latest pass and its held list stay as they were, and a pending owner confirmation stays pending. It leaves the busy list at once; its job completes without spawning, at the heavy-lock wait's next poll (`resource_class_wait_end` `abandoned`, §10.6), when it is picked up, or once the lock is won. A due scheduled run taken out of line skips that one run, and the next one keeps its slot.
- **A running pass** gets one SIGTERM, sent to the pass's own pid from `report.json` once the server has re-read that the report is still that job's live run (never a process group or the launcher). It stops at its next safe point: before it claims an owner confirmation, after the claim, after the graph read, after the relay read, or before each write batch. That is usually within seconds; a slow graph or relay can make it minutes, and at worst it runs to its 30-minute time-out. It then finishes `stopped`, `reasonCode: 'requested'`, exit 0, with everything it wrote standing; the next pass finishes the rest, and while the real-time path is on it catches up after a stopped pass as after any other. Until it ends, the status shows its `stopAskedAt` and a Run is refused `pass-busy`.
- **The owner's confirmation.** A pass stopped before it claims a pending confirmation leaves it pending for the next pass. One that has claimed it uses it up: the owner must confirm again after a later pass holds those removals again. The prompt warns of this when the server says the pass has taken it up (`confirmation: 'taken-up'`) or cannot yet tell (`'cannot-tell'`).
- **Too late.** A pass that ends another way before its next safe point (it finishes, is refused, fails, times out, or a deploy or restart ends it) keeps its own outcome. The answer's `how` is `too-late`, and the panel says the stop came too late.
- **After a backend restart,** BullMQ runs a stalled job once more. That re-run is skipped when the job's pass was asked to stop, or the job was taken out of line, and the stop was recorded (below).
- **When every Stop fails** with `http-400`, or with `pass-not-reachable` beside a pass listed twice, while a job added from the queue dashboard (`/admin/queues`, §10.2) or more than 50 enabled Scheduled Tasks entries for this task are busy (ADR `tagging-edges/0006` residual R9: a Stop names every busy pass, at most 50, each by an id of 1 to 256 characters with no control character), remove that job in the queue dashboard if the worker has not picked it up yet, disable the Scheduled Tasks entry of a due scheduled run, or wait for a picked-up job to end (its pass ends, or its wait for the `neo4j-heavy` lock gives up after 4 h).

**Who started or stopped it.** Every start and stop the server accepts records who and when, in `/var/lib/brainstorm/tagging-edges/control/record.json` on the data volume (directory 0700, file 0600, written atomically and only by the control panel), so the record survives restarts and deploys. Who is the owner or an admin with the first 8 characters of the key (the panel's Run and Stop, and run-task), the schedule (a Scheduled Tasks run, the first run that adding or enabling an entry starts included), the owner's confirmation (a pass the confirm route lined up), a local call (a direct local run-task call), or "started another way" (the server cannot tell, such as a job added from the queue dashboard). It also records each owner's confirmation the server accepts (tagging-edges #7, ADR `tagging-edges/0007`), as the owner with the first 8 characters of the key, and when, beside the start of any pass it lined up. It keeps an entry per recent pass and the last 10 actions, newest first; a Run or Stop that lines up or stops nothing records nothing (a confirmation the server accepts is recorded whether or not it lines up a pass), and a pass from before story 6 shows its start as not recorded. When the record cannot be written (a full data volume, or a read error on it), a Run is refused, 500 `record-unavailable`, and lines up nothing; a Stop still takes effect and answers `recorded: false`; a confirmation, from the panel or the console snippet, is refused, 500 `record-unavailable`, and changes nothing (since story 7); a schedule's start goes ahead unrecorded. A damaged record is renamed `record.json.damaged-<time>`, its bytes kept, before the next action writes a fresh one. Only a signed-in owner or admin may read who: `GET /api/tagging-edges/pass/record` refuses as Run does, cross-site included, writes nothing, and answers `{ success, state, readError?, history, passes }`, `state` `recorded`, `empty`, `unreadable` or `damaged`. The public status, the held list and the Task Explorer's views of a run carry no who, and no other route, and no log, names it: since story 7 that includes the owner's confirmation, whose shortened key the public status no longer shows.

**Scheduling it.** Fresh installs seed a **disabled** daily entry (`seed:reconcileTaggingEdges`); turn it on in Scheduled Tasks. Staging and production keep their existing schedule files: add a daily `reconcileTaggingEdges` entry there by hand (Scheduled Tasks → add), with no arguments. Adding an interval entry enabled, or enabling one, starts its first run at once (§13.2), so on a host with no backfill yet that run is the backfill; production's was (2026-09-30). Once the real-time path is on (§12.9), a scheduled pass is its backstop for taggings that leave the relay with no event.

**The panel.** Settings › Relays › **Tagging pipeline**, the sub-tab directly after ⚡ Streaming ETL, seen by the owner and admins as the rest of Settings is (tagging-edges #4, ADR `tagging-edges/0004`). It shows the pass: whether one is running, judged by its process as `running` is below and never by the stored outcome; the latest pass and up to nine before it, with what each did; the held list, 50 at a time, with each entry's reason and whether a confirmation is pending (and until when), expired, of unknown expiry, or unreadable; and the backstop, the enabled Scheduled Tasks entries that run `reconcileTaggingEdges` (listed as "Reconcile tagging relationships"), with a warning when none is enabled, more than one is, the one has no next run, or it runs less often than daily, and a warning to every viewer when the pass is overdue: an enabled entry runs it and the latest pass began longer ago than that entry's interval plus one hour (25 h for the daily entry; a calendar rule counts by the longest gap between two of its runs; the most frequent entry counts), judged on the server, or that it cannot tell (tagging-edges #7). It also shows the real-time path (§12.9) and the drift between the relay and the graph (below). Every outcome, reason, state and error code is shown with a sentence explaining it; a code the panel does not know is shown as it is, with "not recognised". It re-reads the pass and path status, the switch's record and the record of who started or stopped each pass, every 5 s, and the schedule list every minute. It carries the real-time path's switch, for the owner or an admin: **Turn off**, after a prompt, or **Turn on**, with the record of who last turned the path on or off, and when, and the last 10 changes (tagging-edges #5, ADR `tagging-edges/0005`; §12.9 "Turning it on and off"). It runs and stops a pass, for the owner or an admin (tagging-edges #6, ADR `tagging-edges/0006`; "Running it" and "Stopping it" above): **Run a pass now**, with a line beside it while the owner's confirmation is pending (the next pass to get past its start checks takes it up), and **Stop**, after its prompt. Every viewer sees each busy pass, waiting (behind a pass ahead of it, or behind other heavy database work such as scoring) or running, since when, and whether a stop was asked for, and a reload keeps them; when the server cannot tell whether a pass is waiting the panel says so, and a pass that gave up waiting after 4 h is shown as never having begun running. Each pass shows who started it and who asked it to stop, beside the last 10 actions, newest first. While a Run or a Stop is under way its control is disabled; with no answer within 15 s it reads "outcome unknown" and shows the state from the next read. It confirms held removals, for the owner only, after a prompt (tagging-edges #7, ADR `tagging-edges/0007`; "Confirming held removals" below): **Confirm held removals** in the held section, shown when the latest pass held removals, its held list has been read, no pass is running and no confirmation of that list is pending. Admins see it disabled, with the reason beside it. Each of the panel's prompts (Turn off, Stop and Confirm) returns keyboard focus to the control that opened it after Cancel, and otherwise to the line that says what happened, or the section's heading. Apart from the switch, Run, Stop and Confirm it changes nothing. The JSON routes in this section and §12.9 stay the reference. The panel reads them, the owner-or-admin `GET /api/tagging-edges/realtime/switch` and `GET /api/tagging-edges/pass/record` included, and sends four POSTs: the switch's, Run's, Stop's and Confirm's.

**Drift.** `GET /api/tagging-edges/drift-counts` counts, in parallel, this relay's taggings (the kind-39999 events carrying either `nostr-user-tag` stamp, each counted once, in one `strfry scan --count` over both stamps: the number of tagging addresses, a pass's `taggingsRead`) and the graph's `TAGS` relationships, each within 10 s. Only a signed-in owner or admin: no session → 401 (loopback included), any other session → 403 `Owner or admin access required`, a cross-origin read → 403 `cross-site request refused`. A no-cors request from another site carries no `Origin` and passes, but never reads the answer. Such a request joins an answer still pending, so a new pair of counts starts only after the previous answer settles, and repeated requests can start one pair after another, as fast as answers settle. A count that lost its race with the 10 s limit is abandoned, not stopped: the relay count's `strfry` child is killed at its own 10 s limit, but a graph count keeps its Neo4j session until Neo4j ends it. So abandoned graph counts can run beside newer ones, bounded by the database driver's pool of 20 connections. They only read, and nobody can read their answer. It answers `{ success, limitMs, relay, graph, stamps }`: each count is `{ known: true, count, takenAt, ms }`, or `{ known: false, code, takenAt, ms }` when it failed or ran past 10 s (`timeout`), never 0; `identity` means a stamp identity did not resolve, and nothing was counted on the relay. `stamps` holds each identity's 8-character prefix, or null for one that did not resolve; an `identity` answer also names which one (`identity`: `canonical` or `local`). A request made while a count runs shares that count. It only reads: it writes nothing and never starts a pass. The panel counts when it opens and on **Recount**, never on a timer, and shows the difference (relay minus graph), the part the newest finished pass explains (its `refused.total` − `held.total` − `relationships.leftInPlace`, labelled with its run id and when it ended), and the rest as "unexplained", beside what that pass left to the next one (lost races, conflicting addresses) and, while the path is on, the path's refused taggings and parked addresses. When either count was taken before that pass ended (the earlier `takenAt` is before its `endedAt`), the pass cannot explain the counts: the panel says they predate it and asks for a **Recount** instead of presenting the rest as unexplained.

**Reading the report.** `GET /api/tagging-edges/status` (public; open it in a browser on the instance). `latest.outcome`:

| Outcome | Meaning |
|---|---|
| `done` | Every planned change applied. Lost races (`relationships.lostRace`) and conflicting addresses (`anomalies`) are counted and left to the next pass; `reason` names them when there are any. `relationships.added` / `changed` / `removed` / `unchanged`, `peopleAdded`, `refused.byReason` say what happened. On a first run, `added = taggingsRead − refused.total`. |
| `done-removals-held` | Every create, update and move applied; removals over the limit (more than 50 **and** more than a tenth of the tagging relationships at start — on a confirmed run, of those left after the confirmed removals) were held. `held.total` / `held.byReason`; the list is at `GET /api/tagging-edges/held?runId=<latest runId>`. |
| `refused` | A start check failed and no relationship or person changed (a `schema` refusal can follow the pass's own `CREATE CONSTRAINT tags_address` when the rule did not come ONLINE within 60 s; the rule then stays): `reasonCode` `identity` (which stamp identity, the problem and its source), `config` (`NEO4J_URI` / `NEO4J_USER` not set, or `failure.code: 'driver'` when the database driver could not be built from them), or `schema`, where `failure.code` says which: a Neo4j or driver error code, or `no-status` for an error without one, when the schema could not be read or the rule created. The schema step is the pass's first contact with Neo4j, so this is most often Neo4j not answering (`ServiceUnavailable`) or refusing the password (`Neo.ClientError.Security.*`): fix that first, then run the pass again; raise any other code with the owner. The rest are `tags_address-not-online` (the rule exists but was still being built after 60 s: wait, then run the pass again), `tags_address-missing` (the rule is still absent: a rule with another definition holds the name, so the pass did not create it, or the pass's own `CREATE` changed nothing; the Dashboard fix runs the same statement, so raise it with the owner, as below), or `nostrUser_pubkey-missing` (run the Dashboard constraints fix). |
| `failed` | A read failed (`failure.read`: `graph` or `relay`; no relationship or person changed; on a confirmed run the confirmation is spent, since it is claimed before the reads, and the next pass holds the over-limit removals again), planning failed (`failure.stage: 'plan'`; the same), a write failed (`failure.stage: 'write'`, with `failure.read: 'graph-verify'` when a batch's re-read failed; committed batches stand, each tagging at one version), the held list could not be written (`reasonCode: 'report'`, `failure.stage: 'report'`: the creates, updates and moves have applied, and on a confirmed run so have the confirmed removals and the confirmation is spent; there is no held list), an unexpected error ended it (`reasonCode: 'error'`, `failure.stage: 'unexpected'`), or it was stopped before it could finish (`stopped: true`, `reasonCode: 'stopped'` — a time-out, or a container restart or re-creation such as a deploy; a stop asked for is the `stopped` outcome below, and a report from before story 6 may read `reasonCode: 'signal'` for a SIGTERM or SIGINT). A backend-only restart (`supervisorctl restart brainstorm`) does not stop a running pass: it finishes. The dead worker's `neo4j-heavy` lease is not released, so the queue's one stalled re-run, and every scoring run, waits up to 4 h (see Lease), after which the re-run performs an ordinary pass (unless another heavy task, such as a scoring run, takes the freed slot first and outlasts the re-run's own 4 h wait, which began after the dead pass took its lease; the re-run then fails `RESOURCE_CLASS_WAIT_TIMEOUT`, §10.6, and the next scheduled or on-demand pass does the work). The next pass finishes the job. |
| `stopped` | Stopped on request at a safe point (tagging-edges #6: the panel's Stop, or any SIGTERM or SIGINT the pass receives; `reasonCode: 'requested'`, `stopped: true`, `failure: null`; exit 0 and no `TASK_ERROR`, unless the final write fails). Every batch written before it stands, and the next pass finishes the rest. A pass stopped before it claimed an owner confirmation leaves it pending; one stopped after the claim has spent it (`confirmation.found`). |

Two report-write failures leave the report behind the pass. If the first record cannot be written, the pass stops before any graph contact and the previous report stays `latest`; only the events say so (`TASK_ERROR` with `stage: 'report'`, and `TASK_END` with `outcome: 'failed'`, `reasonCode: 'report'`). If only the final write fails, the stored record still reads `failed`, `stopped: true`, although the pass ran to the end; its `TASK_ERROR` carries `reportWriteFailed: true`.

`latest.running` is true only while that pass's process is alive. `latest.job` (story 6) is `{ id }`, the task-queue job that ran the pass, as the processor passes it (`BRAINSTORM_TASK_JOB_ID`): `reconcileTaggingEdges-<12 hex>` for a start from Run, run-task or the confirm route, `repeat:sched:<entry id>:<millis>` for a scheduled run; it is null for a run with no job id, or one outside D10's pattern (ADR `tagging-edges/0006`: a run outside the task queue, or a queue-dashboard id such as `manual run`); a report written before story 6 has no `job`. The status also carries `control`, what is busy now, with no who: `queue` is `ok`, or `off`, `not-ready` or `read-failed` when the server cannot tell whether a pass is waiting (only a live pass is then listed, and the report is still served); `busy` lists each waiting or running pass, running first, as `{ key, jobId, state, since, behind, runId, stopAskedAt, startRecorded, confirmation }`, where `behind` is `pass` or `heavy-work` for a waiting one, and `confirmation` is `taken-up` or `cannot-tell` on a running one that has, or may have, claimed the owner's confirmation (else null); `gaveUp` is `{ key, at }` for a pass that gave up waiting after 4 h, until a later pass starts, else null. Since story 7 the status also carries `overdue`, the server's verdict on whether the pass is overdue: `{ state }`, `state` one of `on-time` or `overdue` (each with `latestBeganAt`, `expectedAt` and `periodMs`), `no-entry`, `no-schedule`, `no-pass`, or `cannot-tell` with a `reason` (`schedule`, `rule` or `report`; `rule` when no rule that runs the pass can be judged, such as a cron rule that runs fewer than twice in 400 days, and also when the pass's enabled entries carry more than 32 distinct cron patterns or one longer than 256 characters, which are then not judged); it reads `scheduled-tasks.json` and never makes the status fail. `confirmationPending` carries only `version`, `runId`, `heldDigest`, `heldCount`, `mintedAt` and `expiresAt`, plus `expired`, or `{ unreadable }`: no who and no nonce. A pass that took up a confirmation records when it was made, `latest.confirmation.mintedAt`. Pre-images of relationships that carried keys outside the nine are kept in `/var/lib/brainstorm/tagging-edges/preimages/<runId>.jsonl` (served by no route; prune only by hand).

**Confirming held removals.** The owner, from the panel: **Confirm held removals** in the held section, after a prompt that says how many removals of which pass it confirms, when they happen, that it covers that held list once and lapses after 24 h, and that a removal cannot be undone from the panel (tagging-edges #7, ADR `tagging-edges/0007`). Without the panel, the owner, signed in, from the instance's own page (a browser console on it):

```js
const s = await (await fetch('/api/tagging-edges/status')).json();
await (await fetch('/api/tagging-edges/confirm-held-removals', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ runId: s.latest.runId }),
})).json();
```

The confirmation is single-use, bound to that report's held list, and valid 24 h; the next pass to pass its start checks claims it and removes only the confirmed entries still due (other removals are judged against the limit over the relationships left after the confirmed ones, `limit.baseAfterConfirmed`; if they exceed it they are held again for a second confirmation). The server runs each confirmation as one step of the pass's controller, and the panel's Confirm and the snippet get the same answers. Every accepted answer carries `outcome`: `lined-up` (a pass was lined up, `enqueued: true` with its `jobId`, recorded as the owner's confirmation's start; `behindStopping` when it waits behind a pass that is stopping); `waiting-pass` (a pass already waiting, with no stop asked for, takes it up and nothing new is lined up; `joined: true`); `starting-pass` (a pass that had just begun takes it up); `taken-up` (a pass that started while the confirmation was being made claimed it; `claimedBy`); or `not-lined-up` (the confirmation stands but no pass was lined up, with the server's `reason`, such as `QUEUE_UNAVAILABLE`: press **Run a pass now** once the queue is back, or wait for the next scheduled pass, within its 24 h; the Task Explorer is refused for this pass while the queue is down, §10.1). It is refused, and nothing changes, when a confirmation of this held list is already pending (409 `already-pending`, with until when), when the latest pass is no longer the one named (409 `not-the-latest-report`; also `nothing-held`, `running`, `held-list-changed`), when a pass started meanwhile and the confirmation was withdrawn (409 `pass-started`; its record entry is taken back, best effort), when it cannot be recorded (500 `record-unavailable`), or when its confirmation file cannot be written (500 `confirmation-unwritten`; nothing is pending, and the record entry is taken back, best effort). It answers 500 `error` when the server could not carry it out, a re-read of the report that fails included: the confirmation is then withdrawn, so nothing is pending. When the server cannot tell whether the confirmation stands (500 `withdraw-failed`), read the status: it shows whether the pass took it up. A confirmation that cannot be relied on (unreadable, with an expiry that cannot be read, expired, or pending for an earlier pass) is replaced by a new one. A confirmation cannot be withdrawn. A confirmation never rides a task argument or a schedule entry.

**A held list for testing.** `scripts/tagging-edges-held-fixture.js`, run inside the container (`docker exec tapestry node /usr/local/lib/node_modules/brainstorm/scripts/tagging-edges-held-fixture.js <command>`), makes a held list of relationships created only for the test, on a local or staging instance, never production (ADR `tagging-edges/0007` § Evidence). They join two nodes labelled `TaggingEdgesEvidence`, never a person, at addresses under the author `ffff…ffff`, which is no valid key, so nothing on any relay can match them; nothing is published or deleted on a relay. `counts` reads the counts, and `plan` prints `B` and the count `T` to pass as `--count`; `create --run <tag> --count <T> --host <this instance's domain>` makes them in one transaction; `check --run <tag> --count <T>` passes only when the held list is exactly theirs (if a real removal joined it, do not confirm); `cleanup --run <tag>` (or `--all`) removes the evidence nodes and only the relationships attached to them. Whether the test finishes or not, run `cleanup`, then one more pass, so no fixture held list is left as the latest.

**Lease.** A deploy, or a backend-only restart, while a heavy job runs can leave a stale `neo4j-heavy` lease that holds this pass and scoring for up to 4 h — see "The `RESOURCE_CLASS_WAIT_TIMEOUT` failure mode" in §10.6.

**Measured durations.** Estimated under a minute for the census-scale backfill (about 7,030 creates). If a measured `durationMs` exceeds a fifth of the 30-minute time-out, raise the time-out in the same change; check the read time-outs the same way against `reads.*.ms` (a 10× margin or more).

- **Local end-to-end run** (2026-09-28, the local instance, its relay holding 7,030 taggings; on the working tree about a minute before commit `64885ce7` was made (03:26:03Z) — nothing records that tree, and `64885ce7`'s message reports this run's figures; the later implementation commits are `da787035` (a comment) and the review-round-2 fixes `8784f2ed`, after which the run was not repeated). An earlier pass, `20260928T032350Z-fa59e6da` (0 events, 0 rows), ran before the backfill; the status route showed it at story 2's review, and nothing below counts it. Backfill `20260928T032430Z-08965d1d`: `done` in 2,595 ms. Phases (ms): identities 30, schema 98, graph-read 7, relay-read 72 (10,405 events, 8,227,479 bytes), plan 47, write-creates 2,330 over 29 batches. Added 7,030 = `taggingsRead` 7,030 − `refused.total` 0; `peopleAdded` 6,196; `unresolved` 6. Second pass `20260928T032501Z-472c2596`: `done` in 524 ms, 7,030 unchanged, nothing added, changed or removed. 2.6 s is far below a fifth of the time-out (6 min), so the 30-minute time-out stands; the reads are far inside their time-outs: the backfill's relay scan 67 ms against 60 s, and the second pass's graph read 204 ms for 7,030 rows against 120 s (the backfill's graph read, 5 ms, read an empty graph).
- **Staging backfill** (2026-09-28; read from staging's public `GET /api/tagging-edges/status` at 13:29Z). Pass `20260928T130902Z-13cedd2f`: `done` in 11,149 ms. Phases (ms): identities 128, schema 402, graph-read 127, relay-read 3,031 (10,404 events, 8,226,629 bytes), plan 127, write-creates 7,285 over 29 batches. Added 7,023 = `taggingsRead` 7,023 − `refused.total` 0; `peopleAdded` 5,837; `unresolved` 6; nothing held. At 13:29Z staging's relay held 7,023 taggings carrying either `nostr-user-tag` stamp (`GET /api/strfry/scan/count`) and its graph 7,023 `TAGS` at 7,023 distinct addresses (read-only Cypher). 11.1 s is far below a fifth of the time-out (6 min), so the 30-minute time-out stands; the relay scan, 3,024 ms against 60 s, keeps a 19× margin (the graph read, 102 ms, read an empty graph). Staging's next pass was the first run of its daily entry, added on 2026-09-30: `20260930T142619Z-4db0d448`, `done` in 5,104 ms, 3 added, 7,023 unchanged (relay read 3,400 ms, a 17× margin).
- **Production backfill** (2026-09-30; read from production's public status route at 14:32Z). Pass `20260930T142438Z-7e3f2a03`, the first run of the new daily entry: `done` in 14,503 ms. Phases (ms): identities 146, schema 513, graph-read 162, relay-read 5,885 (10,408 events, 8,230,705 bytes), plan 155, write-creates 7,600. Added 7,033 = `taggingsRead` 7,033 − `refused.total` 0; `peopleAdded` 5,846; `unresolved` 6; nothing held. 14.5 s is far below a fifth of the time-out (6 min). The relay scan, 5,879 ms against 60 s, keeps a 10.2× margin, just over the 10× this section asks for; the pass straight after read the relay in 296 ms. If a first read on another host, or any later read, takes over 6 s, raise the relay read's time-out in the same change. At about 14:33Z the relay held 7,033 taggings carrying either stamp, and the graph 7,033 `TAGS` at 7,033 distinct addresses.

#### The one-per-tagging rule reaches an existing instance with no owner step

`tags_address` (`CREATE CONSTRAINT tags_address IF NOT EXISTS FOR ()-[r:TAGS]-() REQUIRE r.address IS UNIQUE`) is the first schema addition since the constraints check began comparing by name. The control panel creates it at every start (every deploy re-creates the container), retrying for up to 30 minutes while Neo4j starts or its password is being set, and logs one line if it cannot (`[tagging-edges] uniqueness rule tags_address not created: <code>`). Confirm it on each host **before that host's backfill**, with either:

- (a) the boot that made it: `docker exec tapestry grep 'tagging-edges' /var/log/supervisor/brainstorm.log` shows `[tagging-edges] uniqueness rule tags_address created`; or
- (b) `SHOW CONSTRAINTS YIELD name, entityType WHERE name = 'tags_address'` returns one row reading `RELATIONSHIP`.

The Dashboard banner and `GET /api/status/neo4j-constraints` (`"status": "set up"`) check the name only (the banner only on a UI built with this change). If creation fails, the line reads `… not created: <code>`: `no-status` is an error without a Neo4j status, such as a kernel version too old for relationship uniqueness (ADR `tagging-edges/0002` Risk 1); `name-taken` is a rule with another definition holding the name; `no-change` is a `CREATE` after which the rule is still not listed. Do not run that host's backfill (the pass refuses `schema` anyway) and raise it with the owner.

Install Firmware (Settings › Firmware) also waits for the rule while firmware is not fully installed: the server's check compares by name, so a rule present only under another name reads missing there, and the Dashboard fix cannot clear it (`IF NOT EXISTS` sees the equivalent rule and does nothing). Neo4j cannot rename a constraint: with no pass running, `DROP CONSTRAINT <that name>`, then run the Dashboard fix (or the `CREATE CONSTRAINT tags_address …` statement above).

Fallbacks: the Dashboard's fix button, or `setup/neo4jConstraintsAndIndexes.sh` (its last statement). The pass itself creates the rule if it is missing, and refuses (`schema`) without it.

### 12.9 `tagging-edges-realtime` — the tagging real-time path (tagging-edges #3 / ADR tagging-edges/0003)

Once the owner or an admin turns it on, a tagging change that reaches this instance's relay, by any way in (a client's websocket publish, the instance's own publish, a router stream, a sync or an import, back-dated history included), shows up in the graph's `TAGS` (BIBLE §6) within a minute, and after downtime the path catches up by itself. The pass (§12.8) stays the backstop for what the path cannot see. **It ships off on every instance**, fresh installs included.

It is its own supervisord program, `tagging-edges-realtime`: a bash wrapper, `src/pipeline/tagging-edges/realtime/run.sh`, that idles while the switch is off (about 3 MB, no Node process) and, while it is on, runs one Node process (heap capped at 384 MB, about 60 MB in use) holding one subscription to the relay inside the container (`ws://127.0.0.1:7777`, not `/relay`). The wrapper exits by itself only as a second instance, or when it cannot open `realtime/daemon.lock` (after 30 s each time, and supervisord restarts it), so supervisord never gives up on it. After any exit within 60 s of starting, a clean one and an off included, the wrapper waits before it can start the path again, 1 s doubling to 30 s; only a run of 60 s or more resets that wait to 1 s, and after such a run only a failed exit waits (`run.sh`). The path writes only through the pass's port, takes no pass lock and no `neo4j-heavy` lease, enqueues nothing, and never reads the follows queue: a pass is never refused because of it, and follows / mutes / reports streaming is independent of it both ways. Its state is in `/var/lib/brainstorm/tagging-edges/realtime/` on the `tapestry-data` volume (`switch.json` and its history `switch-history.json`, `status.json`, `started.json`, the marker its first start leaves, and `record.json` + `journal.jsonl`, its record of where it left off); the pass's pruning never touches it. Pre-images of edges it changes that carried keys outside the nine go to the pass's `preimages/` folder, one file per Node start, marked `writer: 'realtime'` (the status's `preimageFile`). Do not run `index.js` by hand: it refuses unless the wrapper's lock (`realtime/daemon.lock`) is held on fd 8 (the pass's inode check, §12.8, with the same Linux 5.14 floor). The wrapper opens that file once, when it starts: if `realtime/` or `daemon.lock` is deleted while the program runs, every later Node start is refused until the program is restarted (`docker exec tapestry supervisorctl restart tagging-edges-realtime`).

**Turning it on and off.** The owner or an admin, signed in, from the Tagging pipeline panel (§12.8): **Turn off** or **Turn on** in its real-time path section (tagging-edges #5, ADR `tagging-edges/0005`). The server enforces who may, and the last change wins, whoever made it: an admin may turn back on what the owner turned off, and the other way round. **Turn off** first opens a prompt. It says that the path stops reflecting changes within seconds, that what it holds is kept and what the relay stores meanwhile is caught up at the next **Turn on** (apart from the cases below that wait for a pass), and what keeps the graph in step meanwhile, as the panel's backstop section describes the schedule. Before the path has completed its first start (the status has no `firstStartedAt`), it says instead that what the path has gathered so far is dropped, that the next **Turn on** is a first start again, and that a pass should run once the path shows live (step 4 below). Cancel sends nothing. **Turn on** asks nothing; while the pass's report holds no finished pass, a warning beside it says that taggings already on the relay wait for a pass. While a change is under way the control is disabled; with no answer within 15 s it is enabled again, says the outcome is unknown, and shows the state from the next read. The console snippet still works, for the owner or an admin, from the instance's own page (a browser console on it), and is recorded the same way:

```js
await (await fetch('/api/tagging-edges/realtime/switch', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ on: true }),
})).json();
```

`{ on: false }` turns it off. The answer is `{ success, on, changedAt, recorded: true, takesEffectWithinSeconds: 5 }`. The choice is `switch.json` on the data volume, so it survives restarts and deploys; a missing or unreadable file reads as off, and an unreadable one also shows `switchUnreadable: true` in the status. **Off** takes effect within 5 s: the path stops scheduling, kills its own `strfry scan`, gives an in-flight write up to 2 s (a commit already sent may finish), flushes its journal and status and exits, and the wrapper idles. While the data volume is full, that flush or that status write may fail, and the path exits anyway (the journal bullet in "Things to know"). **On** starts the path within a few seconds, and within about 30 s when its last run ended within a minute of starting (the wrapper's wait above). Meanwhile the status's `inStartWindow` (below) holds the panel at "starting" for up to 60 s from the switch-on, rather than showing the path as on but not running. The very first start takes a baseline and creates nothing for what the relay already holds; every later one catches up on what the relay stored while the path was off. Before it subscribes, the first start reads the graph's `TAGS` keys once, for at most 10 s (normally tens of milliseconds), and so does a start that has lost its record (`not-established` below); if Neo4j does not answer in time, the start goes on without them. The first start then runs one catch-up at once: it finds a revoke stored while the path was starting, when the version it names is one the graph records or the path has seen (any other waits for the extra pass below), and brings a relationship the backfill left behind the relay up to the relay's version within the minute. It still creates nothing for a version the relay held at the first start. A refusal changes and records nothing, and which check refuses says why. Through the proxy the route table's check answers first, on both switch routes (`src/middleware/routeAccess.js`): no session, or a sign-in that did not complete → 401 `Sign in as the owner or an admin to do this.`; a signed-in session that is neither the owner's nor an admin's → 403 `Only the owner or an admin can do this.`. That 403 means another key, or `BRAINSTORM_OWNER_PUBKEY` in `brainstorm.conf` is not the owner's lowercase 64-hex key, or an admin's key is not in the admin list the server checks (`getAdminPubkeys`): `adminPubkeys` in `/var/lib/brainstorm/settings.json` on the data volume when that list is not empty (the list `POST /api/admin/add` and `/api/admin/remove` write), and only otherwise `BRAINSTORM_ADMIN_PUBKEYS` in `brainstorm.conf`. The owner's key and the admin list are re-read on every request, so a removed admin is refused on their next request, unless the removal emptied `adminPubkeys` and `BRAINSTORM_ADMIN_PUBKEYS` names them. The handler's own re-check (`ownerOrAdmin`) answers only what gets past that: 401 `Not authenticated` now reaches only a direct local call with no session (loopback is not admitted), and 403 `Owner or admin access required` only where the two checks disagree (a direct local call carrying another session, or an owner key in `brainstorm.conf` that equals the session's but is not lowercase 64-hex). Its last check is the cross-site rule (`sameHost`), so 403 `cross-site request refused` reaches only the owner or an admin: a request with no `Origin` passes it, and one whose `Origin` does not parse (such as `Origin: null`) or names a hostname other than its `Host`'s is refused, so use the panel, or run the snippet from a tab on the instance's own address. After it, on the POST only, a body that is not JSON → 415 and `on` not a boolean → 400. A failed on (the switch could not be read or written) answers 500 with a `code` and changes nothing: check that the data volume has free space and is readable and writable. The switch's success path first runs live at step 3 below; a 403 there changes nothing, and the path stays off.

**Who changed it.** Every accepted request is a change, and records who made it, `owner` or `admin` with the first 8 characters of the caller's key, and when, from the panel and the snippet alike. `switch.json` holds the latest change, written with the on/off state itself, and `switch-history.json` beside it keeps the last 10, newest first; a failed history write never fails a change. The one exception is an off whose `switch.json` write fails (a full data volume): the file is removed, so the off still takes effect (a missing file reads as off), and the answer is `{ success, on: false, recorded: false, takesEffectWithinSeconds: 5 }`. The panel then shows the path off with no who or when for that change, never an earlier change as the latest. While the data volume is full, or the history file gives a read error, the history can also lose earlier changes (ADR `tagging-edges/0005` § Consequences, residuals (a) and (b)). A `switch.json` written before story 5 reads as the owner's change, with its stored time and key. Only a signed-in owner or admin may read who: `GET /api/tagging-edges/realtime/switch` refuses as the POST does, cross-site included, writes nothing, and answers `{ success, on, switchUnreadable, historyUnreadable, state, latest, history }`. `state` is `recorded`, `switch-unreadable`, `unrecorded-off` (the last change, an off, was not recorded) or `never-switched` (no change recorded: the path ships off). Branch on `state` first: `latest` is null for `never-switched` and `switch-unreadable`, and otherwise `{ on, at, role, key }`, as each `history` entry is, with `at`, `role` and `key` null for a change not recorded, as the `unrecorded-off` latest is. `history` is empty for `never-switched`; for `switch-unreadable` it still lists the history file's changes. The panel shows the latest change, for example "Turned off by an admin (ab12cd34…) at 14:02", and the history. The public status carries no who. A hand edit of `switch.json` is the only way to switch that is not recorded.

**Reading its status.** `GET /api/tagging-edges/realtime/status` (public; open it in a browser on the instance). It sits beside the pass's report and does not change it. While the path runs it rewrites its status within 10 s of a change and at least every 30 s; `stale` says when it has not for over a minute. The Tagging pipeline panel (§12.8) shows it, explained; this route stays the reference.

| Field | Meaning |
|---|---|
| `on`, `onSince` | The switch (read from `switch.json`, so an off shows at once). `onSince` is when the switch last went from off to on, whoever made the change and however; an on while already on does not move it. `null` while off. |
| `running`, `runningSince` | Whether the Node process is alive (process liveness, never the stored value). While it is false, `state`, `subscription` and the rest are what the last process wrote: one killed without writing (a SIGKILL, an out-of-memory abort) can leave `live` there, and after the switch goes back on they show the last run until the new one writes. Read `running` first. |
| `inStartWindow` | True while the path is on, less than 60 s has passed since `onSince` on the server's clock, and no process that started at or after `onSince` is running: the path is starting, which can take up to about 30 s (the wrapper's wait above). A process that started before `onSince`, left from a quick off then on, does not count, although `running` reads true for it. The panel shows "starting" then, never that the process is not running. False while off, and from 60 s on. |
| `state` | `off`; `starting` (every start until it has subscribed, and the first start's baseline); `waiting-setup` (a bad setup: it writes nothing and waits, see `setupProblem`); `waiting-graph` or `waiting-relay` (it waits and retries; nothing is lost); `catching-up` (a catch-up is under way, and live changes are still applied meanwhile; or a lost record's re-baseline, whose relay scan they wait for); `live`; `stopped`. |
| `firstStartedAt` | Its first start. Counts run from here, and it never creates a relationship for a version the relay held before it (that is the backfill's). |
| `relay.lastReadOkAt`, `subscription`, `lastReflectedAt`, `lastRound` | The last successful relay read; the subscription's state and last event; the last change it reflected; the last round's time (`ms`) and size. The last two are kept across restarts until a newer one replaces them. |
| `catchUp` | `underway`, the `current` one, and the `last` one: `outcome` `done` (with its duration and what it reflected), `stopped`, `failed` (`stage` `graph-keys` or `stamp-scan` for a failed read, `unexpected` for an error in the path's own code, which `lastError` then names; retried with 5→60 s backoff), or `not-established` (`reason` `record-missing`, `record-unreadable`, `journal-unreadable` or `identity-changed`): what the relay stored during that gap waits for the next pass. A lost record shows `not-established` as soon as the path has re-read the relay; a `failed` or `stopped` catch-up after it keeps that `reason` until one completes and reports it, across restarts too. |
| `counts` | Since `firstStartedAt`: `added`, `changed` (`changedBy`, moves included), `removed`, `unchanged`, `peopleAdded`; `refused` and `leftInPlace` by reason (the path's `leftInPlace` stays 0: it reads the graph only at tagging addresses, so it never finds a relationship to leave in place; the pass's report carries the real figure); `deletionsMatchedNothing`, `deletionsForeign` (targets another author named); `failedReads`, `lostRaces`, `dbRefused` by reason; `heldPreExisting` (creates left to the backfill), `removalsNotPrompted` (removals left to the pass), `relooks`, `conflicts`, `droppedOverBacklog`. `countsReset` when `status.json` was lost. |
| `pending`, `parked`, `seen`, `heard`, `journal` | Queue and record sizes: addresses waiting for or in a round, and addresses parked (after repeated database refusals or read time-outs, below); `seen`, the versions it has completed or took as its baseline; `heard`, the addresses whose latest version it has learned (delivered, read or scanned) but not yet completed. |
| `setupProblem` | `null`, a stamp identity (which one, the problem, its source) or a database rule (`tags_address` not present and ONLINE, or `nostrUser_pubkey` missing). A rule is picked up within 15 s of appearing (the control panel's boot hook, a pass's pre-flight or the Dashboard fix; the path never creates one); a corrected identity at the next Node start (restart the program, or turn the switch off and on). With a bad identity the path does not subscribe at all, since its filter needs both identities: what the relay stores meanwhile is found by the catch-up at the next start with a usable identity, or, before a first start, counts as held since before it (the backfill's). A missing rule keeps the subscription. |
| `lastError` | `{ at, stage, code, text }`, kept across restarts (a crash's `unexpected` included) until a newer error replaces it. |
| `stale` | True when the status is more than 60 s old while the process is alive. |
| `statusUnreadable` | Present, `true`, when `status.json` cannot be read. The switch fields still answer; `running` reads false, since the process is named in `status.json`, so check for the Node process itself: `docker exec tapestry pgrep -f realtime/index.js`. |

All text is fixed, chosen by stage or code, and error codes pass an allow-list, so the status never shows a credential, a URI, a host name, an IP address, a port or strfry's stderr.

**What a deploy does.** The program's configuration is baked into the image, so it reaches a host only with a deploy; the first deploy of story 3 adds it there turned off. A deploy re-creates the container: the path is stopped (it flushes its journal first; while journal appends keep failing, that flush fails too, and the lines not yet written are lost: the journal bullet in "Things to know"), and the relay, the router and every process restart. The switch and the record are on the data volume, so the path starts again with the container and catches up on what the relay stored meanwhile: within 5 minutes for up to 10,000 changes (a larger backlog is still reflected in full, more slowly), shown in `catchUp.last`. New changes are not held back meanwhile: rounds take turns with the catch-up's reads, one at a time, so a round waits for one of them normally under a second (about a stamp scan's duration at the scale ceiling). It cannot catch what never reached the relay: on reconnect a router stream refetches only the newest matching events up to its Limit (live only when the Limit is blank or 0), so anything beyond that published upstream while it was down, which includes every deploy, needs a negentropy sync. The supervisor logs are not on a volume and start empty after a deploy.

**The order on staging and production.**

1. Run and check the backfill (§12.8; story 2 § Evidence).
2. Add the daily `reconcileTaggingEdges` entry in Scheduled Tasks and enable it (§12.8 "Scheduling it": the fresh-install seed ships disabled, and a host installed before the seed has none until one is added). Adding it enabled, or enabling it, starts a pass at once; let that pass finish before step 3.
3. Turn the path on with **Turn on** on the Tagging pipeline panel (§12.8), or with the snippet above, and wait until the status shows `firstStartedAt` and `state` `live`.
4. Run one more pass (§12.8 "Running it"). The path creates nothing for what the relay held at its first start, so this pass settles whatever changed between the backfill and the switch, including taggings stored in the seconds before the path's first subscription (up to 10 s more when its first key read waits on Neo4j), and a revoke stored while the path was starting that names a version the path never saw.

**What waits for a pass.** The path removes a relationship only in answer to an event about that tagging, and only when its own later read of the relay there finds no accepted version. The event is a new version stored at its address, or its author's deletion naming the address, or naming by id either the version the relationship records or the latest version the path has seen at that address, when the relationship records a version the path saw there before it. A deletion by anyone else prompts nothing, and so does one naming a version the path has since seen replaced at that address. These wait for the next pass, which is why the scheduled entry (step 2) is the backstop once it is added and enabled:

- a tagging that leaves the relay with no event: a relay wipe, an operator's delete, a NIP-40 expiry;
- a version stored and revoked by id before the path's subscription delivered it: while the path was not running (a deploy included), while its subscription was reconnecting (backoff 1→15 s, longer while the relay refuses connections) or connected but not delivering, or within one import or sync batch or the relay's ~100 ms change notice;
- a version stored or heard in the last flush interval (≤ 250 ms) before a crash and revoked by id before the restart, or a revoke received in that interval whose kind-5 then leaves the relay before the restart. While journal appends keep failing (a full data volume), that interval runs from the last append or compaction that succeeded, and a switch-off or a SIGTERM (a restart or a deploy) ends it as a crash does;
- a relationship recording a version the path never saw at that address (written by the pass or another writer from a relay read the path did not share), when its author revokes by id a newer version the path did see. The exceptions, which the path removes: a read or a scan showed it the newer version while the graph recorded the older one, or a first start's or a lost record's key read found the older one in the graph;
- a relationship whose stored `eventId` is missing or not an event id (only an out-of-band write makes one), revoked by id;
- what the relay stored during a gap the path could not establish (`catchUp.last.outcome` `not-established`). There, if the start's key read failed or was late, or what the surviving record knew at an address predates the graph's version there, a relationship recording a version not on the relay at the re-baseline is also not removed on a by-id revoke of a later version until the pass;
- a republish at a tagging's address that carries neither stamp: the path does not hear it, and the pass removes the relationship.

Two more cases wait for the pass without being removals: an id-only tagging whose tag element arrives later (the pass resolves it), and relationships removed from the graph by other means, such as a restored backup (the pass re-creates them).

ADR `tagging-edges/0003` owner decisions 2 and 5, as reworded by its Amendment A1, list every such case, the rarer ones included.

**Installing it locally.** The program exists only after an image rebuild: `docker compose up -d --build` from the repo root (`COMPOSE_FILE` comes from `.env`; the named volumes and the dev `TAGS` stay). To add it without a rebuild:

```
docker cp docker/supervisord.conf tapestry:/etc/supervisor/conf.d/tapestry.conf \
  && docker exec tapestry supervisorctl reread \
  && docker exec tapestry supervisorctl update
```

That adds the new program, restarts no unchanged one, and is lost at the next container re-creation. `/cycle-local` alone does not install it.

**Things to know.**

- Enabling strfry's `filterValidation.requireAuthorOrTag` refuses both of the path's subscription filters, so the path hears nothing live while that option is on.
- Every `strfry` command, the path's scans included, first connects to the follows Redis, and strfry's stderr names `redis:6379`; that is normal. A Redis that refuses the connection is harmless, but one that accepts no connection stalls every relay read (the pass's too) until its time-out, and the path reflects nothing until Redis answers or is gone. Once it answers, the path reads addresses in their usual groups again, and taggings stored during the stall are reflected within 60 s plus a round of the relay answering.
- An address whose relay reads never answer (each read times out after 20 s) delays the addresses read with it: by two time-outs plus a round when another read in its round answered first (about 41 s locally, 61 s at 100 ms per strfry process, 100 s at 300 ms), or by three when its group was its round's only read (about 61 s, 80 s, 120 s, and 320 s at 1.3 s). It is then read alone. A round spends at most one such single time-out, and after three in a row while other relay reads answer the address is parked: retried after 5 min, 30 min, then every 6 h, at a start, or at once on a live delivery there (a new version, or its author's revoke that resolves there; the lift costs at most one more read alone). A single time-out counts toward the park only when the address is marked to be read alone, or some relay read answered since it was queued or last timed out alone; otherwise the relay was not answering, and the address backs off 5→60 s instead. So a lone change in a Redis stall is never parked, and while no relay read answers at all, a never-answering address is never parked either: it backs off 5→60 s, then is retried once a minute, each retry a 20 s time-out. Each single time-out counts in `counts.failedReads.relay` (one of a tag element read alone, in `failedReads.element`; it still counts toward the park) and the park in `parked`, never in `dbRefused`. A catch-up or a pass's re-look does not lift such a park: what it brings for that address waits with it.
- A change the database keeps refusing (the same non-transient code in two rounds) is parked, counted once in `counts.dbRefused` by its code, and retried after 5 min, 30 min, then every 6 h, at a start, at once on a new event at its address, or after the next successful write. A catch-up, the 10-minute safety diff included, lifts it only when it finds there a version or a revoke the park does not already hold (a new event whose live notice was lost), judged by effect: a deletion by the same author naming the same address or version as one the park already keeps, and dated no later, is held, so such a kind-5 found by a catch-up waits for what else lifts the park, though delivered live it lifts it at once. What the catch-up brings otherwise waits with the park. A parked version is found again at every catch-up. When the park already holds that version, that lifts nothing. When it does not (the park came from a revoke, a look or another version), the first catch-up that finds it lifts the park; refused again with the same code, the address is parked again at once, one level higher and not counted again, now holding the version, so later catch-ups lift nothing: one write attempt per park. Two exceptions: a refusal with another code is retried after 5 s and parks, counted, on the second; and when two or more addresses in a round are refused with one code and none lands, they back off 5→60 s instead, until a round in which that no longer holds. A pass's re-look does lift it.
- A subscription that stays connected but stops delivering is caught by the path's safety diff, every 10 minutes, except a version both stored and revoked by id while nothing was delivered, which waits for the pass. The known trigger is strfry's own (ledger `2026-09-29-strfry-delete-hides-next-write`): after `strfry delete` removes the relay's newest events, or a wipe, the next writes re-use their ids (at least one per newest event deleted, more where earlier deletions left gaps), and a live subscription never receives a write re-using an id it had already passed. strfry keeps those marks per filter and index value, not per subscription alone: a subscription skips a write at or below the last event sent to it, the relay's newest event when it subscribed, or the last event its monitor visited that carries the write's own index value, sent or not. The path's filters are indexed by the stamps' `z` values and by kind 5, so a stamped tagging is also hidden by the last event of any kind carrying its stamp (for a tagging carrying both stamps, once each has been passed), and a kind-5 only by the other two. After a wipe, a subscription misses writes until the ids pass the point its monitor had reached. strfry runs three monitor threads. A write that re-uses an id and is stored after the delete but before its thread next wakes (a database change wakes all three about 100 ms after the first change, which may come before the delete) is missed by every live subscription on that thread. A REQ (at its EOSE), a CLOSE or a closed connection wakes only the thread serving it, and helps only when it falls between the delete and the write. A kind-5, a replaced version and an expiry never trigger it: none of them lowers the largest id. **After a relay wipe or a bulk operator delete, restart the path** (`docker exec tapestry supervisorctl restart tagging-edges-realtime`): until it reconnects, only its 10-minute safety diff reflects changes, and its start's catch-up finds what the relay stored meanwhile. The safety diff also finds a deletion that arrived while the read that first showed the path its target was still running (the target was stored while the path was not hearing it).
- A lost-notice removal (owner decision 11, accepted). The relay's newest store at an address never reached the path (across a reconnect or downtime, within the ~100 ms change notice, through the delete defect above, or with a journal line lost in a crash or damaged, or, while journal appends keep failing (below), any line not yet written when a crash, a switch-off or a SIGTERM ends the path; that spell adds occasions, not a new kind of removal). Before the path read that address again, that store either left the relay with no event or was one the path cannot see (a republish without a stamp). The author's by-id deletion of the version the path last saw there then removes the relationship, although it records an older version. The relay then holds nothing at that address that the path or the pass can read, so the next pass would make the same removal. It is one address at a time, and only on the author's own deletion.
- While journal appends keep failing (a full disk on the data volume), the path keeps the lines it could not write in memory, with no cap, and its rounds keep writing to the graph. The log repeats `journal failed:` with the file-system code. `lastError` says `journal` (`record` after a failed compaction, which is retried at every round end and idle tick while the journal is past the compaction cadence; `status` after a failed status write) only while `status.json` can still be written; on a full disk it cannot, so the status goes `stale` once its last write is over a minute old, and `running` reads false once the process that last wrote it has ended, even while a restarted path runs. Free space on the volume: the next append that succeeds writes the kept lines, or the next compaction that succeeds folds them into the record, and either ends the spell; the status resumes. A crash, a switch-off or a SIGTERM (a restart or a deploy) during the spell loses every line not yet written, not only the last flush interval's; an off still takes effect within 5 s. The next start restores the path as it was at the last append or compaction that succeeded, and its catch-up finds again what the relay still holds. What it cannot find waits for the pass: a version stored and revoked by id meanwhile, and a version held at the first start that came back with the same id and was heard during the spell, at an address the graph does not hold, which counts as held again. The lost lines also add occasions for the lost-notice removal above: not a new kind of removal, and the next pass would make the same one.
- A first start keeps in memory every stamped version delivered between its subscription and the end of its baseline scan, bounded only by that scan's duration (about a second normally). The 20,000-target cap covers revokes only, and a version cannot be dropped, since it would then count as held since before the first start. While the baseline scan keeps failing (`state` `starting`, `lastError` stage `baseline`, retried 5→60 s), the buffer grows with the relay's traffic. Fix the relay read (strfry or Redis, as for any failed read); if that cannot be done soon, turn the path off: the buffer goes with the process, and the next start is a first start again.
- Past its measured heap ceiling, 200,000–240,000 stamped taggings on the relay (200,000 when every address is an arrival; story 3 § Evidence), the path runs out of heap at its next catch-up (a start's, or the 10-minute safety diff) and crash-loops: the error log shows the heap abort and `start exited … backing off …` lines, `runningSince` keeps changing, and the graph stops following the relay. Anyone can publish stamped taggings, so watch `seen` against the ceilings below. If it crash-loops, turn the switch off (the scheduled pass keeps the graph in step) and raise it with the owner.
- Ceilings: revisit the design when the status's `seen` passes 100,000, a staging round (`lastRound.ms`) exceeds 12 s, or a stamp scan takes over 20 s (owner decision 9, as reworded by the ADR's Amendment A1). The status shows no stamp-scan time of its own; a catch-up's `catchUp.last.durationMs` includes one, so it is an upper bound.

**Debugging.** `docker exec tapestry supervisorctl status tagging-edges-realtime` (RUNNING while the wrapper runs, on or off); `docker exec tapestry tail -n 100 /var/log/supervisor/tagging-edges-realtime.log`, and the same for `/var/log/supervisor/tagging-edges-realtime-error.log`. The log carries error codes and redacted error text, and names each close of the subscription with its fixed reason and close code (`filter refused (CLOSED)` or `filter refused (NOTICE)` means the relay refuses the path's filters: see `requireAuthorOrTag` above); the status carries fixed text only.

### 12.10 `auto-adopt` — the automatic adopt (dlist-watchlist #5 / ADR dlist-watchlist/0005)

Once the owner or an admin turns it on, an item (kind 9999 or 39999) of a DList the owner's Watchlist watches goes through `graph adopt` within about a minute of reaching this instance's relay, however it got there (a router stream such as `rabbitBreedWatch`, a sync, a client's publish), and every watched DList is swept with `graph adopt` on a schedule, hourly by default: a sweep retries the items skipped before (an author whose rank has since reached the cutoff) and catches what arrived while the trigger was off or the instance was down. `graph adopt` decides every item, with the owner's Watchlist and rank as they are at that call; the trigger decides nothing and signs nothing. Every adoption is one write with its own change entry in graph history, named `local`, as the shell's are. **It ships off on every instance**, fresh installs included.

**The switch and the record.** `tapestry lifecycle auto-adopt --on true` (or `--on false`, or `--sweepMinutes 15`, 5 to 1440) from a shell in the container, or `POST /api/tapestry/lifecycle/auto-adopt` for the owner and admins. `tapestry lifecycle auto-adopt-results` (`GET /api/tapestry/lifecycle/auto-adopt-results`) shows whether it is on and running, its last arrival, its last and next sweep, any problem that stops it in words (`not-set-up`, `relay-unreachable`, `adopt-failed`, `outcome-unknown`, `not-running`, `switch-unreadable`; `outcome-unknown` is an item whose commit couldn't be confirmed, which may or may not be adopted, so look in graph history: the next sweep asks `graph adopt` again, and an item already adopted is skipped), and each item it acted on, newest first, with `graph adopt`'s outcome and reason; a repeated skip shows once, and at least 30 days are kept. On an instance without the Watchlist, the external source or `sourced from`, turning it on works and the results say `not-set-up`; nothing is written.

**The program.** It is its own supervisord program, `auto-adopt`: a bash wrapper, `src/pipeline/auto-adopt/run.sh`, that idles while the switch is off (no Node process) and, while it is on, runs one Node process (heap capped at 256 MB) holding one subscription to the relay inside the container (`ws://127.0.0.1:7777`). The program reads the switch every 2 s: turning it on starts the first sweep at once, and turning it off closes the subscription and ends the Node process, which exits 0. After a clean exit (exit 0) the wrapper waits one poll before it reads the switch again, so it starts node again within a poll or two of the next on, and never in a tight loop. Only a failed exit backs off, 1 s doubling to 30 s. Its files are in `/var/lib/brainstorm/auto-adopt/` on the data volume, so they survive a restart and a redeploy, though not a lifecycle backup: `switch.json` (written only by `lifecycle auto-adopt`), `status.json`, `results.json` and the wrapper's `daemon.lock`. Do not run `index.js` by hand: it refuses unless the wrapper's lock is held on fd 8. A brain such as david.tapestry.ninja gets the program at its next image roll, with no setup of its own; until then `auto-adopt-results` answers `not-running` once it is turned on. Locally, `docker/supervisord.conf` changes only when the image is rebuilt; § 12.9's "Installing it locally" steps install `auto-adopt` without a rebuild, unchanged.

**Debugging.** `docker exec tapestry supervisorctl status auto-adopt` (RUNNING while the wrapper runs, on or off); `docker exec tapestry tail -n 100 /var/log/supervisor/auto-adopt.log`, and the same for `/var/log/supervisor/auto-adopt-error.log`.

## 13. Task scheduling — generalized scheduler (story #22 / ADR 0019)

Recurring task scheduling is served by **BullMQ Job Schedulers** attached to each task's queue — not an in-process `setInterval` (which was retired). **Any** task in the registry can be scheduled; schedules are durable (persisted in Redis, survive a control-panel restart) and every fire routes through the queue, so the `neo4j-heavy` semaphore, per-task concurrency, and BullBoard all apply.

### 13.1 Configuring a schedule

Manage schedules from the **Scheduled Tasks** panel (Relay Settings → Scheduled Tasks) or via the API:
- `GET /api/scheduled-tasks/list` — every schedulable (registered) task + its current schedule + next/last run.
- `GET /api/scheduled-tasks/status?taskId=…`, `POST /api/scheduled-tasks/update`, `GET /api/scheduled-tasks/history?taskId=…`.

Schedule shape in `/var/lib/brainstorm/scheduled-tasks.json` — the **source of truth** (Job Schedulers in Redis are the execution layer, reconciled from this file on boot and on every update):

```json
{ "reconcileRecent":    { "enabled": true, "intervalMinutes": 10 },
  "reconcileAll":       { "enabled": true, "cron": "0 4 * * 0" },
  "refreshSearchIndex": { "enabled": true, "intervalHours": 24 } }
```

- **Interval**: `intervalDays` + `intervalHours` + `intervalMinutes` (summed). **Sub-hour is allowed** — the old 1-hour floor is gone, so `intervalMinutes: 10` is valid.
- **Cron**: a `cron` expression takes precedence over the interval fields — pin a heavy run to a low-traffic window.

### 13.2 Durability & missed-fire policy

Schedules live in Redis as BullMQ Job Schedulers, so they survive a control-panel restart (unlike the retired `setInterval`). **Missed-fire policy: skip-and-resume, no backfill** — a fire missed while the process was down is not replayed; the next future occurrence runs normally. For `reconcileRecent` this is harmless — the next run's watermark window simply spans the gap.

**An interval schedule runs as soon as its Job Scheduler is created**: when an enabled entry is added, or a disabled one (the fresh-install seed included) is enabled. It then runs every interval from that moment. (BullMQ starts an `every` Job Scheduler's first job at once; its source does the same when the interval is changed.) Measured 2026-09-30: staging's daily `reconcileTaggingEdges` entry, added at 14:26:18.654Z (its next run is due 2026-10-01T14:26:18.654Z, exactly one day later), started its first run at 14:26:19Z; production's, added at 14:24:37.814Z, started at 14:24:38Z.

### 13.3 Kill-switch

Set `"scheduler": false` in `/etc/brainstorm-task-queue.json` and restart the control-panel to halt ALL scheduling (the boot reconcile upserts nothing and removes managed Job Schedulers). Default is on. Per-task `enabled: false` is the finer-grained control.

### 13.4 Scheduling reconciliation

Suggested cadence:

- `reconcileRecent` — every ~10 minutes (`intervalMinutes: 10`). Bounded by the recency window; cost is proportional to recent activity, not graph size.
- `reconcileNetwork` — every few hours (`intervalHours: 6`) or daily. Cost bounded by the network predicate; staging-measured runtime on the verified set: ~9 min.
- `reconcileAll` — weekly via cron at a low-traffic hour (e.g. `cron: "0 4 * * 0"`). Holds `neo4j-heavy` for ~15 min on the staging-scale 32M-edge graph; blocks GrapeRank/PageRank meanwhile.
- `reconcileAuthor` — on-demand, not scheduled.
- `reconcileTaggingEdges` — daily (`intervalDays: 1`); a disabled seed on fresh installs, added by hand elsewhere (§12.8).

**No seed-first runbook needed** (story #23): the bounded `reconcileRecent` cannot bootstrap into a full pass on a missing watermark, so the previous "run `reconcileAll` first" caveat is obsolete.
## 14. Local dev loop (inside-container source edits)

When you're iterating on UI or server code and want to see changes on `http://localhost:7778` *without* a full image rebuild (which is what `/cycle-local` does), you have to do it by hand. The local-loop friction is real and counter-intuitive — write it down once so the next person doesn't waste an hour.

### Why the obvious thing doesn't work

The `tapestry` container's source tree at `/usr/local/lib/node_modules/brainstorm/` is **a snapshot baked into the Docker image at image-build time**. It is *not* a bind-mount of your host's repo. So if you only run:

```sh
docker exec tapestry sh -c 'cd /usr/local/lib/node_modules/brainstorm/ui && npm run build'
```

…that succeeds, but it rebuilds whatever source was in the image when it was last built — i.e., your edits aren't there. The emitted bundle looks identical to the prior one.

### UI changes (React / CSS / anything under `ui/src/`)

```sh
# 1. Sync the edited source from host → container.
#    Whole tree (safer when you don't track exactly what changed):
docker exec tapestry sh -c 'rm -rf /usr/local/lib/node_modules/brainstorm/ui/src && \
  mkdir -p /usr/local/lib/node_modules/brainstorm/ui/src'
docker cp /home/<user>/src/tapestry/ui/src/. \
  tapestry:/usr/local/lib/node_modules/brainstorm/ui/src/

# …or just the file(s) you touched (faster, no churn):
docker cp /home/<user>/src/tapestry/ui/src/styles.css \
  tapestry:/usr/local/lib/node_modules/brainstorm/ui/src/styles.css

# 2. Build inside the container. Vite writes to ui/dist/ on disk.
docker exec tapestry sh -c \
  'cd /usr/local/lib/node_modules/brainstorm/ui && npm run build'

# 3. Verify the served HTML references a NEW bundle hash.
curl -s http://localhost:7778/ | grep -oE 'src="[^"]*index[^"]*"' | head -1
```

**No control-panel restart is needed for UI changes** — the Express server serves static files from `ui/dist/` directly. A hard-refresh in the browser picks up the new bundle as soon as `npm run build` finishes.

### Server changes (anything under `src/api/`, `bin/control-panel.js`, etc.)

The control-panel process keeps loaded modules in memory, so file edits alone don't take effect:

```sh
# 1. Copy the edited file into the container.
docker cp /home/<user>/src/tapestry/src/api/profile-tags/index.js \
  tapestry:/usr/local/lib/node_modules/brainstorm/src/api/profile-tags/index.js

# 2. HUP the control-panel process so it re-`require`s on next request.
docker exec tapestry sh -c 'pkill -HUP -f control-panel.js'
sleep 2  # give it a moment to relisten on :7778

# 3. Probe a known endpoint to confirm.
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:7778/api/profile-tags/...
```

The HUP-and-relisten approach is faster than `docker compose restart tapestry`, which would tear down strfry, neo4j proxies, and supervisor's child processes too.

### Caveats

- **Nothing in this loop survives a container rebuild.** The next `docker compose up --build` or `/cycle-local` invocation reverts every in-container edit to whatever's in the freshly-built image. The proper way to land changes durably is to **commit + push** (so CI builds a new image) or **run `/cycle-local`** (which builds a new image locally and restarts the stack).
- **Source files baked into the image come from `npm install` at image-build time**, not from a `COPY` of `ui/src/`. So if you add a *new* source file to your host tree, even `/cycle-local` won't pick it up unless the `package.json` / `npm publish` flow includes it. (This is the same bear-trap that bit us when Story 5's new component files weren't in the container at first — the existing container was built before Stories 2/3/4 added their files.)
- **CSS-only changes still require a `npm run build`** — there is no separate `npm run build:css`. Vite handles CSS as part of the JS bundle/asset graph. Plan a ~15–20s build cycle per CSS tweak.

### Known friction — candidates for improvement

The current loop turns a one-line CSS tweak into a six-step shell ritual. Two tracked candidates for fixing it:

1. **Add a dev-mode bind-mount.** A `docker-compose.dev.yml` overlay that mounts `./src` and `./ui/src` from the host into the container at the same paths would eliminate step 1 of both loops above. Vite has a `--watch` mode that would then rebuild the UI on file change. Not yet implemented; would need careful thought about HMR vs. Express's static-file serving.
2. **A `make sync-css` (or equivalent) one-liner.** Stop-gap until #1 lands: a script that wraps the `docker cp` + `npm run build` + bundle-hash check above. Bash version is ~10 lines; could live in `bin/dev-sync-ui.sh`.

Both tracked as candidates; bandwidth-permitting.

---

## 15. CI test gate (PRs to staging/main)

`.github/workflows/test.yml` (story `test-hermeticity-ci` #4, ADR 0001). The first CI job in this repo that runs *tests* rather than deploying — the enforcement surface for "`npm test` must be clean," which was prose-only until now.

**What runs.** On every `pull_request` targeting `staging` or `main`, six part jobs (`stack-free-part`, a matrix of `part: [1, 2, 3, 4, 5, 6]`), each on a clean `ubuntu-latest` runner of its own: `npm ci` (from the lockfile) then `npm test` with `GATE_PART` set to its part. Then a job named `stack-free` gives the verdict, the check `main`'s ruleset requires. It runs even when a part fails or is cancelled, since a skipped required check would read as passing, and it fails unless every part succeeded (story `test-gate-speed` #1, ADR test-gate-speed/0001 Amendments 3 and 5; ADR test-hermeticity-ci/0001 Amendments 3 and 4). Node 22, matching the production Dockerfile. No Docker stack is provisioned — the suite is stack-free by construction (stories #1–#3): the ~24 live-API suites detect the absent control panel and **self-skip**, visibly and counted, so the run's `Total skipped:` line reports exactly how much of the gate stood down. Full git history (`fetch-depth: 0`) so the harness-lint L9/L10 checks stay live in CI. A newer push to the same PR cancels the older in-flight run; a 60-minute timeout on each part guards against hangs. It was 15 minutes until 2026-11-20, when the suite outgrew it and passing runs were cancelled. Then it was 25 minutes until 2026-11-21, when a slow runner finished just over two minutes short of it (ledger rows `2026-11-20-ci-gate-outgrows-its-timeout` and `2026-11-21-ci-gate-nears-25-minute-timeout`; ADR test-hermeticity-ci/0001, Amendments 1 and 2). GitHub picks the runner, and the same tests took about 14 to 23 minutes depending on which one, so the limit has to fit the slowest. Then it was 40 minutes until 2026-12-25, when the part that holds `mcp-server-http` took 27 to 38 minutes on four passing runs and was cancelled on two more with no test failed (ledger row `2026-12-25-one-suite-outgrows-ci-timeout`; ADR test-hermeticity-ci/0001, Amendment 5).

**How `npm test` runs** (story `test-gate-speed` #1, ADR test-gate-speed/0001):
- **Each suite runs in a fresh process of its own, several side by side.** By default as many run at once as the machine has CPUs, and GitHub's runners for public repositories have 4. The files under `test/operations/` run as suites of their own: the `operations.test.js` entry carries `expand: 'operations'`, so an operation's suite still needs no line in `test/registry.js`. An entry with `shares: <n>` runs its one file as n suites (see the shares, below). `GATE_JOBS=<n>` sets how many run at once, and `GATE_JOBS=1` runs them one at a time, in registry order. Side by side, the suite with the most measured time starts first (see the parts, below), so a long suite listed late doesn't run alone at the end. CI sets neither variable, and W10 in `test/ci-test-job.test.js` keeps it that way.
- **Reading a run.**
  - Its first line names the record, how it counts its suites, and the machine: how many ran at once, and the CPU count and model. That is how runs on different GitHub runners can be compared.
  - A suite's output, stdout and stderr together, is printed as one block when the suite ends: `▶ [i/N] <name>`, its output, then its result line with its time. Blocks come in the order suites finish, and `i` is the suite's place in the registry. The `Test Results` summary lists them in registry order.
  - An interrupted run, by a cancellation or the timeout, prints each suite still running, marked unfinished, with its output so far.
- **The parts.** `GATE_PART=<i>/<n>` runs part `i` of `n`. The engine places each suite, heaviest first, in the part whose suites weigh the least so far, so every suite runs in exactly one part and the parts' totals add up to a whole run's. A suite weighs its time in `test/gate-timings.json`, its median over a few green CI runs. A suite the file doesn't name weighs the file's median, so a new suite still runs; ties go by file size (ADR test-gate-speed/0001 Amendment 5). Each part's first line says `part <i> of <n>: <k> of <N> suites` and `times: test/gate-timings.json, <k> of <N> suites not in it`, and `[i/N]` keeps each suite's place in the whole run. Unset, `npm test` runs the whole gate, as on a contributor's machine. A suite never sees `GATE_PART`, so a gate that a suite starts runs whole.
- **A suite in shares.** `mcp-server-http` as one suite set how long its part took, so its registry entry carries `shares: 4`, and the gate runs its file as four suites, `mcp-server-http/share-1-of-4` to `mcp-server-http/share-4-of-4` (ADR test-gate-speed/0001 Amendment 6). Share `i` runs the file's `i`th test and every fourth one after it. A new test goes anywhere in the file and lands in a share by its place, with no list to edit. One added before the end moves every later test to the next share, so the times on file for the shares go out of date. That affects only how evenly the parts fill, never which tests run. Nothing is fixed by hand: refresh the times (below) after a few green runs. The engine fails a share that runs nothing, reports another share, or counts other than its own number of tests. Until the times file names a share, it weighs an equal part of the whole suite's time.
  - `node test/mcp-server-http.test.js` runs every test. One share alone, to repeat a CI failure: `node -e "require('./test/mcp-server-http.test.js').run({ share: { index: 2, count: 4 } }).then((r) => process.exit(r.fail ? 1 : 0))"`.
  - A part still can't end before its longest suite, and a share is one. What a part takes on CI with the shares isn't measured yet; ledger row `2026-12-25-one-suite-outgrows-ci-timeout` stays open until it is, and the 60-minute limit stays as it is.
  - A share is never shorter than its longest test. When one share pulls away from the others, look for one slow test in it before raising `shares`.
- **Refreshing the times.** When the first line counts many suites not in the file, or one part's time pulls away from the others', save the logs of two or three recent green runs (`gh run view <run id> --log > run-1.log`) and run `npm run gate:timings -- run-1.log run-2.log run-3.log`. It rewrites `test/gate-timings.json`, which is committed like any other file. `GATE_TIMINGS=<path>` points a run at another file; a missing or malformed one fails the run before its first suite.
- **What a suite leaves for later still counts.** After its run, a suite's process stays up until nothing keeps it alive, or 2 seconds, whichever comes first. A throw, an un-awaited rejection or a `process.exit` that fires in that time is the suite's stray and fails the run, as it did in the old one-process gate. Then the process sends its result and exits, and nothing the suite left, such as a listener that swallows errors or an open handle, can stop that exit. One that exits non-zero or by a signal, such as an exit cleanup that throws, is the suite's FAIL. A failure later than 2 seconds after its run is lost, and so is one on a timer the suite unref'd, since an unref'd timer doesn't keep the process alive (ADR test-gate-speed/0001 Amendment 4).
- **A suite's processes end with it.** When a suite ends, the engine kills whatever it left running in its process group, so nothing a suite started there can hold a port or write a file during another. A process the suite starts with `detached: true` has a group of its own and isn't killed: ending it is the suite's job, as it was before.

**What is deliberately excluded.** e2e/Playwright and anything relay-touching. That path has a heavy dependency setup and pollutes shared relay state (hundreds of test tags accumulate on a dev relay), and the "where does CI get a throwaway relay?" question is unanswered. Both are a **deferred later phase**, not part of this gate. The job never invokes `npm run test:playwright`.

**The live link checks run on a schedule instead** (story `honest-test-gate` #2). The `information-for-agents` and `llms-txt` suites each check every link they publish (their L1 tests, one per link) by fetching it from the public internet. A red from them says something about a website at that minute, not about the pull request: on 2026-11-16 a production deploy's 502 failed an unrelated pull request (ledger row `2026-11-16-link-check-fails-during-prod-deploy`). So in the gate they are off, and each one reports SKIP, naming the switch that turns them on: `TAPESTRY_LIVE_LINK_CHECKS=1`. They run instead in `.github/workflows/live-link-checks.yml`, **weekly** (Mondays, 07:23 UTC) and by hand (the Actions tab, **Live link checks**, then **Run workflow**). GitHub runs a scheduled workflow, and offers **Run workflow**, only from the default branch, `main`, so the weekly run starts with the promotion that brings this file to `main`. The schedule always runs `main`'s copy, while a by-hand run can pick a branch and runs that branch's copy. That workflow runs `node scripts/live-link-checks.js --report`, which prints `live link checks: <passed> passed, <failed> failed, <skipped> skipped`. The run is red when a link fails, and also when no link could be checked. A red run opens a GitHub **issue** titled "Live link check…" that names each dead link with its status and links the run, or comments on that issue if it is already open; the next green run closes it, naming any link it could not check. A run that fails before it can count says so on the same issue; a run that fails after counting (a `gh` call, say) only goes red. To run them yourself, use `node scripts/live-link-checks.js` (it never touches GitHub without `--report`), or set `TAPESTRY_LIVE_LINK_CHECKS=1` for either suite. Switched on, both follow one set of rules (`test/helpers/liveLinkChecks.js`): a 2xx passes; a network failure or a cloud egress gateway's own 403 is SKIP with its reason; any other status fails.

**The full HTTP firmware sweep is opt-in too.** In the pull-request gate, `test/mcp-server-http.test.js` runs FG6 over a runtime sample of the nodes named by the installed-firmware record (and `operations/graph/mcp-firmware-lock-every-node` checks every named node directly below HTTP), while its full-sweep tests report SKIP naming `TAPESTRY_MCP_FULL_FIRMWARE_SWEEP=1`. Set `TAPESTRY_MCP_FULL_FIRMWARE_SWEEP=1` to run the full HTTP sweep over every named node by hand, for instance before a firmware release.

**No-retry policy.** There is no retry, rerun-on-failure, or retry-until-green anywhere in the job: the first run's exit code is the verdict. This is deliberate. A red run is signal, and auto-retry would launder a real regression into a "probably a flake", which is exactly the habit this gate exists to break.

**A failure seen only side by side is still a failure.** Running suites side by side loads the machine, and load can bring timing flakes of its own: RW7's came from load inside the old one-process gate (below). Such a failure gets a ledger row and a fix at its root, like any other, and is never retried or moved out of the gate. To tell it from a failure that happens alone, run the suites locally with `GATE_JOBS=1`, one suite at a time. That is a diagnosis, and it never replaces the failed CI run's verdict.

The stack-free suite has had flakes, though. Each one found so far got a ledger row, and then a fix or a move out of the gate:
- **K1's lock check** raced its stand-in worker, and was fixed in #90 (recorded 2026-11-16).
- **The launcher's destroy test** read a temp folder's name as `-v`, and was fixed in #91 (recorded 2026-11-16).
- **The live link checks** read a production deploy's 502 as a dead link, and were moved out of the gate in #94 (above).
- **RW7, in `tagging-edges-realtime-wrapper`,** timed a node's restart by when the suite noticed it. Inside the full gate's one big process it read the wrapper's 1 s backoff as 0.64–0.78 s, about one CI run in 28 from 2026-11-13 to 2026-11-18 (ledger row `2026-10-08-realtime-wrapper-timing-flake-under-load`). It was fixed at its root in story `test-suite-hermeticity` #3.
- **CI17g, in `operations/graph/concept-integration`,** bounded one call at 1 s, a bound set on a Mac where the call takes about 245 ms. CI runs it 3.5 to 5 times slower, and it failed at 1,236 ms in PR #539's run 50706614825 on 2026-12-21 (ledger row `2026-12-21-ci17g-wall-clock-bound-flake`). It was fixed at its root in story `test-suite-hermeticity` #7: CI17g counts the read's search entries, and reads no time.
- **NP11b, in `operations/named-profiles-agent-through-cli`,** found the external CLI counting on time, not the test. Six `tapestry key new --profile` runs write one `config.json` at once, and each run read its entry back 100 ms after its write, assuming every other run had written by then. On PR #547's run 50724360019 on 2026-12-21 one run's write landed later, and dropped the profile of a run that had already exited 0 (ledger row `2026-12-21-np11b-profile-dropped-under-load`). It was fixed at its root in story `test-suite-hermeticity` #8: every CLI write of `config.json` takes a lock, `config.json.lock`, and no time decides whether a write keeps another's.
- **CF18, in `operations/cli-files-agent-through-cli`,** found the external CLI checking a growing file too late, not the test. The CLI sends a file with the size it checked as `Content-Length`, and caught growth only by reading past that size. When a read ended exactly at that size, it read past it only after handing every checked byte to the request. That happens every time for a size that is a multiple of the CLI's 64 KiB reads, as CF18's 8 MiB file is. So the instance already held the whole old-size body. In four CI failures on 2026-12-21 and 22, first PR #564's run 50914815344, it answered before the CLI noticed, and the CLI printed its success (ledger row `2026-12-22-cf18-grown-file-reaches-instance-whole`). It was fixed at its root in story `test-suite-hermeticity` #9: the CLI holds back the last checked bytes until the file's read finds its end, and CF18 changes the file right after the CLI's first read, so no timing decides it.
- **L2, in `mcp-server-http`,** found the MCP server losing its own 413. Its 2 MB post to `/mcp` ended in "fetch failed" in PR #564's run 50914815344 on 2026-12-21, and again on the first attempt of PR #570's run 50958823094 on 2026-12-22 (ledger row `2026-12-22-mcp-http-oversized-body-reset`). The SDK's adapter refuses a body declared over 1 MiB without reading it, and closes the connection while the client is still sending. The reset that follows can wipe out the 413 at the client: 9 posts in 60 here. It was fixed at its root in story `mcp-server` #6: the server reads such a body to its end, for at most 10 s or 8 MiB, and throws it away before the 413.
- **CF6, in `operations/cli-files-agent-through-cli`,** found the suite's fault server refusing an upload unlike any instance. Its `forbidden-403` mode answered and closed at once, while the CLI was still sending CF6's 128 KiB file. The reset that follows can wipe out the 403 at the CLI, which then exits 3. No CI run is known to have failed on it. On 2026-12-22 it failed 2 of 4 whole-suite runs on the owner's Mac and 1 of 3 on Linux, and a probe of only that upload lost 47 of 300 on Linux with the CLI before story #9, 22 of 300 with #9's (ledger row `2026-12-22-cf6-refusal-lost-to-reset`). It was fixed at its root in story `test-suite-hermeticity` #10: the fault server's four modes that answer an upload before reading it refuse as the instance does (ADR 0131). They say their length, then read the rest, within 8 MiB and 2 s, before they close. CF20 checks each of them over a raw socket.
- **HW8, in `mcp-server-http`,** wants a write refused once its stand-in instance has stopped listening. The stand-in left a connection open, and under load the write could go through on it: 9 of 48 runs, eight at a time (ledger row `2026-12-25-hw8-write-on-leftover-connection`). No CI run is known to have failed on it. It was fixed at its root in the test, which now sees every other connection closed first.

**Nine failed runs were run again,** against this policy, by GitHub's history of the test workflow on 2026-12-22. No automation did it: GitHub names the account that started each second attempt. The agents' account, `nousclawds4`, started four, each on request. `aburra16` started three, the owner's account, `wds4`, one, and `vcavallo` one.
- **run 43808151504,** PR #83's, on 2026-11-16. Its first attempt failed on the live link check, and its second on K1's lock check, which is how that flake was found;
- **runs 43985723290** (2026-11-17) **and 44335714732** (2026-11-18), two of RW7's four CI failures. Each passed on its second attempt;
- **run 48679453366,** PR #334's, on 2026-12-11. Its first attempt failed two cases of `no-password-on-a-shell-command-line`, and its second was cancelled;
- **runs 49133281188** (PR #451, 2026-12-13) **and 50557429264** (PR #510, 2026-12-20). Each first attempt failed on NP11b, and each second passed. So NP11b had failed on CI twice before the run its bullet above names;
- **run 50914815344,** PR #564's. Its second attempt, started at 02:51 UTC on 2026-12-22 by the session that had started #564's session, at the owner's word to it ("re-run the failed checks on 564"), failed on CF18 as its first had (above);
- **run 50956702079,** PR #571's. Its first attempt failed on CF18, and its second, started at 03:02 UTC on 2026-12-22, passed;
- **run 50958823094,** PR #570's. Its first attempt failed one case of `mcp-server-http`, L2, and its second, started at 03:14 UTC on 2026-12-22, passed. L2 was fixed at its root in story `mcp-server` #6 (above).

The other documented nondeterminism lives in the excluded live classes: the `*-publish` suites, and the live link checks above. (`playwright.config.js` sets `retries: 2` in CI, which is another reason that path stays out of this job.)

**First-flake waiver pattern.** If a stack-free suite ever *does* flake, the response is not a retry but a **cited quarantine entry**, mirroring `scripts/harness-lint-waivers.txt`: a tab-separated `<suite>  <citation>` file where every row cites an OPEN.md row explaining the known flake. That file **does not exist today** — deliberately. Its very creation is the surfaced-flake signal: the first entry means a real flake was found, tracked, and is visible on every run, rather than silently retried away. Do not pre-seed it (the excluded live suites are excluded by class, not waived). None of the flakes above needed it: each was fixed at its root or moved out of the gate, so the file still doesn't exist.

**Required-check status.** The check is **required** on `main` and **advisory** on `staging` ([§4](#4-branch-protection-rulesets)). On `main`, the ruleset `main-requires-pr-before-merging` requires `stack-free` and `main-source-guard`, so a pull request into `main` stays `BLOCKED` until both pass. A `stack-free` run that fails, or that the timeout cancels, blocks the merge, and the no-retry policy above still holds. `staging` has no required checks and takes direct pushes. Making the check required there is a separate operator decision, and it would also mean closing the direct-push path. For what is enforced today, read the live settings: `gh api repos/TapestryProtocol/tapestry/rules/branches/<branch>` lists the ruleset rules that apply to a branch, and needs no admin rights.

---

## 16. Backups — lifecycle backup and restore (graph-operations-foundation #2 / ADR graph-operations-foundation/0002)

A **backup** holds the whole Neo4j graph (a `neo4j-admin` dump), the whole Tapestry LMDB (`tapestry-lmdb/data.mdb`, a compacted copy taken in the same offline window, so the two are as of one moment; its answer's `holds.storeEntries` counts the entries), the instance assistant's key with the master key it is encrypted under, and the admin list. A backup taken before story tapestry-lmdb-protocol #5 holds no store, and `list-backups` gives its `storeEntries` as null. It does not hold the relay's events (strfry), the owner (the container's `OWNER_PUBKEY` names it at every start), the session secret, the router's configuration, customers' keys or the logs. Backups live in `/var/lib/brainstorm/backups/<id>/`, on the `tapestry-data` volume, so they outlive a recreated container but not a deleted volume: keep a copy off the box.

**The Tapestry LMDB is on the same volume,** at `/var/lib/brainstorm/tapestry-lmdb/` (made mode 0700 when the store makes it; a folder already there keeps its own mode), unless `TAPESTRY_LMDB_PATH` names another place (ADR tapestry-lmdb-protocol/0003). It used to be at `/root/.tapestry/lmdb`, which no volume held, so a recreate lost it. A control panel that restarts on this code with the old folder still there (a stack started from `docker-compose.dev.yml`, or an instance restarted without a recreate) takes in the old store's entries at the store's first open, puts nothing over an entry already there, and renames the old folder to `/root/.tapestry/lmdb.moved-<UTC time>`; its log says how many entries it moved. A rebuild recreates the container first, so on a rebuilt instance there is nothing to move: to keep an old store, copy its `data.mdb` into the volume before the rebuild, with the control panel stopped, and make the folder mode 0700 as the store would: `docker exec tapestry sh -c 'mkdir -p /var/lib/brainstorm/tapestry-lmdb && chmod 700 /var/lib/brainstorm/tapestry-lmdb && cp /root/.tapestry/lmdb/data.mdb /var/lib/brainstorm/tapestry-lmdb/'`.

**When the store can't be opened** (a damaged `data.mdb`, or a folder the control panel can't write), a backup fails before it keeps anything, and so does a restore, at its safety backup, before it loads anything. The graph comes back when the job ends; a `data.mdb` damaged badly enough can end the job outright, and then the next backup, restore or upload finds its stale lock and starts the graph again, and `tapestry lifecycle status` reports it until then (above). To get out: move the folder aside, keeping it (`docker exec tapestry mv /var/lib/brainstorm/tapestry-lmdb /var/lib/brainstorm/tapestry-lmdb.broken-$(date -u +%Y%m%dT%H%M%SZ)`), then restart the control panel (`docker exec tapestry supervisorctl restart brainstorm`), which makes a new, empty store. Backups and restores work again: restore a backup that holds the store to bring its entries back, or let the next derive rebuild the copies.

**The graph is offline while a backup or restore runs**, since Neo4j Community can only be dumped or loaded stopped: about 20 s for a backup and 25 s for a restore on a small graph, longer where the heap is big. `stream-consumer` and `tagging-edges-realtime` are paused meanwhile and catch up. Each runs as a job of its own (`/var/lib/brainstorm/backups/.runs/<runId>.json` and `.log`), so it finishes, and Neo4j comes back, even if its caller goes away. A job killed outright leaves a stale `.lock`; the next backup, restore or upload tidies up after it, and `tapestry lifecycle status` reports it until then.

**From the host** (the `tapestry` command needs an image built from this change):

```
docker exec tapestry tapestry lifecycle backup --note "before migrate"
docker exec tapestry tapestry lifecycle list-backups
docker exec tapestry tapestry lifecycle download-backup --backup <id> > backup.tar
docker exec -i tapestry tapestry lifecycle upload-backup < backup.tar
docker exec tapestry tapestry lifecycle restore --backup <id>
```

The same operations are routes: `POST /api/tapestry/lifecycle/backup` and `GET …/list-backups` for the owner and admins, and `GET …/download-backup?backup=<id>`, `POST …/upload-backup` (the tar as the body, `application/x-tar`) and `POST …/restore` for the owner only. **A downloaded backup is a key**: anyone with the file can sign as the instance's assistant. Since ADR `graph-operations-first-slice/0126` Decision 2 only the owner downloads or uploads one, so the instance's keys leave the lifecycle store only through the owner, and the backup `restore` reads enters it only through the owner; this replaces the owner's ruling of 2026-11-08 that let admins download it. Restore, migrate and seed-firmware are owner-only since ADR `graph-operations-first-slice/0124` Decision 1: what they write passes no check of the owner's protected concepts, so over HTTP an admin gets 403 with the words "Only the owner can do this." and no code, and an admin's list of operations leaves them out.

**A restore** checks the backup first (its files' sha256s, `neo4j-admin database load --info`, its key, its Neo4j version, free space) and changes nothing if it refuses. Then it dumps the graph as it is into a **safety backup**, loads the backup, checks the loaded store's transaction, and, when the backup holds the store, puts the backup's Tapestry LMDB in place of the live one, every entry or none, all while the graph is offline; it rolls back from the safety backup if anything went wrong. The safety backup carries the store as it was. A backup with no store leaves the store as it is, and the report says so (`store: { restored: false, entries: null }`). It puts the backup's assistant key in place under this instance's own master key (rewriting the conf's `BRAINSTORM_RELAY_PUBKEY` and `BRAINSTORM_RELAY_NPUB` lines) and its admins in `settings.json`. Once the answer is out, or once the caller has gone (a client that gave up, a command ended by Ctrl-C), the job itself restarts the control panel so it takes the restored assistant (ADR `graph-operations-foundation/0002` Amendment 1). A backup from another instance therefore makes this one the same instance, except for the owner, which the report names when it differs. The cache is not rebuilt: a backup that holds the store brings back the cache as it was when the backup was taken.

**The droplets' host nginx** sits in front of the container's (§5), with nginx's defaults: 1 MB bodies and 60 s reads. Until an operator adds blocks like these to the site's config and reloads nginx, uploads over 1 MB through the public name are refused (413), and a backup or restore that takes over 60 s loses its answer, though the job still finishes:

```
location /api/tapestry/lifecycle/ {
    proxy_pass http://127.0.0.1:8080;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_buffering off;
    proxy_read_timeout 900s;
    proxy_send_timeout 900s;
}
location = /api/tapestry/lifecycle/upload-backup {
    proxy_pass http://127.0.0.1:8080;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    client_max_body_size 9g;
    proxy_request_buffering off;
    proxy_buffering off;
    proxy_read_timeout 900s;
    proxy_send_timeout 900s;
}
```

Copy the site's existing `location /` block twice, keeping its headers (above all `X-Forwarded-For`, which stops the app trusting the request as the local operator). Add the buffering and timeout lines to both, and the two body lines to the upload's alone, so only the upload takes a backup-sized body. The container's own nginx has the same two blocks (`docker/nginx.conf`). The Wipe Neo4j button's route, `/api/neo4j/wipe`, is the same case: through the public name a wipe that takes over 60 s loses its answer though it may still finish, and the Database page then says so and reads the counts again. A third copy of the block for `location /api/neo4j/wipe`, with the timeout lines at 600 s, gives it the wait the container's nginx has. There is no deletion or rotation yet: remove an old backup with `docker exec tapestry rm -rf /var/lib/brainstorm/backups/<id>`.

## 17. Migrations — lifecycle migrate (graph-operations-foundation #3 / ADR graph-operations-foundation/0003)

**Every node carries a tapestryKey and the label `TapestryNode`** (BIBLE §29). Since this change, every path that makes a node — the import, the signing routes, the graph operations, the brain write, the trust pipeline's stream, batch and reconciliation loaders, the tagging-edges pass, and each customer's metrics cards — gives it both in the statement that makes it (`keyNode`, `src/lib/tapestry-key-cypher.js`). Nodes made before it ship get theirs from a migration, **once per instance, after the deploy that brings this change**:

```
docker exec tapestry tapestry lifecycle migrate --migration tapestry-keys
docker exec tapestry tapestry lifecycle migrate --migration event-less-nodes
docker exec tapestry tapestry lifecycle status
```

- **`tapestry-keys`** takes a backup first (the graph is offline for it, as in §16), then, with the graph online and the pipeline writing, gives every node without one a key and the label in passes of 10,000, keeping every key a node already has (the `'{}'` placeholder gives way to a real key). Then it adds the uniqueness rule `tapestry_key`, and the index `tapestry_node_uuid` if it isn't there, and waits until both are online. (The control panel makes `tapestry_node_uuid` itself when it starts, so lookups by address have it from the deploy on; it logs `[tapestry-keys] index tapestry_node_uuid created` the first time, and `not created: <code>` if it can't. ADR 0003 Amendment 1.) If some key is already held by more than one node, it changes none of them and leaves the rule and the index out; its answer names each such key and the nodes holding it, for the owner to decide. Before the rule exists, it finds such keys without grouping them in Neo4j: one streamed read of every key, with only an 8-byte hash of each kept in the job's own process, and a second read only when two hash alike. That is about 5 s and 40 MB at four million keys, and almost none of Neo4j's transaction memory, so the check runs under any `dbms.memory.transaction.total.max` (ADR `graph-operations-foundation/0009`). With the rule in place, while a key is shared, each `lifecycle status` reads every key once more the same way, about 5 s at four million keys, until the owner deals with it.
- **`event-less-nodes`** (after `tapestry-keys`) takes a backup, then takes `NostrEvent` off the sets made with no event, which keep their key and other labels. Queries now find nodes by address as `(:NostrEvent|TapestryNode {uuid: …})`, so they still find these. An event published later for such a set gives the label back.

**Run `tapestry-keys` soon after the deploy.** From the deploy on, every node the pipeline touches gets a key, so the number of keys can grow quickly: the stream touches each follow list's author and everyone they follow. Until the rule exists, every backup counts the keys by reading them all, twice, while `stream-consumer` and `tagging-edges-realtime` wait. That includes the backup `tapestry-keys` takes first. The read is a stream that keeps only the keys, so the worker peaks at about 400 MB at three million keys (measured; a quarter of what reading them all at once took), but it takes longer the more keys there are. Once the rule is online, backups walk its index instead (below).

Either is safe to repeat: with nothing left to change it answers `already-applied` and takes no backup. A fresh instance's nodes have keys from the start, so `tapestry-keys` there only adds the rule and the index, with no backup. Each runs as a job of its own under the backup lock, so no backup, restore or other migration runs meanwhile. The command waits to the end (`--wait <s>` to answer sooner); `POST /api/tapestry/lifecycle/migrate` (the owner only, body `{ "migration": "tapestry-keys" }`) waits 50 s, or `wait` seconds, then answers `running` with its run id. **`tapestry lifecycle status`** shows, in its migrations part, the whole graph's key counts, whether the rule is in place, and each migration: applied or not (read from the graph, so a restored older graph reads as not migrated), and its last run, by whom, and the backup taken before it.

Once `tapestry_key` is online, backups count keys by walking its index 50,000 at a time instead of reading them all at once; the digest is the same, so older backups still restore with matching counts (ADR `graph-operations-foundation/0003` Decision 10, amending ADR 0002 Decision 4).

---

## 18. Workflow rules: pinned actions, token permissions, deploy environments

Every file in `.github/workflows/` follows four rules. `test/workflow-hardening.test.js` reads the folder on every `npm test` and fails, naming the file and the rule, when one is broken. That includes a workflow added later (story `workflow-hardening` #1; the fourth rule, story `guard-only-pull-request-target` #1).

### 18.1. Pinned actions

A workflow calls an action by its full commit id, with the release that commit is in a comment:

```yaml
uses: appleboy/ssh-action@0ff4204d59e8e51228ff73bce53f80d53301dee2 # v1.2.5
```

Whoever controls an action's repository can move a tag such as `@v1` to different code. A commit id can't be moved. The pin fixes the action's own files, not everything it fetches when it runs: `appleboy/ssh-action` downloads its SSH client from a release at run time.

**To move a pin to a newer release,** read the release's notes, resolve the release to its commit, and change both the commit id and the comment in every workflow that calls the action:

```bash
git ls-remote --tags https://github.com/appleboy/ssh-action 'v1.2.5' 'v1.2.5^{}'
```

The line ending in `^{}` is the commit, when there is one; otherwise the plain line is. For `v1.2.5` the command prints the pin shown above. Whoever reviews a pin change runs the same command and compares: the test checks a pin's form, not that it is the release its comment names. `test/ci-test-job.test.js` holds the test gate's two actions at `v5`, so a move to another major version changes that test in the same pull request.

### 18.2. Token permissions

Each workflow declares what its `GITHUB_TOKEN` may do, in one `permissions:` block at the top of the file. Without one, a repository setting decides, and settings don't travel with the repo: [§4](#4-branch-protection-rulesets) tells how the rulesets were lost in a move.

- The four deploy workflows give the token nothing (`permissions: {}`). The job only opens an SSH session.
- The test gate and the main-source guard read the repository (`contents: read`).
- The image-publishing workflow also writes packages, to push the brain images.
- The live link checks' workflow (`live-link-checks.yml`) also writes issues, to open, comment on and close its one "Live link check" issue (§15).

No workflow may write to the repository's contents. Any other write scope is listed for its file in `WRITE_SCOPES` in the test, in the same pull request that adds it.

### 18.3. Deploy environments

Each job that reads a deploy secret names a GitHub environment, with an `environment:` line. The name is the deploy secrets' suffix in lower case, with hyphens for underscores:

| Environment | Secrets | Workflow | Deploy branch |
|---|---|---|---|
| `tapestry` | `DEPLOY_*_TAPESTRY` | `deploy-tapestry.yml` | `main` |
| `staging` | `DEPLOY_*_STAGING` | `deploy-staging.yml` | `staging` |
| `tags` | `DEPLOY_*_TAGS` | `deploy-tags.yml` | `feat/tags` |
| `magic-carpet` | `DEPLOY_*_MAGIC_CARPET` | `deploy-magic-carpet.yml` | `feature-magic-carpet` |
| `ninja` | `DEPLOY_*_NINJA` | `publish-image.yml`, only its `roll` job, which runs only when started by hand (the droplet's timer rolls the brains each night) | `staging` and `main` |

**A deploy target's `DEPLOY_` secrets belong in its environment, limited to its deploy branch.** GitHub gives a repository-level secret to any workflow that names it, on any branch. It gives an environment's secrets only to a job that names the environment, and only from the branches the environment allows (Settings → Environments → the environment → Deployment branches and tags → Selected branches and tags). A branch limit is as strong as the rules on the branch it allows: whoever may push to that branch can change the workflow that runs there. [§4](#4-branch-protection-rulesets) describes the rulesets, and the live settings are what count. An environment can also ask for an approval before each run (Required reviewers), which suits `tapestry`. A run then waits for that approval, and `/cycle-staging` and `/cycle-prod` wait with it.

GitHub creates an environment the first time a job names it, empty and with no rules. Until its secrets are added, the job reads the repository-level secrets of the same names. So a workflow can carry the `environment:` line before the environment is set up.

**Moving an existing target's secrets.** Each long-lived deploy branch runs its own copy of its workflow. So move one target at a time, and only after that target's own deploy branch carries the `environment:` line:

1. Check the branch. List every workflow on it that names the target's secrets, and see that each of those files carries the line:

   ```bash
   git grep -n 'DEPLOY_[A-Z_]*_<NAME>' origin/<branch> -- .github/workflows
   git grep -n 'environment:' origin/<branch> -- .github/workflows
   ```

   A long-lived branch can hold a workflow that `staging` doesn't. On 2026-11-13 `feature-magic-carpet` held two, `configure-prod.yml` and `deploy-brainstorm.yml`, and both name deploy secrets. The test fails on such a file once this change reaches the branch.
2. In Settings → Environments, open the target's environment and limit its deployment branches to the branch in the table.
3. Add the three `DEPLOY_` secrets to the environment. GitHub can't copy a secret's value, so they are entered again. This is a good moment to give the server a new key pair (§6.3 step 3) and take the old public key out of its `authorized_keys`.
4. Push to the branch, or re-run its last deploy, and see the run succeed.
5. Delete the three repository-level secrets of the same names.

A target whose repository-level secrets are deleted before its branch has the line fails its next deploy: the job names no environment and finds no secret.

A new target is set up this way from the start: [§6.2](#62-github-setup). The `ninja` box's own setup is step 7 of Handover 1 in [deploy/RUNBOOK.md](./deploy/RUNBOOK.md).

### 18.4. `pull_request_target`: the main-source guard only

Only the files listed in `PULL_REQUEST_TARGET_FILES`, in `test/workflow-hardening.test.js`, run on `pull_request_target`. Today that is `guard-main-source.yml` alone. The event runs a workflow in the base repository's context, with a token that can write, next to a pull request's code. That is why GitHub's guide "Securely using pull_request_target" warns about it, and why GitHub blocks it by default in public repositories from 2026-12-02. The repo's Actions policy, `allow-pull-request-target-for-main-source-guard` ([§4](#4-branch-protection-rulesets)), allows the event for the guard's path. GitHub's docs don't say whether the default block still stops any other workflow once that policy exists. So the test holds the line: it fails any other workflow that runs on the event, whichever way its `on:` names it (story `guard-only-pull-request-target` #1).

To add a workflow to the list:

1. Review it against GitHub's guide. A workflow on this event never runs a pull request's code, and treats any it checks out as data only. The guide's hardening applies to every workflow on the list, whether or not it checks out code: a least-privilege token and only the secrets it needs, caches filled only from trusted events, isolated runners, and the general protections, such as against command injection. The guard meets it: it checks out nothing, its token only reads, it uses no secret and no cache, it runs on a GitHub-hosted runner, and it passes `github.head_ref` to its script through `env:`.
2. Add its file name to `PULL_REQUEST_TARGET_FILES`, with a comment saying why it needs the event.
3. In the same PR, give it an Actions policy that names its path in `workflow_path` and allows it the event, in a definition in `.github/rulesets/`, and have the owner set the live policy to match. The existing policy allows the files it covers `pull_request_target` and no other event, so adding a path there suits only a workflow that runs on that event alone. A workflow that also runs on other events needs those allowed too, or a policy of its own: the owner's decision. Without a policy that covers it, GitHub may refuse to start the workflow from 2026-12-02, since its docs don't say whether the default block covers a workflow no policy names.

The test holds the list against the folder and the definitions: it fails when the list names a file that is gone or no longer runs on the event, or one that no Actions policy definition in `.github/rulesets/` names, by its exact path, with `pull_request_target` allowed. So a rename of the guard changes the list and the definition together. The live policy is the owner's to change to match (§4).
