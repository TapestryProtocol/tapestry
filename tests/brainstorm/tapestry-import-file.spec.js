const { test, expect } = require('@playwright/test');
const crypto = require('crypto');

/**
 * firmware-from-file #2: Import a tapestry file, from the Tapestries page.
 * Story: engineering-team/stories/firmware-from-file/2-import-a-tapestry-file.md (AC1, AC2, AC8's result)
 * ADR:   engineering-team/decisions/firmware-from-file/0002-import-a-tapestry-file.md (Decision 10)
 * Plan:  engineering-team/stories/firmware-from-file/2-import-a-tapestry-file.test-plan.md
 *
 * Network-mocked browser round-trip, in tapestry-export-file.spec.js's pattern: the page's reads, the sign-in and the
 * import route are all mocked, so this pins the page's behavior, not the server's (test/operations/import/file*.test.js
 * pin the server). Generic made-up data only; every key is a stand-in made here from a label, never an instance's.
 *
 * UI contract pinned here (ADR Decision 10): on the Tapestries list page, a button named "Import from file" opens the
 * file picker; the chosen file's bytes are POSTed as application/octet-stream to /api/tapestry/import/file?dryRun=true;
 * a dialog shows the counts by label and by type and the reports, what won't connect first, with Import and Cancel;
 * Import POSTs the same bytes without dryRun and shows what landed, the root's name and key, and a link to the Concepts
 * page; Cancel imports nothing; a refusal shows its message, with nothing to import.
 *
 *   IM1 — the owner sees "Import from file".                                                   [AC2 +]
 *   IM2 — an admin who is not the owner sees no Import control (owner-only since PR #270).  [AC2 −]
 *   IM3 — a signed-in guest sees no Import control (the page still renders).                   [AC2 −]
 *   IM4 — a signed-out visitor sees no Import control.                                         [AC2 −]
 *   IM5 — picking a file previews it, before anything is imported: the file's bytes go to the
 *         dry run as application/octet-stream; counts by label and type; the reports, those
 *         that won't connect first; Import and Cancel.                                         [AC1]
 *   IM6 — Import sends the same bytes without dryRun, and shows what landed, the tapestry's
 *         name and key, and a link to the Concepts page.                                       [AC1, AC8]
 *   IM7 — Cancel closes the preview and imports nothing.                                       [AC1]
 *   IM8 — a refusal shows its message, with no Import.                                         [AC5, AC6]
 *
 * firmware-from-file #3 (engineering-team/stories/firmware-from-file/3-import-a-newer-version.md, AC8): a newer version
 * of a tapestry already here.
 *   IM9  — the preview shows the nodes it would create, change and leave unchanged, and the
 *          relationships it would add and remove, and lists each node it would change, before
 *          the reports; then Import and Cancel.                                                [story #3 AC5, AC8]
 *   IM10 — the same file again: the preview says nothing would change.                         [story #3 AC5, AC8]
 *
 * IM1, IM2, IM5–IM8 FAIL against the current build (the page has no Import control). IM3 and IM4 pass today and stay as
 * the negative guards.
 */

