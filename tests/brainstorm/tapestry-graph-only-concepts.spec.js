const { test, expect } = require('@playwright/test');

/**
 * tapestries #8: Graph-only concepts in tapestries.
 * Story: engineering-team/stories/tapestries/8-graph-only-concepts-in-tapestries.md
 * ADR:   engineering-team/decisions/tapestries/0008-graph-first-concept-reads.md
 *
 * Network-mocked browser round-trip (the binding unit tests live in
 * test/graph-only-concepts-in-tapestries.test.js). The mocked instance holds two concepts:
 *
 *   dog                    — in the graph AND on the relay (header event + concept-graph event)
 *   tapestry protocol rule — in the graph ONLY: no header event, no concept-graph event
 *
 * and a third, cow, that only the relay holds.
 *
 *   G1 — Create New Tapestry offers the graph-only concept; the published tapestry names it
 *        as a member and imports its concept graph.                                      [AC1]
 *   G2 — "add a concept" on an existing tapestry offers it; picking it publishes it.     [AC2]
 *   G3 — a tapestry whose member is graph-only shows that member's own graph (header,
 *        superset and the edge between them), not a bare node.                           [AC3]
 *   G4 — a graph-only member can be taken out: the control names it, and the published
 *        tapestry no longer has the member or its import.                                [AC4]
 *   G5 — with the graph reads failing, an event-backed tapestry renders from the relay and says
 *        so, and the picker says it could not load concepts.                             [AC5, AC6]
 *   G6 — a concept whose name in the graph is not a string does not leave the picker on
 *        "Loading concepts…": the other concepts are offered, and so is the malformed one,
 *        under its d-tag.            [ledger 2026-12-04-concept-picker-hangs-when-merge-throws]
 *   G7 — removed by graph-operations-first-slice #113: the picker reads no relay event (see the
 *        comment where it stood).
 *
 * Re-aimed by graph-operations-first-slice #113 (test plan RA4): the mock answers node-json from
 * the same concept-graph blocks and the tapestry concept's read, and every header is marked own.
 *
 * G1–G3 FAIL against the current build (the picker and the import lookup read the relay
 * alone). G4 and G5 pass today and are permanent guards: taking out a member never needed
 * the picker to know it, and the relay fallback must survive the change.
 */

