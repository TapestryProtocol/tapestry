const { test, expect } = require('@playwright/test');
const SEEDED = require('./fixtures/firmware-explorer-seeded.json');

/**
 * graph-operations-first-slice #96: the Firmware page shows the firmware installed in the graph — the browser class.
 *
 * Story: engineering-team/stories/graph-operations-first-slice/96-status-and-explorer-read-the-graph.md (AC9)
 * ADR:   engineering-team/decisions/graph-operations-first-slice/0096-status-and-explorer-read-the-graph.md (Decision 10)
 * Plan:  engineering-team/stories/graph-operations-first-slice/96-status-and-explorer-read-the-graph.test-plan.md
 * Node half: test/operations/firmware-routes-read-graph.test.js (RG12 pins the fixture below to the real routes'
 * answers over a seeded graph with no firmware folder).
 *
 *   B0 — the served origin runs a build that has this story's page (its words in place of a missing version).  [prerequisite]
 *   B1 — the Owner opens the Firmware page under Settings: the header line shows v1.0.0, 41 concepts and the fixture's
 *        count of relationship types.                                                                        [AC9]
 *   B2 — the install banner says all 41 concepts are installed and shows v1.0.0.                             [AC9]
 *   B3 — the list shows word; clicking it asks GET /api/firmware/concept/word once, and the page shows the eight core
 *        nodes' names from the fixture.                                                                     [AC9]
 *   B4 — with the manifest's version and install-status's activeVersion null, "vnull" is nowhere on the page, and the
 *        header line still shows 41 concepts.                                                               [AC9]
 *   B5 — no category filter, no Integrations divider and no Enumerations tab are drawn, and no request reached a
 *        route this spec doesn't answer.                                                                    [AC9]
 *   Review round 1, finding 7:
 *   B4 also: the banner reads "All 41 concepts are installed." and "(v)" is nowhere on the page.
 *   B6 — not installed, with no version recorded: the summary heading says so, and neither "vnull" nor "(v)" is drawn.
 *   B7 — the page says what the concepts are: with a list (the fixture's SEEDED answers) one line names the list; with
 *        none (its TODAY answers, the kernel's slugs: 17 since tapestry joined the table) the line says they are the
 *        kernel's, and gives their count.
 *
 * ── Fixed here (test plan B0) ────────────────────────────────────────────────────────────────────────────────────
 * The page's words in place of a missing version: NO_VERSION below. The words that say what the concepts are: BASIS_LIST
 * and BASIS_KERNEL below.
 *
 * ── Hermetic by construction ─────────────────────────────────────────────────────────────────────────────────────
 * Every /api route is mocked. The catch-all is registered FIRST (so every later route wins), answers 599 and is
 * counted. The three firmware GET routes and GET /api/firmware/concept/word answer from
 * tests/brainstorm/fixtures/firmware-explorer-seeded.json; another concept's route answers that concept as not
 * installed, built from the fixture's manifest entry, because the page loads the first concept in the manifest when it
 * opens. App routes (/tapestry/**) are answered with the served app shell, so client routing works on a static server.
 *
 * ── Running it ───────────────────────────────────────────────────────────────────────────────────────────────────
 *   cd ui && npx vite build --outDir ../tmp/fwx-dist --emptyOutDir
 *   cd tmp/fwx-dist && python3 -m http.server 4176 --bind 127.0.0.1      (background)
 *   BRAINSTORM_SERVER_ACCESSIBLE=true BRAINSTORM_BASE_URL=http://localhost:4176 \
 *     npx playwright test tests/brainstorm/firmware-explorer-reads-graph.spec.js --project=chromium
 */

const OWNER = { pubkey: 'a0'.repeat(32), classification: 'owner', assistantPubkey: 'a1'.repeat(32) };
const URL_PATH = '/tapestry/settings/firmware';
const NO_VERSION = 'no version recorded';
const BASIS_LIST = 'These are the concepts in the installed-firmware list in the graph.';
const BASIS_KERNEL = (n) => `The graph holds no installed-firmware list, so these are the kernel's ${n} concepts.`;

const json = (body, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });
const squash = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const copy = (x) => JSON.parse(JSON.stringify(x));