test.describe('Import a tapestry file (firmware-from-file #2)', () => {
  test.beforeEach(async () => {
    if (process.env.BRAINSTORM_SERVER_ACCESSIBLE !== 'true') {
      test.skip('Brainstorm server not accessible (set BRAINSTORM_SERVER_ACCESSIBLE=true)');
    }
  });

  const standIn = (label) => crypto.createHash('sha256').update(`tapestry-import-file-spec:${label}`).digest('hex');
  const TA = standIn('assistant');
  const OWNER = standIn('owner');
  const GUEST = standIn('guest');
  const ADMIN = standIn('admin');
  const OTHER = standIn('another author');
  const P = '{{ASSISTANT_PUBKEY}}';
  const ROOT_KEY = '0b7c4a52-9a0e-4c0e-9d8e-3f1a2b3c4d5e';

  /** The file the owner picks: a small, generic document of the format. */
  const FILE = {
    format: 'tapestry-graph-file', formatVersion: 1, exportedAt: '2026-12-09T12:00:00.000Z',
    placeholders: { [P]: "the exporting instance's assistant pubkey, 64 hex characters", '{{KEY:<address>}}': 'the tapestryKey of the node in this file at <address>' },
    root: `39999:${P}:tapestry-workshop-1`,
    counts: { nodes: 3, relationships: 2, nodesByLabel: { ConceptHeader: 1, ListHeader: 1, ListItem: 2, Superset: 1 }, relationshipsByType: { IS_THE_CONCEPT_FOR: 1, HAS_ELEMENT: 1 } },
    reports: [], nodes: [], relationships: [],
  };
  const FILE_TEXT = `${JSON.stringify(FILE, null, 2)}\n`;

  const counts = { nodes: 3, relationships: 2, nodesByLabel: { ConceptHeader: 1, ListHeader: 1, ListItem: 2, Superset: 1 }, relationshipsByType: { IS_THE_CONCEPT_FOR: 1, HAS_ELEMENT: 1 }, linksRestored: 1, reused: 0 };
  // The answer's reports, in an order that isn't the page's: the page puts what won't connect first.
  const reports = [
    { report: 'link-restored', node: `39998:${TA}:widget`, name: 'widget', direction: 'in', type: 'HAS_ELEMENT', other: `39999:${TA}:concept-header-superset`, otherName: 'Shelf Of Concept Headers' },
    { report: 'other-author', node: `39998:${OTHER}:lamp`, name: 'Brass Lamp', author: OTHER },
    { report: 'link-not-restored', node: `39999:${TA}:gear-0a0b0c0d`, name: 'Gear', direction: 'out', type: 'CITES', other: `39999:${TA}:pulley-5e6f7a8b`, otherName: 'Pulley', reason: 'not-here' },
    { report: 'unresolved-key-link', node: `39999:${TA}:gear-0a0b0c0d`, name: 'Gear', key: 'c0ffee00-0000-4000-8000-000000000001', target: `39999:${TA}:flywheel-1a2b3c4d`, targetName: 'Flywheel' },
  ];
  const root = { address: `39999:${TA}:tapestry-workshop-1`, key: ROOT_KEY, name: 'Workshop' };
  const PLAN = { success: true, data: { dryRun: true, root, counts, reports } };
  const RESULT = {
    success: true,
    data: {
      dryRun: false, root, counts, reports,
      change: { id: 'c4a1e2b3-0000-4000-8000-00000000000a', at: '2026-12-09T12:00:01.000Z', by: { role: 'owner', pubkey: OWNER }, operation: 'import file', changes: [] },
      landed: { nodes: 3, relationships: 3, nodesByLabel: { ConceptHeader: 1, ListHeader: 1, ListItem: 2, Superset: 1 }, relationshipsByType: { IS_THE_CONCEPT_FOR: 1, HAS_ELEMENT: 2 } },
      cacheOutOfDate: 0,
    },
  };

  /** The route mocks; returns what the import route was sent. */
  async function mock(page, { classification = 'owner', refuse = null, plan = PLAN } = {}) {
    const pubkey = classification === 'owner' ? OWNER : classification === 'admin' ? ADMIN : classification === 'unauthenticated' ? null : GUEST;
    const sent = [];
    const json = (body, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });
    await page.route('**/api/assistant/pubkey', (r) => r.fulfill(json({ success: true, pubkey: TA })));
    await page.route('**/api/owner/pubkey', (r) => r.fulfill(json({ success: true, pubkey: OWNER })));
    await page.route('**/api/relays', (r) => r.fulfill(json({ success: true, relays: [] })));
    await page.route('**/api/status', (r) => r.fulfill(json({ success: true })));
    await page.route('**/api/auth/status', (r) => r.fulfill(json({ authenticated: !!pubkey, pubkey })));
    await page.route('**/api/auth/user-classification', (r) => r.fulfill(json({ classification, pubkey, assistantPubkey: TA })));
    await page.route('**/api/profiles**', (r) => r.fulfill(json({ success: true, profiles: {} })));
    await page.route('**/api/strfry/scan**', (r) => r.fulfill(json({ success: true, events: [] })));
    await page.route('**/api/neo4j/query', (r) => r.fulfill(json({ success: true, data: [] })));
    await page.route('**/api/tapestry/import/file**', (r) => {
      const req = r.request();
      const url = new URL(req.url());
      sent.push({ method: req.method(), dryRun: url.searchParams.get('dryRun'), contentType: req.headers()['content-type'] || '', body: req.postDataBuffer() });
      if (refuse) return r.fulfill(json({ success: false, code: refuse.code, error: refuse.error }, refuse.status));
      return r.fulfill(json(url.searchParams.get('dryRun') === 'true' ? plan : RESULT));
    });
    return { sent };
  }

  const open = async (page) => {
    await page.goto('/tapestry/tapestries');
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading', { name: /View Tapestries/i })).toBeVisible({ timeout: 10000 }); // the page rendered
  };
  const importButton = (page) => page.getByRole('button', { name: /import from file/i });
  /** Click Import from file and pick the file in the picker it opens. */
  async function pick(page) {
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), importButton(page).click()]);
    await chooser.setFiles({ name: 'tapestry-workshop-2026-12-09.json', mimeType: 'application/json', buffer: Buffer.from(FILE_TEXT, 'utf8') });
  }
  const isDry = (x) => x.dryRun === 'true';

  test('IM1: the owner sees "Import from file"', async ({ page }) => {
    await mock(page, { classification: 'owner' });
    await open(page);
    await expect(importButton(page)).toBeVisible({ timeout: 10000 });
  });

  test('IM2: an admin who is not the owner sees no Import control (import file is owner-only)', async ({ page }) => {
    await mock(page, { classification: 'admin' });
    await open(page);
    await expect(page.getByRole('button', { name: /create new tapestry/i })).toBeVisible({ timeout: 10000 });
    await expect(importButton(page)).toHaveCount(0);
  });

  test('IM3: a signed-in guest sees no Import control', async ({ page }) => {
    await mock(page, { classification: 'guest' });
    await open(page);
    await expect(page.getByRole('button', { name: /import/i })).toHaveCount(0);
  });

  test('IM4: a signed-out visitor sees no Import control', async ({ page }) => {
    await mock(page, { classification: 'unauthenticated' });
    await open(page);
    await expect(page.getByRole('button', { name: /import/i })).toHaveCount(0);
  });

  test('IM5: picking a file previews it before anything is imported: its bytes go to the dry run, and the dialog shows the counts and the reports, what won\'t connect first', async ({ page }) => {
    const { sent } = await mock(page, { classification: 'owner' });
    await open(page);
    await pick(page);
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 10000 });
    expect(sent.length).toBe(1);
    expect(sent[0].method).toBe('POST');
    expect(isDry(sent[0])).toBe(true);
    expect(sent[0].contentType.split(';')[0].trim()).toBe('application/octet-stream');
    expect(sent[0].body && sent[0].body.equals(Buffer.from(FILE_TEXT, 'utf8'))).toBe(true);
    for (const label of ['ConceptHeader', 'Superset', 'IS_THE_CONCEPT_FOR', 'HAS_ELEMENT']) await expect(dialog).toContainText(label);
    // Each report shows its nodes, by name or by address (the Implementer aligns these mocked reports with the server's
    // shape; the assertion stays "the dialog shows each").
    for (const said of [/Pulley|pulley-5e6f7a8b/, /Flywheel|flywheel-1a2b3c4d/, /Shelf Of Concept Headers|concept-header-superset/, /Brass Lamp|lamp/]) await expect(dialog).toContainText(said);
    const text = await dialog.innerText();
    const first = Math.max(text.search(/Pulley|pulley-5e6f7a8b/), text.search(/Flywheel|flywheel-1a2b3c4d/));
    const later = Math.min(text.search(/Shelf Of Concept Headers|concept-header-superset/), text.search(/Brass Lamp/));
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first).toBeLessThan(later); // links that won't connect come before what connected and other authors
    await expect(dialog.getByRole('button', { name: /^Import$/ })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeVisible();
    expect(sent.filter((x) => !isDry(x)).length).toBe(0);
  });

  test('IM6: Import sends the same bytes without dryRun, and shows what landed, the tapestry\'s name and key, and a link to the Concepts page', async ({ page }) => {
    const { sent } = await mock(page, { classification: 'owner' });
    await open(page);
    await pick(page);
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 10000 });
    await dialog.getByRole('button', { name: /^Import$/ }).click();
    await expect(page.getByText(ROOT_KEY)).toBeVisible({ timeout: 10000 });
    const real = sent.filter((x) => !isDry(x));
    expect(real.length).toBe(1);
    expect(real[0].method).toBe('POST');
    expect(real[0].contentType.split(';')[0].trim()).toBe('application/octet-stream');
    expect(real[0].body && real[0].body.equals(Buffer.from(FILE_TEXT, 'utf8'))).toBe(true);
    await expect(page.getByText('Workshop').first()).toBeVisible();
    await expect(page.getByText(/HAS_ELEMENT/).first()).toBeVisible(); // what landed, by type
    const concepts = page.locator('a[href*="/concepts"]').filter({ hasText: /concept/i });
    await expect(concepts.first()).toBeVisible();
  });

  test('IM7: Cancel closes the preview and imports nothing', async ({ page }) => {
    const { sent } = await mock(page, { classification: 'owner' });
    await open(page);
    await pick(page);
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 10000 });
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.waitForTimeout(1000);
    expect(sent.length).toBe(1);
    expect(sent.filter((x) => !isDry(x)).length).toBe(0);
  });

  test('IM8: a refusal shows its message, with nothing to import', async ({ page }) => {
    const error = 'This instance already holds 2 of the file\'s nodes: Widget (widget-key-1), Gadget (gadget-key-2). Nothing was imported.';
    const { sent } = await mock(page, { classification: 'owner', refuse: { status: 409, code: 'already-here', error } });
    await open(page);
    await pick(page);
    await expect(page.getByText(/already holds 2 of the file's nodes/)).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('button', { name: /^Import$/ })).toHaveCount(0);
    expect(sent.filter((x) => !isDry(x)).length).toBe(0);
  });

  // A newer version of the tapestry, already here (story #3): its own nodes changed, one made, one relationship gone.
  const NEWER = {
    success: true,
    data: {
      dryRun: true, root,
      counts: { nodes: 1, changed: 2, unchanged: 5, relationships: 1, relationshipsRemoved: 1, relationshipsChanged: 0, nodesByLabel: { ListItem: 1 }, relationshipsByType: { HAS_ELEMENT: 1 }, linksRestored: 0, reused: 0 },
      changed: [
        { address: `39999:${TA}:gear-0a0b0c0d`, key: '1d2e3f40-0000-4000-8000-000000000002', name: 'Gear', what: ['properties', 'tags'] },
        { address: `39998:${TA}:widget`, key: '1d2e3f40-0000-4000-8000-000000000003', name: 'widget', what: ['labels'] },
      ],
      reports: [
        { report: 'no-longer-in-file', node: `39999:${TA}:pulley-5e6f7a8b`, name: 'Pulley', key: '1d2e3f40-0000-4000-8000-000000000004' },
        { report: 'link-not-restored', node: `39999:${TA}:gear-0a0b0c0d`, name: 'Gear', direction: 'out', type: 'CITES', other: `39999:${TA}:flywheel-1a2b3c4d`, otherName: 'Flywheel', reason: 'not-here' },
      ],
    },
  };
  const SAME = {
    success: true,
    data: { dryRun: true, root, counts: { nodes: 0, changed: 0, unchanged: 7, relationships: 0, relationshipsRemoved: 0, relationshipsChanged: 0, nodesByLabel: {}, relationshipsByType: {}, linksRestored: 0, reused: 0 }, changed: [], reports: [] },
  };

  test('IM9: a newer version previews what it would create, change and leave unchanged, the relationships it would add and remove, and each node it would change, first', async ({ page }) => {
    const { sent } = await mock(page, { classification: 'owner', plan: NEWER });
    await open(page);
    await pick(page);
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 10000 });
    for (const said of [/1 to create/, /2 to change/, /5 unchanged/, /1 to add/, /1 to remove/]) await expect(dialog).toContainText(said);
    await expect(dialog).toContainText('Gear');
    await expect(dialog).toContainText('1d2e3f40-0000-4000-8000-000000000003'); // widget, by its key here
    await expect(dialog).toContainText('Pulley'); // no longer in the file, kept
    const text = await dialog.innerText();
    const changedAt = text.search(/that the file changes/i);
    const reportsAt = text.search(/Flywheel/);
    expect(changedAt).toBeGreaterThanOrEqual(0);
    expect(changedAt).toBeLessThan(reportsAt); // the changed nodes come before the reports
    await expect(dialog.getByRole('button', { name: /^Import$/ })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeVisible();
    expect(sent.filter((x) => !isDry(x)).length).toBe(0);
  });

  test('IM10: the same file again: the preview says nothing would change', async ({ page }) => {
    await mock(page, { classification: 'owner', plan: SAME });
    await open(page);
    await pick(page);
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 10000 });
    await expect(dialog).toContainText(/Nothing would change/);
    await expect(dialog).toContainText(/7 unchanged/);
  });
});
