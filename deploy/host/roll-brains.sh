#!/usr/bin/env bash
# Moves the brains on this box onto the newest published images (brains-launcher ADR 0001, amendment 3). It updates the
# checkout to the branch it is given, installs this timer's units from it, rebuilds the edge stack (Caddy and the
# launcher), then rolls the brains one at a time and prunes the images they left behind. brains-roll.timer runs it every
# night on staging. The publish workflow runs it, from the commit it fetched, when someone starts the workflow by hand.
# A brain whose image and settings are unchanged isn't restarted, so a night with nothing new restarts nothing.
# See "Update every brain" in deploy/RUNBOOK.md.
set -euo pipefail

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
  git checkout "$ref"
  git pull --ff-only origin "$ref"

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
  # Restart Caddy only if the checkout's Caddyfile differs from the mounted copy in the running container.
  local live_caddyfile repo_caddyfile
  live_caddyfile="$(docker exec edge-caddy cat /etc/caddy/Caddyfile)"
  repo_caddyfile="$(cat deploy/edge/Caddyfile)"
  if [ "$live_caddyfile" != "$repo_caddyfile" ]; then
    if ! docker exec -i edge-caddy caddy validate --config - --adapter caddyfile < deploy/edge/Caddyfile; then
      echo "ERROR: deploy/edge/Caddyfile failed validation; leaving running edge unchanged" >&2
      return 1
    fi
    docker compose -f deploy/edge/docker-compose.yml restart caddy
  fi
  # Each roll leaves the old image behind, and a full disk stops every brain.
  docker image prune -f
}

# The pull above can replace this file while it runs. Bash has read all of main before it starts, and exit on the same
# line keeps it from reading anything after.
main "$@"; exit