/** Mock every route the page and its frame ask; `fixture` is the routes' answers. → { log }. */
async function mock(page, fixture = SEEDED) {
  const log = { api: [], unmocked: [], concept: {} };
  page.on('request', (req) => {
    const u = new URL(req.url());
    if (u.pathname.startsWith('/api/')) log.api.push(`${req.method()} ${u.pathname}`);
  });
  await page.route('**/api/**', (r) => {
    log.unmocked.push(`${r.request().method()} ${new URL(r.request().url()).pathname}`);
    return r.fulfill(json({ success: false, error: 'not mocked by firmware-explorer-reads-graph.spec.js' }, 599));
  });
  await page.route('**/tapestry/**', async (r) => {
    if (r.request().resourceType() !== 'document') return r.fallback();
    const shell = await r.fetch({ url: new URL('/', r.request().url()).href });
    return r.fulfill({ response: shell });
  });
  // The frame around every page, as the Settings specs answer it.
  await page.route('**/api/neo4j/**', (r) => r.fulfill(json({ success: true, data: [], records: [] })));
  await page.route('**/api/strfry/scan**', (r) => r.fulfill(json({ success: true, events: [] })));
  await page.route('**/api/assistant/pubkey', (r) => r.fulfill(json({ success: true, pubkey: 'aa'.repeat(32) })));
  await page.route('**/api/owner/pubkey', (r) => r.fulfill(json({ success: true, pubkey: OWNER.pubkey })));
  await page.route('**/api/relays', (r) => r.fulfill(json({ success: true, aRelays: {} })));
  await page.route('**/api/status', (r) => r.fulfill(json({ success: true })));
  await page.route('**/api/user-prefs', (r) => r.fulfill(json({ success: true, preferences: {} })));
  await page.route('**/api/assistant/roster', (r) => r.fulfill(json({ success: true, assistants: [], viewer: null })));
  await page.route('**/api/profiles**', (r) => r.fulfill(json({ success: true, profiles: {} })));
  await page.route('**/api/auth/status', (r) => r.fulfill(json({ authenticated: true, pubkey: OWNER.pubkey })));
  await page.route('**/api/auth/user-classification', (r) => r.fulfill(json({ success: true, classification: OWNER.classification, pubkey: OWNER.pubkey, assistantPubkey: OWNER.assistantPubkey })));
  await page.route('**/api/assistant/attention**', (r) => r.fulfill(json({ success: true, signedIn: true, hasAssistant: false, actions: {} })));
  await page.route('**/api/setup/status**', (r) => r.fulfill(json({ success: true, signedIn: true, steps: {} })));
  await page.route('**/api/settings', (r) => r.fulfill(json({ success: true, settings: { aRelays: {} }, defaults: { aRelays: {} }, overrides: {}, settingsPath: '/tmp/settings.json' })));
  // The page's own reads. The constraints route answers in the shape the page reads (constraintsTimestamp).
  await page.route('**/api/status/neo4j-constraints', (r) => r.fulfill(json({ success: true, constraintsTimestamp: 1 })));
  await page.route('**/api/firmware/manifest', (r) => r.fulfill(json(fixture.manifest)));
  await page.route('**/api/firmware/versions', (r) => r.fulfill(json(fixture.versions)));
  await page.route('**/api/firmware/install-status', (r) => r.fulfill(json(fixture.installStatus)));
  await page.route('**/api/firmware/concept/*', (r) => {
    const slug = decodeURIComponent(new URL(r.request().url()).pathname.split('/').pop());
    log.concept[slug] = (log.concept[slug] || 0) + 1;
    if (fixture.concept[slug]) return r.fulfill(json(fixture.concept[slug]));
    const entry = fixture.manifest.concepts.find((c) => c.slug === slug);
    if (!entry) return r.fulfill(json({ success: false, error: `"${slug}" is not a firmware concept` }));
    return r.fulfill(json({ success: true, slug, name: entry.name, description: entry.description, installed: false, nodes: {} }));
  });
  return { log };
}

async function open(page) {
  await page.goto(URL_PATH);
  await page.locator('.firmware-explorer').first().waitFor({ timeout: 20000 });
  await page.locator('.firmware-header').first().waitFor({ timeout: 20000 });
  return page.locator('.firmware-explorer').first();
}

