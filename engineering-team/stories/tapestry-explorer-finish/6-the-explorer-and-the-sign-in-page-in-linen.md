# Story 6: The Explorer and the sign-in page in Linen

**Status:** Built, waiting for the owners' approval. The story, the tests and the ADR were written together with the code, and none of them has passed a gate.
**Created:** 2026-12-29
**Updated:** 2026-12-29
**Type:** Feature

## Background
The page that launches brains wears Linen, skin 2 of the Tapestry design system: white sheets on a pale ground, Instrument Sans, one soft shadow. A person who opens a brain from it lands on that brain's sign-in page and then in the Explorer, and both still wear an earlier look.

The Explorer's styles read tokens, so a second look can be another set of values for the same tokens, plus rules for the few places that write a colour, a corner or a size of their own.

## User-facing description
As an instance's owner or admin, I want the Explorer and the page I sign in on to look like the page I came from, so that I know I am still in the same product.

## Acceptance criteria
- [ ] **Linen on every Explorer page.** Given any address under `/explorer`, Set up included, when it opens, then it shows in Linen, in Light and in Dark, with its menus, dialogs and messages.
- [ ] **Linen on the sign-in page.** Given `/sign-in`, when it opens, then its title, its sentence and one 48 px button stand on a white sheet on the pale ground, with today's words.
- [ ] **From the first paint.** Given the Explorer or the sign-in page is the first page to load, then the app's first drawing is already in Linen.
- [ ] **No other page changes.** Given any other page of the app, then nothing on it draws differently, before or after a visit to the Explorer.
- [ ] **Without the attribute, nothing changes.** Given `data-skin` is absent, then every page, the Explorer and sign-in included, draws exactly as it did before this story.
- [ ] **The fonts come from the instance.** Given Linen is on, then its two fonts load from the instance itself, for a visitor who has not signed in as well, and the page asks no other host.
- [ ] **Nothing moves.** Given an Explorer page, then its parts, their order and their words are the ones it had.
- [ ] **Readable text and visible focus.** Given Linen in Light or in Dark, then text reaches 4.5:1 on its ground, the edge of a control 3:1, and every control shows where the keyboard is.

## Concepts touched
None. The story changes how pages look; it reads and writes nothing in the graph.

## Out of scope
- Any other page of the app.
- A choice of look for a person or an instance. `skinFor` in `ui/src/skins/skin.js` is the one place that would take it.
- A layout for windows under 760 px, which the Explorer does not have (story 4).
- The threads the design system hangs beside a list. The lane they would hang in holds each row's description triangle, so drawing them means moving parts.
- Colours for the kinds of node and line in the drawn pictures (ADR 0004 Decision 6).

## Open questions
- **The design guide.** Its principles 12 and 13 hold the Explorer to the Brainstorm design system's tokens. ADR 0004 Decision 7 proposes an exception. The owners decide.
- **The ground before the app loads.** Until the script runs, the page shows the ground `ui/index.html` gives it, which is the earlier look's. Closing that needs a line in `ui/index.html`, and this story leaves that file alone.

## Linked artifacts
- ADR: [`0004-a-skin-on-the-page-and-linen.md`](../../decisions/tapestry-explorer-finish/0004-a-skin-on-the-page-and-linen.md)
- Test plan: [`6-the-explorer-and-the-sign-in-page-in-linen.test-plan.md`](./6-the-explorer-and-the-sign-in-page-in-linen.test-plan.md)

## Deviations
- **The pictures' smallest labels stay at 11 and 12 px.** The design system's smallest text is 13 px. `ConceptGraphical.jsx` works each label's box out from those sizes, so a larger label would leave its box.
- **At 760 px two table headings stand closer.** In the Sets table "Sort" and "Elements directly in it" are about 6 px apart, where they were 18, and the Elements table scrolls 14 px inside its own box. Linen's text is wider.
