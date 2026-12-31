# Epic: Tapestry Explorer, Panels, terms and the finish

**Created:** 2026-12-09
**Status:** Done, with stories 6 and 7 added on 2026-12-29, stories 8 to 20 on 2026-12-30, and story 21 on 2026-12-31, waiting for approval (stories 1, 3, 4 Done 2026-12-13; queue story 26 deferred per PRD D58; book closed `engineering-team/audits/tapestry-explorer-first-version/book.md`)
**Book:** `engineering-team/audits/tapestry-explorer-first-version/book.md` (PRD-backed)
**Source PRD:** `product-team/prd/tapestry-explorer.md`
**Guides:** `product-team/guides/tapestry-explorer-design-guide.md` with its words file `tapestry-explorer-design-words.md`, and `tapestry-explorer-style-guide.md`. Binding at review.
**Queue:** `product-team/stories-queue.md`, "Stories Queue: Tapestry Explorer", Block 5 (queue stories 25 to 28). The queue order is the pickup order.

## What this is

The fifth block finishes the frame and checks the whole Explorer: the list panel and the preview panel, the terms panel and hints (deferred to a later phase, PRD D58), the page that cannot read the graph with every part's three states, and appearance, a narrow window, the keyboard and assistive technology.

## Stories

`stories/tapestry-explorer-finish/`, in the queue's order. Each is promoted from its queue brief with `/plan-feature` when it is picked up, and numbered within this epic from 1.

