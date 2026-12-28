#!/usr/bin/env bash
# Empty the graph of the tapestry-setup stand-up, and no other, to try the first install again from nothing. It keeps the
# assistant key. The cache of nodes' JSON goes too: it is kept by key, and the numbers restart.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env.setup ] || { echo "Start it first: scripts/setup-start.sh npub1…" >&2; exit 1; }
docker compose -f docker-compose.setup.yml --env-file .env.setup down
docker volume rm tapestry-setup-neo4j >/dev/null 2>&1 || ! docker volume inspect tapestry-setup-neo4j >/dev/null 2>&1
docker run --rm --entrypoint rm -v tapestry-setup-data:/data tapestry-setup-app -rf /data/tapestry-lmdb
exec scripts/setup-start.sh
