#!/usr/bin/env bash
# Fill .setup-files, which docker-compose.setup.yml serves in place of a real host, from a fibercode checkout:
#   scripts/setup-files.sh ../fibercode
# To try newer wefts, run it again and start from an empty graph (docs/first-install/README.md, "Start over").
set -euo pipefail
from="${1:?give the path of a fibercode checkout}"
to="$(cd "$(dirname "$0")/.." && pwd)/.setup-files"
mkdir -p "$to"
cp "$from/warps/firmware-slim.warp" "$to/firmware-slim.warp"
for name in meaning nostr app dogs; do cp "$from/wefts/$name.weft" "$to/$name.weft"; done
stem="$(ls "$from"/wefts/stem/stem-*.weft | sort -V | tail -1)"
cp "$stem" "$to/stem.weft"
chmod a+rX "$to" "$to"/*
echo "Filled $to (Stem from $(basename "$stem"))"