1. **The list panel and the preview panel** (queue story 25). Done 2026-12-13.
2. **The terms panel and hints** (queue story 26). Deferred to a later phase on 2026-12-11 (PRD D58), so this epic ships three stories. When it comes, the terms live in each instance's graph.
3. **The page that cannot read the graph, and every part's three states** (queue story 27). Done 2026-12-13.
4. **Appearance, a narrow window, keyboard and accessibility** (queue story 28). Done 2026-12-13 ([`4-appearance-narrow-window-keyboard-and-accessibility.md`](../stories/tapestry-explorer-finish/4-appearance-narrow-window-keyboard-and-accessibility.md), [ADR 0003](../decisions/tapestry-explorer-finish/0003-appearance-narrow-window-keyboard-and-accessibility.md), [test plan](../stories/tapestry-explorer-finish/4-appearance-narrow-window-keyboard-and-accessibility.test-plan.md)).
5. **A set's preview counts what the set holds.** Done 2026-12-24 ([`5-a-sets-preview-counts-what-it-holds.md`](../stories/tapestry-explorer-finish/5-a-sets-preview-counts-what-it-holds.md), a bug, no ADR).
6. **The Explorer and the sign-in page in Linen.** Built 2026-12-29, waiting for the owners' approval ([`6-the-explorer-and-the-sign-in-page-in-linen.md`](../stories/tapestry-explorer-finish/6-the-explorer-and-the-sign-in-page-in-linen.md), [ADR 0004](../decisions/tapestry-explorer-finish/0004-a-skin-on-the-page-and-linen.md), proposed, [test plan](../stories/tapestry-explorer-finish/6-the-explorer-and-the-sign-in-page-in-linen.test-plan.md)).
7. **Kilim for the Explorer and the sign-in page: the stylesheet.** Built 2026-12-29, waiting for the owners' approval ([`7-kilim-for-the-explorer-and-the-sign-in-page-the-stylesheet.md`](../stories/tapestry-explorer-finish/7-kilim-for-the-explorer-and-the-sign-in-page-the-stylesheet.md), [ADR 0005](../decisions/tapestry-explorer-finish/0005-kilim-stylesheet-and-shared-rules-follow-up.md), proposed, [test plan](../stories/tapestry-explorer-finish/7-kilim-for-the-explorer-and-the-sign-in-page-the-stylesheet.test-plan.md)). Unused until the wiring slice lands.
8. **Set up says when it does not know whether an install ran.** Built 2026-12-30, waiting for the owners' approval ([`8-set-up-says-when-it-does-not-know.md`](../stories/tapestry-explorer-finish/8-set-up-says-when-it-does-not-know.md), a bug, no ADR, [test plan](../stories/tapestry-explorer-finish/8-set-up-says-when-it-does-not-know.test-plan.md)).
9. **Set up says what is installed.** Built 2026-12-30, waiting for the owners' approval ([`9-set-up-says-what-is-installed.md`](../stories/tapestry-explorer-finish/9-set-up-says-what-is-installed.md), a bug, no ADR, [test plan](../stories/tapestry-explorer-finish/9-set-up-says-what-is-installed.test-plan.md)).
10. **A word whose prepared copy is missing says so in plain words.** Built 2026-12-30, waiting for the owners' approval ([`10-a-word-whose-prepared-copy-is-missing.md`](../stories/tapestry-explorer-finish/10-a-word-whose-prepared-copy-is-missing.md), [ADR 0006](../decisions/tapestry-explorer-finish/0006-words-for-a-missing-prepared-copy.md), proposed, [test plan](../stories/tapestry-explorer-finish/10-a-word-whose-prepared-copy-is-missing.test-plan.md)).
11. **An answer nobody can read is no refusal.** Built 2026-12-30, waiting for the owners' approval ([`11-an-answer-nobody-can-read-is-no-refusal.md`](../stories/tapestry-explorer-finish/11-an-answer-nobody-can-read-is-no-refusal.md), [ADR firmware-safety-switch/0003 Amendment 3](../decisions/firmware-safety-switch/0003-explorer-follows-firmware-safety.md), proposed, [test plan](../stories/tapestry-explorer-finish/11-an-answer-nobody-can-read-is-no-refusal.test-plan.md)).
12. **The page fills the window.** Built 2026-12-30, waiting for the owners' approval ([`12-the-page-fills-the-window.md`](../stories/tapestry-explorer-finish/12-the-page-fills-the-window.md), [ADR 0007](../decisions/tapestry-explorer-finish/0007-two-rows-and-a-left-column.md), [test plan](../stories/tapestry-explorer-finish/12-the-page-fills-the-window.test-plan.md)).
13. **Set up in two columns, and on a phone.** In progress 2026-12-30 ([`13-set-up-in-two-columns-and-on-a-phone.md`](../stories/tapestry-explorer-finish/13-set-up-in-two-columns-and-on-a-phone.md), [ADR 0008](../decisions/tapestry-explorer-finish/0008-setup-arrangement-and-per-page-width-floor.md), proposed, [test plan](../stories/tapestry-explorer-finish/13-set-up-in-two-columns-and-on-a-phone.test-plan.md)).
14. **The concepts page on a phone.** In progress 2026-12-30 ([`14-the-concepts-page-on-a-phone.md`](../stories/tapestry-explorer-finish/14-the-concepts-page-on-a-phone.md), [ADR 0009](../decisions/tapestry-explorer-finish/0009-the-concepts-page-on-a-phone.md), proposed, [test plan](../stories/tapestry-explorer-finish/14-the-concepts-page-on-a-phone.test-plan.md)).
15. **Set up in plain words.** Built 2026-12-30, waiting for the owners' approval ([`15-set-up-in-plain-words.md`](../stories/tapestry-explorer-finish/15-set-up-in-plain-words.md), a copy change, no ADR, [test plan](../stories/tapestry-explorer-finish/15-set-up-in-plain-words.test-plan.md)).
16. **A waiting step has an off button.** Built 2026-12-30, waiting for the owners' approval ([`16-a-waiting-step-has-an-off-button.md`](../stories/tapestry-explorer-finish/16-a-waiting-step-has-an-off-button.md), no ADR, [test plan](../stories/tapestry-explorer-finish/16-a-waiting-step-has-an-off-button.test-plan.md)).
17. **The list of neighbours opens on "Show list".** Built 2026-12-30, waiting for the owners' approval ([`17-the-list-opens-on-show-list.md`](../stories/tapestry-explorer-finish/17-the-list-opens-on-show-list.md), [ADR 0010](../decisions/tapestry-explorer-finish/0010-a-concept-and-a-word-in-two-columns.md), proposed, [test plan](../stories/tapestry-explorer-finish/17-the-list-opens-on-show-list.test-plan.md)).
18. **A concept and a word in two columns, down to a phone.** Built 2026-12-30, waiting for the owners' approval ([`18-a-concept-and-a-word-in-two-columns.md`](../stories/tapestry-explorer-finish/18-a-concept-and-a-word-in-two-columns.md), [ADR 0010](../decisions/tapestry-explorer-finish/0010-a-concept-and-a-word-in-two-columns.md), proposed, [test plan](../stories/tapestry-explorer-finish/18-a-concept-and-a-word-in-two-columns.test-plan.md)).
19. **The preview stays in view, and opening it moves nothing.** Built 2026-12-30, waiting for the owners' approval ([`19-the-preview-stays-in-view.md`](../stories/tapestry-explorer-finish/19-the-preview-stays-in-view.md), [ADR 0011](../decisions/tapestry-explorer-finish/0011-the-preview-stays-in-view.md), proposed, [test plan](../stories/tapestry-explorer-finish/19-the-preview-stays-in-view.test-plan.md)).
20. **The preview is one block.** Built 2026-12-30, waiting for the owners' approval ([`20-the-preview-is-one-block.md`](../stories/tapestry-explorer-finish/20-the-preview-is-one-block.md), [ADR 0012](../decisions/tapestry-explorer-finish/0012-the-preview-is-one-block.md), proposed, [test plan](../stories/tapestry-explorer-finish/20-the-preview-is-one-block.test-plan.md)).
21. **Bars and threads on the Explorer's lists.** Built 2026-12-31, waiting for the owners' approval ([`21-bars-and-threads-on-the-lists.md`](../stories/tapestry-explorer-finish/21-bars-and-threads-on-the-lists.md), [ADR 0013](../decisions/tapestry-explorer-finish/0013-bars-and-threads-on-the-lists.md), proposed, [test plan](../stories/tapestry-explorer-finish/21-bars-and-threads-on-the-lists.test-plan.md)).

## ADRs

`decisions/tapestry-explorer-finish/`, created per story at Architecture.

## Key facts / guardrails

- **The first version only reads (D3).** No story changes the graph, publishes anything or reads a relay. The Explorer reads the graph in Neo4j, and the Tapestry LMDB beside it for a word's Tapestry JSON.
- **Strings come verbatim from the words file, by id.** The PRD binds on scope and the design guide on looks and behavior.
- **Every author's nodes show, with no mark of the author (D2).** Whose point of view applies is PRD open question 6. The instance's assistant key is resolved at runtime and never hardcoded (house rule).
- **Only an instance's owner and its admins open the Explorer (D1).** Sign-in is the product's existing one.
- **The design calls** are named in each story's notes. The owner reviewed them with the canvas on 2026-12-11 and kept every one but call 20, whose line RL2 changed (PRD D57).