test.describe('Graph-only concepts in tapestries (tapestries #8)', () => {
  test.beforeEach(async () => {
    if (process.env.BRAINSTORM_SERVER_ACCESSIBLE !== 'true') {
      test.skip('Brainstorm server not accessible (set BRAINSTORM_SERVER_ACCESSIBLE=true)');
    }
  });

  // Stand-in keys: every read that would reveal a real instance's TA is mocked below.
  const TA    = 'ab'.repeat(32);
  const OWNER = '1'.repeat(64);

  const RULE = {
    dTag: 'tapestry-protocol-rule', name: 'tapestry protocol rule',
    wordSlug: 'concept-header-for-the-concept-of-tapestry-protocol-rules',
    supersetSlug: 'superset-for-the-concept-of-tapestry-protocol-rules',
  };
  const DOG = {
    dTag: 'dog', name: 'dog',
    wordSlug: 'concept-header-for-the-concept-of-dogs',
    supersetSlug: 'superset-for-the-concept-of-dogs',
  };
  const COW = { dTag: 'cow', name: 'cow', wordSlug: 'concept-header-for-the-concept-of-cows' };

  const handleOf = (c) => `39998:${TA}:${c.dTag}`;
  const cgUuidOf = (c) => `39999:${TA}:${c.dTag}-concept-graph`;

  const headerJson = (c) => ({
    word: { slug: c.wordSlug, name: `concept header for the concept of ${c.name}s` },
    conceptHeader: {
      description: `The concept of ${c.name}s.`,
      oNames: { singular: c.name, plural: `${c.name}s` },
      oSlugs: { singular: c.dTag, plural: `${c.dTag}s` },
    },
  });

  /** A concept graph's `graph` block: the header, its superset, and the edge between them. */
  const conceptGraphBlock = (c) => ({
    nodes: [
      { slug: c.wordSlug, uuid: handleOf(c) },
      { slug: c.supersetSlug, uuid: `39999:${TA}:${c.dTag}-superset` },
    ],
    relationshipTypes: [{ slug: 'IS_THE_CONCEPT_FOR', uuid: '' }],
    relationships: [{ nodeFrom: { slug: c.wordSlug }, relationshipType: { slug: 'IS_THE_CONCEPT_FOR' }, nodeTo: { slug: c.supersetSlug } }],
    imports: [],
  });

  const ev = (kind, dTag, json) => ({
    id: 'f'.repeat(64), pubkey: TA, kind, created_at: 1790000000,
    tags: [['d', dTag], ['name', dTag], ...(kind === 39999 ? [['z', `39998:${TA}:tapestry`]] : []), ['json', JSON.stringify(json)]],
    content: '', sig: '0'.repeat(128),
  });

  /** A tapestry element whose members are the given concepts. */
  const DTAG = 'tapestry-protocol-a1b2c3d4';
  const tapestryEvent = (members) => ev(39999, DTAG, {
    word: { slug: 'protocol', name: 'Protocol', wordTypes: ['word'] },
    tapestry: { slug: 'protocol', title: 'Protocol', description: 'how the protocol hangs together' },
    graph: {
      graphType: 'tapestry',
      nodes: members.map((c) => ({ slug: c.wordSlug, uuid: handleOf(c), name: c.name })),
      relationshipTypes: [], relationships: [],
      imports: members.map((c) => ({ slug: `concept-graph-for-${c.dTag}`, uuid: cgUuidOf(c) })),
    },
  });

  const URL_NEW = '/tapestry/tapestries/new';
  const URL_DETAIL = `/tapestry/tapestries/${encodeURIComponent(`39999:${TA}:${DTAG}`)}`;

  const json = (r, body, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

  /**
   * Install the route mocks.
   *  - element: the tapestry the detail page reads (null on the create page).
   *  - graphUp: false makes both graph reads answer 500 (G5).
   *  - published: captured publish bodies.
   *  - extraHeaders: raw concept headers the graph returns around its usual two (G6).
   *  - extraRelayEvents: raw events the relay's header scan returns after its usual two.
   */
  async function mock(page, { classification = 'owner', element = null, graphUp = true, published = [], extraHeaders = [], extraRelayEvents = [] } = {}) {
    const pubkey = classification === 'unauthenticated' ? null : OWNER;

    await page.route('**/api/assistant/pubkey', (r) => json(r, { success: true, pubkey: TA }));
    await page.route('**/api/owner/pubkey', (r) => json(r, { success: true, pubkey: OWNER }));
    await page.route('**/api/relays', (r) => json(r, { success: true, relays: [] }));
    await page.route('**/api/status', (r) => json(r, { success: true }));
    await page.route('**/api/auth/status', (r) => json(r, { authenticated: !!pubkey, pubkey }));
    await page.route('**/api/auth/user-classification', (r) => json(r, { classification, pubkey, assistantPubkey: TA }));
    await page.route('**/api/profiles**', (r) => json(r, { success: true, profiles: {} }));

    // The relay: header events for dog and cow only; a concept-graph event for dog only.
    await page.route('**/api/strfry/scan**', (r) => {
      const raw = decodeURIComponent(r.request().url());
      if (/"kinds":\[39998\]/.test(raw)) {
        return json(r, { success: true, events: [ev(39998, DOG.dTag, headerJson(DOG)), ev(39998, COW.dTag, headerJson(COW)), ...extraRelayEvents] });
      }
      if (element && raw.includes(DTAG)) return json(r, { success: true, events: [element] });
      if (raw.includes(`${DOG.dTag}-concept-graph`)) {
        return json(r, { success: true, events: [ev(39999, `${DOG.dTag}-concept-graph`, { graph: conceptGraphBlock(DOG) })] });
      }
      return json(r, { success: true, events: [] }); // no event stands behind the rule concept
    });

    // The graph: headers for dog and the rule; core nodes for each; their concept graphs by address
    // (graph-operations-first-slice #113, test plan RA4); the tapestry concept, which graphUp leaves answered.
    await page.route('**/api/concept-graph/**', (r) => {
      const raw = decodeURIComponent(r.request().url());
      if (raw.includes('/firmware-concept/')) {
        return json(r, { success: true, slug: 'tapestry', installed: true, address: `39998:${TA}:tapestry`, basis: 'kernel' });
      }
      if (!graphUp) return json(r, { success: false, error: 'graph unavailable' }, 500);
      if (raw.includes('/node-json')) {
        const uuids = new URL(r.request().url()).searchParams.getAll('uuid');
        const nodes = [...new Set(uuids)].map((uuid) => {
          const c = [DOG, RULE].find((x) => cgUuidOf(x) === uuid);
          return { uuid, json: c ? { graph: conceptGraphBlock(c) } : null };
        });
        return json(r, { success: true, count: nodes.length, nodes });
      }
      if (raw.includes('/concept-headers')) {
        const usual = [DOG, RULE].map((c) => ({ handle: handleOf(c), name: c.name, json: headerJson(c), own: true }));
        const headers = [...extraHeaders.slice(0, 1), ...usual, ...extraHeaders.slice(1)];
        return json(r, { success: true, count: headers.length, headers });
      }
      if (raw.includes('/core-nodes')) {
        const c = [RULE, DOG].find((x) => raw.includes(`${handleOf(x)}/core-nodes`));
        if (!c) return json(r, { success: true, found: false, nodes: {} });
        return json(r, {
          success: true, handle: handleOf(c), found: true,
          nodes: {
            header: { uuid: handleOf(c), name: c.name, json: headerJson(c) },
            superset: { uuid: `39999:${TA}:${c.dTag}-superset`, name: `superset for the concept of ${c.name}s`, json: {} },
            conceptGraph: { uuid: cgUuidOf(c), name: `concept graph for the concept of ${c.name}s`, json: { graph: conceptGraphBlock(c) } },
          },
        });
      }
      return json(r, { success: false, error: 'not mocked' }, 404);
    });

    await page.route('**/api/strfry/publish', (r) => {
      const body = r.request().postDataJSON();
      published.push(body);
      json(r, { success: true, event: { ...(body.event || {}), id: 'e'.repeat(64), sig: '0'.repeat(128), pubkey: TA } });
    });
  }

  const publishedGraph = (body) => JSON.parse(body.event.tags.find((t) => t[0] === 'json')[1]).graph;

  /* ───────── G1 — create ───────── */
  test('G1 (AC1): Create New Tapestry offers a graph-only concept, and the tapestry is created with it', async ({ page }) => {
    const published = [];
    await mock(page, { published });
    await page.goto(URL_NEW);
    await page.waitForLoadState('networkidle');

    await page.getByRole('textbox', { name: /search concepts/i }).fill('protocol rule');
    await expect(page.getByRole('button', { name: `Add ${RULE.name}`, exact: true }),
      'a concept the graph holds with no event must be offered by the picker').toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: `Add ${RULE.name}`, exact: true }).click();

    await page.getByLabel(/title/i).or(page.getByPlaceholder(/tapestry for dog/i)).first().fill('Protocol');
    await page.getByRole('button', { name: /create tapestry/i }).click();

    await expect.poll(() => published.length, { timeout: 10000 }).toBe(1);
    const graph = publishedGraph(published[0]);
    expect(graph.nodes.map((n) => n.uuid), 'the graph-only concept is a member').toContain(handleOf(RULE));
    expect(graph.imports.map((i) => i.uuid), 'and its concept graph is imported').toContain(cgUuidOf(RULE));
  });

  /* ───────── G2 — add ───────── */
  test('G2 (AC2): "add a concept" offers a graph-only concept, and picking it adds it', async ({ page }) => {
    const published = [];
    await mock(page, { element: tapestryEvent([DOG]), published });
    await page.goto(URL_DETAIL);
    await page.waitForLoadState('networkidle');

    await expect(page.getByRole('button', { name: 'dog', exact: true })).toBeVisible({ timeout: 10000 });
    await page.getByRole('textbox', { name: /add a concept/i }).fill('protocol rule');
    await page.getByRole('button', { name: `Add ${RULE.name}`, exact: true }).first().click();

    await expect.poll(() => published.length, { timeout: 10000 }).toBe(1);
    const graph = publishedGraph(published[0]);
    expect(graph.nodes.map((n) => n.uuid)).toEqual([handleOf(DOG), handleOf(RULE)]);
    expect(graph.imports.map((i) => i.uuid)).toContain(cgUuidOf(RULE));
  });

  /* ───────── G3 — the page shows the member's own graph ───────── */
  test('G3 (AC3): a graph-only member shows with its own graph, not as a bare node', async ({ page }) => {
    await mock(page, { classification: 'unauthenticated', element: tapestryEvent([RULE]) });
    await page.goto(URL_DETAIL);
    await page.waitForLoadState('networkidle');

    await expect(page.getByRole('button', { name: RULE.name, exact: true })).toBeVisible({ timeout: 10000 });
    // The integration graph states what it drew. A bare member is "1 nodes · 0 edges"; with the
    // concept's own graph composed in, it is the header, its superset, and the edge between them.
    await expect(page.getByText(/2 nodes\s*·\s*1 edges/),
      'the member\'s concept graph has no relay event; it must be read from the graph').toBeVisible({ timeout: 10000 });
  });

  /* ───────── G4 — take it out ───────── */
  test('G4 (AC4): a graph-only member can be taken out, and its import leaves with it', async ({ page }) => {
    const published = [];
    await mock(page, { element: tapestryEvent([DOG, RULE]), published });
    await page.goto(URL_DETAIL);
    await page.waitForLoadState('networkidle');

    await expect(page.getByRole('button', { name: RULE.name, exact: true })).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: `Take out ${RULE.name}`, exact: true }).click();
    await page.getByRole('button', { name: 'Take out', exact: true }).click();

    await expect.poll(() => published.length, { timeout: 10000 }).toBe(1);
    const graph = publishedGraph(published[0]);
    expect(graph.nodes.map((n) => n.uuid), 'only dog remains').toEqual([handleOf(DOG)]);
    expect(graph.imports.map((i) => i.uuid), 'the removed member\'s import is gone; dog\'s stays').toEqual([cgUuidOf(DOG)]);
  });

  /* ───────── G5 — the relay fallback ───────── */
  // Re-aimed by graph-operations-first-slice #113 (test plan RA4): the picker reads the graph alone, so with the graph
  // down the add control says it could not load concepts, and the page says it shows what the relay holds.
  test('G5 (AC5, AC6): with the graph reads failing, an event-backed tapestry renders from the relay, says so, and the picker says it could not load concepts', async ({ page }) => {
    await mock(page, { element: tapestryEvent([DOG]), graphUp: false });
    await page.goto(URL_DETAIL);
    await page.waitForLoadState('networkidle');

    await expect(page.getByRole('button', { name: 'dog', exact: true })).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/2 nodes\s*·\s*1 edges/),
      'dog\'s concept graph must still resolve from its relay event').toBeVisible({ timeout: 10000 });
    await expect(page.getByText("The graph couldn't be read, so this page shows what the relay holds.")).toBeVisible({ timeout: 10000 });

    await page.getByRole('textbox', { name: /add a concept/i }).fill('cow');
    await expect(page.getByText(/Could not load concepts:/),
      'with the graph down the picker has no source, and says so').toBeVisible({ timeout: 10000 });
  });

  /* ───────── G6 — a malformed name ───────── */
  test('G6: a concept whose name is not a string does not leave the picker loading; the others are offered, and so is it', async ({ page }) => {
    const odd = (dTag, singular) => ({ handle: `39998:${TA}:${dTag}`, name: dTag, json: { conceptHeader: { oNames: { singular } } }, own: true });
    await mock(page, { extraHeaders: [odd('odd-object', { bad: 1 }), odd('odd-number', 7)] });
    await page.goto(URL_NEW);
    await page.waitForLoadState('networkidle');

    await expect(page.getByText(/loading concepts/i),
      'the picker must not stay on "Loading concepts…" when one concept\'s name is malformed').toHaveCount(0, { timeout: 10000 });
    await page.getByRole('textbox', { name: /search concepts/i }).fill('protocol rule');
    await expect(page.getByRole('button', { name: `Add ${RULE.name}`, exact: true }),
      'one malformed concept must not stop the picker from offering the others').toBeVisible({ timeout: 10000 });

    await page.getByRole('textbox', { name: /search concepts/i }).fill('odd-number');
    await expect(page.getByRole('button', { name: 'Add odd-number', exact: true }),
      'the malformed concept is itself offered, under its d-tag').toBeVisible({ timeout: 10000 });
  });

  // G7 made the options throw through a relay event with a null tag. The picker reads no relay event since
  // graph-operations-first-slice #113; test/tapestries-pages-read-graph.test.js P4 requires that a malformed graph header
  // does not throw, and the hook's catch and finally stay pinned by its S1 and by the older suite's S8.
});
