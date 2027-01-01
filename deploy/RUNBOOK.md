# Brains: the runbook

How to run the launcher at `tapestry.ninja`, and how to run one brain yourself without it. A brain is a Tapestry instance
owned by one nostr key. One droplet holds several, one compose stack each.

**A new brain the launcher makes can be read only by its owner and the admins they add.** The people who run the host can
still read it. The owner can open it to everyone from inside the brain, and a brain marked public is open to anyone with its
address. Brains are isolated from each other, not from whoever has root on the droplet.

## What was checked in the tree

These are the answers to the questions the design left open, read from the code on 2026-11-04.

| Question | Answer | What was done |
|---|---|---|
| Is there a readiness check under `/api/`? | No. `GET /api/firmware/install-status` is close, but always answers 200, and it counts list headers, which are written first, so it says installed partway through an install. | Added `GET /api/ready`: 200 when Neo4j answers and firmware is in place, 503 otherwise. |
| Does firmware install on its own? | No. It is a manual step. | Added `tools/firmware-on-boot.sh`, run only when `TAPESTRY_FIRMWARE_ON_BOOT=true`. It records the version it finished in `firmware-on-boot.installed` on the data volume, and `/api/ready` reads that. When the install's answer lists steps that failed or can't be confirmed, the version is recorded all the same, and `/var/log/brainstorm/firmware-on-boot.log` gives the counts and says to run the install again from Settings, Firmware. |
| Are relay URLs built from `DOMAIN_NAME`? | The server never reads the request's scheme. `RELAY_URL` stays at its default, as on every droplet, and the code derives `wss://<domain>/relay` for what it advertises. | None for relays. `BRAINSTORM_NEO4J_BROWSER_URL` pointed at a port brains do not publish, so `NEO4J_BROWSER_URL` can now set it. |
| Does Express need `trust proxy`? | No, and it must stay off. A request counts as local only when its peer is loopback and it has no forwarding header (ADR `security-auth-exposure/0001`). Cookies are `secure` only under `USE_HTTPS`. | Caddy adds HSTS instead. |
| Does nginx pass `Host`, `X-Forwarded-For` and `X-Forwarded-Proto`? | The first two. Nothing reads the third. | None. |
| Does anything assume `brainstorm.world`? | Only as a default relay for lists and trust data (`wss://dcosl.brainstorm.world` and friends), and in the estate list in `src/utils/siteTrust.js`. | None. The UI's "is this concept shared?" read still asks `dcosl`. |
| Does the entrypoint size memory from the host? | Yes, from `/proc/meminfo`, unless `BRAINSTORM_NEO4J_*` is set. | The template sets all three. The entrypoint now also honours a container memory limit. |
| Do new brains start blank? | Router presets are all off, but first boot ran an old config with live streams until the app replaced it. | First boot now starts the router idle. |
| Does signing in bring anything in? | It did. The home page is the search page, and it downloaded a person's whole set of scores (kind 30382, 160,359 events on one instance) when the brain had none. The settings page did too. Those scores fill the search index, which brains do not run. | Both pages now check for a search index first. The button on the settings page still fetches them on request. |
| Do new brains publish outside? | By default the UI publishes to public relays too. | The launcher sets `BRAINSTORM_PUBLISH_LOCAL_ONLY=true` unless the launch ticks "Publish to outside relays". The launcher's registry holds the brain's starting value (brains-launcher ADR 0003). A hand edit to `.env` is replaced from the record at the next update. Once an owner changes a running brain from inside it (Settings → Relays, `settings.json` on the data volume), that setting wins. For read access, the launcher asks a running brain before an update, before a destroy, and before a purge of a brain that never ran, so its page can lag the owner's choice by up to a day. A brain that can't be asked keeps the last answer recorded. A brain that starts over with empty data (Start fresh, or Retry on a brain that never ran) starts private; its owner opens it again from inside. The launcher sets the record to private before it deletes any brain's data, so a page can say private for a stopped brain whose deletion failed. |
| Do added admins survive a roll? | Yes. They are in `settings.json` on the data volume, and `ADMIN_PUBKEYS` is only the fallback. | None. |

## Run one brain yourself

