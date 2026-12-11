const { test, expect } = require('@playwright/test');
const FX = require('./fixtures/tapestries-seeded.json');

/**
 * graph-operations-first-slice #113: the Tapestries pages read the instance's concepts from the graph — the browser class.
 *
 * Story: engineering-team/stories/graph-operations-first-slice/113-tapestries-pages-read-the-graph.md (AC11)
 * ADR:   engineering-team/decisions/graph-operations-first-slice/0113-tapestries-pages-read-the-graph.md (Decision 11)
 * Plan:  engineering-team/stories/graph-operations-first-slice/113-tapestries-pages-read-the-graph.test-plan.md
 * Node half: test/operations/tapestries-routes-read-graph.test.js (TR15 pins the fixture below to the real handlers'
 * answers over a graph seed-firmware filled alone, with no firmware folder).
 *
 *   B0  — the served origin runs a build that has this story's pages (the line of AC8).                   [prerequisite]
 *   B1  — with no header letter in the relay, Create New Tapestry offers dog and word; the Tapestry published names dog
 *         and imports its concept graph at the address the graph holds.                                         [AC2]
 *   B2  — the picker makes no relay scan for kind 39998.                                                        [AC1]
 *   B3  — an older header letter's name, and a header letter the graph lacks, are not offered.                  [AC3]
 *   B4  — the Tapestry's page shows word and dog with their graphs, from one node-json read and no core-nodes read,
 *         and asks the relay for neither concept graph.                                                    [AC2, AC5]
 *   B5  — an older concept-graph letter in the relay is never read.                                             [AC3]
 *   B6  — another author's concept graph the graph lacks is read from its letter, and only it.                  [AC6]
 *   B7  — an import with no member node resolves from the graph.                                                [AC5]
 *   B8  — with Neo4j down (every concept-graph read answers as the handlers do then), the Tapestry's page says it shows
 *         what the relay holds, its add control says it could not load concepts, and the create form says it could
 *         not read the tapestry concept and draws no form.                                               [AC8, AC14]
 *   B9  — over an empty graph the create form says the tapestry concept is not installed and draws no form, and the
 *         add control on a Tapestry's page offers nothing; over the kernel's table the form offers them.        [AC7]
 *   B10 — the directory scans and reads by the tapestry concept's address the server gave.                     [AC13]
 *   B11 — with the tapestry concept not installed, both pages say so; Tapestries under another author's concept are
 *         still listed.                                                                                        [AC14]
 *   B12 — with the tapestry concept's read failing before it reaches the server (a gateway's 502), both pages say
 *         so, neither stays loading, and the create form doesn't also say not installed.                       [AC14]
 *   B13 — with Neo4j down, View Tapestries lists the own Tapestries from the relay, at the address the failed answer
 *         gave, and says so; with the graph up it doesn't say so.                       [AC14; review finding 1]
 *   B14 — a Tapestry made with the owner's own key is tagged with the address the server gave.
 *                                                                                      [AC13; review finding 3]
 *   Every case ends with no request reaching a route this spec doesn't answer.
 *
 * ── Hermetic by construction ─────────────────────────────────────────────────────────────────────────────────────
 * Every /api route is mocked. The catch-all is registered FIRST (so every later route wins), answers 599 and is
 * counted. The concept-graph reads answer from tests/brainstorm/fixtures/tapestries-seeded.json, its `down` section
 * (status and body) when Neo4j is down. The tapestry concept is mocked at MOVED, an address the kernel rule would never
 * build, so a page that builds the address itself scans and tags with another value, and fails; the down answer's
 * address is moved the same way. App routes (/tapestry/**) are answered with the served app shell.
 *
 * ── Running it ───────────────────────────────────────────────────────────────────────────────────────────────────
 *   cd ui && npx vite build --outDir ../tmp/tapestries-dist --emptyOutDir
 *   cd tmp/tapestries-dist && python3 -m http.server 4177 --bind 127.0.0.1      (background)
 *   BRAINSTORM_SERVER_ACCESSIBLE=true BRAINSTORM_BASE_URL=http://localhost:4177 \
 *     npx playwright test tests/brainstorm/tapestries-pages-read-graph.spec.js --project=chromium
 */

