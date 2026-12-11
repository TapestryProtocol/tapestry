#!/bin/bash
# The throwaway Neo4j container the measurement runs on (ADR graph-operations-first-slice/0091 Decision 6, steps 1
# and 6): the plain neo4j:5.26 image, 2 GB, heap 768 MB, page cache 384 MB, auth off, bolt published on 127.0.0.1
# only. The Tapestry image is never built for this.
#
#   bash scripts/measure/list-misfits/container.sh start   start it and wait for bolt
#   bash scripts/measure/list-misfits/container.sh stop    remove it
#
# MEASURE_PORT picks the bolt port (default 17978); MEASURE_CONTAINER the name (default list-misfits-measure).
set -euo pipefail

NAME="${MEASURE_CONTAINER:-list-misfits-measure}"
PORT="${MEASURE_PORT:-17978}"

case "${1:-}" in
  start)
    docker run -d --name "$NAME" --memory 2g \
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
    docker rm -f "$NAME" >/dev/null
    echo "$NAME removed"
    ;;
  *)
    echo "usage: $0 start|stop" >&2
    exit 2
    ;;
esac