The launcher does nothing you cannot do by hand. On any box with Docker, in an empty folder:

1. Copy `deploy/templates/brain.compose.yml` to `docker-compose.yml`.
2. Write `.env` beside it:
   ```
   SLUG=mine
   IMAGE_TAG=dogfood
   TAPESTRY_IMAGE=ghcr.io/tapestryprotocol/tapestry
   SEARCH_IMAGE=ghcr.io/tapestryprotocol/tapestry-nostr-search
   OWNER_PUBKEY=<your hex pubkey>
   ADMIN_PUBKEYS=<your hex pubkey>
   NEO4J_PASSWORD=<32 random hex characters>
   DOMAIN_NAME=<your domain>
   NEO4J_BROWSER_URL=https://<your domain>/browser/
   BRAINSTORM_NEO4J_HEAP_MB=512
   BRAINSTORM_NEO4J_CACHE_MB=256
   BRAINSTORM_NEO4J_TX_MAX_MB=256
   TAPESTRY_FIRMWARE=v1
   TAPESTRY_FIRMWARE_ON_BOOT=true
   TAPESTRY_SETUP_WARP=
   TAPESTRY_SETUP_WEFTS=
   TAPESTRY_SETUP_PACKS=
   TAPESTRY_SETUP_TEXTS=
   BRAINSTORM_PUBLISH_LOCAL_ONLY=true
   BRAINSTORM_READ_ACCESS=private
   BRAINSTORM_READ_ACCESS_LEFT_PUBLIC=
   ```
3. `docker compose up -d`
4. Point a TLS proxy at the container's port 80. The template publishes no ports, so add one, or join the proxy to the
   stack's network.
5. Wait for `docker exec brain-mine-tapestry curl -sf http://localhost/api/ready` to succeed, then sign in with your key.

## Set up the box

Four handovers, in order. Each person can follow theirs with no other context.

### Handover 1: DigitalOcean (whoever has the NosFabrica account)

1. Create a droplet: Basic, Regular, 8 GB / 4 vCPU / 160 GB SSD, Ubuntu 24.04 LTS, region NYC, your SSH key, hostname
   `tapestry-ninja`. Note its public IPv4. It goes to the domain owner and into the GitHub secrets.
2. Harden it before anything else. Bots find port 22 within minutes.
   ```bash
   cat > /etc/ssh/sshd_config.d/99-disable-password.conf <<'CONF'
   PasswordAuthentication no
   KbdInteractiveAuthentication no
   CONF
   sshd -t && systemctl reload ssh

   apt update && apt full-upgrade -y
   apt install -y fail2ban ufw git
   cat > /etc/fail2ban/jail.d/sshd.local <<'CONF'
   [sshd]
   enabled = true
   port = 22
   maxretry = 5
   findtime = 10m
   bantime = 1h
   CONF
   systemctl enable --now fail2ban

   ufw default deny incoming
   ufw allow 22/tcp
   ufw allow 80/tcp
   ufw allow 443/tcp
   ufw --force enable
   ```
   Reboot if the upgrade installed a new kernel.
3. In the DigitalOcean console, put the droplet behind a Cloud Firewall that allows inbound TCP 22, 80 and 443 and nothing
   else. Add it to `tapestry-web` if the account has one, or create that under Networking, Firewalls. UFW does not stop
   ports Docker publishes (`OPEN.md` row 66), and this is the layer that does.
4. Install Docker from Docker's own repository, never Ubuntu's `docker.io`.
   ```bash
   install -m 0755 -d /etc/apt/keyrings
   curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
   chmod a+r /etc/apt/keyrings/docker.asc
   echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" > /etc/apt/sources.list.d/docker.list
   apt update
   apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
   ```
   No nginx or certbot on this box. Caddy does TLS.
5. Clone the repo, and turn on log rotation so brains' logs cannot fill the disk.
   ```bash
   git clone https://github.com/TapestryProtocol/tapestry.git /opt/tapestry
   cd /opt/tapestry && git checkout feat/brains-launcher   # or main, once it is merged
   cp deploy/host/daemon.json /etc/docker/daemon.json
   systemctl restart docker
   ```
