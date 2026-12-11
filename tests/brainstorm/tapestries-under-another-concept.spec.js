const { test, expect } = require('@playwright/test');

/**
 * tapestries #9: tapestries under another author's tapestry concept, in View Tapestries.
 * Story: engineering-team/stories/tapestries/9-tapestries-under-another-authors-concept.md
 * ADR:   engineering-team/decisions/tapestries/0009-the-graph-names-the-other-tapestries-it-holds.md
 *
 * Network-mocked browser round-trip (the binding unit tests live in
 * test/tapestries-under-another-concept.test.js). The mocked instance has:
 *
 *   Tapestry for Dog — an element of its own tapestry concept, in the relay
 *   the kernel       — in the graph under a peer's tapestry concept, with a record in the relay
 *   field notes      — in the graph under the peer's tapestry concept, with no record in the relay
 *
 * and the relay also holds "passing through", a record under the peer's tapestry concept that
 * the graph does not hold.
 *
 *   L1 — the kernel is listed with its record's title and description, its author, and
 *        "Another author's" in the Tapestry concept column; the own tapestry says
 *        "This instance's"; the count names both.                                    [AC1, AC2, AC3]
 *   L2 — clicking the kernel's row opens /tapestry/tapestries/<its address>.         [AC2]
 *   L3 — field notes is listed, named from the graph, and says the relay has no
 *        record of it.                                                               [AC5]
 *   L4 — a record in the relay that the graph does not hold is not listed.           [AC1]
 *   L5 — with the graph read failing, the own tapestry is still listed and the page
 *        says the graph couldn't be read.                                            [AC4, AC6]
 *   L6 — the graph read is sent with the own concept as a parameter, and the records
 *        are asked for by address.                                                   [AC1, AC2]
 *
 * L1–L3, L5's notice and L6 FAIL against the build before this story (the page makes no
 * graph read). L4 passes before and after, as a guard.
 */

