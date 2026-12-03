# An ADR specified a server answer that the page's existing client cannot read, while promising the page would show it

**Id:** 2026-12-03-adr-answer-client-cannot-read
**Type:** meta
**Opened:** 2026-12-03 (publish-switch book close, retro; publish-switch #2 review round 1, harness friction 2)
**Status:** OPEN
**Done:** —

**What was seen.** ADR `publish-switch/0002` § 3 had the streaming sync answer a skipped `up` sync with a `409` JSON body before any SSE header, and § 5 promised that the Relays page "shows the `error` as it is". The page starts every sync with `EventSource`, which cannot read a non-200 body: it fires `error` with `readyState === CLOSED` and no data. The owner pressed Start and saw nothing. The Implementer noticed and disclosed it rather than stopping (workflow 4 step 8 says stop and escalate); the review blocked it, and Amendment 1 replaced the `409` with one `skipped` event on a `200` stream.

**The knowledge already existed.** OPEN.md row `2026-10-10-presets-review-polish` (item 2, filed two months earlier against the same file) records that "the stream's 409 can't be read by `EventSource`". The Architect's Context section read the server handlers and never the page that consumes them, so it never met that row.

**Fix shape.** One question in the Architect's checklist (`engineering-team/roles/architect.md` or `workflows/2-architecture.md`): for each answer the ADR adds or changes, name the client that reads it and confirm it can (`EventSource` and non-200, `fetch` and opaque redirects, a CLI that reads only the exit code, and so on). Optionally a line in the ADR template's Context. It is a harness-definition path, so the change owes a CHANGELOG row.

**Ports to Direction mode:** yes. A design judge reading the ADR alone has the same blind spot; the check belongs to the ADR's author in both flows.

**Pointer:** `engineering-team/reviews/done/publish-switch/2-router-and-syncs-obey.md` round 1 § Blocking 2 and § Harness friction 2; `engineering-team/decisions/done/publish-switch/0002-uploads-run-download-only-while-local-only.md` Amendment 1 item 1; `engineering-team/audits/publish-switch/audit.md` § 7.
