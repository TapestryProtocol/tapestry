#!/usr/bin/env bash
# Fill tmp-setup-files, which docker-compose.setup.yml serves until the files are hosted, from a fibercode checkout:
#   scripts/setup-files.sh ../fibercode
# To try newer wefts, run it again and start from an empty graph (docs/first-install/README.md, "Start over").
set -euo pipefail
from="${1:?give the path of a fibercode checkout}"
to="$(cd "$(dirname "$0")/.." && pwd)/tmp-setup-files"
mkdir -p "$to"
cp "$from/warps/firmware-slim.warp" "$to/firmware-slim.warp"
names="meaning json nostr wot neo4j app dogs"
for name in $names; do
  [ -f "$from/wefts/$name.weft" ] || { echo "$from has no wefts/$name.weft: is it older than the split into six wefts (fibercode pull request 5)?" >&2; exit 1; }
done
for name in $names; do cp "$from/wefts/$name.weft" "$to/$name.weft"; done
stem="$(ls "$from"/wefts/stem/stem-*.weft | sort -V | tail -1)"
cp "$stem" "$to/stem.weft"
chmod a+rX "$to" "$to"/*
echo "Filled $to (Stem from $(basename "$stem"))"
for f in "$from"/wefts/*.weft; do [ -f "$to/$(basename "$f")" ] || echo "Not copied: $(basename "$f")"; done
