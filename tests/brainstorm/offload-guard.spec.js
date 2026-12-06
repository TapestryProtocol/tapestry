const { test, expect } = require('@playwright/test');

/**
 * tapestry-lmdb-protocol #4: a guard on the offload — the browser half.
 *
 * Story: engineering-team/stories/tapestry-lmdb-protocol/4-a-guard-on-the-offload.md
 * Plan:  engineering-team/stories/tapestry-lmdb-protocol/4-a-guard-on-the-offload.test-plan.md
 * Node half: test/offload-guard.test.js (G, U, R, D).
 *
 *   B0 — the served build reads offload-status and calls neither offload route.                  [prerequisite; AC2]
 *   B1 — the Dashboard offers the owner, an admin and a visitor no offload, with the json tags all inline, partly
 *        offloaded or all offloaded; clicking every button on its tapestryKey card, every prompt accepted, sends
 *        nothing to either route.                                                                              [AC2]
 *   B2 — the Dashboard counts both; inline reads as where a tag belongs (no "still", no 🟡, no amber), offloaded
 *        as a caution (it is in the LMDB, the card says what a backup does with it, no green, no ✅).          [AC3]
 *   B3 — a node's Overview page: no offload button for the owner, an admin or a visitor; inline is not amber;
 *        offloaded has no ✅ and no green, and says what a backup does with it.                           [AC2, AC3]
 *   B4 — a node's JSON page shows an offloaded json tag's stored JSON.                          [AC4; passes today]
 *
 * Hermetic: an /api/** catch-all is registered FIRST (the :4173 preview proxies /api to the live :7778 stack —
 * OPEN.md row 2026-09-21-vite-preview-proxies-live-stack), then the routes each page reads. No request reaches a
 * server's API, so against any origin the spec only loads the built pages: it can check staging and change nothing.
 * The two offload routes are mocked as the old server answered them, so a page that still called one would see it
 * succeed; the spec records every request to them.
 *
 * Prerequisites: BRAINSTORM_SERVER_ACCESSIBLE=true, and BRAINSTORM_BASE_URL → an origin serving the BUILT UI under
 * test (`cd ui && npm run build && npx vite preview --port 4173 --strictPort`).
 *
 * B0–B3 FAIL against the current build: both pages have their offload buttons and call both routes.
 */

const TA = 'ee'.repeat(32);
const OWNER = { pubkey: 'a1'.repeat(32), classification: 'owner' };
const ADMIN = { pubkey: 'a2'.repeat(32), classification: 'admin' };
const VIEWERS = [['the owner', OWNER], ['an admin', ADMIN], ['a visitor', null]];
const KEYS = { initialized: 3780, uninitialized: 0, total: 3780, lmdb: { derived: 3780, empty: 0, missing: 0 } };
const STATES = {
  'all inline': { inline: 482, offloaded: 0, total: 482 },
  'partly offloaded': { inline: 467, offloaded: 15, total: 482 },
  'all offloaded': { inline: 0, offloaded: 482, total: 482 },
};
const OFFLOAD_PATHS = ['/api/tapestry-key/offload', '/api/tapestry-key/offload-all'];
const AMBER = 'rgb(245, 158, 11)';
const GREEN = 'rgb(34, 197, 94)';

const NODE_UUID = `39999:${TA}:fixture-word`;
const NODE_KEY = '6f1d2c3b-0a9e-4b8c-9d7e-0123456789ab';
const NODE_PATH = `/tapestry/databases/neo4j/nodes/${encodeURIComponent(NODE_UUID)}`;
const INLINE_JSON = JSON.stringify({ word: { slug: 'fixture-inline-word', name: 'Fixture inline word', wordTypes: ['word'] } });
const OFFLOADED_JSON = `lmdb:${NODE_KEY}`;
const STORED = { word: { slug: 'fixture-offloaded-word', name: 'Fixture offloaded word', wordTypes: ['word'] } };

const J = (body, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });

/** The rows each Cypher read of the two node pages gets; every other read (the Dashboard's) gets none. */
function rowsFor(cypher, json) {
  const q = String(cypher || '');
  if (/RETURN n\.uuid AS uuid/.test(q)) {
    return [{ uuid: NODE_UUID, id: 'f0'.repeat(32), name: 'Fixture word', slug: 'fixture-word', pubkey: TA, kind: 39999, created_at: 1764806400, aTag: NODE_UUID, tapestryKey: NODE_KEY, tapestryJsonUpdatedAt: 1764806400, nodeLabels: ['NostrEvent', 'ListItem'] }];
  }
  if (/RETURN t\.type AS type, t\.value AS value/.test(q)) return [{ type: 'd', value: 'fixture-word' }, { type: 'json', value: json }, { type: 'name', value: 'Fixture word' }];
  if (/elementId\(t\) AS tagId/.test(q)) return [{ tagId: '4:fixture:7' }];
  if (/RETURN j\.value AS json/.test(q)) return [{ json }];
  return [];
}