async function bundleContains(request, needle) {
  const index = await request.get('/');
  if (!index.ok()) return { found: false, why: `the app shell answered HTTP ${index.status()}` };
  const html = await index.text();
  const queue = [...html.matchAll(/(?:src|href)="([^"]+\.js)"/g)].map((m) => m[1]);
  if (queue.length === 0) return { found: false, why: 'no built JS is referenced from the app shell — is this a built UI?' };
  const seen = new Set();
  while (queue.length && seen.size < 400) {
    const asset = queue.shift();
    if (seen.has(asset)) continue;
    seen.add(asset);
    const res = await request.get(asset);
    if (!res.ok()) continue;
    const js = await res.text();
    if (js.includes(needle)) return { found: true };
    for (const m of js.matchAll(/["'(](\.{0,2}\/?(?:assets\/)?[\w.-]+\.js)["')]/g)) {
      const ref = m[1];
      const resolved = ref.startsWith('assets/') ? `/${ref}` : new URL(ref, new URL(asset, 'http://origin')).pathname;
      if (!seen.has(resolved)) queue.push(resolved);
    }
  }
  return { found: false, why: `searched ${seen.size} JS chunks` };
}

const headerLine = (page) => page.locator('.firmware-header .firmware-version').first();

test.describe('The Firmware page shows the firmware installed in the graph (graph-operations-first-slice #96)', () => {
  test.beforeEach(async () => {
    if (process.env.BRAINSTORM_SERVER_ACCESSIBLE !== 'true') test.skip('Brainstorm server not accessible (set BRAINSTORM_SERVER_ACCESSIBLE=true)');
  });

  test('B0: the served origin runs a build that has this story\'s Firmware page', async ({ request, baseURL }) => {
    const { found, why } = await bundleContains(request, NO_VERSION);
    expect(found, `the bundle served by ${baseURL} does not carry "${NO_VERSION}" (${why}). Rebuild the UI, or the story is not built yet.`).toBe(true);
  });

  test('B1: the header line shows v1.0.0, 41 concepts and the fixture\'s count of relationship types (AC9)', async ({ page }) => {
    await mock(page);
    await open(page);
    const line = squash(await headerLine(page).innerText());
    expect(line).toContain('v1.0.0');
    expect(line).toContain('41 concepts');
    expect(line).toContain(`${SEEDED.manifest.relationshipTypes.length} relationship types`);
  });

  test('B2: the install banner says all 41 concepts are installed and shows v1.0.0 (AC9)', async ({ page }) => {
    await mock(page);
    const main = await open(page);
    await expect(main.getByText('All 41 concepts are installed (v1.0.0).', { exact: true })).toBeVisible();
  });

  test('B3: clicking word asks for its concept once, and the page shows its eight core nodes\' names (AC9)', async ({ page }) => {
    const { log } = await mock(page);
    const main = await open(page);
    const word = main.locator('.firmware-concept-btn', { hasText: /^word$/ });
    await expect(word).toHaveCount(1);
    const before = log.concept.word || 0;
    await word.click();
    await expect.poll(() => (log.concept.word || 0) - before).toBe(1);
    const overview = main.locator('.firmware-overview');
    await expect(overview).toBeVisible();
    const text = squash(await overview.innerText());
    const nodes = SEEDED.concept.word.nodes;
    for (const key of ['header', 'superset', 'schema', 'primaryProperty', 'properties', 'ptGraph', 'coreGraph', 'conceptGraph']) {
      expect(nodes[key] && nodes[key].name, `the fixture names word's ${key}`).toBeTruthy();
      expect(text, `word's ${key}`).toContain(squash(nodes[key].name));
    }
    expect(log.concept.word, 'word is asked once').toBe(1);
  });

  test('B4: with no version recorded, "vnull" is nowhere and the header line still counts 41 concepts (AC9)', async ({ page }) => {
    const fixture = copy(SEEDED);
    fixture.manifest.version = null;
    fixture.installStatus.activeVersion = null;
    await mock(page, fixture);
    await open(page);
    const main = page.locator('.firmware-explorer').first();
    await expect(main.getByText('All 41 concepts are installed.', { exact: true })).toBeVisible();
    const body = await page.locator('body').innerText();
    expect(body).not.toContain('vnull');
    expect(body).not.toContain('null concepts');
    expect(body).not.toContain('(v)');
    const line = squash(await headerLine(page).innerText());
    expect(line).toContain('41 concepts');
    expect(line).toContain(NO_VERSION);
  });

  test('B5: no category filter and no Enumerations tab; no request reached a route this spec doesn\'t answer (AC9)', async ({ page }) => {
    const { log } = await mock(page);
    const main = await open(page);
    const selects = main.locator('select');
    const n = await selects.count();
    for (let i = 0; i < n; i += 1) {
      const first = squash(await selects.nth(i).locator('option').first().innerText().catch(() => ''));
      expect(first.startsWith('All ('), `select ${i} is not a category filter`).toBe(false);
    }
    await expect(main.locator('.firmware-concept-btn', { hasText: 'Enumerations' })).toHaveCount(0);
    await expect(main.locator('.firmware-sidebar-divider', { hasText: 'Integrations' })).toHaveCount(0);
    await page.waitForTimeout(500);
    expect(log.unmocked, 'the 599 catch-all was never hit').toEqual([]);
  });

  test('B6: not installed, with no version recorded: the summary heading says so, and neither "vnull" nor "(v)" is drawn (AC9)', async ({ page }) => {
    const fixture = copy(SEEDED);
    fixture.manifest.version = null;
    Object.assign(fixture.installStatus, { installed: false, partial: false, installedCount: 0, missing: fixture.manifest.concepts.map((c) => c.slug), installedSlugs: [], activeVersion: null });
    await mock(page, fixture);
    const main = await open(page);
    await expect(main.getByText(`Active Firmware Summary (${NO_VERSION})`, { exact: true })).toBeVisible();
    const body = await page.locator('body').innerText();
    expect(body).not.toContain('vnull');
    expect(body).not.toContain('(v)');
  });

  test('B7: the page says what the concepts are: the installed-firmware list\'s, or with none the kernel\'s slugs (AC9)', async ({ page }) => {
    await mock(page);
    let main = await open(page);
    await expect(main.locator('.firmware-basis')).toHaveText(BASIS_LIST);
    expect(SEEDED.today && SEEDED.today.manifest.basis, 'the fixture holds the routes\' TODAY answers').toBe('kernel');
    const today = { ...copy(SEEDED), manifest: copy(SEEDED.today.manifest), installStatus: copy(SEEDED.today.installStatus) };
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await mock(page, today);
    main = await open(page);
    const k = SEEDED.today.manifest.concepts.length;
    await expect(main.locator('.firmware-basis')).toHaveText(BASIS_KERNEL(k));
    const line = squash(await headerLine(page).innerText());
    expect(line).toContain(`${k} concepts`);
  });
});