const TA = FX.ta;
const OTHER = 'ee'.repeat(32);
const OWNER = { pubkey: 'a0'.repeat(32), classification: 'owner', assistantPubkey: 'a1'.repeat(32) };
const MOVED = `39998:${OTHER}:tapestry-moved`;
const GRAPH_FAILED = "The graph couldn't be read, so this page shows what the relay holds.";
const NOT_INSTALLED_INDEX = 'The tapestry concept is not installed on this instance, so it has no Tapestries of its own.';
const NOT_INSTALLED_NEW = "The tapestry concept is not installed on this instance, so a Tapestry can't be made here.";
const CONCEPT_FAILED = 'Could not read the tapestry concept:';
const RELAY_LISTED = "The graph couldn't be read, so this list shows only the Tapestries the relay holds under this instance's tapestry concept.";
const URL_NEW = '/tapestry/tapestries/new';
const URL_INDEX = '/tapestry/tapestries';
const D_TAG = 'tapestry-seeded-a1b2c3d4';
const URL_DETAIL = `/tapestry/tapestries/${encodeURIComponent(`39999:${TA}:${D_TAG}`)}`;

const header = (slug, ta = TA) => `39998:${ta}:${slug}`;
const cg = (slug, ta = TA) => `39999:${ta}:${slug}-concept-graph`;
const json = (body, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });
const tagOf = (ev, name) => (ev.tags.find((t) => t[0] === name) || [])[1];
const MOVED_CONCEPT = { success: true, slug: 'tapestry', installed: true, address: MOVED, basis: 'list' };

/** A letter: an addressable event signed by `pubkey`, its JSON in the json tag. */
const letter = (kind, dTag, body, pubkey = TA, extra = []) => ({
  id: 'f'.repeat(64), pubkey, kind, created_at: 1790000000,
  tags: [['d', dTag], ['name', dTag], ...extra, ['json', JSON.stringify(body)]],
  content: '', sig: '0'.repeat(128),
});

/** A member concept as the fixture's graph names it. */
function memberOf(slug) {
  const h = FX.seeded.conceptHeaders.headers.find((x) => x.handle === header(slug));
  if (!h) throw new Error(`the fixture has no header for ${slug}`);
  return { slug: h.json.word.slug, uuid: h.handle, name: (h.json.conceptHeader && h.json.conceptHeader.oNames && h.json.conceptHeader.oNames.singular) || h.name };
}
const fixtureGraph = (slug) => FX.seeded.nodeJson.nodes.find((n) => n.uuid === cg(slug)).json.graph;

/** The Tapestry the detail page reads: `members` its member concepts, `imports` the concept graphs it imports. */
function element({ members = ['word', 'dog'], imports = members, extraImports = [] } = {}) {
  return letter(39999, D_TAG, {
    word: { slug: 'seeded', name: 'Seeded', wordTypes: ['word'] },
    tapestry: { slug: 'seeded', title: 'Seeded', description: 'a Tapestry over a seeded firmware' },
    graph: {
      graphType: 'tapestry',
      nodes: members.map(memberOf),
      relationshipTypes: [], relationships: [],
      imports: [...imports.map((s) => ({ slug: `concept-graph-for-${s}`, uuid: cg(s) })), ...extraImports],
    },
  }, TA, [['z', MOVED]]);
}
const graphOf = (ev) => JSON.parse(tagOf(ev, 'json')).graph;

