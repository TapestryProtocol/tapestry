#!/usr/bin/env bash
# Moves the brains on this box onto the newest published images (brains-launcher ADR 0001, amendment 3). It asks Caddy
# about the fetched Caddyfile, and a refused one stops it before anything changes. It then updates the checkout to the
# branch it is given, installs this timer's units from it, rebuilds the edge stack (Caddy and the launcher), rolls the
# brains one at a time, reloads Caddy with the checkout's file, and prunes the images the brains left behind.
# brains-roll.timer runs it every night on staging. The publish workflow runs it, from the commit it fetched, when
# someone starts the workflow by hand.
# A brain whose image and settings are unchanged isn't restarted, so a night with nothing new restarts nothing.
# See "Update every brain" in deploy/RUNBOOK.md.
set -euo pipefail

# The running Caddy's check of a Caddyfile given on standard input. The file must pass `caddy validate`, and it must hold
# at least one site: a file with none is valid, and loading it would take every brain off the air. A site's addresses
# are a list ("listen":[...]) in what Caddy makes of the file; the admin endpoint's own "listen" is a single address.
edge_file_ok() {
  local file adapted
  file="$(cat)"
  docker exec -i edge-caddy caddy validate --config - --adapter caddyfile <<<"$file" || return 1
  adapted="$(docker exec -i edge-caddy caddy adapt --config - --adapter caddyfile <<<"$file")" || return 1
  if [[ "$adapted" != *'"listen":['* ]]; then
    echo "The Caddyfile holds no site that listens anywhere" >&2
    return 1
  fi
}

main() {
  if [ $# -ne 1 ] || [ -z "$1" ]; then
    echo "usage: roll-brains.sh <branch>" >&2
    return 2
  fi
  local ref="$1"

  # One roll at a time: a hand roll that comes while the night's is running waits for it, for up to 50 minutes.
  exec 9>"${BRAINS_ROLL_LOCK:-/run/brains-roll.lock}"
  flock -w 3000 9

  cd "${TAPESTRY_DIR:-/opt/tapestry}"
  git fetch origin "$ref"
  # The commit this fetch brought. The file that is checked below and the checkout's move further down both use it, so
  # a push that lands in between can't put an unchecked file on disk.
  local fetched
  fetched="$(git rev-parse FETCH_HEAD)"

  # The running Caddy looks at the fetched Caddyfile before the checkout moves, because a refused file on disk would be
  # the one Caddy starts with after a reboot. When the edge isn't running there is nothing to ask and nothing to break,
  # so the update goes on: compose starts Caddy below, and the reload after the roll fails the run if it isn't serving.
  local running
  running="$(docker ps --filter status=running --format '{{.Names}}')"
  if grep -qx edge-caddy <<<"$running"; then
    if ! git show "$fetched:deploy/edge/Caddyfile" | edge_file_ok; then
      echo "ERROR: the fetched deploy/edge/Caddyfile did not pass Caddy's check; nothing on this host was changed" >&2
      return 1
    fi
  else
    echo "The edge is not running, so its file is checked after the update has started it" >&2
  fi

  git checkout "$ref"
  git merge --ff-only "$fetched"

  install -m 0644 deploy/host/brains-roll.service deploy/host/brains-roll.timer /etc/systemd/system/
  systemctl daemon-reload
  systemctl enable --now brains-roll.timer

  docker compose -f deploy/edge/docker-compose.yml up -d --build
  # A rebuilt launcher takes a moment to answer, and the roll fails if it comes too soon.
  local i
  for i in $(seq 1 30); do
    docker exec edge-launcher node cli.js list >/dev/null 2>&1 && break
    sleep 2
  done
  docker exec edge-launcher node cli.js roll dogfood

  # One Caddy serves every brain, so it is never restarted here. A reload that fails keeps the running configuration,
  # and one with the same file changes nothing, so this runs on every update. The file goes in on standard input because
  # the container's own copy, a single-file mount, stays the old one until the container is next created or restarted,
  # when it picks up the checkout's file.
  # Either failure leaves on disk a file the edge should not start with (one Caddy refuses or can't load, or one with no
  # site), which is why both lines say to mend it.
  if ! edge_file_ok < deploy/edge/Caddyfile; then
    echo "ERROR: deploy/edge/Caddyfile did not pass Caddy's check and was not given to the running Caddy. It is the file Caddy reads the next time it starts, so mend it before then" >&2
    return 1
  fi
  if ! docker exec -i edge-caddy caddy reload --config - --adapter caddyfile < deploy/edge/Caddyfile; then
    echo "ERROR: Caddy did not load deploy/edge/Caddyfile. A Caddy that was serving keeps its previous configuration, but this is the file it reads the next time it starts, so mend it before then" >&2
    return 1
  fi
  # Caddy's admin endpoint, inside the container, lists the sites it is serving.
  local serving=""
  for i in $(seq 1 10); do
    serving="$(docker exec edge-caddy wget -q -T 2 -O - http://127.0.0.1:2019/config/apps/http/servers || true)"
    [[ "$serving" == *'"listen":['* ]] && break
    sleep 1
  done
  if [[ "$serving" != *'"listen":['* ]]; then
    echo "ERROR: the edge does not answer after the reload; see docker logs edge-caddy" >&2
    return 1
  fi

  # Each roll leaves the old image behind, and a full disk stops every brain.
  docker image prune -f
}

# The merge above can replace this file while it runs. Bash has read all of main before it starts, and exit on the same
# line keeps it from reading anything after.
main "$@"; exit
