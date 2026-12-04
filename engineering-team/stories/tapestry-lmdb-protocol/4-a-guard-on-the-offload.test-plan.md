# Test Plan: Story 4 — A guard on the offload

**Story:** `engineering-team/stories/tapestry-lmdb-protocol/4-a-guard-on-the-offload.md`
**ADR:** none of its own. ADR `tapestry-lmdb-protocol/0001` holds the rule (Decision 9 and Amendment 2), and the story has no Architecture phase (the owner, 2026-12-03).
**Date:** 2026-12-04

Two new test files, and one helper rewritten:

- `test/offload-guard.test.js`, in the gate. Stack-free. It runs the real routes (`registerTapestryKeyRoutes`) behind the real auth middleware, in a child (`test/helpers/offloadGuardChild.js`), on a loopback port. The store and the Neo4j driver are stubbed, and they record every write each request causes. It also reads the two pages' source and the docs.
- `tests/brainstorm/offload-guard.spec.js`, in the browser. It runs against a built UI, and every `/api` request is mocked.
- `test/helpers/seedFirmwareOffloadChild.js` no longer runs an offload through a route (see "The helper").

## Coverage map

| Criterion | Tests | Level |
|---|---|---|
| AC1, both routes refuse | **G1** `offload`, for the owner, an admin and a direct-local caller. **G2** `offload-all`, the same three. **G3** four bodies (none, an `elementId`, a `data` object, both) on both paths: every one gets the refusal, and no answer comes from `POST /api/tapestry-key/:key`. **G4** a visitor gets 401 and a signed-in stranger 403, before any handler runs, and the route table keeps both entries as owner actions (holds today) | integration, in a child |
| AC2, no button | **U1** no file under `ui/src` calls either route. **U2** neither page has a button that offloads. **B0** the served build calls neither route. **B1** the Dashboard, for the owner, an admin and a visitor, in all three states; every button on its tapestryKey card is clicked and every prompt accepted, and no request reaches either route. **B3** a node's Overview page, for the same three | source; browser |
| AC3, how the pages read | **U3** the Dashboard still reads `offload-status` and both counts, and the Overview page still tells an `lmdb:` pointer from an inline value (holds today). **U4** no "still inline". **U5** both pages mention a backup, and the Overview page puts no ✅ beside an offloaded tag. **B2** the Dashboard in all three states: it counts both. Inline has no "still", no 🟡 and no amber. Offloaded says LMDB, mentions a backup, and has no green, no ✅ and no green light of its own. **B3** inline is not amber, and offloaded has no ✅ and no green, and mentions a backup | source; browser |
| AC4, an instance that had offloaded | **R1** `GET offload-status`, `GET /api/tapestry-key/:key` and `/resolve/:key`, for a visitor too (holds today). **R2** `resolveValue` on the server and `resolveJsonValue` in the pages (holds today). **B4** a node's JSON page shows the stored JSON (holds today). **SF33** and **SR7** pass with the rewritten helper | integration; unit; browser |
| AC5, the docs | **D1** the API reference: both routes answer 410 and no success, still answer 401 and 403, and say the offload is closed, pointing at BIBLE §29. **D2** README: no "Offload N tags", no "still inline". **D3** §29: a sentence says the offload routes refuse; it has none of five sentences that are false once they refuse; it keeps "Don't offload" and the open question. **D4** §29 takes the review's backup clause and drops "only whole copy"; §8 drops "only a signed letter … holds that content whole", says the routes refuse, and points at §29 | doc |

The Reviewer checks the parts of AC5 that no test reads: README's step 8 quotes the Dashboard as it now reads; the ledger row is closed by OPEN.md's rules; the epic lists the story. They also check the docs' wording beyond the phrases D1–D4 check.

## The refusal

G1–G3 and D1 hold the refusal to **410 Gone**, with `{ success: false }`. The message must say three things: that the offload is closed, why (a form of "lose"), and where to read more ("BIBLE §29"). The rest of the wording is the Implementer's.

410 is the Tester's choice, since the story names no status. It is unlike every other answer these paths give:

- 401 and 403 keep meaning "not you", for a visitor and a stranger. A 403 to the owner would read as an access problem.
- 404 is wrong, because the path is still there.
- 400 is wrong, because no body would make the request work.
- A 5xx is wrong, because the server didn't fail.

## The helper (AC4's last line)

SF33 and SR7 stage an instance whose json tags were already offloaded. `seedFirmwareOffloadChild.js` did that by running the real `offload-all` handler. Now it does it without the route, step for step: the handler's own read, `store.put(key, json, { rebuiltFrom: 'offload-all' })`, the pointer written into the tag, and the node's `tapestryJsonUpdatedAt`.

Checked on 2026-12-04, before the guard, on one in-memory graph, with a throwaway store for each run. The old helper and the new one left:

- the same graph, timestamps aside;
- the same store entries, their data and their `rebuiltFrom`;
- the same counts and the same derive output.

