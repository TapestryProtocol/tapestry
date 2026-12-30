# Story 9: Four quiet faults on a brain's pages

Status: Built, waiting for the owners' approval.
Epic: `brain-home`
Date: 2026-12-30

## Background

Four quiet faults affected how Home, Connect, Settings, and Advanced behave on a brain without changing any stylesheet, wording, or server response.

When a browser blocks site storage, `PovContext` threw on reading and writing `localStorage`, and `TrustContext` read the bare global without checking `window.localStorage`, causing Home and Settings to fail during render or effects. When a visitor opened a brain with no stored preference and the server returned the default, `AdvancedToolsContext` wrote `tapestry_show_advanced_<key> = "false"` even though nothing changed. Pressing "Look again" repeatedly on Home sent a new read for every press while a slow read was still open. While Home showed that the graph database was starting, leaving Home during an in-flight poll left the 10 second limit timer running and the request open, a response that ignored abort could hang past the limit, and a timeout with blocked storage and unknown firmware dropped back to search.

## User-facing description

As a person using a brain's own pages, I want Home, Connect, Settings, and Advanced to stay usable when browser storage is blocked, avoid unnecessary storage writes, ignore repeated presses of "Look again" while a read is already out, and end or clean up a starting poll cleanly, so the pages behave reliably under slow networks and strict browsers.

## Acceptance criteria

- AC1 (Blocked storage): When reading `window.localStorage` throws, or when `getItem`, `setItem`, `removeItem`, and `clear` throw, each of Home, Connect, Settings, and Advanced renders what it renders with empty storage and throws nothing while rendering or in effects. Choices made on the page hold while the page stays open.
- AC2 (No write on an unchanged visit): For signed-out visitors, guests, customers, admins, and owners, visiting with empty storage and a server answer equal to the default writes zero times to `tapestry_show_advanced_<key>`. Reading a missing value returns the default and writes nothing. Changing the Advanced tools switch writes once, and server sync writes only when the server's value differs from what the browser holds.
- AC3 (One read per "Look again" life): On Home, pressing "Look again" five times while a read started by "Look again" is still in flight sends only one request of each kind that one press sends. After all in-flight reads settle, pressing again sends one more of each. The button keeps its exact words, markup, and look.
- AC4 (Starting poll limit and cleanup): While Home shows that the graph database is starting, a poll read that never settles ends at 10 seconds even when `fetch` or `res.json()` ignores `AbortSignal`, moving Home to its failed-read state with "Look again" (including when storage is blocked and firmware is not yet known). Leaving Home clears every pending timer and aborts any in-flight starting poll without placing an abort error into `BrainModeContext`. Unmounting `BrainModeProvider` aborts active setup reads and clears their limit timers.
- AC5 (Nothing visible changes): No stylesheet, page wording, or server response is changed.

## Concepts touched

None. This story reads and writes nothing in the graph.

## Out of scope

- Any stylesheet or wording change.
- `ui/src/pages/explorer/`, `ui/src/components/BrainTopBar.jsx`, and `ui/src/skins/`.
- `src/app.js`, `src/middleware/`, `src/operations/`, `deploy/`, and `docker/`.
- `ui/src/pages/BrainstormSearch.jsx`, whose `localStorage.getItem` calls already sit inside an outer `try/catch` in the WoT pipeline.

## Linked artifacts

- Test plan: `engineering-team/stories/brain-home/9-four-quiet-faults-on-a-brains-pages.test-plan.md`
