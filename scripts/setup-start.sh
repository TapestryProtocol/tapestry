#!/usr/bin/env bash
# Start the tapestry-setup stand-up, to try the first install (docs/first-install/README.md). It needs Docker alone.
#   scripts/setup-start.sh npub1…    the first time: whose sign-in may install. A public key, never a secret one
#   scripts/setup-start.sh           after that, also to take new code after a git pull
set -euo pipefail
cd "$(dirname "$0")/.."
env=.env.setup
image=tapestry-setup-app
owner="${1:-}"
case "$owner" in
  nsec*) echo "That is a secret key. Give your public key, which begins with npub1." >&2; exit 1 ;;
  ''|npub1*) ;;
  *) [[ "$owner" =~ ^[0-9a-f]{64}$ ]] || { echo "Give your public key: npub1…, or its 64 hex digits." >&2; exit 1; } ;;
esac
[ -n "$owner" ] || [ -f "$env" ] || { echo "The first time, say who the owner is: scripts/setup-start.sh npub1…" >&2; exit 1; }

# strfry's compiler takes up to about 2 GB a job, and other containers may be running: one job for each 4 GB Docker has.
read -r cpus memory <<< "$(docker info --format '{{.NCPU}} {{.MemTotal}}')"
jobs=$((memory / 4000000000))
[ "$jobs" -le "$cpus" ] || jobs="$cpus"
[ "$jobs" -ge 1 ] || jobs=1
jobs="${BUILD_JOBS:-$jobs}"
echo "Building, $jobs compile job(s) at once (BUILD_JOBS=n sets another number)."
echo "The first time can take half an hour or more, mostly on strfry's compile. Later ones are quick."
docker build --build-arg BUILD_JOBS="$jobs" -t "$image" . || { echo "The build stopped. If a download failed, run the same command again: it goes on from the last finished step." >&2; exit 1; }

if [ -n "$owner" ]; then
  if [[ "$owner" == npub1* ]]; then
    owner="$(docker run --rm --entrypoint node -w /usr/local/lib/node_modules/brainstorm "$image" -e \
      'try { const d = require("nostr-tools").nip19.decode(process.argv[1]); if (d.type === "npub") console.log(d.data); } catch {}' "$owner")"
    [ -n "$owner" ] || { echo "That npub can't be read. Copy it again." >&2; exit 1; }
  fi
  # Neo4j keeps the password it first started with, so one written before stays.
  password="$(sed -n 's/^NEO4J_PASSWORD=//p' "$env" 2>/dev/null || true)"
  [ -n "$password" ] || password="$(LC_ALL=C od -An -N16 -tx1 /dev/urandom | tr -d ' \n')"
  rest="$(grep -vE '^(OWNER_PUBKEY|NEO4J_PASSWORD)=' "$env" 2>/dev/null || true)"
  (umask 077; printf 'OWNER_PUBKEY=%s\nNEO4J_PASSWORD=%s\n%s\n' "$owner" "$password" "$rest" > "$env")
fi

docker compose -f docker-compose.setup.yml --env-file "$env" up -d
echo "Waiting for the database, about a minute."
for _ in $(seq 100); do
  graph="$(docker exec tapestry-setup curl -s http://127.0.0.1:7778/api/tapestry/lifecycle/setup-status 2>/dev/null | sed -n 's/.*"graph":"\([a-z]*\)".*/\1/p' || true)"
  case "$graph" in
    blank) echo "Ready, with an empty graph: http://127.0.0.1:17779/explorer"; exit 0 ;;
    ready) echo "Ready, with what was installed before: http://127.0.0.1:17779/explorer"; echo "To install from nothing: scripts/setup-start-over.sh"; exit 0 ;;
    other) echo "The graph holds something and no firmware v2. Empty it: scripts/setup-start-over.sh" >&2; exit 1 ;;
  esac
  sleep 3
done
echo "It hasn't started after five minutes. Its log: docker logs tapestry-setup" >&2
exit 1
