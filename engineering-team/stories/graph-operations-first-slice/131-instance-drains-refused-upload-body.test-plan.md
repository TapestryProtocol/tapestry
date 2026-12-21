# Test Plan: Story 131 — the instance drains a refused upload body before closing

**Story:** `engineering-team/stories/graph-operations-first-slice/131-instance-drains-refused-upload-body.md`
**ADR:** `engineering-team/decisions/graph-operations-first-slice/0131-instance-drains-refused-upload-body.md`
**Date:** 2026-12-21

## Coverage map

`test/operations/refused-upload-drain.test.js` is an auto-discovered suite under `test/operations/`. It mounts `registerOperationRoutes` on a local Express server over a fixture catalog with no Docker or live stack, and exercises both `clients/cli/src/files.js`'s `sendFile` and raw TCP (`net.connect`) clients.

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| AC1, AC2 | `RD1: 250 consecutive 12 MiB mid-upload refusals deliver 422 JSON every time without exceeding the 8 MiB drain bound` | `test/operations/refused-upload-drain.test.js` | integration |
| AC1 | `RD2: every refusal and early-answer path in http.js drains unread bodies and delivers its JSON answer (gate 401/403, file 415, declared 413 + declaredOnly, JSON POST 415, 400 missing-input, chunked 413, 500 before/during read, catch 500)` | same | integration |
| AC3 | `RD3: a sender that never stops writing is cut off at the byte bound (8 MiB)` | same | integration + unit |
| AC3 | `RD4: a sender that stalls without finishing or closing is cut off at the time bound (2 s) after receiving the refusal` | same | integration |
| AC1, AC2 | `RD5: a non-interleaving sender writing all 4 MiB before reading receives the 422 refusal every time` | same | integration |
| AC1, AC3, AC4 | `RD6: exported bounds match 8 MiB / 2 s, custom byte bound cuts off an oversized non-reading upload, and one shared helper serves all paths` | same | unit + integration |
| AC2, AC4 | `CF11` (updated: requires exit 1 with 422 JSON for 4 MiB mid-upload refusal) and `CF9` (unchanged: upload drop still gives exit 3 closed-while-sending) | `test/operations/cli-files-agent-through-cli.test.js` | integration |
| AC1, AC3 | Existing suites unchanged: `operations`, `lifecycle/upload-backup`, `import/file`, `external-cli`, `input-from-a-file-agent-through-cli`, `all-pages-agent-through-cli`, `named-profiles-agent-through-cli`, `local-trust-agent-through-cli`, `cli-config-lock`, `mcp-server`, `mcp-server-http`, `help-matches-answers`, `catalog-counts`, `llms-txt`, `failure-answers-scan` | `test/` and `test/operations/` | unit + integration |

## Edge cases

- [x] `declaredOnly` 413 (headers declaring 20 GiB with 0 bytes sent) answers immediately without waiting for the 2-second time bound.
- [x] Unread `limitStream` exceeding `maxBytes` when an operation throws before reading its body (`F9` and RD2) is unpiped and destroyed cleanly without emitting an unhandled stream error.
- [x] Unserializable return value (`BigInt`) triggers `catch (err)` before headers are sent and still drains an unread body before closing.
- [x] Late `ECONNRESET` on `req` after the client reads the refusal and closes does not crash the server process.

## Test infrastructure

- Test framework: `node <suite>`, auto-discovered under `test/operations/`.
- Stack-free: ephemeral loopback ports only, cleaned up in `finally`.

## How to run

```
node test/operations/refused-upload-drain.test.js
node test/operations/cli-files-agent-through-cli.test.js
```

## Verification

Before the `src/operations/http.js` change, `RD1` fails because baseline closes the socket with unread bytes and loses refusals to `EPIPE`/`ECONNRESET`; `RD2`, `RD3`, `RD4`, `RD5`, and `RD6` fail on baseline as well. `RD1` and `RD5` are the deterministic regression tests for the early-close reset bug (`CF11` alone can pass on loopback even without the server fix).