/**
 * Mock every route. `who` is null (a visitor) or a signed-in user; `offload` is what offload-status counts; `json` is
 * the fixture node's json tag value. → { offloadCalls }: every request made to either offload route.
 */
async function mock(page, { who = OWNER, offload = STATES['all inline'], json = INLINE_JSON } = {}) {
  // `settled` resolves once the app knows who the viewer is: the last read of its sign-in check is answered (the
  // profile for a signed-in viewer, the status for a visitor). A button only the owner or an admin sees appears after
  // that, so a check that none is there waits for it.
  let settle;
  const state = { offloadCalls: [], settled: new Promise((resolve) => { settle = resolve; }) };
  page.on('request', (req) => {
    const p = new URL(req.url()).pathname.replace(/\/+$/, '');
    if (OFFLOAD_PATHS.includes(p.toLowerCase())) state.offloadCalls.push(`${req.method()} ${p}`);
  });

  await page.route('**/api/**', (r) => r.fulfill(J({ success: false, error: 'not mocked by offload-guard.spec.js' })));
  await page.route('**/api/neo4j/query', (r) => {
    let cypher = '';
    try { cypher = JSON.parse(r.request().postData() || '{}').cypher || ''; } catch { /* not JSON */ }
    return r.fulfill(J({ success: true, data: rowsFor(cypher, json) }));
  });
  await page.route('**/api/strfry/scan**', (r) => r.fulfill(J({ success: true, events: [] })));
  await page.route('**/api/assistant/pubkey', (r) => r.fulfill(J({ success: true, pubkey: TA })));
  await page.route('**/api/owner/pubkey', (r) => r.fulfill(J({ success: true, pubkey: OWNER.pubkey })));
  await page.route('**/api/relays', (r) => r.fulfill(J({ success: true, aRelays: {} })));
  await page.route('**/api/assistant/roster', (r) => r.fulfill(J({ success: true, assistants: [], viewer: null })));
  await page.route('**/api/profiles**', async (r) => {
    await r.fulfill(J({ success: true, profiles: {} }));
    if (who && new URL(r.request().url()).searchParams.get('pubkeys') === who.pubkey) settle();
  });
  await page.route('**/api/auth/status', async (r) => {
    await r.fulfill(J(who ? { authenticated: true, pubkey: who.pubkey } : { authenticated: false, pubkey: null }));
    if (!who) settle();
  });
  await page.route('**/api/auth/user-classification', (r) => r.fulfill(J(who
    ? { success: true, classification: who.classification, pubkey: who.pubkey, assistantPubkey: TA }
    : { success: true, classification: 'unauthenticated', pubkey: null, assistantPubkey: null })));
  await page.route('**/api/assistant/status**', (r) => r.fulfill(J({ success: true, hasRelayKey: false, assistantPubkey: null, hasProfile: false, profile: null, profileSource: null, isOwner: false, defaults: {} })));
  await page.route('**/api/tapestry-key/status', (r) => r.fulfill(J({ success: true, data: KEYS })));
  await page.route('**/api/tapestry-key/offload-status', (r) => r.fulfill(J({ success: true, data: offload })));
  await page.route(`**/api/tapestry-key/${NODE_KEY}`, (r) => r.fulfill(J({ success: true, data: { updatedAt: 1764806400, rebuiltFrom: 'offload', data: STORED } })));
  // As the old server answered them: a page that still called a route would see it succeed.
  await page.route('**/api/tapestry-key/offload', (r) => r.fulfill(J({ success: true, data: { tapestryKey: NODE_KEY, lmdbRef: OFFLOADED_JSON, updatedAt: 1764806401 } })));
  await page.route('**/api/tapestry-key/offload-all', (r) => r.fulfill(J({ success: true, data: { offloaded: offload.inline, errors: 0, total: offload.inline } })));
  return state;
}