const headerBody = (singular) => ({
  word: { slug: `concept-header-for-the-concept-of-${singular}s`, name: `concept header for the concept of ${singular}s` },
  conceptHeader: { oNames: { singular, plural: `${singular}s` }, oSlugs: { singular, plural: `${singular}s` } },
});
const OLD_DOG_HEADER = letter(39998, 'dog', headerBody('hound'));
const COW_HEADER = letter(39998, 'cow', headerBody('cow'));
const OLD_DOG_GRAPH = letter(39999, 'dog-concept-graph', {
  graph: { nodes: [1, 2, 3, 4, 5].map((i) => ({ slug: `old-${i}`, uuid: `39999:${TA}:old-${i}` })), relationshipTypes: [], relationships: [], imports: [] },
});
const CAT_GRAPH = letter(39999, 'cat-concept-graph', {
  graph: {
    nodes: [{ slug: 'cat-header', uuid: header('cat', OTHER) }, { slug: 'cat-superset', uuid: `39999:${OTHER}:cat-superset` }],
    relationshipTypes: [{ slug: 'IS_THE_CONCEPT_FOR' }],
    relationships: [{ nodeFrom: { slug: 'cat-header' }, relationshipType: { slug: 'IS_THE_CONCEPT_FOR' }, nodeTo: { slug: 'cat-superset' } }],
    imports: [],
  },
}, OTHER);
const CAT_IMPORT = { slug: 'concept-graph-for-cat', uuid: cg('cat', OTHER) };

/** The counts the integration graph prints for these graph blocks: distinct node slugs, distinct from|type|to. */
function expected(graphs) {
  const nodes = new Set();
  const rels = new Set();
  for (const g of graphs) {
    for (const n of g.nodes || []) if (n && n.slug) nodes.add(n.slug);
    for (const r of g.relationships || []) rels.add(`${r.nodeFrom && r.nodeFrom.slug}|${r.relationshipType && r.relationshipType.slug}|${r.nodeTo && r.nodeTo.slug}`);
  }
  return new RegExp(`\\b${nodes.size} nodes\\s*·\\s*${rels.size} edges`);
}

/** Answer a scan as a relay would: every given field of the filter must match. */
function matches(ev, f) {
  if (f.kinds && !f.kinds.includes(ev.kind)) return false;
  if (f.authors && !f.authors.includes(ev.pubkey)) return false;
  if (f['#d'] && !f['#d'].includes(tagOf(ev, 'd'))) return false;
  if (f['#z'] && !f['#z'].includes(tagOf(ev, 'z'))) return false;
  return true;
}

/** The answers of FX.down, as the handlers give them with Neo4j down, the tapestry concept's address moved to MOVED. */
function downAnswers() {
  const d = FX.down;
  if (!d) throw new Error('the fixture has no down section: run test/operations/tapestries-routes-read-graph.test.js with UPDATE_FIXTURES=1');
  const concept = JSON.parse(JSON.stringify(d.tapestryConcept));
  if (concept.body && concept.body.address === header('tapestry')) concept.body.address = MOVED;
  return { conceptHeaders: d.conceptHeaders, tapestryConcept: concept, nodeJson: d.nodeJson };
}

/**
 * Mock every route the pages and their frame ask. opts: fx (the fixture section the graph answers from), relay (the
 * relay's events), down (Neo4j down: the concept-graph reads answer FX.down's status and body, and the directory's graph
 * read 500), tapestryConcept (the firmware-concept answer), gateway (that read answers a gateway's 502 page), heldRows
 * (the directory's graph read). → log.
 */