test.describe('Tapestries under another author\'s concept (tapestries #9)', () => {
  test.beforeEach(async () => {
    if (process.env.BRAINSTORM_SERVER_ACCESSIBLE !== 'true') {
      test.skip('Brainstorm server not accessible (set BRAINSTORM_SERVER_ACCESSIBLE=true)');
    }
  });

  // Stand-in keys: every read that would reveal a real instance's assistant is mocked below.
  const TA   = 'ab'.repeat(32);
  const PEER = 'cd'.repeat(32);
  const OWN_CONCEPT  = `39998:${TA}:tapestry`;
  const PEER_CONCEPT = `39998:${PEER}:tapestry`;

  const record = ({ pubkey, dTag, concept, title, description }) => ({
    id: 'f'.repeat(64), pubkey, kind: 39999, created_at: 1790000000,
    tags: [
      ['d', dTag], ['name', title], ['z', concept],
      ['json', JSON.stringify({
        tapestry: { slug: dTag, title, description },
        graph: { graphType: 'tapestry', nodes: [], relationshipTypes: [], relationships: [], imports: [] },
      })],
    ],
    content: '', sig: '0'.repeat(128),
  });

  const DOG = record({ pubkey: TA, dTag: 'tapestry-for-dog-ca3b675e', concept: OWN_CONCEPT, title: 'Tapestry for Dog', description: 'Dog and dog breed.' });
  const KERNEL = record({ pubkey: PEER, dTag: 'the-kernel-64a5bd77', concept: PEER_CONCEPT, title: 'the kernel', description: 'Sixteen nodes and twenty-four triples.' });
  const PASSING = record({ pubkey: PEER, dTag: 'passing-through-1', concept: PEER_CONCEPT, title: 'passing through', description: 'In the relay only.' });
  const RELAY = [DOG, KERNEL, PASSING];

  const GRAPH_ROWS = [
    { uuid: `39999:${PEER}:the-kernel-64a5bd77`, author: PEER, name: 'the kernel', concept: PEER_CONCEPT },
    { uuid: `39999:${PEER}:field-notes-1`, author: PEER, name: 'field notes', concept: PEER_CONCEPT },
  ];

  const tagOf = (ev, name) => ev.tags.find((t) => t[0] === name)?.[1];

  /** Answer a scan the way a relay would: every given field of the filter must match. */
  function matches(ev, f) {
    if (f.kinds && !f.kinds.includes(ev.kind)) return false;
    if (f.authors && !f.authors.includes(ev.pubkey)) return false;
    if (f['#d'] && !f['#d'].includes(tagOf(ev, 'd'))) return false;
    if (f['#z'] && !f['#z'].includes(tagOf(ev, 'z'))) return false;
    return true;
  }

  /** Mock the guest's session, the relay and the graph. Returns what the page asked for. */
  async function mock(page, { graph = 'ok' } = {}) {
    const seen = { scans: [], queries: [] };
    await page.route('**/api/auth/status', (r) =>
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ authenticated: false }) }));
    await page.route('**/api/auth/user-classification', (r) =>
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ classification: 'unauthenticated', pubkey: null }) }));
    await page.route('**/api/assistant/pubkey', (r) =>
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, pubkey: TA }) }));
    await page.route('**/api/profiles?pubkeys=*', (r) =>
      r.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({ success: true, profiles: { [TA]: { display_name: 'Own Assistant' }, [PEER]: { display_name: 'Peer Assistant' } } }),
      }));
    await page.route('**/api/strfry/scan**', (route) => {
      let filter = {};
      try { filter = JSON.parse(new URL(route.request().url()).searchParams.get('filter') || '{}'); } catch { /* empty filter */ }
      seen.scans.push(filter);
      route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({ success: true, events: RELAY.filter((ev) => matches(ev, filter)) }),
      });
    });
    // graph-operations-first-slice #113 (test plan RA6): the directory asks the server for the tapestry concept's
    // address, and scans by what it answers.
    await page.route('**/api/concept-graph/firmware-concept/**', (r) => r.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ success: true, slug: 'tapestry', installed: true, address: OWN_CONCEPT, basis: 'kernel' }),
    }));
    await page.route('**/api/neo4j/query', (route) => {
      let body = {};
      try { body = route.request().postDataJSON() || {}; } catch { /* no body */ }
      seen.queries.push(body);
      if (graph === 'fails') {
        return route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ success: false, error: 'graph unavailable' }) });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: GRAPH_ROWS }) });
    });
    return seen;
  }

  async function open(page) {
    await page.goto('/tapestry/tapestries');
    await page.waitForLoadState('networkidle');
    await expect(page.getByText('Tapestry for Dog').first()).toBeVisible({ timeout: 10000 });
  }

  const rowOf = (page, title) => page.locator('table.data-table tbody tr', { hasText: title });

  test('L1: a tapestry under another author\'s concept is listed from its record and marked', async ({ page }) => {
    await mock(page);
    await open(page);

    const kernel = rowOf(page, 'the kernel');
    await expect(kernel).toHaveCount(1);
    await expect(kernel).toContainText('Sixteen nodes and twenty-four triples.');
    await expect(kernel).toContainText('Peer Assistant');
    await expect(kernel).toContainText('Another author\'s');

    const dog = rowOf(page, 'Tapestry for Dog');
    await expect(dog).toContainText('This instance\'s');
    await expect(dog).not.toContainText('Another author\'s');

    await expect(page.getByText('Tapestry concept', { exact: true })).toBeVisible();
    await expect(page.locator('.subtitle')).toContainText('3 tapestries, 2 under another author\'s tapestry concept');
  });

  test('L2: its row opens the tapestry\'s page at its address', async ({ page }) => {
    await mock(page);
    await open(page);
    await rowOf(page, 'the kernel').click();
    await expect(page).toHaveURL(/\/tapestry\/tapestries\/.*the-kernel-64a5bd77/);
    expect(decodeURIComponent(page.url())).toContain(`39999:${PEER}:the-kernel-64a5bd77`);
  });

  test('L3: a tapestry the graph holds with no record in the relay is listed and says so', async ({ page }) => {
    await mock(page);
    await open(page);
    const notes = rowOf(page, 'field notes');
    await expect(notes).toHaveCount(1);
    await expect(notes).toContainText('No record in this relay');
    await expect(notes).toContainText('Another author\'s');
    // The ones the relay does have carry no such note.
    await expect(rowOf(page, 'the kernel')).not.toContainText('No record in this relay');
  });

  test('L4: a record in the relay that the graph does not hold is not listed', async ({ page }) => {
    await mock(page);
    await open(page);
    await expect(page.getByText('passing through')).toHaveCount(0);
  });

  test('L5: with the graph read failing, the own tapestries are listed and the page says the graph couldn\'t be read', async ({ page }) => {
    await mock(page, { graph: 'fails' });
    await open(page);
    await expect(rowOf(page, 'Tapestry for Dog')).toContainText('This instance\'s');
    await expect(page.getByText('the kernel')).toHaveCount(0);
    await expect(page.getByText(/The graph couldn't be read/)).toBeVisible();
    await expect(page.locator('.subtitle')).toHaveText('1 tapestries');
  });

  test('L6: the graph read carries the own concept as a parameter, and the records are asked for by address', async ({ page }) => {
    const seen = await mock(page);
    await open(page);
    await expect(rowOf(page, 'the kernel')).toHaveCount(1);

    expect(seen.queries.length, 'one graph read').toBe(1);
    const { cypher, params } = seen.queries[0];
    expect(params, 'the own concept is a parameter').toEqual({ ownConcept: OWN_CONCEPT });
    expect(cypher, 'no pubkey is written into the query').not.toMatch(/[0-9a-f]{64}/);
    expect(cypher).toMatch(/kind = 39999/);

    const own = seen.scans.find((f) => f['#z']);
    expect(own, 'the own concept is still scanned on the relay').toBeTruthy();
    expect(own['#z']).toEqual([OWN_CONCEPT]);

    const byAddress = seen.scans.find((f) => f.authors);
    expect(byAddress, 'the held records are asked for by address').toBeTruthy();
    expect(byAddress.kinds).toEqual([39999]);
    expect(byAddress.authors).toEqual([PEER]);
    expect(byAddress['#d'].sort()).toEqual(['field-notes-1', 'the-kernel-64a5bd77']);
  });
});