/** Every JS chunk the served app shell reaches, read once. */
async function bundle(request) {
  const index = await request.get('/');
  if (!index.ok()) return { text: '', why: `the app shell answered HTTP ${index.status()}` };
  const html = await index.text();
  const queue = [...html.matchAll(/(?:src|href)="([^"]+\.js)"/g)].map((m) => m[1]);
  if (queue.length === 0) return { text: '', why: 'no built JS is referenced from the app shell — run `cd ui && npm run build`.' };
  const seen = new Set();
  let text = '';
  while (queue.length && seen.size < 400) {
    const asset = queue.shift();
    if (seen.has(asset)) continue;
    seen.add(asset);
    const res = await request.get(asset);
    if (!res.ok()) continue;
    const js = await res.text();
    text += `${js}\n`;
    for (const m of js.matchAll(/["'(](\.{0,2}\/?(?:assets\/)?[\w.-]+\.js)["')]/g)) {
      const ref = m[1];
      const resolved = ref.startsWith('assets/') ? `/${ref}` : new URL(ref, new URL(asset, 'http://origin')).pathname;
      if (!seen.has(resolved)) queue.push(resolved);
    }
  }
  return { text, why: `searched ${seen.size} JS chunks` };
}

/** The Dashboard's tapestryKey card. */
const keyCard = (page) => page.locator('.dashboard-card', { hasText: 'tapestryKey' });

/** Wait until the app knows who the viewer is, and has drawn what that shows (mock's `settled`). */
async function settled(page, m) {
  let timer;
  const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('the app never finished its sign-in check')), 15000); });
  try { await Promise.race([m.settled, late]); } finally { clearTimeout(timer); }
  await page.waitForTimeout(1000);
}

async function openDashboard(page, m) {
  await page.goto('/tapestry/');
  await expect(keyCard(page), 'the Dashboard renders its tapestryKey card').toBeVisible({ timeout: 15000 });
  await expect(keyCard(page), 'and the card counts the json tags').toContainText(/\b(482|467)\b/, { timeout: 15000 });
  await settled(page, m);
}

async function openNode(page, m, { tab = '' } = {}) {
  await page.goto(`${NODE_PATH}${tab}`);
  await expect(page.locator('h1', { hasText: 'Fixture word' }), 'the node page renders the fixture node').toBeVisible({ timeout: 15000 });
  await settled(page, m);
}

/**
 * The text of the deepest elements under `scope` whose text matches `pattern` and whose colour is `colour`: what
 * reads in that colour. A container whose child also matches is passed over, so a colour is judged where it shows.
 */
async function inColour(scope, pattern, colour) {
  return scope.evaluate((root, [source, flags, rgb]) => {
    const re = new RegExp(source, flags);
    const out = [];
    for (const el of root.querySelectorAll('*')) {
      if (!re.test(el.textContent || '')) continue;
      if ([...el.children].some((c) => re.test(c.textContent || ''))) continue;
      if (getComputedStyle(el).color === rgb) out.push((el.textContent || '').trim().slice(0, 100));
    }
    return out;
  }, [pattern.source, pattern.flags.replace('g', ''), colour]);
}

