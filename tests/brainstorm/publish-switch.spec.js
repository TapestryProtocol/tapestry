const { test, expect } = require('@playwright/test');

/**
 * publish-switch #1: the owner's switch for publishing to outside relays — the browser class.
 *
 * Story: engineering-team/stories/done/publish-switch/1-owner-publish-switch.md
 * ADR:   engineering-team/decisions/done/publish-switch/0001-the-owners-switch-lives-in-settings-json.md
 * Plan:  engineering-team/stories/done/publish-switch/1-owner-publish-switch.test-plan.md
 * Node half: test/publish-switch-owner.test.js (R/E/A/S/P/B/U).
 *
 *   W0 — the served origin runs a build that contains the switch.                                   [prerequisite]
 *   W1 — the owner sees the switch, its state, its description and where the value comes from.      [AC-1, AC-2]
 *   W2 — turning it on: the confirmation, nothing sent until Confirm, one PUT, the new state shown.  [AC-1]
 *   W3 — turning it off: its own confirmation; Cancel sends nothing and leaves the switch as it was. [AC-1]
 *   W4 — an admin sees the state, disabled, and is told only the owner can change it.               [AC-3]
 *   W5 — a refused save leaves the switch at the server's state and says why.                       [AC-1, AC-3]
 *   W6 — an unreadable settings file is said plainly.                                               [ADR § 3]
 *   W7 — the switch stays above every Relays tab.                                                    [ADR § 3]
 *
 * Hermetic by construction: every /api route is mocked and WebSockets are closed. Prerequisites as in
 * setup-open-sign-up.spec.js: BRAINSTORM_SERVER_ACCESSIBLE=true and BRAINSTORM_BASE_URL → a server for the BUILT UI;
 * W0 guards a stale build.
 *
 * These FAIL against the current build: the Relays page has no switch.
 */

const TA = 'ee'.repeat(32);
const OWNER = 'bb'.repeat(32);
const ADMIN = 'ad'.repeat(32);
const ASSISTANT = 'a2'.repeat(32);
const OWNER_SESSION = { pubkey: OWNER, classification: 'owner', assistantPubkey: TA };
const ADMIN_SESSION = { pubkey: ADMIN, classification: 'admin', assistantPubkey: ASSISTANT };
const RELAYS_PATH = '/tapestry/settings/relays';

// ADR publish-switch/0001 § 3, word for word.
const LABEL = 'Publish to outside relays';
const DESCRIPTION = "When this is on, events published from this instance, by its Assistants and by anyone signed in here, also go to outside relays. When it's off, they stay on this instance's own relay.";
const STARTING = "This is this server's starting setting. Change it here and your choice wins.";
const UNREADABLE = "This instance's settings file can't be read, so it is keeping everything on its own relay.";
const CONFIRM_ON = 'Turn on publishing to outside relays? From now on, new events from this instance also go to outside relays. What was made while it was off stays on this instance.';
const CONFIRM_OFF = "Turn off publishing to outside relays? From now on, new events stay on this instance's own relay. What has already been published to outside relays can't be recalled.";
const OWNER_ONLY = 'Only the owner can change this.';
const FAILED_PREFIX = "Couldn't change it: ";

const json = (body, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });

/**
 * Mock every route. `policy` is the GET answer's { allowExternalPublish, source }; `put` — (route, state, body) =>
 * fulfil the PUT. The default PUT answers as ADR § 2 does for the owner.
 */
