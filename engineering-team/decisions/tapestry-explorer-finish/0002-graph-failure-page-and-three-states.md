# ADR 0002: Whole-page graph failure screen (`P15`), detail sanitization, and `B34` three-state completions

**Status:** Accepted
**Date:** 2026-12-13
**Story:** `engineering-team/stories/tapestry-explorer-finish/3-the-page-that-cannot-read-the-graph-and-every-parts-three-states.md`

## Context

Most individual Explorer parts already handle reading, failure (`X43`/`X35`/`X36`/`X42`/`X44`–`X47`), and empty states (`L16`, `L17`, `P14`). However, four systematic gaps remained across the Explorer:

1. No whole-page graph failure screen (`P15`: `X30`–`X34`, `AN10`) existed for Neo4j outages (`502`/`503`/network failure) or timeouts (`408`/`504`) when opening a page, nor any sanitized `"Show details"` toggle stripping hosts, filesystem paths, and cryptographic keys.
2. `readAll.js` discarded network error messages (`catch` returned `{ status: 0, body: null }`) and did not distinguish graph outages/timeouts from generic `500` part failures.
3. Whole-page loading captions (`X85[3]`) on `ConceptPage.jsx` and `WordPage.jsx` rendered `<p role="status">` instead of `<h1 className="body-small">` inside a `role="status"` region, and `RelationshipPage.jsx` had no `role="status"` `<h1>` wrapper while reading.
4. `StoredJsonTab.jsx` did not render `X48` in `"Compared"` when any stored-place read had failed.

## Decision

### Decision 1: Pure failure classification & redaction module (`src/lib/explorerFailure.js`)

New zero-require CommonJS module aliased as `@tapestry/explorerFailure` in `ui/vite.config.js`:
- `classifyFailure(status, body, networkError)` classifies `'timeout'` (`408`, `504`, timeout code/message), `'graph-unreachable'` (`502`, `503`, Neo4j/backend connection code/message), and `'part-failed'` (all other errors including generic client network failures without Neo4j unavailability signals, preserving existing `X43` behavior).
- `isGraphFailure(failure)` returns `true` for `'graph-unreachable'` and `'timeout'`.
- `sanitizeFailureDetail(status, body, networkError)` replaces URLs (`bolt://`, `neo4j://`, `https://`, etc.), IPv4/host:port strings, Unix/Windows file paths, Nostr bech32 identifiers, UUIDs (`tapestryKey`), and >=32-hex keys with `[redacted]` before exposing any diagnostic line.

### Decision 2: Transport metadata in `readAll.js`

- `readAnswer` returns `{ status, body, error }`, preserving caught `Error.message` instead of discarding it.
- `useReadAll` and `useReadOne` compute and expose `failure: failureOf(status, body, error)` alongside `{ state, rows, data, value, retry }`.

### Decision 3: `GraphFailurePanel.jsx` (`P15`) and `FailurePanel.jsx` extensions

- New component `GraphFailurePanel.jsx` renders `<section role="alert" className="explorer-failure explorer-graph-failure">` with `<h1>` `X30`, `X31` + `X32` (or `X34` on timeout), secondary `"Try again"` (`WORDS.X33`), and `"Show details"` (`SHOW_DETAILS`, `aria-label={WORDS.AN10}`, `aria-expanded`) toggling the sanitized diagnostic text.
- `FailurePanel.jsx` accepts optional `timeout` (showing `WORDS.X34`) and sanitized `detail` (adding `"Show details"`) without changing any existing caller.

### Decision 4: Whole-page failure routing on page open & `B34` completions

- `ConceptPage.jsx`, `WordPage.jsx`, and `RelationshipPage.jsx` render `<GraphFailurePanel>` when page open fails with `isGraphFailure(failure)` and keep `<h1>` inside `<div role="status" className="explorer-status">` while reading.
- `ConceptsPage.jsx` + `ConceptsTable.jsx`, `NodesPage.jsx` + `NodesTable.jsx`, `PicturePage.jsx` + `GraphPicture.jsx`, and `GraphContext.jsx` propagate initial open graph failures (`isGraphFailure`) so top bar and context row stay while `<GraphFailurePanel>` replaces `GraphHead`, `GraphTabs`, and page body; ordinary part `500`s and post-load pagination failures (`X35`) retain their existing isolated behavior.
- `StoredJsonTab.jsx` displays `WORDS.X48` inside `"Compared"` as plain `body-small` text whenever all place reads have settled and any place failed.
- `src/lib/explorerWords.js` adds `X30`, `X31`, `X32`, `X34`, `X48`, and `AN10` verbatim from the design words file.

## Consequences

- Every Explorer page handles Neo4j unreachability and query timeouts uniformly (`P15`) without ever leaking internal hosts, filesystem paths, or keys in `"Show details"`.
- Whole-page loading announcements expose the page heading (`<h1>` in `role="status"`), and `"Stored JSON"` cleanly explains skipped comparisons (`X48`).
- Existing isolated `500` part failure behavior (`X43`, `X45`, `X35`, `X36`, `X46`, `X47`) remains fully intact.
- **Firmware reinstall required?** No.
