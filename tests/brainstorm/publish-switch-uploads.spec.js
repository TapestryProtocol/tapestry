const { test, expect } = require('@playwright/test');

/**
 * publish-switch #2: the router, the syncs and the legacy kind-10040 routes obey the switch — the browser class.
 *
 * Story: engineering-team/stories/done/publish-switch/2-router-and-syncs-obey.md
 * ADR:   engineering-team/decisions/done/publish-switch/0002-uploads-run-download-only-while-local-only.md
 * Plan:  engineering-team/stories/done/publish-switch/2-router-and-syncs-obey.test-plan.md
 * Node half: test/publish-switch-uploads.test.js (D/R/S/K/U/O).
 *
 *   X0 — the served origin runs a build that contains the paused note.                               [prerequisite]
 *   X1 — local-only: the router section says uploads are paused; each enabled uploading stream says so. [AC-5]
 *   X2 — local-only: the sync section says so too; each enabled uploading preset says so.               [AC-5]
 *   X3 — outside allowed: neither section shows the note or a badge.                                     [AC-5]
 *   X4 — turning the switch off shows the note on the router section without a reload.                  [AC-5, ADR § 5]
 *   X5 — starting an up sync while local-only shows the server's skip message from the stream.          [AC-3, AC-5, Amendment 1 item 1]
 *
 * Hermetic by construction: every /api route is mocked and WebSockets are closed. Prerequisites as in
 * publish-switch.spec.js: BRAINSTORM_SERVER_ACCESSIBLE=true and BRAINSTORM_BASE_URL → a server for the BUILT UI;
 * X0 guards a stale build.
 *
 * These FAIL against the current build: the Relays page shows no paused note and no badges.
 */

const TA = 'ee'.repeat(32);
const OWNER = 'bb'.repeat(32);
const OWNER_SESSION = { pubkey: OWNER, classification: 'owner', assistantPubkey: TA };
const RELAYS_PATH = '/tapestry/settings/relays';

// ADR publish-switch/0002 § 5, word for word.
const UPLOADS_PAUSED = 'Uploads are paused while this instance publishes to its own relay only. Streams and syncs that upload run download-only until you turn on Publish to outside relays above.';
const DOWNLOAD_ONLY_BADGE = 'download-only for now';
const PAUSED_BADGE = 'paused for now';
const LABEL = 'Publish to outside relays';
// The server's skip copy (ADR § 5, LOCAL_ONLY_SYNC_SKIP), carried by the stream's skipped event (Amendment 1 item 1).
const SYNC_SKIP = 'Not run: this instance publishes to its own relay only, so nothing is uploaded.';

const stream = (name, dir, enabled = true) => ({
  name, description: '', dir, filter: { kinds: [1], limit: 0 }, urls: [`wss://${name.toLowerCase()}.example`], pluginDown: '', pluginUp: '', enabled,
});
const STREAMS = [stream('bothStream', 'both'), stream('upStream', 'up'), stream('downStream', 'down'), stream('offStream', 'both', false)];
const preset = (id, name, dir, enabled = true) => ({ id, name, relay: `wss://${id}.example`, dir, filter: { kinds: [1] }, enabled });
const PRESETS = [preset('p1', 'presetBoth', 'both'), preset('p2', 'presetUp', 'up'), preset('p3', 'presetDown', 'down'), preset('p4', 'presetUpOff', 'up', false)];

const json = (body, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });

