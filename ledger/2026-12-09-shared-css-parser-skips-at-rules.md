# The tests' shared CSS parser folds a statement at-rule into the next selector and skips most block at-rules

**Id:** 2026-12-09-shared-css-parser-skips-at-rules
**Type:** cleanup
**Opened:** 2026-12-09 (tapestry-explorer-read #1, Test Design)
**Status:** OPEN
**Done:** —

`parseCss` in `test/appearance-setting.test.js` reads a statement at-rule (`@charset`, `@import`, `@layer a, b;`) as the start of the next rule's selector, so that rule is misread or skipped. It also skips the body of every block at-rule but `@media` and `@supports`, so a rule inside `@layer`, `@container`, `@scope` or `@starting-style` goes unchecked. A suite that asks "does any rule do X" then passes on a stylesheet that does X inside one of them.

Several suites read it, the appearance suites, `assistant-shared-categories` and `owner-assistant-setup-ask-link` among them. `test/tapestry-explorer-tokens.test.js` works around both gaps with a local `readCss`, so the Explorer's checks are whole; the others are not.

Fix shape: `parseCss` drops statement at-rules and reads the bodies of the block at-rules above as it reads `@media`. Then the tokens suite can use it again.

**Pointer:** `test/appearance-setting.test.js` (`parseCss`); `test/tapestry-explorer-tokens.test.js` (`readCss`).