test.describe('A guard on the offload (tapestry-lmdb-protocol #4)', () => {
  test.beforeEach(async () => {
    if (process.env.BRAINSTORM_SERVER_ACCESSIBLE !== 'true') {
      test.skip('Brainstorm server not accessible (set BRAINSTORM_SERVER_ACCESSIBLE=true)');
    }
  });

  /* ───────── B0 ───────── */
  test('B0: the served build reads offload-status and calls neither offload route', async ({ request, baseURL }) => {
    const { text, why } = await bundle(request);
    expect(text.includes('/api/tapestry-key/offload-status'), `the bundle served by ${baseURL} doesn't read /api/tapestry-key/offload-status (${why}): is it a build of the control panel?`).toBe(true);
    const calls = [...new Set([...text.matchAll(/\/api\/tapestry-key\/offload(?:-all)?(?![\w-])/g)].map((m) => m[0]))];
    expect(calls, `the bundle served by ${baseURL} still calls ${calls.join(' and ')} (${why})`).toEqual([]);
  });

  /* ───────── B1 — no offload on the Dashboard, for anyone, in any state ───────── */
  for (const [viewer, who] of VIEWERS) {
    for (const [label, offload] of Object.entries(STATES)) {
      test(`B1: the Dashboard offers ${viewer} no offload, with the json tags ${label} (AC2)`, async ({ page }) => {
        const m = await mock(page, { who, offload });
        page.on('dialog', (d) => d.accept());
        await openDashboard(page, m);
        await expect(page.getByRole('button', { name: /offload/i }), 'no button on the Dashboard offloads').toHaveCount(0);
        // Every button the card has, clicked, with every prompt accepted: none reaches an offload route.
        const buttons = keyCard(page).getByRole('button');
        const n = await buttons.count();
        for (let i = 0; i < n; i++) {
          await buttons.nth(i).click({ timeout: 3000 }).catch(() => {});
          await page.waitForTimeout(300);
        }
        await page.waitForTimeout(500);
        expect(m.offloadCalls, 'the Dashboard sent nothing to an offload route').toEqual([]);
      });
    }
  }

  /* ───────── B2 — the counts, and how each state reads ───────── */
  test('B2: with every json tag inline, the Dashboard counts them, and inline reads as where a tag belongs: no "still", no 🟡, no amber (AC3)', async ({ page }) => {
    const m = await mock(page, { offload: STATES['all inline'] });
    await openDashboard(page, m);
    const text = await keyCard(page).innerText();
    expect(text, 'the card counts the inline tags').toMatch(/\b482\b/);
    expect(text, 'and says they are inline').toMatch(/inline/i);
    expect(text, 'inline is not "still" inline').not.toMatch(/\bstill\b/i);
    expect(text, 'no yellow light beside the inline tags').not.toContain('🟡');
    expect(await inColour(keyCard(page), /inline/i, AMBER), 'no amber text about the inline tags').toEqual([]);
  });

  test('B2: with some json tags offloaded, the Dashboard counts both, and the offloaded ones read as a caution: in the LMDB, what a backup does with them, no green, no ✅ (AC3)', async ({ page }) => {
    const m = await mock(page, { offload: STATES['partly offloaded'] });
    await openDashboard(page, m);
    const text = await keyCard(page).innerText();
    expect(text, 'the card counts the inline tags').toMatch(/\b467\b/);
    expect(text, 'and the offloaded ones').toMatch(/\b15\b/);
    expect(text, 'inline is not "still" inline').not.toMatch(/\bstill\b/i);
    expect(text, 'it says the offloaded ones are in the LMDB').toMatch(/LMDB/);
    expect(text, 'and what a backup does with them').toMatch(/backup/i);
    expect(text, 'no ✅ beside them').not.toContain('✅');
    expect(await inColour(keyCard(page), /offloaded/i, GREEN), 'no green text about the offloaded tags').toEqual([]);
  });

  test('B2: with every json tag offloaded, they read as a caution, not a success: in the LMDB, what a backup does with them, no green, no ✅, no green light of their own (AC3)', async ({ page }) => {
    const m = await mock(page, { offload: STATES['all offloaded'] });
    await openDashboard(page, m);
    const text = await keyCard(page).innerText();
    expect(text, 'the card counts the offloaded tags').toMatch(/\b482\b/);
    expect(text, 'it says they are in the LMDB').toMatch(/LMDB/);
    expect(text, 'and what a backup does with them').toMatch(/backup/i);
    expect(text, 'no ✅ beside them').not.toContain('✅');
    expect(await inColour(keyCard(page), /offloaded/i, GREEN), 'no green text about the offloaded tags').toEqual([]);
    // The card's first line keeps its own 🟢 for "every node has a tapestryKey"; the offloaded tags get none.
    expect((text.match(/🟢/gu) || []).length, 'no green light for the offloaded tags').toBeLessThanOrEqual(1);
  });

  /* ───────── B3 — a node's Overview page ───────── */
  for (const [viewer, who] of VIEWERS) {
    test(`B3: a node's Overview page offers ${viewer} no offload of an inline json tag, and inline is not amber (AC2, AC3)`, async ({ page }) => {
      const m = await mock(page, { who, json: INLINE_JSON });
      await openNode(page, m);
      const row = page.locator('.detail-row', { hasText: /inline/i });
      await expect(row, 'the page says the json tag is inline').toBeVisible({ timeout: 15000 });
      await page.waitForTimeout(1000); // the json tag's elementId read, which showed the button
      await expect(page.getByRole('button', { name: /offload/i }), 'no button on the page offloads').toHaveCount(0);
      expect(await inColour(row, /inline/i, AMBER), 'no amber text about the inline tag').toEqual([]);
      expect(m.offloadCalls, 'the page sent nothing to an offload route').toEqual([]);
    });
  }

  test('B3: a node\'s Overview page shows an offloaded json tag as a caution: in the LMDB, what a backup does with it, no ✅, no green (AC3)', async ({ page }) => {
    const m = await mock(page, { who: OWNER, json: OFFLOADED_JSON });
    await openNode(page, m);
    const row = page.locator('.detail-row', { hasText: /LMDB/ });
    await expect(row, 'the page says the json tag is in the LMDB').toBeVisible({ timeout: 15000 });
    const text = await row.innerText();
    expect(text, 'no ✅ beside it').not.toContain('✅');
    expect(text, 'it says what a backup does with it').toMatch(/backup/i);
    expect(await inColour(row, /LMDB|offload/i, GREEN), 'no green text about the offloaded tag').toEqual([]);
    await expect(page.getByRole('button', { name: /offload/i }), 'no button on the page offloads').toHaveCount(0);
  });

  /* ───────── B4 — an offloaded tag still reads ───────── */
  test('B4: a node\'s JSON page shows an offloaded json tag\'s stored JSON (AC4)', async ({ page }) => {
    const m = await mock(page, { who: null, json: OFFLOADED_JSON });
    await openNode(page, m, { tab: '/json' });
    await expect(page.locator('pre', { hasText: 'fixture-offloaded-word' }).first(), 'the stored JSON is on the page').toBeVisible({ timeout: 15000 });
  });
});
