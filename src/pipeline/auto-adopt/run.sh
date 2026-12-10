#!/bin/bash
# dlist-watchlist story 5 / ADR dlist-watchlist/0005 Decision 1. The automatic adopt's supervisord wrapper, modelled
# on tagging-edges' real-time wrapper. It holds the single-instance flock on <dir>/daemon.lock (fd 8, inherited by
# Node, whose lockHeld checks it), idles while switch.json's first line lacks "on":true, and runs Node while it has
# it. The conf is sourced only inside each start's subshell, so it is re-read at every start. It never exits by itself
# (only on TERM or INT, or as a second instance), so supervisord never marks it FATAL. flock, sleep and node are found
# through PATH. No secret on any argv. No set -e: the loop must outlive every failure of what it runs. Stays
# bash-3.2-compatible.
DIR="${AUTO_ADOPT_STATE_DIR:-/var/lib/brainstorm/auto-adopt}"
CONF="${BRAINSTORM_CONF:-/etc/brainstorm.conf}"
POLL="${AUTO_ADOPT_POLL_SECONDS:-2}"
ENGINE="$(cd "$(dirname "$0")" && pwd)/index.js"

mkdir -p "$DIR" && chmod 700 "$DIR"
exec 8>>"$DIR/daemon.lock"
flock -n 8 || { echo "[auto-adopt] another instance holds daemon.lock; exiting" >&2; sleep 30; exit 75; }

child=""
napper=""

# TERM or INT: forward TERM to Node (a background job starts with INT ignored), wait for it, exit 0.
stop() {
  trap '' TERM INT
  if [ -n "$napper" ]; then kill "$napper" 2>/dev/null; fi
  if [ -n "$child" ]; then kill -TERM "$child" 2>/dev/null; wait "$child" 2>/dev/null; fi
  exit 0
}
trap stop TERM INT

# Sleeps run in the background and are waited for, so a signal is handled at once, not when the sleep ends. They do
# not inherit fd 8, so a sleep left behind never holds the lock.
nap() {
  sleep "$1" 8>&- &
  napper=$!
  wait "$napper"
  napper=""
}

# The canonical compact form lifecycle auto-adopt writes, matched in bash (no spawn). Anything else reads as off.
switch_on() {
  local line=""
  { IFS= read -r line < "$DIR/switch.json"; } 2>/dev/null
  case "$line" in *'"on":true'*) return 0 ;; esac
  return 1
}

backoff=1
while :; do
  if ! switch_on; then nap "$POLL"; continue; fi
  ( . "$CONF" && exec node --max-old-space-size=256 "$ENGINE" ) &
  child=$!
  wait "$child"
  rc=$?
  child=""
  # The engine exits 0 when it sees the switch off. A clean exit naps one poll before the switch is read again
  # (Amendment 2.1), so a switch this loop reads as on and the engine as off starts node at most once a poll; an off
  # and then an on starts again within a poll or two. Only a failed exit backs off, 1 s doubling to 30 s; a clean one
  # resets the wait.
  if [ "$rc" -eq 0 ]; then backoff=1; nap "$POLL"; continue; fi
  echo "[auto-adopt] the engine exited $rc; backing off ${backoff}s" >&2
  nap "$backoff"
  backoff=$((backoff * 2))
  if [ "$backoff" -gt 30 ]; then backoff=30; fi
done
