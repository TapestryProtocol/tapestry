# Test Plan: Story 2 — A brain keeps its publish setting, and a launch can ask to publish outside

**Story:** `engineering-team/stories/brains-launcher/2-keep-the-publish-setting.md`
**ADR:** `engineering-team/decisions/brains-launcher/0002-the-brains-env-holds-its-publish-setting.md`
**Date:** 2026-12-02

## Coverage map

All tests are unit level, in the launcher's own suite under `deploy/launcher/test/`, and are named `#2 …`. The story's
criteria are about what a brain's `/api/publish-policy` answers. The app reads that answer from the
`BRAINSTORM_PUBLISH_LOCAL_ONLY` line in the brain's `.env`, so these tests check that line. The live answer is checked
on the droplet after the roll (see "Not covered here").

| Criterion | Test name | Test file | Level |
|---|---|---|---|
| AC-1 default unchanged | `#2 AC1: a launch that does not ask to publish outside creates a local-only brain` | `brains.test.js` | unit |
| AC-1 | `#2 AC1: publishOutside other than true creates a local-only brain` | `brains.test.js` | unit |
| AC-1 | `#2 AC1: create with no publish setting writes a local-only brain` | `compose.test.js` | unit |
| AC-1 | `#2: with no publish setting given, a brain is local-only` | `render.test.js` | unit |
| AC-1 | `#2 AC1: only the JSON value true asks to publish outside; anything else is local-only` | `http.test.js` | unit |
| AC-1, AC-2 | `#2 AC1/AC2: the launch form has an unticked "Publish to outside relays" box that says what it does` | `http.test.js` | unit (static page) |
| AC-2 launch publishing outside | `#2 AC2: a launch that asks to publish outside creates a brain that does` | `brains.test.js` | unit |
| AC-2 | `#2 AC2: create told to publish outside writes BRAINSTORM_PUBLISH_LOCAL_ONLY=false` | `compose.test.js` | unit |
| AC-2 | `#2 AC2: create passes publishOutside true on to the service` | `http.test.js` | unit |
| AC-2 | `#2 AC2: the page sends the box with the launch, and Retry still sends the name alone` | `http.test.js` | unit (static page) |
| AC-3 a roll keeps it | `#2 AC3/AC4: restore (and so every roll) keeps a brain that publishes outside publishing outside` | `compose.test.js` | unit |
| AC-3 | `#2 AC3: restore keeps a hand edit to .env` | `compose.test.js` | unit |
| AC-3 | `#2 AC3: restore keeps a local-only brain local-only` | `compose.test.js` | unit |
| AC-4 destroy and restore keep it | `#2 AC3/AC4: restore (and so every roll) keeps …` (a roll and an owner's restore are the same backend `restore`, `brains.js:203` and `:257`) | `compose.test.js` | unit |
| AC-5 brains from before | `#2 AC5: restore of a .env with no publish line writes a local-only brain` | `compose.test.js` | unit |
| AC-5 | `#2 AC5: restore carries an odd value over as it is` | `compose.test.js` | unit |
| ADR: raw string | `#2: the publish setting is written as the raw string it is given` | `render.test.js` | unit |
| ADR: new verb | `#2: readPublishLocalOnly gives the raw value, and null with no .env or no line` | `compose.test.js` | unit |
| ADR: start fresh | `#2: start fresh keeps the brain's earlier choice, read before its .env is deleted` | `brains.test.js` | unit |
| ADR: start fresh | `#2: start fresh on a brain whose .env had no line creates it local-only` | `brains.test.js` | unit |
| ADR: retry | `#2: retry of a brain that never ran keeps its first choice, though Retry sends no box` | `brains.test.js` | unit |

Changed, not new: `http.test.js` "create answers 202, and the owner is the signer, never anything in the body" now
expects the service to get `{ publishOutside: false }` as a third argument.

Of the 20 new tests, four pass today. They guard behaviour that already holds and must keep holding: the default is
`true` in render and create, a local-only brain stays local-only after a restore, and a `.env` with no line becomes
`true`.

## Edge cases

- [x] A create body whose `publishOutside` is `"true"`, `1`, `"yes"`, `null`, `{}` or `false`: local-only.
- [x] An odd value in `.env` (`yes`, `TRUE`) is carried over unchanged, not normalised.
- [x] Start fresh and Retry read the value *before* the purge deletes `.env`. The fake backend's `purge` forgets the
      saved value, so reading it afterwards gives `null` and the test fails.
- [x] Retry keeps posting `{ slug }` alone.
- [ ] Concept Graph API unavailable / handle not found: not applicable, no concepts touched.

## Test infrastructure

- Test framework: Node's built-in runner, in the launcher's own suite (`deploy/launcher/package.json`,
  `node --test "test/*.test.js"`). The root gate runs them too, through `test/brains-launcher-service.test.js`
  (registered at `test/registry.js:231`), and so does CI's `test.yml`, which runs `npm test`. Corrected after review
  round 2; the plan first said neither did.
- Fake backend in `brains.test.js`: gains an `args` list (each verb's argument), a `saved` map standing in for each
  brain's `.env` value, and `readPublishLocalOnly`. `purge` clears `saved`.
- `compose.test.js` uses its existing temp-dir setup and edits `.env` directly for the hand-edit cases.
- Concept Graph API and firmware state: not needed.
- A worktree needs the launcher's dependency, `nostr-tools` 2.10.4, resolvable. Here, the root `node_modules` is linked
  into the worktree.

## How to run

```
cd deploy/launcher && npm test
```

## Not covered here

- The live answer from `/api/publish-policy` on a real brain, and the browser checkbox in use: checked on the droplet
  after this ships, by launching a throwaway brain with the box ticked, rolling, and restoring it.
- The runbook row: checked by the Reviewer.

## Verification

The new tests fail with the current code. Confirmed on 2026-12-02 on branch `G6.6-launcher-keeps-publish-setting`
at `6c5efc836` plus the test diff:

```
ℹ tests 159
ℹ pass 142
ℹ fail 17

render.test.js   #2: the publish setting is written as the raw string it is given   actual 'true', expected 'false'
compose.test.js  #2 AC2 / AC3/AC4 / AC3 hand edit / AC5 odd value                   actual 'true', expected 'false' or 'yes'
compose.test.js  #2: readPublishLocalOnly …                                         actual 'undefined', expected 'function'
brains.test.js   six #2 tests                                                       backend.create got no publishLocalOnly (undefined)
http.test.js     create answers 202 … / #2 AC2 create passes / #2 AC1 only true     service called without the options object
http.test.js     #2 AC1/AC2 the launch form …                                       no #publish-outside input in the form
http.test.js     #2 AC2 the page sends the box …                                    page.js posts { slug } alone
```