6. Write the launcher's config.
   ```bash
   mkdir -p /opt/brains /opt/launcher/config
   cat > /opt/launcher/config/allowlist.json <<'JSON'
   [
     { "pubkey": "<hex pubkey>", "label": "Avi" },
     { "pubkey": "<hex pubkey>", "label": "David" },
     { "pubkey": "<hex pubkey>", "label": "Vinney" }
   ]
   JSON
   cat > /opt/launcher/config/launcher.json <<'JSON'
   { "maxBrainsPerOwner": 3, "maxBrainsTotal": 3, "minFreeDiskGb": 10 }
   JSON
   chmod 600 /opt/launcher/config/*.json
   ```
   To keep named existing brains open when upgrading a launcher to record read access (brains-launcher ADR 0003), add
   `"keepPublicAtUpgrade": ["<slug>"]` to `launcher.json` before the launcher is first rebuilt with that change. The key
   must be spelled exactly `keepPublicAtUpgrade` and appear once; use `[]` to keep no brain open. Names must match the
   first column of `docker exec edge-launcher node cli.js list` exactly (no extra spaces, exact letter case). List only
   brains that existed before the read-access gate reached the host: a brain created after that is already private, and
   naming it would open it. Before the merge, check what the launcher will read with
   `docker exec edge-launcher node -p 'require("/opt/launcher/config/launcher.json").keepPublicAtUpgrade'`: it should
   print the names or `[]` (`undefined` means the launcher will stop). Check the names again on the day, because the
   daily clean-up can remove a stopped brain. A missing key, an invalid list, or an unknown name stops the launcher
   before it marks any record (`docker logs edge-launcher` names the problem, and the update fails). While the launcher
   is stopped, brains keep running, but there is no page, no Retry, no Restore, and no `cli.js list`; do not restart
   Caddy meanwhile, because it asks the launcher before loading a brain's certificate. To recover, fix `launcher.json`
   (the launcher restarts on its own), then run `systemctl start brains-roll`. Take the names off the list once the
   first update has run. Every other existing brain is recorded as `private`. To open a brain afterwards, its owner
   changes it from inside the brain.
