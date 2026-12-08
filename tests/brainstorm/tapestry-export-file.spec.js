const { test, expect } = require('@playwright/test');
const fs = require('fs');

/**
 * firmware-from-file #1: Export a tapestry to a file, from the Tapestries page.
 * Story: engineering-team/stories/firmware-from-file/1-export-a-tapestry-to-a-file.md (AC1, AC2's preview)
 * ADR:   engineering-team/decisions/firmware-from-file/0001-export-a-tapestry-to-a-file.md (Decision 8)
 * Plan:  engineering-team/stories/firmware-from-file/1-export-a-tapestry-to-a-file.test-plan.md
 *
 * Network-mocked browser round-trip, in tapestry-add-concept.spec.js's pattern: the page's reads, the sign-in and the
 * export route are all mocked, so this pins the page's behavior, not the server's (test/operations/export/file*.test.js
 * pin the server). Generic made-up data only.
 *
 * UI contract pinned here (ADR Decision 8): a button named "Export to file"; clicking it asks
 * GET /api/tapestry/export/file?graph=<the page's uuid>; a dialog shows the counts by label and by type and every
 * report, before anything is saved; "Save file" downloads the fetched document under the name its
 * Content-Disposition gives; "Cancel" discards it; a refusal shows its message and offers no save.
 *
 *   X1 — the owner sees "Export to file".                                             [AC1 +]
 *   X2 — an admin who is not the owner sees it too (owner-and-admins).                [AC1 +]
 *   X3 — a signed-in guest sees no Export control (the page still renders).           [AC1 −]
 *   X4 — a signed-out visitor sees no Export control.                                 [AC1 −]
 *   X5 — clicking asks for this tapestry's file and previews its counts and reports
 *        before saving; nothing is downloaded yet.                                    [AC2]
 *   X6 — Cancel discards it: no download, the dialog closes.                          [AC2]
 *   X7 — Save file downloads the fetched document, byte for byte, under its name.     [AC1]
 *   X8 — a refusal shows its message, with no Save file.                              [AC4's stop]
 *
 * X1, X2, X5–X8 FAIL against the current build (the page has no Export control). X3 and X4 pass today and stay as the
 * negative guards.
 */

