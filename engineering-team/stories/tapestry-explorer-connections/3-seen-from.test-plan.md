# Test plan: Story 3 — "Seen from"

**Story:** `engineering-team/stories/tapestry-explorer-connections/3-seen-from.md`
**ADR:** `engineering-team/decisions/tapestry-explorer-connections/0006-seen-from.md`

## Approach

Stack-free unit (`node`) and JSX-render (`test/helpers/jsxRender.js`) suites:

1. `test/tapestry-explorer-seen-from-lib.test.js` (`SFL1`–`SFL5`): verifies `W2`, `X124`, `X125` in `src/lib/explorerWords.js` verbatim against `product-team/guides/tapestry-explorer-design-words.md`; tests `seenFrom(concepts, from, routeFrom)` priority order; tests `routeSeenFrom(steps)` and `stepLinks(trail, seenByNode)`.
2. `test/tapestry-explorer-seen-from.test.js` (`SFP1`–`SFP10`): renders `explorerRoutes` + `<Trail />` covering:
   - Single-concept line (`X125`) with bold concept name and no switch button
   - Multi-concept switch (`W2` + `X124` accessible name), B11 menu order, `aria-current="true"`, `Escape` & outside-click close
   - Entry from concept table preserves concept; entry with no route picks B11 first concept + rule F trail
   - Switching updates `?from=`, tier line (`TL1 <-> TL2`), fields card, `"Validation nodes"` `X131` tag, pushes history (Back restores prior concept), keeps kind line & trail unchanged, works on `/relationships` tab
   - Trail step remembers reader-chosen `seen` across navigation to another node and back
   - Stale `?from=` falls back to route concept then B11 first concept with `replace`
   - Pending `check-node` shows `TL6` after switching and never `"Could not be checked"`
   - Non-word pages never render `X124`, `X125`, or the switch
   - CSS token and T8 dark-mode rules (`:root[data-appearance="dark"]`, zero `.dark .explorer`)
3. Registry: register both suites in `test/registry.js`.
