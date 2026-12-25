#!/bin/bash
# Installs firmware on a fresh instance once Neo4j and the control panel answer, so nobody has to press the button.
# Runs only when TAPESTRY_FIRMWARE_ON_BOOT=true (docker/entrypoint.sh). It calls the app directly on loopback, with no
# forwarding header, which is how the app knows the call is the local operator (ADR security-auth-exposure/0001).
#
# The marker records the firmware version this script finished installing. List headers alone do not show that: they are
# written first, so they are there even if an install stopped partway. GET /api/ready reads the marker too. Safe to run on
# every start: the current version, already finished, means nothing happens.
#
# Once firmware is installed, every start then runs lifecycle migrate --migration tapestry-keys, which
# installed-firmware-list requires and which is already applied on all but the oldest instances, and then
# --migration installed-firmware-list, which writes the installed-firmware list for firmware installed before there was
# one, and is already applied otherwise. Each waits up to 600 s for its job. While tapestry-keys' job still holds the
# lock, the list's migration is refused busy and asked again. A failed migration is logged and the start goes on (story
# graph-operations-first-slice #110, ADR 0110 Decision 12).
#
# An install's or a migration's answer counts as success only when it starts {"success":true: the install route's 500
# list-not-written holds the install's own answer, success and all, further in.
#
# The install keeps the owner's firmware edits (story firmware-safety-switch #1, ADR firmware-safety-switch/0001
# Decision 3). It asks the route for keepFirmwareEdits: when the graph holds firmware edits, the route skips the older
# install and runs lifecycle seed-firmware alone, which keeps them, and answers success with "skipped":"firmware-edits".
# The marker is written as for any success, so GET /api/ready answers, and one line says the edits were kept. With no
# edits the route installs as it did.
#
# An install can finish with steps that failed or whose commit can't be confirmed: its answer starts {"success":true and
# holds "incomplete" with the counts. That is not a finished install, so no marker is written and the install runs again,
# which is safe: each run goes through every step. After FIRMWARE_ON_BOOT_INCOMPLETE_TRIES such installs (3) it stops, and
# the next start tries again.

API="http://127.0.0.1:${CONTROL_PANEL_PORT:-7778}"
MARKER="${FIRMWARE_ON_BOOT_MARKER:-/var/lib/brainstorm/firmware-on-boot.installed}"
WAIT_SECONDS="${FIRMWARE_ON_BOOT_WAIT_SECONDS:-5}"
TRIES="${FIRMWARE_ON_BOOT_TRIES:-120}"
INCOMPLETE_TRIES="${FIRMWARE_ON_BOOT_INCOMPLETE_TRIES:-3}"
INCOMPLETE=0
MIGRATE_TRIES="${FIRMWARE_ON_BOOT_MIGRATE_TRIES:-120}"

# POSTs one migration, waiting up to 600 s for its job; prints the answer, or nothing.
migrate() {
  curl -s --max-time 660 -X POST -H 'Content-Type: application/json' -d "{\"migration\":\"$1\",\"wait\":600}" "$API/api/tapestry/lifecycle/migrate" || true
}

# Logs how a migration went.
log_migration() {
  local state
  case "$2" in
    '{"success":true'*)
      state="$(printf '%s' "$2" | sed -n 's/.*"state":"\([^"]*\)".*/\1/p')"
      echo "[firmware-on-boot] $1 migration: ${state:-done}"
      ;;
    *)
      echo "[firmware-on-boot] the $1 migration failed; the start goes on. Run tapestry lifecycle migrate --migration $1. Answer: ${2:-none}"
      ;;
  esac
}

# Runs tapestry-keys, then installed-firmware-list, asking again while the lock is busy; never fails the script.
run_list_migration() {
  local result try
  log_migration tapestry-keys "$(migrate tapestry-keys)"
  for ((try = 1; try <= MIGRATE_TRIES; try++)); do
    result="$(migrate installed-firmware-list)"
    case "$result" in
      '{"success":false'*'"code":"busy"'*) [ "$try" -lt "$MIGRATE_TRIES" ] && { sleep "$WAIT_SECONDS"; continue; } ;;
    esac
    break
  done
  log_migration installed-firmware-list "$result"
  return 0
}

for ((try = 1; try <= TRIES; try++)); do
  STATUS="$(curl -s --max-time 30 "$API/api/firmware/install-status" || true)"
  case "$STATUS" in
    *'"success":true'*)
      VERSION="$(printf '%s' "$STATUS" | sed -n 's/.*"activeVersion":"\([^"]*\)".*/\1/p')"
      case "$STATUS" in
        *'"installed":true'*)
          if [ -s "$MARKER" ] && [ "$(cat "$MARKER")" = "$VERSION" ]; then
            echo "[firmware-on-boot] firmware $VERSION is installed"
            run_list_migration
            exit 0
          fi
          ;;
      esac
      echo "[firmware-on-boot] installing firmware $VERSION (try $try)"
      RESULT="$(curl -s --max-time 900 -X POST -H 'Content-Type: application/json' -d '{"keepFirmwareEdits":true}' "$API/api/firmware/install" || true)"
      case "$RESULT" in
        '{"success":true'*'"incomplete":{"failed":'*)
          INCOMPLETE=$((INCOMPLETE + 1))
          COUNTS="$(printf '%s' "$RESULT" | sed -n 's/.*"incomplete":{"failed":\([0-9]*\),"unconfirmed":\([0-9]*\)}.*/\1 failed, \2 not confirmed/p')"
          echo "[firmware-on-boot] the install finished with steps that failed or can't be confirmed (${COUNTS:-count unknown}); the app's log names them. Installing again is safe"
          if [ "$INCOMPLETE" -ge "$INCOMPLETE_TRIES" ]; then
            echo "[firmware-on-boot] stopped after $INCOMPLETE such installs: firmware $VERSION is not recorded as installed. The next start tries again, or run the install from Settings, Firmware"
            exit 1
          fi
          ;;
        '{"success":true'*)
          printf '%s' "$VERSION" > "$MARKER"
          case "$RESULT" in
            *'"skipped":"firmware-edits"'*) echo "[firmware-on-boot] kept the owner's firmware edits: ran lifecycle seed-firmware alone, not the older install" ;;
          esac
          ;;
        *) echo "[firmware-on-boot] the install did not finish, trying again" ;;
      esac
      ;;
  esac
  sleep "$WAIT_SECONDS"
done

echo "[firmware-on-boot] gave up after $TRIES tries"
exit 1