7. Add the deploy key and the GitHub secrets. Adding secrets needs admin on `TapestryProtocol/tapestry`, so someone with admin
   does this on their own machine, and the private key never leaves it.
   ```bash
   ssh-keygen -t ed25519 -f ./tapestry_ninja -N ""
   ```
   In the repo's Settings, Environments, open the `ninja` environment, or create it if it isn't there. GitHub makes
   it empty, with no rules, the first time the publish workflow runs. Either way, under Deployment branches and tags
   choose Selected branches and tags, with `staging` and `main`. Add the three secrets to that environment, not to the
   repository's own secrets: `DEPLOY_HOST_NINJA` (the IP), `DEPLOY_USER_NINJA` (`root`) and `DEPLOY_SSH_KEY_NINJA` (the
   whole of `./tapestry_ninja`). The publish workflow names that environment, and
   [OPERATIONS.md §18.3](../OPERATIONS.md#183-deploy-environments) says why the secrets go there. Delete
   `./tapestry_ninja`, and pass on what is in `./tapestry_ninja.pub`, which is safe to send. Then, on the droplet:
   ```bash
   echo '<the public key>' >> ~/.ssh/authorized_keys
   ```
8. Optional: turn on weekly droplet snapshots in the console (the droplet's Backups tab, about $10 a month at 8 GB).
   Nothing else backs brains up.

### Handover 2: DNS (whoever owns `tapestry.ninja`)

1. The domain's DNS is on DigitalOcean (Networking, Domains), not at the registrar. Add two A records, both with TTL 600:
   hostname `@` and hostname `*`, value the droplet's IP. Type the IP, since the droplet may be on another account.
2. Leave `relay.tapestry.ninja` as it is. It is an older relay on its own droplet. `*` does not override a record for a
   specific name, and no brain can take that name because `relay` is reserved. Only remove a record on `@` or `*`, if one
   points somewhere else.
3. Check that these both print the IP. They must, before the first brain, because Caddy's certificates depend on it.
   ```bash
   dig +short tapestry.ninja
   dig +short anything.tapestry.ninja
   ```

### Handover 3: start it

```bash
cd /opt/tapestry
docker compose -f deploy/edge/docker-compose.yml up -d --build
cp deploy/host/launcher-reap.service deploy/host/launcher-reap.timer /etc/systemd/system/
systemctl daemon-reload && systemctl enable --now launcher-reap.timer
```

Check that `https://tapestry.ninja` loads with a valid certificate. Then run the publish workflow by hand on `staging`
(`gh workflow run publish-image.yml --ref staging`). It pushes the images to GHCR, then installs the nightly roll's timer
and rolls. Check that `docker pull ghcr.io/tapestryprotocol/tapestry:dogfood` works from the droplet, and that
`systemctl list-timers brains-roll.timer` shows the next 04:00 New York time.

The first run's last step fails at the pull if the packages are still private, and running the job again after the
change below is all it needs.

Each run builds the images for amd64, which the brains run, and then for arm64, so the same tags also work on a Mac with
Apple silicon. If only the `arm64` job fails, the brains are not affected: run that job again.
`docker buildx imagetools inspect ghcr.io/tapestryprotocol/tapestry:dogfood` lists what a tag holds.

New packages on GHCR start private, and changing that is for an owner of the `TapestryProtocol` organization: on each of
`tapestry` and `tapestry-nostr-search`, Package settings, Change visibility, Public. If they must stay private, log the
launcher in with a read-only token after each time it is rebuilt:
`docker exec -i edge-launcher docker login ghcr.io -u <user> --password-stdin < /opt/launcher/config/ghcr.token`.

### Handover 4: the first brain

Sign in at `tapestry.ninja` with a NIP-07 extension, launch `avi`, wait 8 to 10 minutes for `running`, open `avi.tapestry.ninja`, sign in,
and confirm you are the owner. Stay on its home page for a minute, then check that signing in brought nothing in. This
should print 0:

```bash
docker exec brain-avi-tapestry strfry scan --count '{"kinds":[30382]}' 2>/dev/null
```

Then run the checks under Tests.

## Day to day

| To | Do |
|---|---|
| See what is there | The page, or `docker exec edge-launcher node cli.js list`, whose last three columns are each brain's build (its commit), when it moved onto it, and its recorded read access (including whether an upgrade closed it or left it public, with the date). The page shows the same notice on each marked brain's row, and each update prints the marked brains at the end. An owner sees the build and date under "Details and log". |
| Add or remove a person | Edit `/opt/launcher/config/allowlist.json`, then `docker exec edge-launcher kill -HUP 1` |
| Add an agent as an admin | The owner signs in on their brain, then opens `<slug>.tapestry.ninja/pages/manage/manage-administrators.html`. An admin cannot publish as the Assistant: only the owner's own session can. |
| Give an owner their first passkey | Passkeys are on for every brain ([what they are](../docs/CONFIGURATION.md#passkeys)). On a v2 brain the owner can add the first one alone, in Settings, in a browser with a Nostr signer. For anyone else, on the box, `docker exec brain-<slug>-tapestry node /usr/local/lib/node_modules/brainstorm/bin/passkey-link.js` prints a link that works once, for 15 minutes. Send it to that brain's owner and nobody else, because whoever opens it first can sign in as the owner. An owner who has lost every passkey gets back in with a new link, or with their Nostr key. With the key they can also remove the lost ones in Settings and add a first one again. Add `--list` to see a brain's passkeys, or `--remove` and a number to remove one. On a v1 brain that is the only place to do either, and a second device needs a link from here too, because the Passkeys card is in a v2 brain's Settings. On a public brain the sign-in page sends everyone straight on, so its button isn't seen there. |
| Update every brain | Push to `staging`. The publish workflow builds and publishes the images when the push changes something a brain runs or serves (the `paths` list in `publish-image.yml`: code, the UI, firmware, the images' files, `deploy/`), and stops there. Docs, tests, records and tooling don't run it, and neither does a push to `main`. Every night at 04:00 New York time, `brains-roll.timer` runs `deploy/host/roll-brains.sh staging`, which brings the checkout and the launcher up to date, then moves the brains onto the newest images one at a time. A brain whose image hasn't changed isn't restarted, so a night with nothing new restarts nothing; a brain that is restarted is down for a minute or two in its turn. Each brain's main container is given up to 210 seconds to stop cleanly before Docker forces it off. Before the first upgrade that marks existing brains, set `keepPublicAtUpgrade` in `/opt/launcher/config/launcher.json` (spelled once; `[]` to keep none), compare every entry with the first column of `docker exec edge-launcher node cli.js list`, and confirm `docker exec edge-launcher node -p 'require("/opt/launcher/config/launcher.json").keepPublicAtUpgrade'` prints those names or `[]` (`undefined` stops the launcher). Check again on the day, because the daily clean-up can remove a stopped brain. A missing key, wrong list, or unknown name stops the launcher before anything is marked (`docker logs edge-launcher` shows why, and the update fails): brains keep running, but the page, Retry, Restore, and `cli.js list` stop until it is fixed, and Caddy must not be restarted meanwhile. Fix `launcher.json` (the launcher restarts by itself), then run `systemctl start brains-roll`. List only brains that existed before the read-access gate reached the host, because a brain created after that is already private and naming it would open it. Remove the names from the list after the first update has run. After that first update, read its last lines: a brain listed as not confirmed closed and failed may still be open, and Retry is what settles it. For an urgent fix, run the workflow by hand on `staging` (`gh workflow run publish-image.yml --ref staging`): it builds, then rolls at once through the same script. Start a manual run only on a branch that holds everything the running brains were built from, because an older branch moves every brain back; use `main` only once `main` holds those changes (until the first night after the next push to `staging`). On the box, `systemctl start brains-roll` rolls what is already published. Only ever re-run the newest workflow run: a re-run builds its original commit, so an older one puts old code on `dogfood` for the next roll. |
| See when the brains next roll, and how the last roll went | `systemctl list-timers brains-roll.timer`, and `journalctl -u brains-roll --since yesterday`, where each brain's line says `restarted on <commit>` or `already on <commit>, not restarted`. |
| Change the Caddyfile | Push it like any change to `deploy/`. An update asks the running Caddy to validate the fetched `deploy/edge/Caddyfile` before it changes anything on the box. If Caddy refuses the file, or the file holds no site, the update fails there: the checkout, the launcher and the brains stay as they were, and `journalctl -u brains-roll` has Caddy's reason. After the brains roll, the update reloads Caddy with the file and checks that Caddy is serving. A reload that fails leaves the running edge as it was and fails the update. The file Caddy would not load is then the one on disk, and Caddy reads it when it next starts, so mend it before Caddy or the box is next started; the update's last lines say so. If the edge isn't running when an update starts, the update starts it and checks the file afterwards. A change to `roll-brains.sh` itself takes one update more to take effect (or run the script again). To do it by hand, pull in `/opt/tapestry`, then validate: `docker exec -i edge-caddy caddy validate --config - --adapter caddyfile < deploy/edge/Caddyfile`. Then reload: `docker exec -i edge-caddy caddy reload --config - --adapter caddyfile < deploy/edge/Caddyfile`. If validate or reload refuses the file, don't restart Caddy or the box until the file is mended, because Caddy reads the file on disk when it starts. A reload with a changed file closes open websockets, so relay and database clients have to connect again; an ordinary request under way finishes. A reload with the same file closes nothing. |
| Find out why a brain failed | The page's "Details and log", or `/opt/brains/<slug>/create.log`, `docker compose -p brain-<slug> ps`, `docker logs brain-<slug>-tapestry`, `docker logs edge-launcher` |
| Delete a brain's data now | Destroy it, then "Start fresh" on the page, which also launches it again. The reaper deletes the rest daily at 04:00 UTC, 7 days after destroy. |
| Make new brains on firmware v2 | In `/opt/launcher/config/launcher.json`, set `newBrainFirmware` to `"v2"` (the default is `"v1"`) and say where the files are: `setupWarp` is one address, and `setupWefts`, `setupPacks` and `setupTexts` are lists in the form [the first install's page](../docs/first-install/README.md#where-the-files-come-from) gives. `setupPacks` and `setupTexts` are optional. Then `docker exec edge-launcher kill -HUP 1`. `docker logs edge-launcher` says `config reloaded`, or names the key that is wrong and keeps the old settings. Correct a wrong key before the launcher next starts, since it doesn't start with one, and with the launcher down brains can stop answering (see "What can go wrong"). The firmware applies to a brain created or started fresh after the change, and to a Retry of a brain that never ran. An existing brain is not moved: updates and restores leave its firmware as it is. After a v2 launch the owner signs in on the brain and installs from its Set up page (`/explorer/setup`). A v2 brain gets the addresses the settings hold at each update, so keep them there while there is a v2 brain, also after setting `newBrainFirmware` back to `"v1"`. `cli.js list` ends a v2 brain's line with `firmware v2`. Once there is a v2 brain, don't go back to a launcher from before this setting: it would start that brain as v1. |
| Grow the box | Resize in the DigitalOcean console (a few minutes down for everyone), raise `maxBrainsTotal` in `launcher.json`, then `docker exec edge-launcher kill -HUP 1` |
| Reach Neo4j | `<slug>.tapestry.ninja/browser/`, connecting to `bolt+s://<slug>.tapestry.ninja:443` as `neo4j` with the password on the page. Use `bolt+s`, not `neo4j+s`, since the routing that scheme asks for would point at a port that is closed. Caddy sends a websocket at a brain's root to Bolt once the brain has said that the caller may read it. On a private brain, the database's browser page connects only from a browser signed in to that brain, and a client with no session is refused. On the box: `docker exec -it brain-<slug>-tapestry cypher-shell -u neo4j`, which takes the password from the container's environment or asks for it. |

After a reboot nothing needs doing: brains restart on their own, and the launcher checks them as it starts. Reload the launcher only as above: sending the signal through `docker kill` marks a container as manually stopped, which is why the launcher also uses `restart: always`.

## What can go wrong

- **One brain can fill the disk for all of them.** The floor is only checked before a create. The sync buttons in a brain's
  settings can pull a great deal in (the `userProfiles` preset is millions of profiles), so leave them off for now. A
  private brain's relay turns a stranger away.
- **Destroy loses what a brain's owner did not keep.** The volumes stay for 7 days. After that they are gone, and Neo4j
  holds things that are not nostr events, so relays cannot rebuild it. A brain's Goals page can export its own content.
- **With the launcher down, brains can stop answering.** Caddy asks it before loading a brain's certificate, so after Caddy
  restarts, a brain gets a TLS error until the launcher is back. The brains themselves keep running.
- **There are no backups** unless the droplet's snapshots are on. There is no monitoring: the page is the dashboard.
- **The optional search service cannot index a private brain.** On a brain the launcher makes it is off by default (`social` profile) and connects to `ws://tapestry:80/relay` from another container, so it cannot reach a private brain's relay until it has its own way in.
- **A failed night sends no email.** The roll stops at the brain that did not come back, which the page shows as `failed`,
  and leaves the brains after it on their old build. A Caddyfile that Caddy refuses stops the night before anything
  changes. `journalctl -u brains-roll` has the night's output. Fix the cause,
  then roll again by hand.

## Tests

| What | Where | Run |
|---|---|---|
| Launcher units | `deploy/launcher/test/*.test.js` | `npm test`, as part of the repo's gate, or `node --test "deploy/launcher/test/*.test.js"` |
| Against real Docker, on a dev machine | `deploy/launcher/test/integration.sh` | `docker build -t tapestry-brains:local .` first |
| Isolation, on the droplet with two brains up | `deploy/launcher/test/isolation.sh` | as root |
| What the launcher refuses, on the droplet | `deploy/launcher/test/security.sh tapestry.ninja` | as root |
| Whether a brain's doors are closed from outside | `deploy/launcher/test/read-access.js` | From a checkout after `npm ci` in `deploy/launcher` (the launcher image does not include this script): `node deploy/launcher/test/read-access.js https://<slug>.tapestry.ninja` (add `--expect public` for a public brain; `--owner` with `BRAIN_SESSION_COOKIE` checks strangers first and then the owner). A PASS is about strangers on the network; whoever runs the host is outside what it checks. |

Also on the droplet: roll with three brains; roll with one broken on purpose (a wrong `NEO4J_PASSWORD` in its `.env`), which
should stop there, mark it `failed` and leave the rest alone; reboot, after which every brain should answer within five
minutes; and `curl -I https://www.tapestry.ninja/`, which should answer 301 with a valid certificate. All passed on
2026-11-04: the reboot took 100 seconds, and a roll across three brains about a minute each.

For the nightly roll (brains-launcher ADR 0001, amendment 3), once the first hand run has installed the timer:
`systemctl list-timers brains-roll.timer` should show the next 04:00 New York time, and `systemctl start brains-roll` with
nothing new published should print `not restarted` for every brain and leave their uptimes as they were.

## Memory

Each Tapestry container has a 4 GB limit and Redis has 128 MB. The launcher fixes Neo4j's heap and page cache (512 and 256 MB), so the limit doesn't change what Neo4j is given: it is room above that. It was 2 GB until 2026-12-30; a brain in a long run of writes had been killed at that. Inside the limit, Neo4j's own overhead (threads, metaspace, the GDS and APOC plugins) comes on top of its heap and page cache, and the other processes need about 550 MB.

| Where | Heap / cache | Load | Container | Result |
|---|---|---|---|---|
| Dev machine, arm64, 2026-11-04 | 768 / 512 MB | Firmware install | about 1.9 GiB, at the limit | Neo4j killed for memory |
| Dev machine, arm64, 2026-11-04 | 512 / 256 MB | Firmware, 2,400 events of 2 KB, repeated reads | 1.63 GiB, stable | Nothing killed |
| Droplet, amd64, 4 vCPU, 2026-11-04 | 512 / 256 MB | Firmware install | 1.65 GiB, stable | Nothing killed. The install took 487 s |
| Droplet, amd64, 4 vCPU, 2026-11-04 | 1536 / 512 MB, 3 GiB limit | Firmware install | 2.7 GiB | Nothing killed. The install took 486 s, so memory is not what limits it |
| Droplet, amd64, 4 vCPU, 2026-11-04 | 512 / 256 MB | Two brains, firmware done, idle | 1.44 and 1.58 GiB | Nothing killed. 3.7 GiB used on the box |
| Droplet, amd64, 8 vCPU, 2026-12-29 | 512 / 256 MB, 2 GiB limit | Firmware v2 done, a long run of write batches | at the limit | Neo4j killed for memory (`oom_kill 1`) |
| Droplet, amd64, 8 vCPU, 2026-12-30 | 512 / 256 MB, 4 GiB limit | The same kind of run, over several hours | 2.2 GiB at its peak | Nothing killed |
| Droplet, amd64, 8 vCPU, 2026-12-30 | 512 / 256 MB | Seven brains, firmware done, six of them idle | 1.5 to 1.7 GiB for each idle one | Nothing killed. 12.9 GiB used on the box |

Timed on the droplet: a create took 402 to 487 seconds, a restore 69, a roll about a minute.

**A first launch takes 8 to 10 minutes on this droplet**, and the launcher waits up to 15 (`readyTimeoutSeconds`). The firmware install is real work on a cold Neo4j, which uses a full core throughout: 438 events and over 3,000 nodes, with no waits in it. It took under 2 minutes on the dev machine. Only a new brain, or Start fresh, pays this. Each brain signs with its own key, so a shared pre-built starting point would be separate work.

Three brains at 1.65 GiB, plus Redis, Caddy and the launcher, come to about 5.5 GB, which leaves room on an 8 GB box, so `maxBrainsTotal` starts at 3. Measure again on the droplet with `docker stats`, with fewer CPUs than the dev machine had, and write the result in the table. A killed process shows up in `oom_kill` in `/sys/fs/cgroup/memory.events` inside the container.

That count is for brains at rest. The limit is a ceiling, so three brains that all write hard at once could ask for more than an 8 GB box has, and then the kernel chooses what to kill. Where that must not happen, set `maxBrainsTotal` so the limits fit: the box's memory, less about 1 GB for the edge and the system, divided by 4 GB. On a 32 GB box that is 7.