async function mock(page, { fx = FX.seeded, relay = [], down = false, tapestryConcept = MOVED_CONCEPT, gateway = false, heldRows = [] } = {}) {
  const D = down ? downAnswers() : null;
  const answer = (x) => json(x.body, x.status);
  const log = { unmocked: [], scans: [], graph: [], published: [], queries: [] };
  await page.route('**/api/**', (r) => {
    log.unmocked.push(`${r.request().method()} ${new URL(r.request().url()).pathname}`);
    return r.fulfill(json({ success: false, error: 'not mocked by tapestries-pages-read-graph.spec.js' }, 599));
  });
  await page.route('**/tapestry/**', async (r) => {
    if (r.request().resourceType() !== 'document') return r.fallback();
    const shell = await r.fetch({ url: new URL('/', r.request().url()).href });
    return r.fulfill({ response: shell });
  });
  // The frame around every page.
  await page.route('**/api/assistant/pubkey', (r) => r.fulfill(json({ success: true, pubkey: TA })));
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
  await page.route('**/api/publish-policy', (r) => r.fulfill(json({ success: true, allowExternalPublish: false })));
  await page.route('**/api/settings', (r) => r.fulfill(json({ success: true, settings: { aRelays: {} }, defaults: { aRelays: {} }, overrides: {}, settingsPath: '/tmp/settings.json' })));
  // The relay.
  await page.route('**/api/strfry/scan**', (r) => {
    let filter = {};
    try { filter = JSON.parse(new URL(r.request().url()).searchParams.get('filter') || '{}'); } catch { /* an empty filter */ }
    log.scans.push(filter);
    return r.fulfill(json({ success: true, events: relay.filter((ev) => matches(ev, filter)) }));
  });
  await page.route('**/api/strfry/publish', (r) => {
    const body = r.request().postDataJSON();
    log.published.push(body);
    return r.fulfill(json({ success: true, event: { ...(body.event || {}), id: 'e'.repeat(64), sig: '0'.repeat(128), pubkey: TA } }));
  });
  // The directory's graph read (ADR tapestries/0009), and any other read of the frame's.
  await page.route('**/api/neo4j/**', (r) => {
    let body = {};
    try { body = r.request().postDataJSON() || {}; } catch { /* no body */ }
    log.queries.push(body);
    if (down) return r.fulfill(json({ success: false, error: 'Neo4j is unavailable' }, 500));
    const held = typeof body.cypher === 'string' && body.cypher.includes('$ownConcept');
    return r.fulfill(json({ success: true, data: held ? heldRows : [], records: [] }));
  });
  // The graph.
  await page.route('**/api/concept-graph/**', (r) => {
    const u = new URL(r.request().url());
    const p = u.pathname;
    if (p.startsWith('/api/concept-graph/firmware-concept/')) {
      log.graph.push({ path: p });
      if (gateway) return r.fulfill({ status: 502, contentType: 'text/html', body: '<html><body><h1>502 Bad Gateway</h1></body></html>' });
      if (D) return r.fulfill(answer(D.tapestryConcept));
      return r.fulfill(json(tapestryConcept));
    }
    const uuids = u.searchParams.getAll('uuid');
    log.graph.push({ path: p, uuids });
    if (D && p === '/api/concept-graph/concept-headers') return r.fulfill(answer(D.conceptHeaders));
    if (D) return r.fulfill(answer(D.nodeJson));
    if (p === '/api/concept-graph/concept-headers') return r.fulfill(json(fx.conceptHeaders));
    if (p === '/api/concept-graph/node-json') {
      const known = (fx.nodeJson && fx.nodeJson.nodes) || [];
      const nodes = [...new Set(uuids)].map((uuid) => known.find((n) => n.uuid === uuid) || { uuid, json: null });
      return r.fulfill(json({ success: true, count: nodes.length, nodes }));
    }
    const core = p.match(/^\/api\/concept-graph\/node\/(.+)\/core-nodes$/);
    if (core) {
      const handle = decodeURIComponent(core[1]);
      return r.fulfill(json((fx.coreNodes && fx.coreNodes[handle]) || { success: true, handle, found: false, nodes: {} }));
    }
    log.unmocked.push(`GET ${p}`);
    return r.fulfill(json({ success: false, error: 'not mocked by tapestries-pages-read-graph.spec.js' }, 599));
  });
  return log;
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

const search = (page) => page.getByRole('textbox', { name: /search concepts/i });
const option = (page, name) => page.getByRole('button', { name: `Add ${name}`, exact: true });
const nodeJsonReads = (log) => log.graph.filter((g) => g.path === '/api/concept-graph/node-json');
const coreNodeReads = (log) => log.graph.filter((g) => /\/core-nodes$/.test(g.path));
const scansFor = (log, dTag) => log.scans.filter((f) => Array.isArray(f['#d']) && f['#d'].includes(dTag));
const publishedGraph = (body) => JSON.parse(body.event.tags.find((t) => t[0] === 'json')[1]).graph;

async function openNew(page) {
  await page.goto(URL_NEW);
  await page.waitForLoadState('networkidle');
}
async function openDetail(page) {
  await page.goto(URL_DETAIL);
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('button', { name: 'word', exact: true })).toBeVisible({ timeout: 15000 });
}
async function noneUnmocked(page, log) {
  await page.waitForTimeout(300);
  expect(log.unmocked, 'the 599 catch-all was never hit').toEqual([]);
}

