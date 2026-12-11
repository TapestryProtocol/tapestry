#!/bin/bash
# The throwaway Neo4j container the measurement runs on (ADR graph-operations-first-slice/0091 Decision 6, steps 1
# and 6): the plain neo4j:5.26 image, 2 GB, heap 768 MB, page cache 384 MB, auth off, bolt published on 127.0.0.1
# only. The Tapestry image is never built for this.
#
#   bash scripts/measure/list-misfits/container.sh start   start it and wait for bolt
#   bash scripts/measure/list-misfits/container.sh stop    remove it, only if start made it (its label says so)
#
# MEASURE_PORT picks the bolt port (default 17978); MEASURE_CONTAINER the name (default list-misfits-measure).
set -euo pipefail

NAME="${MEASURE_CONTAINER:-list-misfits-measure}"
PORT="${MEASURE_PORT:-17978}"
LABEL_KEY="tapestry.measure"
LABEL_VALUE="list-misfits"

case "${1:-}" in
  start)
    docker run -d --name "$NAME" --memory 2g \
      --label "${LABEL_KEY}=${LABEL_VALUE}" \
      -p "127.0.0.1:${PORT}:7687" \
      -e NEO4J_AUTH=none \
      -e NEO4J_server_memory_heap_initial__size=768m \
      -e NEO4J_server_memory_heap_max__size=768m \
      -e NEO4J_server_memory_pagecache_size=384m \
      neo4j:5.26 >/dev/null
    for _ in $(seq 1 90); do
      # Neo4j logs "Started." once bolt is listening. Waiting on the log needs no shell into the database, so no
      # credentials are handed to anything, auth being off here.
      if docker logs "$NAME" 2>&1 | grep -q 'Started\.'; then
        echo "$NAME is up on 127.0.0.1:${PORT}"
        exit 0
      fi
      sleep 2
    done
    echo "$NAME did not answer on bolt in three minutes" >&2
    exit 1
    ;;
  stop)
    # Only a container start made: one with start's label. A name alone could be anyone's container.
    # docker container inspect looks at containers only, never an image, network or volume of that name.
    if ! found="$(docker container inspect -f "{{ index .Config.Labels \"${LABEL_KEY}\" }}" "$NAME" 2>&1)"; then
      if printf '%s' "$found" | grep -qi 'no such container'; then
        echo "no container named $NAME; nothing removed"
        exit 0
      fi
      # Anything else, docker unreachable among them, says nothing about whether the container is there.
      echo "couldn't ask docker about $NAME, so nothing removed: $found" >&2
      exit 1
    fi
    if [ "$found" != "$LABEL_VALUE" ]; then
      echo "$NAME has no ${LABEL_KEY}=${LABEL_VALUE} label, so start didn't make it; not removed" >&2
      exit 1
    fi
    docker rm -f "$NAME" >/dev/null
    echo "$NAME removed"
    ;;
  *)
    echo "usage: $0 start|stop" >&2
    exit 2
    ;;
esac