test.describe('Export a tapestry to a file (firmware-from-file #1)', () => {
  test.beforeEach(async () => {
    if (process.env.BRAINSTORM_SERVER_ACCESSIBLE !== 'true') {
      test.skip('Brainstorm server not accessible (set BRAINSTORM_SERVER_ACCESSIBLE=true)');
    }
  });

  const TA    = 'e00ed09087b831ecf40442c82768b2114b707008916ac801dabbfbe76ae9df36';
  const OWNER = '1111111111111111111111111111111111111111111111111111111111111111';
  const GUEST = '2222222222222222222222222222222222222222222222222222222222222222';
  const ADMIN = '4444444444444444444444444444444444444444444444444444444444444444';
  const DTAG = 'tapestry-workshop-a1b2c3d4';
  const UUID = `39999:${TA}:${DTAG}`;
  const FILE_NAME = 'tapestry-workshop-2026-12-08.json';
  const P = '{{ASSISTANT_PUBKEY}}';

  function workshopJson() {
    return {
      tapestry: { slug: 'workshop', title: 'Workshop', description: 'made-up parts' },
      graph: {
        graphType: 'tapestry',
        nodes: [{ slug: 'concept-header-for-the-concept-of-widgets', uuid: `39998:${TA}:widget`, name: 'widget' }],
        relationshipTypes: [], relationships: [],
        imports: [{ slug: 'concept-graph-for-widget', uuid: `39999:${TA}:widget-concept-graph` }],
      },
    };
  }
  const element = {
    id: 'f'.repeat(64), pubkey: TA, kind: 39999, created_at: 1773183323,
    tags: [['d', DTAG], ['name', 'Workshop'], ['z', `39998:${TA}:tapestry`], ['json', JSON.stringify(workshopJson())]],
    content: '', sig: '0'.repeat(128),
  };

  /** The file the mocked route answers: a small, generic document of the format. */
  const DOC = {
    format: 'tapestry-graph-file', formatVersion: 1, exportedAt: '2026-12-08T12:00:00.000Z',
    placeholders: { [P]: "the exporting instance's assistant pubkey, 64 hex characters", '{{KEY:<address>}}': 'the tapestryKey of the node in this file at <address>' },
    root: `39999:${P}:${DTAG}`,
    counts: { nodes: 3, relationships: 2, nodesByLabel: { ConceptHeader: 1, ListHeader: 1, ListItem: 2, Superset: 1 }, relationshipsByType: { IS_THE_CONCEPT_FOR: 1, HAS_ELEMENT: 1 } },
    reports: [
      { report: 'unresolved-key-link', node: `39999:${P}:gear-0a0b0c0d`, name: 'Gear', target: `39999:${P}:flywheel-1a2b3c4d`, targetName: 'Flywheel' },
      { report: 'left-out-link', node: `39999:${P}:gear-0a0b0c0d`, name: 'Gear', direction: 'out', type: 'CITES', other: `39999:${P}:pulley-5e6f7a8b`, otherName: 'Pulley' },
    ],
    nodes: [], relationships: [],
  };
  const DOC_TEXT = `${JSON.stringify(DOC, null, 2)}\n`;

  /** The route mocks; returns what the export route was asked. */
  async function mock(page, { classification = 'owner', refuse = null } = {}) {
    const pubkey = classification === 'owner' ? OWNER : classification === 'admin' ? ADMIN : classification === 'unauthenticated' ? null : GUEST;
    const asked = [];
    const json = (body, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });
    await page.route('**/api/assistant/pubkey', (r) => r.fulfill(json({ success: true, pubkey: TA })));
    await page.route('**/api/owner/pubkey', (r) => r.fulfill(json({ success: true, pubkey: OWNER })));
    await page.route('**/api/relays', (r) => r.fulfill(json({ success: true, relays: [] })));
    await page.route('**/api/status', (r) => r.fulfill(json({ success: true })));
    await page.route('**/api/auth/status', (r) => r.fulfill(json({ authenticated: !!pubkey, pubkey })));
    await page.route('**/api/auth/user-classification', (r) => r.fulfill(json({ classification, pubkey, assistantPubkey: TA })));
    await page.route('**/api/profiles**', (r) => r.fulfill(json({ success: true, profiles: {} })));
    await page.route('**/api/concept-graph/**', (g) => g.fulfill(json(g.request().url().includes('concept-headers') ? { success: true, count: 0, headers: [] } : { success: true, found: false, nodes: {} })));
    await page.route('**/api/strfry/scan**', (r) => r.fulfill(json({ success: true, events: r.request().url().includes(DTAG) ? [element] : [] })));
    await page.route('**/api/tapestry/export/file**', (r) => {
      asked.push(r.request().url());
      if (refuse) return r.fulfill(json({ success: false, code: refuse.code, error: refuse.error }, refuse.status));
      return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Content-Disposition': `attachment; filename="${FILE_NAME}"` }, body: DOC_TEXT });
    });
    return { asked };
  }

  const open = async (page) => {
    await page.goto(`/tapestry/tapestries/${encodeURIComponent(UUID)}`);
    await page.waitForLoadState('networkidle');
    await expect(page.getByText('widget', { exact: true }).first()).toBeVisible({ timeout: 10000 }); // the page rendered
  };
  const exportButton = (page) => page.getByRole('button', { name: /export to file/i });

  test('X1: the owner sees "Export to file"', async ({ page }) => {
    await mock(page, { classification: 'owner' });
    await open(page);
    await expect(exportButton(page)).toBeVisible({ timeout: 10000 });
  });

  test('X2: an admin who is not the owner sees "Export to file"', async ({ page }) => {
    await mock(page, { classification: 'admin' });
    await open(page);
    await expect(exportButton(page)).toBeVisible({ timeout: 10000 });
  });

  test('X3: a signed-in guest sees no Export control', async ({ page }) => {
    await mock(page, { classification: 'guest' });
    await open(page);
    await expect(page.getByRole('button', { name: /export/i })).toHaveCount(0);
  });

  test('X4: a signed-out visitor sees no Export control', async ({ page }) => {
    await mock(page, { classification: 'unauthenticated' });
    await open(page);
    await expect(page.getByRole('button', { name: /export/i })).toHaveCount(0);
  });

  test('X5: clicking asks for this tapestry\'s file and previews its counts and reports before anything is saved', async ({ page }) => {
    const { asked } = await mock(page, { classification: 'owner' });
    await open(page);
    let downloaded = false;
    page.on('download', () => { downloaded = true; });
    await exportButton(page).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 10000 });
    expect(asked.length).toBe(1);
    expect(new URL(asked[0]).searchParams.get('graph')).toBe(UUID);
    for (const label of ['ConceptHeader', 'Superset', 'IS_THE_CONCEPT_FOR', 'HAS_ELEMENT']) await expect(dialog).toContainText(label);
    // Each report shows its nodes, by name or by address (the report's fields beyond `report` follow the server's shape:
    // the Implementer aligns this mock with it), and the left-out link its type.
    for (const said of [/Gear|gear-0a0b0c0d/, /Flywheel|flywheel-1a2b3c4d/, /Pulley|pulley-5e6f7a8b/, /CITES/]) await expect(dialog).toContainText(said);
    await expect(dialog.getByRole('button', { name: 'Save file' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeVisible();
    expect(downloaded).toBe(false);
  });

  test('X6: Cancel discards the file: nothing downloads and the dialog closes', async ({ page }) => {
    await mock(page, { classification: 'owner' });
    await open(page);
    let downloaded = false;
    page.on('download', () => { downloaded = true; });
    await exportButton(page).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 10000 });
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.waitForTimeout(1000);
    expect(downloaded).toBe(false);
  });

  test('X7: Save file downloads the fetched document, byte for byte, under the name the server gave', async ({ page }) => {
    const { asked } = await mock(page, { classification: 'owner' });
    await open(page);
    await exportButton(page).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 10000 });
    const [download] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: 'Save file' }).click()]);
    expect(download.suggestedFilename()).toBe(FILE_NAME);
    expect(JSON.parse(fs.readFileSync(await download.path(), 'utf8'))).toEqual(DOC);
    expect(asked.length).toBe(1); // the previewed document is the one saved: no second fetch
  });

  test('X8: a refusal shows its message and offers no Save file', async ({ page }) => {
    const error = 'A node in this tapestry keeps its content in the local value store (Big Widget). Nothing was exported.';
    await mock(page, { classification: 'owner', refuse: { status: 409, code: 'offloaded-value', error } });
    await open(page);
    let downloaded = false;
    page.on('download', () => { downloaded = true; });
    await exportButton(page).click();
    await expect(page.getByText(/Big Widget/)).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('button', { name: 'Save file' })).toHaveCount(0);
    expect(downloaded).toBe(false);
  });
});