The graph included a tag already offloaded, a tag outside the set, a tag whose value isn't JSON, and a node with no key. With the new helper, seed-firmware passes all 40 and seed-firmware-record all 9, SF33 and SR7 among them. SF33's message and the fixture's comments now say the offload is staged.

No other test runs an offload. `pass3DeriveChild.js` registers the routes only to read `derive-status`. The suites that cover offloaded tags (search, backup and restore, export and others) write `lmdb:` pointers into their fixtures.

## Edge cases

- **The `/:key` route.** Both paths also match `POST /api/tapestry-key/:key`. G3's bodies include a `data` object, which that route would store under the key "offload".
- **A test that something didn't happen.** Each one also shows the path ran. The routes' refusal comes from the handler, so a 410 shows the request reached it. G4's 401 and 403 come from the middleware, and the record shows no handler read. The browser checks first wait for the tapestryKey card, its counts and the end of the app's sign-in check. Without that wait, a button only an owner or an admin sees could appear after the check that none was there. B1's every-button click catches one that does.
- **Inline in the partly-offloaded state.** The caution about the offloaded tags may share a line, and so a colour, with the inline count. So B2 checks colour for inline only when every tag is inline.
- **Out of scope, seen:**
  - The JSON page's Neo4j view shows "This tag has been offloaded to LMDB" in green (`ui/src/pages/nodes/NodeJson.jsx:419–421`). AC3 names only the Overview page and the Dashboard.
  - `public/kg/` (OPEN.md row 68) has both buttons. The routes refuse them.
- **For the Implementer:** `test/tapestry-key-put-await.test.js:12` names `handleOffload` and `handleOffloadAll` among the store's writers. That comment goes stale when they go.

## Test infrastructure

- The gate: Node's runner, `test/offload-guard.test.js`, registered in `test/registry.js`. Its child writes a `brainstorm.conf` naming an owner and an admin into a temp folder. It points `TAPESTRY_SETTINGS_PATH` at a file that doesn't exist, and opens no LMDB.
- The browser: Playwright, against a built UI served by `vite preview`. The spec mocks every `/api` route behind a catch-all, so against any origin it only loads the built pages.
- It needs no stack, no firmware state and no Neo4j.

## How to run

```
node test/offload-guard.test.js
npm test && npm run gate:status
```

For the browser, build and serve this tree's UI (`cd ui && npm run build`, then `npx vite preview --outDir <tree>/dist --port 4181 --strictPort`):

```
BRAINSTORM_SERVER_ACCESSIBLE=true BRAINSTORM_BASE_URL=http://localhost:4181 npx playwright test tests/brainstorm/offload-guard.spec.js --project=chromium --reporter=line
```

## Verification

The new tests fail with the current code. Confirmed on 2026-12-04, on `feat/tapestry-lmdb-protocol-offload-guard` at `b9df32acc` with these tests added:

```
offload-guard: 4 passed, 11 failed, 0 skipped
  FAIL G1  offload, owner: answered 200, not 410; its body is not a failure … the store was written:
           [{"key":"key-inline","meta":{"rebuiltFrom":"offload"}}]; the graph was written: [SET tag.value = $ref, …]
           (the same for an admin and a direct-local caller)
  FAIL G2  offload-all, owner: answered 200 … {"offloaded":2,"errors":0,"total":2}; the store was written: [key-inline, key-inline-2]
  FAIL G3  offload, body nothing, owner: answered 400, not 410 … (every body on both paths)
  PASS G4
  FAIL U1  ui/src/pages/Dashboard.jsx:564 and ui/src/pages/nodes/NodeOverview.jsx:62 call an offload route
  FAIL U2  Dashboard.jsx:696 and NodeOverview.jsx:156 have a button that offloads
  PASS U3
  FAIL U4  Dashboard.jsx:684 says "still inline"
  FAIL U5  neither page says anything about a backup; NodeOverview.jsx:145 shows ✅ beside the offloaded state
  PASS R1, R2
  FAIL D1  neither route documents 410; both still document 200; neither says closed or BIBLE §29
  FAIL D2  README names "Offload N tags"; README.md:132 quotes "still inline"
  FAIL D3  §29 says "two buttons do", "can call both routes", "can still move", "four places write to the store",
           "The offload breaks it"; no sentence says the routes refuse
  FAIL D4  the backup clause is the old one; "only whole copy" in §29; §8's "only a signed letter …"; §8 doesn't say they refuse

offload-guard.spec.js: 12 failed, 6 passed
  B0  the bundle still calls /api/tapestry-key/offload and /api/tapestry-key/offload-all
  B1  the owner and an admin, json tags all inline or partly offloaded: no button on the Dashboard offloads (found 1)
  B2  all inline and partly offloaded: inline is not "still" inline; all offloaded: and what a backup does with them
  B3  the owner and an admin: no button on the page offloads (found 1); a visitor: no amber text about the inline tag
      ("📦 Inline in Neo4j (89 chars)"); offloaded: no ✅ beside it
```

The six that pass hold today: B1 for a visitor in each state, and for the owner and an admin with every tag offloaded (no inline tag, so no button), and B4.