async function mock(page, opts = {}) {
  const o = { policy: { allowExternalPublish: false, source: 'owner' }, ...opts };
  const state = { policy: { ...o.policy } };
  await page.route('**/api/**', (r) => r.fulfill(json({ success: false, error: 'not mocked by publish-switch-uploads.spec.js' })));
  await page.route('**/api/assistant/pubkey', (r) => r.fulfill(json({ success: true, pubkey: TA })));
  await page.route('**/api/owner/pubkey', (r) => r.fulfill(json({ success: true, pubkey: OWNER })));
  await page.route('**/api/auth/status', (r) => r.fulfill(json({ authenticated: true, pubkey: OWNER })));
  await page.route('**/api/auth/user-classification', (r) => r.fulfill(json({ success: true, ...OWNER_SESSION, classification: 'owner' })));
  await page.route('**/api/settings', (r) => (r.request().method() === 'GET'
    ? r.fulfill(json({ success: true, settings: { aRelays: {} }, overrides: {}, defaults: { aRelays: {} }, settingsPath: '/tmp/settings.json' }))
    : r.fallback()));
  await page.route('**/api/strfry/router-status', (r) => r.fulfill(json({
    success: true, router: { process: { status: 'running', uptime: '1:00:00' }, configPath: '/etc/x', statePath: '/var/x', streams: STREAMS },
  })));
  await page.route('**/api/strfry/router-plugins', (r) => r.fulfill(json({ success: true, plugins: [], pluginsDir: '/x' })));
  await page.route('**/api/strfry/negentropy-sync/status', (r) => r.fulfill(json({ success: true, active: false })));
  await page.route('**/api/strfry/negentropy-presets', (r) => (r.request().method() === 'GET'
    ? r.fulfill(json({ success: true, presets: PRESETS, running: false }))
    : r.fallback()));
  await page.route('**/api/publish-policy', async (r) => {
    const req = r.request();
    if (req.method() === 'GET') return r.fulfill(json({ success: true, ...state.policy }));
    if (req.method() === 'PUT') {
      let body = null;
      try { body = JSON.parse(req.postData() || 'null'); } catch { /* not JSON */ }
      state.policy = { allowExternalPublish: body && body.allowExternalPublish, source: 'owner' };
      return r.fulfill(json({ success: true, ...state.policy }));
    }
    return r.fallback();
  });
  await page.routeWebSocket(/.*/, (ws) => ws.close());
  return state;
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

const pausedNote = (page) => page.getByRole('status').filter({ hasText: UPLOADS_PAUSED });
const streamRow = (page, name) => page.locator('.settings-group').filter({ has: page.getByRole('heading', { name, exact: true }) });
const presetRow = (page, name) => page.locator('div').filter({ has: page.getByText(name, { exact: true }) }).filter({ hasText: /Load/ }).last();

async function openRelays(page) {
  await page.goto(RELAYS_PATH);
  await expect(page.getByRole('checkbox', { name: LABEL, exact: true }), 'the Relays page loaded').toBeVisible({ timeout: 20000 });
  await expect(streamRow(page, 'bothStream'), 'the router section listed its streams').toBeVisible({ timeout: 20000 });
}

async function openSync(page) {
  await page.getByRole('button', { name: /Negentropy Sync/ }).click();
  await expect(page.getByText('presetBoth', { exact: true }), 'the sync section listed its presets').toBeVisible({ timeout: 20000 });
}

test.describe('Uploads pause while local-only (publish-switch #2)', () => {
  test.beforeEach(async () => {
    if (process.env.BRAINSTORM_SERVER_ACCESSIBLE !== 'true') test.skip('Brainstorm server not accessible (set BRAINSTORM_SERVER_ACCESSIBLE=true)');
  });

  test('X0: the served origin runs a build that contains the paused note', async ({ request, baseURL }) => {
    const { found, why } = await bundleContains(request, UPLOADS_PAUSED);
    expect(found, `the bundle served by ${baseURL} lacks the paused note (${why}). Rebuild the UI, or it is not built yet.`).toBe(true);
  });

  test('X1: while local-only, the router section says uploads are paused, and each enabled uploading stream says how it runs (AC-5)', async ({ page }) => {
    await mock(page, { policy: { allowExternalPublish: false, source: 'owner' } });
    await openRelays(page);
    await expect(pausedNote(page)).toBeVisible();
    await expect(streamRow(page, 'bothStream')).toContainText(DOWNLOAD_ONLY_BADGE);
    await expect(streamRow(page, 'upStream')).toContainText(PAUSED_BADGE);
    for (const name of ['downStream', 'offStream']) {
      await expect(streamRow(page, name), `${name} shows no badge`).not.toContainText(DOWNLOAD_ONLY_BADGE);
      await expect(streamRow(page, name), `${name} shows no badge`).not.toContainText(PAUSED_BADGE);
    }
  });

  test('X2: while local-only, the sync section says so too, and each enabled uploading preset says how it runs (AC-5)', async ({ page }) => {
    await mock(page, { policy: { allowExternalPublish: false, source: 'configuration' } });
    await openRelays(page);
    await openSync(page);
    await expect(pausedNote(page)).toBeVisible();
    await expect(presetRow(page, 'presetBoth')).toContainText(DOWNLOAD_ONLY_BADGE);
    await expect(presetRow(page, 'presetUp')).toContainText(PAUSED_BADGE);
    for (const name of ['presetDown', 'presetUpOff']) {
      await expect(presetRow(page, name), `${name} shows no badge`).not.toContainText(DOWNLOAD_ONLY_BADGE);
      await expect(presetRow(page, name), `${name} shows no badge`).not.toContainText(PAUSED_BADGE);
    }
  });

  test('X3: with outside publishing allowed, neither section shows the note or a badge (AC-5)', async ({ page }) => {
    await mock(page, { policy: { allowExternalPublish: true, source: 'owner' } });
    await openRelays(page);
    await expect(page.getByText(UPLOADS_PAUSED)).toHaveCount(0);
    await expect(page.getByText(DOWNLOAD_ONLY_BADGE)).toHaveCount(0);
    await expect(page.getByText(PAUSED_BADGE)).toHaveCount(0);
    await openSync(page);
    await expect(page.getByText(UPLOADS_PAUSED)).toHaveCount(0);
    await expect(page.getByText(DOWNLOAD_ONLY_BADGE)).toHaveCount(0);
    await expect(page.getByText(PAUSED_BADGE)).toHaveCount(0);
  });

  test('X4: turning the switch off shows the note on the router section without a reload (AC-5, ADR § 5)', async ({ page }) => {
    await mock(page, { policy: { allowExternalPublish: true, source: 'owner' } });
    await openRelays(page);
    await expect(page.getByText(UPLOADS_PAUSED)).toHaveCount(0);
    await page.getByRole('checkbox', { name: LABEL, exact: true }).click();
    await page.getByRole('alert').getByRole('button', { name: 'Confirm', exact: true }).click();
    await expect(pausedNote(page)).toBeVisible();
    await expect(streamRow(page, 'bothStream')).toContainText(DOWNLOAD_ONLY_BADGE);
  });

  test('X5: starting an up sync while local-only shows the server\'s skip message from the stream, and the form stops running (AC-3, AC-5, Amendment 1 item 1)', async ({ page }) => {
    await mock(page, { policy: { allowExternalPublish: false, source: 'owner' } });
    let streams = 0;
    await page.route('**/api/strfry/negentropy-sync/stream**', (r) => {
      streams += 1;
      const data = JSON.stringify({ success: false, code: 'local-only', error: SYNC_SKIP });
      return r.fulfill({ status: 200, headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' }, body: `event: skipped\ndata: ${data}\n\n` });
    });
    await openRelays(page);
    await openSync(page);
    await presetRow(page, 'presetUp').getByRole('button', { name: /Load/ }).click();
    await page.getByRole('button', { name: /Start Negentropy Sync/ }).click();
    await expect(page.getByText(SYNC_SKIP).first(), 'the skip message reaches the page').toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('button', { name: /Start Negentropy Sync/ }), 'the form is no longer running').toBeVisible();
    await page.waitForTimeout(4000); // longer than EventSource's default reconnect delay
    expect(streams, 'the page closes the stream on skipped, so the browser does not reconnect and ask again').toBe(1);
  });
});
