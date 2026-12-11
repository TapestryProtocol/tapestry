# Every local Playwright run tries WebKit and Mobile Safari, which can't launch on this NixOS host

**Id:** 2026-12-08-playwright-webkit-cannot-launch-here
**Type:** meta
**Opened:** 2026-12-08 (firmware-from-file #1, review round 1)
**Status:** OPEN
**Done:** —

The Playwright config runs the webkit and Mobile Safari projects by default. On this NixOS host the Nix browser bundle has no WebKit, so every spec fails 2 × N tests there before it starts. For tests/brainstorm/tapestry-export-file.spec.js that was 16 of 16.

Chromium, Firefox and Mobile Chrome run fine. The workaround is `--project=chromium` (or firefox). A failing WebKit project reads like a failing spec to anyone who doesn't know this.

**Fix shape (unchosen):**
- Skip a project whose browser executable is missing, with a printed note.
- Or document the per-host project list.

**Pointer:** `playwright.config.js`; `engineering-team/reviews/firmware-from-file/1-export-a-tapestry-to-a-file.md`
