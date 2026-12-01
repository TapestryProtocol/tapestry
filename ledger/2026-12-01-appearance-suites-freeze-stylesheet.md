# The appearance suites hold every unscoped rule in styles.css to a frozen baseline, so any later story that renames or adds one fails them

**Id:** 2026-12-01-appearance-suites-freeze-stylesheet
**Type:** cleanup
**Opened:** 2026-12-01 (owner-assistant #8, Loom G5.9.h)
**Status:** OPEN
**Done:** —

Three regression tests from the appearance-setting book compare `ui/src/styles.css` with the stylesheet at a fixed commit:
- `test/appearance-setting.test.js` T1 and T4 (`BASE` = `6d3bb659`, the merge just before the book, 2026-10-31);
- `test/appearance-setting-light.test.js` T1 (`BASE` = `56d76a2b`, story 1 on staging). This one also fails on any *new* unscoped declaration.

They were written to prove the appearance book changed nothing outside its scope. They have no end date, so they now stop any later story from changing an unscoped rule. owner-assistant #8 tried narrowing `.bs-setup-step.is-done:hover` to `div.bs-setup-step.is-done:hover` and failed all three. That story went back to Test Design and shipped a page-only fix instead. The owner chose that on 2026-12-01 over teaching the suites a named exception. Nobody had changed an unscoped rule since 2026-11-01, so this is the first story to hit it.

Fix shapes:
- retire the three tests now that the book is closed;
- or turn them into "a design-shell or appearance-scoped rule only" checks over the appearance book's own diff;
- or give them an exceptions list that later stories add to, each entry with its story.

The next story that has to change an unscoped rule (a new page's layout, say) needs this decided first.

**Pointer:** `test/appearance-setting.test.js:35`, `:423` (T1), `:502` (T4); `test/appearance-setting-light.test.js:34`, `:189` (T1); the owner-assistant #8 test plan's § Amendment and its story's Deviations.
