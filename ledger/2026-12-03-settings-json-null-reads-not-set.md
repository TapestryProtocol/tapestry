# A `settings.json` that parses to `null` or an array counts as "switch not set", not "unreadable", so the publish policy can fail open

**Id:** 2026-12-03-settings-json-null-reads-not-set
**Type:** bug
**Opened:** 2026-12-03 (publish-switch book close; publish-switch #1 review round 1, non-blocking 4)
**Status:** DONE
**Done:** 2026-12-03 (commit d3b4bfc71, a hotfix outside the story cycle with the operator present) — `getOverridesStrict()` throws on a value that isn't a JSON object, so the reader answers local-only / `unreadable` and the PUT refuses without overwriting (tests R4b, E5b). The second edge is answered by a runbook line: `docs/CONFIGURATION.md` § Publish policy row 1 says how to repair the file in the container.

ADR `publish-switch/0001` § 1 makes the policy fail closed when `settings.json` exists but can't be read or parsed (`source: "unreadable"`, local-only), so a corrupt file can't let an instance its owner kept local start publishing outside. `getOverridesStrict()` (`src/config/settings.js`) only throws on a parse error, though. A file whose whole content is `null`, `[]` or a bare string parses fine, and `readOwnerChoice()` (`src/api/publish-policy/index.js`) then answers "not set". The reader falls through to the environment, `brainstorm.conf` and the default, which is to publish outside. An owner who had turned the switch off would be publishing again. A remote edge (nothing in the app writes such a file), but it is the one hole in a guarantee the switch's own copy states.

A second edge, same area: once `settings.json` is corrupt, the owner has no way back from the page. `PUT /api/publish-policy` refuses with 500 by design, so as not to overwrite every other override, and repair needs a shell.

Fix shape: treat a parsed value that isn't a plain object as unreadable (in `getOverridesStrict` or the reader), with a test beside R4. For the second, a runbook line, or an owner-only repair path.

**Pointer:** `engineering-team/reviews/done/publish-switch/1-owner-publish-switch.md` round 1, non-blocking 4; `engineering-team/decisions/done/publish-switch/0001-the-owners-switch-lives-in-settings-json.md` § 1.
