#!/usr/bin/env bash
# Empty the graph of the tapestry-setup stand-up, and no other, to try the first install again from nothing. It keeps the
# assistant key and the installed packages. The cache of nodes' JSON goes too: it is kept by key, and the numbers restart.
set -euo pipefail
cd "$(dirname "$0")/.."
dc() { docker compose -f docker-compose.setup.yml --env-file .env.setup "$@"; }
docker exec tapestry-setup rm -rf /var/lib/brainstorm/tapestry-lmdb
dc down
docker volume rm tapestry-setup-neo4j
dc up -d