async function mock(page, opts = {}) {
  const o = { who: OWNER_SESSION, policy: { allowExternalPublish: false, source: 'configuration' }, put: null, ...opts };
  const state = { session: { ...o.who }, policy: { ...o.policy }, puts: [], nonGet: [] };
  page.on('request', (req) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method())) return;
    state.nonGet.push(`${req.method()} ${new URL(req.url()).pathname}`);
  });
  await page.route('**/api/**', (r) => r.fulfill(json({ success: false, error: 'not mocked by publish-switch.spec.js' })));
  await page.route('**/api/assistant/pubkey', (r) => r.fulfill(json({ success: true, pubkey: TA })));
  await page.route('**/api/owner/pubkey', (r) => r.fulfill(json({ success: true, pubkey: OWNER })));
  await page.route('**/api/auth/status', (r) => r.fulfill(json({ authenticated: true, pubkey: state.session.pubkey })));
  await page.route('**/api/auth/user-classification', (r) => r.fulfill(json({
    success: true, classification: state.session.classification, pubkey: state.session.pubkey, assistantPubkey: state.session.assistantPubkey,
  })));
  await page.route('**/api/settings', (r) => (r.request().method() === 'GET'
    ? r.fulfill(json({ success: true, settings: { aRelays: {} }, overrides: {}, defaults: { aRelays: {} }, settingsPath: '/tmp/settings.json' }))
    : r.fallback()));
  await page.route('**/api/publish-policy', async (r) => {
    const req = r.request();
    if (req.method() === 'GET') return r.fulfill(json({ success: true, ...state.policy }));
    if (req.method() === 'PUT') {
      let body = null;
      try { body = JSON.parse(req.postData() || 'null'); } catch { /* not JSON */ }
      state.puts.push(body);
      const handler = o.put || ((route, s, b) => {
        s.policy = { allowExternalPublish: b.allowExternalPublish, source: 'owner' };
        return route.fulfill(json({ success: true, ...s.policy }));
      });
      return handler(r, state, body);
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

const theSwitch = (page) => page.getByRole('checkbox', { name: LABEL, exact: true });
const confirmRegion = (page) => page.getByRole('alert').filter({ hasText: 'publishing to outside relays?' });
const policyPuts = (state) => state.nonGet.filter((x) => x === 'PUT /api/publish-policy');

async function openRelays(page) {
  await page.goto(RELAYS_PATH);
  await expect(theSwitch(page), 'the switch is on the Relays page').toBeVisible({ timeout: 20000 });
}

test.describe('The owner\'s publish switch (publish-switch #1)', () => {
  test.beforeEach(async () => {
    if (process.env.BRAINSTORM_SERVER_ACCESSIBLE !== 'true') test.skip('Brainstorm server not accessible (set BRAINSTORM_SERVER_ACCESSIBLE=true)');
  });

  test('W0: the served origin runs a build that contains the switch', async ({ request, baseURL }) => {
    const { found, why } = await bundleContains(request, CONFIRM_OFF);
    expect(found, `the bundle served by ${baseURL} lacks the switch's copy (${why}). Rebuild the UI, or the switch is not built yet.`).toBe(true);
  });

  test('W1: the owner sees the switch off, enabled, with its description and the starting-setting line (AC-1, AC-2)', async ({ page }) => {
    await mock(page, { policy: { allowExternalPublish: false, source: 'configuration' } });
    await openRelays(page);
    await expect(theSwitch(page)).not.toBeChecked();
    await expect(theSwitch(page)).toBeEnabled();
    await expect(page.getByText(DESCRIPTION, { exact: true })).toBeVisible();
    await expect(page.getByText(STARTING, { exact: true })).toBeVisible();
    await expect(page.getByText(OWNER_ONLY, { exact: true }), 'the owner is not told they can\'t').toHaveCount(0);
  });

  test('W2: turning it on asks first, sends nothing until Confirm, then one PUT and the new state (AC-1)', async ({ page }) => {
    const state = await mock(page, { policy: { allowExternalPublish: false, source: 'default' } });
    await openRelays(page);
    await theSwitch(page).click();
    await expect(confirmRegion(page)).toBeVisible({ timeout: 10000 });
    await expect(confirmRegion(page)).toContainText(CONFIRM_ON);
    await page.waitForTimeout(300);
    expect(policyPuts(state), 'nothing is saved before Confirm').toEqual([]);
    await expect(theSwitch(page), 'the switch still shows the server\'s state while it asks').not.toBeChecked();

    await confirmRegion(page).getByRole('button', { name: 'Confirm', exact: true }).click();
    await expect(theSwitch(page)).toBeChecked({ timeout: 10000 });
    expect(state.puts, 'one PUT with exactly { allowExternalPublish: true }').toEqual([{ allowExternalPublish: true }]);
    await expect(confirmRegion(page)).toHaveCount(0);
    await expect(page.getByText(STARTING, { exact: true }), 'the value is now the owner\'s').toHaveCount(0);
  });

  test('W3: turning it off asks with its own words; Cancel sends nothing and leaves it on (AC-1)', async ({ page }) => {
    const state = await mock(page, { policy: { allowExternalPublish: true, source: 'owner' } });
    await openRelays(page);
    await expect(theSwitch(page)).toBeChecked();
    await theSwitch(page).click();
    await expect(confirmRegion(page)).toContainText(CONFIRM_OFF, { timeout: 10000 });
    await confirmRegion(page).getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(confirmRegion(page)).toHaveCount(0);
    await expect(theSwitch(page)).toBeChecked();
    await page.waitForTimeout(300);
    expect(policyPuts(state), 'Cancel sends nothing').toEqual([]);

    await theSwitch(page).click();
    await confirmRegion(page).getByRole('button', { name: 'Confirm', exact: true }).click();
    await expect(theSwitch(page)).not.toBeChecked({ timeout: 10000 });
    expect(state.puts).toEqual([{ allowExternalPublish: false }]);
  });

  test('W4: an admin sees the state, disabled, and is told only the owner can change it; a click sends nothing (AC-3)', async ({ page }) => {
    const state = await mock(page, { who: ADMIN_SESSION, policy: { allowExternalPublish: true, source: 'owner' } });
    await openRelays(page);
    await expect(theSwitch(page), 'it shows the instance\'s state').toBeChecked();
    await expect(theSwitch(page)).toBeDisabled();
    await expect(page.getByText(OWNER_ONLY, { exact: true })).toBeVisible();
    await theSwitch(page).click({ force: true, timeout: 1000 }).catch(() => {});
    await page.waitForTimeout(500);
    await expect(confirmRegion(page)).toHaveCount(0);
    expect(policyPuts(state), 'an admin\'s click sends nothing').toEqual([]);
  });

  test('W5: a refused save leaves the switch at the server\'s state and says why (AC-1, AC-3)', async ({ page }) => {
    const state = await mock(page, {
      policy: { allowExternalPublish: false, source: 'configuration' },
      put: (route) => route.fulfill(json({ success: false, error: 'Only the owner can do this.' }, 403)),
    });
    await openRelays(page);
    await theSwitch(page).click();
    await confirmRegion(page).getByRole('button', { name: 'Confirm', exact: true }).click();
    await expect(page.getByText(`${FAILED_PREFIX}Only the owner can do this.`)).toBeVisible({ timeout: 10000 });
    await expect(theSwitch(page)).not.toBeChecked();
    expect(state.puts.length).toBe(1);
  });

  test('W6: when the settings file can\'t be read, the page says everything stays on this relay (ADR § 3)', async ({ page }) => {
    await mock(page, { policy: { allowExternalPublish: false, source: 'unreadable' } });
    await openRelays(page);
    await expect(theSwitch(page)).not.toBeChecked();
    await expect(page.getByText(UNREADABLE, { exact: true })).toBeVisible();
    await expect(page.getByText(STARTING, { exact: true })).toHaveCount(0);
  });

  test('W7: the switch stays on the page above every Relays tab (ADR § 3)', async ({ page }) => {
    await mock(page);
    await openRelays(page);
    for (const tab of ['📡 Relay Configuration', '📅 Scheduled Tasks']) {
      await page.getByRole('button', { name: tab, exact: true }).click();
      await expect(theSwitch(page), `still there on "${tab}"`).toBeVisible();
    }
  });
});
