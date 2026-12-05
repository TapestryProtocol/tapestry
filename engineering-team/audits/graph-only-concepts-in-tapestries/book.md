# Book of Work: Graph-Only Concepts in Tapestries

**Slug:** graph-only-concepts-in-tapestries
**Status:** Closed
**Opened:** 2026-12-03 — eagerly at intake, before any phase ran.
**Closed:** 2026-12-05 — ratified by the owner in-session ("Yes, close it"), after they confirmed the last frame bullet on david.tapestry.ninja ("It worked", 2026-12-04). Shipped to `staging` as TapestryProtocol/tapestry#255 (merge `0b87cc21e`); not yet on production.

## Intent anchor

**Acceptance frame (no PRD)** — a bounded ask from the owner in-session on 2026-12-03: on david.tapestry.ninja the Create New Tapestry picker does not offer recently added concepts such as `tapestry-protocol-rule`, because they exist only in the graph; asked to choose between fixing that and rebuilding the feature, the owner said *"Fix it now"*. Governing doctrine: BIBLE **§30** (the graph is the definitive "me"; signed events are letters).

### Acceptance frame

- [x] A concept that exists only in the instance's graph is offered by the Create New Tapestry picker, and a tapestry can be created with it.
- [x] The same concept can be added to an existing tapestry and taken back out.
- [x] The tapestry's page shows that concept with its own graph, like any other member.
- [x] Nothing that could be picked or was rendered before the change is lost. *(One narrow exception found at review and accepted: the picker shows no error when building its options throws; audit §4 #3.)*
- [x] On david.tapestry.ninja, the owner can add `tapestry-protocol-rule` to a tapestry. *(Owner-confirmed 2026-12-04.)*

**Out of frame** (stated, not silently dropped): what View Tapestries reads (OPEN.md #136 stage 2); concepts under another key's handle; publishing a concept because a tapestry names it; any redesign of the Tapestries pages.

## Epics in this book

- `tapestries` — reactivated 2026-12-03 for story #8 (the Product Owner's act at Planning; same pattern as stories #5, #6 and #7). Story path: `stories/done/tapestries/8-graph-only-concepts-in-tapestries.md`. Re-retired to Done at this book's close (2026-12-05), and its L2 reopen waiver removed.

## Provenance

- **Mode:** Acceptance-frame
- **Confidence at close:** high (anchored at intake; every frame bullet checked, the last by the owner on the live instance)

## Close artifacts *(filled by `/close-book`)*

- Build audit: `engineering-team/audits/graph-only-concepts-in-tapestries/audit.md`
- Product feedback: `engineering-team/audits/graph-only-concepts-in-tapestries/prd-seed.md`