test.describe('The Tapestries pages read the instance\'s concepts from the graph (graph-operations-first-slice #113)', () => {
  test.beforeEach(async () => {
    if (process.env.BRAINSTORM_SERVER_ACCESSIBLE !== 'true') test.skip('Brainstorm server not accessible (set BRAINSTORM_SERVER_ACCESSIBLE=true)');
  });

  test('B0: the served origin runs a build that has this story\'s pages', async ({ request, baseURL }) => {
    const { found, why } = await bundleContains(request, GRAPH_FAILED);
    expect(found, `the bundle served by ${baseURL} does not carry "${GRAPH_FAILED}" (${why}). Rebuild the UI, or the story is not built yet.`).toBe(true);
  });

  test('B1, B10: with no header letter, the picker offers dog and word; the Tapestry names dog, imports its graph\'s address, and is tagged MOVED (AC2, AC13)', async ({ page }) => {
    const log = await mock(page, { relay: [] });
    await openNew(page);
    await search(page).fill('word');
    await expect(option(page, 'word')).toBeVisible({ timeout: 10000 });
    await search(page).fill('dog');
    await expect(option(page, 'dog')).toBeVisible({ timeout: 10000 });
    await option(page, 'dog').click();
    await page.getByPlaceholder(/tapestry for dog/i).fill('Dogs');
    await page.getByRole('button', { name: /create tapestry/i }).click();
    await expect.poll(() => log.published.length, { timeout: 10000 }).toBe(1);
    const g = publishedGraph(log.published[0]);
    expect(g.nodes.map((n) => n.uuid)).toEqual([header('dog')]);
    const dogGraph = FX.seeded.nodeJson.nodes.find((n) => n.uuid === cg('dog'));
    expect(dogGraph, 'the fixture holds dog\'s concept graph').toBeTruthy();
    expect(g.imports.map((i) => i.uuid)).toEqual([dogGraph.uuid]);
    expect(log.published[0].event.tags.filter((t) => t[0] === 'z')).toEqual([['z', MOVED]]);
    await noneUnmocked(page, log);
  });

  test('B2: the picker makes no relay scan for kind 39998 (AC1)', async ({ page }) => {
    const log = await mock(page);
    await openNew(page);
    await search(page).fill('dog');
    await expect(option(page, 'dog')).toBeVisible({ timeout: 10000 });
    expect(log.scans.filter((f) => Array.isArray(f.kinds) && f.kinds.includes(39998))).toEqual([]);
    await noneUnmocked(page, log);
  });

  test('B3: an older header letter\'s name, and a header only a letter names, are not offered; the graph\'s dog is (AC3)', async ({ page }) => {
    const log = await mock(page, { relay: [OLD_DOG_HEADER, COW_HEADER] });
    await openNew(page);
    await search(page).fill('dog');
    await expect(option(page, 'dog')).toBeVisible({ timeout: 10000 });
    for (const q of ['hound', 'cow']) {
      await search(page).fill(q);
      await expect(page.getByText(/No concepts match/)).toBeVisible({ timeout: 10000 });
    }
    await noneUnmocked(page, log);
  });

  test('B4: the Tapestry\'s page shows word and dog with their graphs, from one node-json read and no core-nodes read (AC2, AC5)', async ({ page }) => {
    const el = element();
    const log = await mock(page, { relay: [el] });
    await openDetail(page);
    await expect(page.getByRole('button', { name: 'dog', exact: true })).toBeVisible();
    await expect(page.getByText(expected([graphOf(el), fixtureGraph('word'), fixtureGraph('dog')]))).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(GRAPH_FAILED)).toHaveCount(0);
    const reads = nodeJsonReads(log);
    expect(reads.length).toBe(1);
    expect([...reads[0].uuids].sort()).toEqual([cg('word'), cg('dog')].sort());
    expect(coreNodeReads(log)).toEqual([]);
    expect(scansFor(log, 'word-concept-graph')).toEqual([]);
    expect(scansFor(log, 'dog-concept-graph')).toEqual([]);
    await noneUnmocked(page, log);
  });

  test('B5: an older concept-graph letter in the relay is never read; the graph\'s copy is shown (AC3)', async ({ page }) => {
    const el = element();
    const log = await mock(page, { relay: [el, OLD_DOG_GRAPH] });
    await openDetail(page);
    await expect(page.getByText(expected([graphOf(el), fixtureGraph('word'), fixtureGraph('dog')]))).toBeVisible({ timeout: 10000 });
    expect(scansFor(log, 'dog-concept-graph')).toEqual([]);
    await noneUnmocked(page, log);
  });

  test('B6: another author\'s concept graph the graph lacks is read from its letter, and only it (AC6)', async ({ page }) => {
    const el = element({ extraImports: [CAT_IMPORT] });
    const log = await mock(page, { relay: [el, CAT_GRAPH] });
    await openDetail(page);
    await expect(page.getByText(expected([graphOf(el), fixtureGraph('word'), fixtureGraph('dog'), graphOf(CAT_GRAPH)]))).toBeVisible({ timeout: 10000 });
    const cgScans = log.scans.filter((f) => Array.isArray(f['#d']) && f['#d'].some((d) => d.endsWith('-concept-graph')));
    expect(cgScans.length).toBe(1);
    expect(cgScans[0]['#d']).toEqual(['cat-concept-graph']);
    expect(cgScans[0].authors).toEqual([OTHER]);
    await noneUnmocked(page, log);
  });

  test('B7: an import with no member node resolves from the graph (AC5)', async ({ page }) => {
    const el = element({ members: ['word'], imports: ['word', 'dog'] });
    const log = await mock(page, { relay: [el] });
    await openDetail(page);
    await expect(page.getByText(expected([graphOf(el), fixtureGraph('word'), fixtureGraph('dog')]))).toBeVisible({ timeout: 10000 });
    expect(scansFor(log, 'dog-concept-graph')).toEqual([]);
    await noneUnmocked(page, log);
  });

  test('B8: with Neo4j down, the Tapestry\'s page shows what the relay holds, its add control could not load concepts, and the create form could not read the tapestry concept (AC8, AC14)', async ({ page }) => {
    expect(FX.down && FX.down.conceptHeaders.status, 'the fixture holds the handlers\' answers with Neo4j down').toBe(500);
    const el = element();
    const log = await mock(page, { relay: [el, OLD_DOG_GRAPH], down: true });
    await openDetail(page);
    await expect(page.getByText(GRAPH_FAILED)).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(expected([graphOf(el), graphOf(OLD_DOG_GRAPH)]))).toBeVisible({ timeout: 10000 });
    await page.getByRole('textbox', { name: /add a concept/i }).fill('cow');
    await expect(page.getByText(/^Could not load concepts:/)).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/Loading concepts/)).toHaveCount(0);
    await openNew(page);
    await expect(page.getByText(new RegExp(`^${CONCEPT_FAILED}`))).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(NOT_INSTALLED_NEW)).toHaveCount(0);
    await expect(page.getByPlaceholder(/tapestry for dog/i)).toHaveCount(0);
    await noneUnmocked(page, log);
  });

  test('B9: over an empty graph the create form says not installed and the add control offers nothing; over the kernel\'s table relationship-type is offered (AC7)', async ({ page }) => {
    const el = element();
    let log = await mock(page, { fx: FX.empty, tapestryConcept: FX.empty.tapestryConcept, relay: [el] });
    await openNew(page);
    await expect(page.getByText(NOT_INSTALLED_NEW)).toBeVisible({ timeout: 10000 });
    await expect(page.getByPlaceholder(/tapestry for dog/i)).toHaveCount(0);
    await expect(page.getByText('No concepts found on this instance.')).toHaveCount(0);
    await page.goto(URL_DETAIL);
    await page.waitForLoadState('networkidle');
    await page.getByRole('textbox', { name: /add a concept/i }).fill('dog');
    await expect(page.getByText(/No addable concepts match/)).toBeVisible({ timeout: 10000 });
    await noneUnmocked(page, log);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    log = await mock(page, { fx: FX.kernel, tapestryConcept: FX.kernel.tapestryConcept });
    await openNew(page);
    await search(page).fill('relationship-type');
    await expect(option(page, 'relationship-type')).toBeVisible({ timeout: 10000 });
    await noneUnmocked(page, log);
  });

  test('B10: the directory scans and reads by the tapestry concept\'s address the server gave (AC13)', async ({ page }) => {
    const log = await mock(page, { relay: [element()] });
    await page.goto(URL_INDEX);
    await page.waitForLoadState('networkidle');
    await expect(page.locator('table.data-table tbody tr', { hasText: 'Seeded' })).toHaveCount(1, { timeout: 10000 });
    const z = log.scans.filter((f) => Array.isArray(f['#z']));
    expect(z.some((f) => JSON.stringify(f.kinds) === '[39999]' && JSON.stringify(f['#z']) === JSON.stringify([MOVED]))).toBe(true);
    expect(z.some((f) => f['#z'].includes(header('tapestry')))).toBe(false);
    const held = log.queries.filter((q) => typeof q.cypher === 'string' && q.cypher.includes('$ownConcept'));
    expect(held.length).toBe(1);
    expect(held[0].params.ownConcept).toBe(MOVED);
    await noneUnmocked(page, log);
  });

  test('B11: with the tapestry concept not installed, both pages say so, and a Tapestry under another author\'s concept is listed (AC14)', async ({ page }) => {
    const heldRows = [{ uuid: `39999:${OTHER}:held-one`, author: OTHER, name: 'Held one', concept: `39998:${OTHER}:tapestry` }];
    // The kernel's table names tapestry, so only the empty graph's answer is "not installed".
    for (const section of [FX.empty]) {
      expect(section.tapestryConcept.installed, 'the fixture\'s section answers not installed').toBe(false);
      await page.unrouteAll({ behavior: 'ignoreErrors' });
      const log = await mock(page, { tapestryConcept: section.tapestryConcept, heldRows });
      await page.goto(URL_INDEX);
      await page.waitForLoadState('networkidle');
      await expect(page.getByText(NOT_INSTALLED_INDEX)).toBeVisible({ timeout: 10000 });
      await expect(page.locator('table.data-table tbody tr', { hasText: 'Held one' })).toHaveCount(1, { timeout: 10000 });
      expect(log.scans.filter((f) => Array.isArray(f['#z']))).toEqual([]);
      const held = log.queries.filter((q) => typeof q.cypher === 'string' && q.cypher.includes('$ownConcept'));
      expect(held.length).toBe(1);
      expect(held[0].params.ownConcept).toBe('');
      await openNew(page);
      await expect(page.getByText(NOT_INSTALLED_NEW)).toBeVisible({ timeout: 10000 });
      await expect(page.getByPlaceholder(/tapestry for dog/i)).toHaveCount(0);
      await noneUnmocked(page, log);
    }
  });

  test('B12: with the tapestry concept\'s read failing at a gateway, both pages say so and neither stays loading (AC14)', async ({ page }) => {
    const log = await mock(page, { gateway: true, relay: [element()] });
    await page.goto(URL_INDEX);
    await page.waitForLoadState('networkidle');
    await expect(page.getByText(new RegExp(`^${CONCEPT_FAILED}`))).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.page').getByText(/Loading/)).toHaveCount(0);
    await expect(page.getByText(RELAY_LISTED)).toHaveCount(0);
    await expect(page.getByText(NOT_INSTALLED_INDEX)).toHaveCount(0);
    expect(log.scans.filter((f) => Array.isArray(f['#z']))).toEqual([]);
    await openNew(page);
    await expect(page.getByText(new RegExp(`^${CONCEPT_FAILED}`))).toBeVisible({ timeout: 10000 });
    await expect(page.locator('.page').getByText(/Loading/)).toHaveCount(0);
    await expect(page.getByText(NOT_INSTALLED_NEW)).toHaveCount(0);
    await noneUnmocked(page, log);
  });

  test('B13: with Neo4j down, View Tapestries lists the own Tapestries from the relay at the address the failed answer gave, and says so (AC14)', async ({ page }) => {
    const log = await mock(page, { down: true, relay: [element()] });
    await page.goto(URL_INDEX);
    await page.waitForLoadState('networkidle');
    await expect(page.getByText(RELAY_LISTED)).toBeVisible({ timeout: 10000 });
    await expect(page.locator('table.data-table tbody tr', { hasText: 'Seeded' })).toHaveCount(1, { timeout: 10000 });
    await expect(page.getByText(new RegExp(`^${CONCEPT_FAILED}`))).toHaveCount(0);
    await expect(page.getByText(NOT_INSTALLED_INDEX)).toHaveCount(0);
    const z = log.scans.filter((f) => Array.isArray(f['#z']));
    expect(z.length).toBe(1);
    expect(z[0]['#z']).toEqual([MOVED]);
    await noneUnmocked(page, log);
    // With the graph up the line is not there.
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    const up = await mock(page, { relay: [element()] });
    await page.goto(URL_INDEX);
    await page.waitForLoadState('networkidle');
    await expect(page.locator('table.data-table tbody tr', { hasText: 'Seeded' })).toHaveCount(1, { timeout: 10000 });
    await expect(page.getByText(RELAY_LISTED)).toHaveCount(0);
    await noneUnmocked(page, up);
  });

  test('B14: a Tapestry made with the owner\'s own key is tagged with the address the server gave (AC13)', async ({ page }) => {
    const log = await mock(page, { relay: [] });
    await page.addInitScript((pk) => {
      window.nostr = {
        getPublicKey: async () => pk,
        getRelays: async () => ({}),
        signEvent: async (ev) => ({ ...ev, pubkey: pk, id: 'f'.repeat(64), sig: '0'.repeat(128) }),
      };
    }, OWNER.pubkey);
    await openNew(page);
    await search(page).fill('dog');
    await option(page, 'dog').click();
    await page.getByPlaceholder(/tapestry for dog/i).fill('Dogs, my key');
    await page.getByRole('combobox').selectOption('client');
    await page.getByRole('button', { name: /create tapestry/i }).click();
    await expect.poll(() => log.published.length, { timeout: 10000 }).toBe(1);
    expect(log.published[0].signAs).toBe('client');
    expect(log.published[0].event.tags.filter((t) => t[0] === 'z')).toEqual([['z', MOVED]]);
    await noneUnmocked(page, log);
  });
});
