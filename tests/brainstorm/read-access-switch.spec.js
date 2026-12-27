const { test, expect } = require('@playwright/test');

/**
 * The control on Settings → Accounts with which the owner opens and closes a brain: the browser class.
 *
 * Story: engineering-team/stories/security-auth-exposure/34-the-owner-opens-and-closes-a-brain-in-settings.md
 * ADR:   engineering-team/decisions/security-auth-exposure/0015-the-owner-opens-and-closes-a-brain-in-settings.md
 * Plan:  engineering-team/stories/security-auth-exposure/34-the-owner-opens-and-closes-a-brain-in-settings.test-plan.md
 * Node half: test/read-access-switch.test.js.
 *
 *   W0: the served origin runs a build that contains the control.                               [prerequisite]
 *   W1: the owner sees both choices, the one in force, and the starting line, above Open sign-up. [AC-1, AC-2]
 *   W2: opening asks first; nothing is sent until Open it; then one save and the new state.       [AC-3]
 *   W3: closing asks with its own words; Keep it open and Escape send nothing; the focus moves.   [AC-3]
 *   W4: an admin sees the state, disabled, and is told that only the owner can change it.         [AC-4]
 *   W5: a refused save leaves the choice as it was and says why.                                 [AC-5]
 *   W6: an unreadable settings file is said.                                                    [AC-2]
 *   W7: closing the brain ends the notice of an upgrade without a page load.                     [AC-6]
 *
 * Hermetic by construction: every /api route is mocked and WebSockets are closed. Prerequisites as in
 * publish-switch.spec.js: BRAINSTORM_SERVER_ACCESSIBLE=true and BRAINSTORM_BASE_URL → a server for the BUILT UI; W0 guards
 * a stale build.
 */

const TA = 'ee'.repeat(32);
const OWNER = 'bb'.repeat(32);
const ADMIN = 'ad'.repeat(32);
const ASSISTANT = 'a2'.repeat(32);
const OWNER_SESSION = { pubkey: OWNER, classification: 'owner', assistantPubkey: TA };
const ADMIN_SESSION = { pubkey: ADMIN, classification: 'admin', assistantPubkey: ASSISTANT };
const ACCOUNTS_PATH = '/tapestry/settings/accounts';

// Word for word, as the ADR gives them (Decision 4).
const LABEL = 'Who can read this brain';
const PRIVATE = 'Only me and my admins';
const PUBLIC = 'Anyone with the address';
const STARTING = 'This is how this brain started. Change it here and your choice wins.';
const CONFIRM_PUBLIC = 'Open this brain to anyone with its address? Anyone who has the address can read everything in it.';
const CONFIRM_PRIVATE = 'Make this brain private? Only you and your admins can read it after this.';
const OWNER_ONLY = 'Only the owner can change this.';
const UNREADABLE = "This brain's settings can't be read, so it is staying private.";
const FAILED_PREFIX = "Couldn't change it: ";
const NOTICE = 'This brain is open to anyone with its address.';

const json = (body, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });

/** Mock every route. `access` is what GET /api/read-access answers; `put` (route, state, body) fulfils the save. */
async function mock(page, opts = {}) {
  const o = { who: OWNER_SESSION, access: { mode: 'private', source: 'first-start' }, put: null, ...opts };
  const state = { access: { leftPublicByUpgrade: false, leftPublicSince: null, ...o.access }, puts: [] };
  await page.route('**/api/**', (r) => r.fulfill(json({ success: false, error: 'not mocked by read-access-switch.spec.js' })));
  await page.route('**/api/assistant/pubkey', (r) => r.fulfill(json({ success: true, pubkey: TA })));
  await page.route('**/api/owner/pubkey', (r) => r.fulfill(json({ success: true, pubkey: OWNER })));
  await page.route('**/api/auth/status', (r) => r.fulfill(json({ authenticated: true, pubkey: o.who.pubkey })));
  await page.route('**/api/auth/user-classification', (r) => r.fulfill(json({ success: true, ...o.who })));
  await page.route('**/api/settings', (r) => r.fulfill(json({
    success: true, settings: { aRelays: {}, signUp: { open: false } }, overrides: {}, defaults: { aRelays: {} }, settingsPath: '/tmp/settings.json',
  })));
  await page.route('**/api/read-access', async (r) => {
    const req = r.request();
    if (req.method() === 'GET') return r.fulfill(json({ success: true, ...state.access }));
    const body = JSON.parse(req.postData() || 'null');
    state.puts.push(body);
    if (o.put) return o.put(r, state, body);
    state.access = { mode: body.mode, source: 'owner', leftPublicByUpgrade: false, leftPublicSince: null };
    return r.fulfill(json({ success: true, ...state.access }));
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

const group = (page) => page.getByRole('radiogroup', { name: LABEL, exact: true });
const choice = (page, name) => group(page).getByRole('radio', { name, exact: true });
const question = (page, words) => page.getByRole('alertdialog', { name: words, exact: true });
const answer = (page, words, name) => question(page, words).getByRole('button', { name, exact: true });

async function openAccounts(page) {
  await page.goto(ACCOUNTS_PATH);
  await expect(group(page), 'the control is on the Accounts tab').toBeVisible({ timeout: 20000 });
}

test.describe('Who can read this brain (security-auth-exposure #34)', () => {
  test.beforeEach(async () => {
    if (process.env.BRAINSTORM_SERVER_ACCESSIBLE !== 'true') test.skip('Brainstorm server not accessible (set BRAINSTORM_SERVER_ACCESSIBLE=true)');
  });

  test('W0: the served origin runs a build that contains the control', async ({ request, baseURL }) => {
    const { found, why } = await bundleContains(request, CONFIRM_PUBLIC);
    expect(found, `the bundle served by ${baseURL} lacks the control's copy (${why}). Rebuild the UI.`).toBe(true);
  });

  test('W1: the owner sees both choices, the one in force and the starting line, above Open sign-up', async ({ page }) => {
    await mock(page);
    await openAccounts(page);
    await expect(choice(page, PRIVATE)).toBeChecked();
    await expect(choice(page, PRIVATE)).toBeEnabled();
    await expect(choice(page, PUBLIC)).not.toBeChecked();
    await expect(choice(page, PUBLIC)).toBeEnabled();
    await expect(page.getByText(STARTING, { exact: true })).toBeVisible();
    await expect(page.getByText(OWNER_ONLY, { exact: true })).toHaveCount(0);
    const here = await group(page).boundingBox();
    const signUp = await page.getByRole('checkbox', { name: 'Open sign-up', exact: true }).boundingBox();
    expect(here.y, 'above Open sign-up').toBeLessThan(signUp.y);
  });

  test('W2: opening asks first, sends nothing until Open it, then one save and the new state', async ({ page }) => {
    const state = await mock(page);
    await openAccounts(page);
    await choice(page, PUBLIC).click();
    await expect(question(page, CONFIRM_PUBLIC)).toBeVisible();
    await expect(answer(page, CONFIRM_PUBLIC, 'Keep it private'), 'the answer that changes nothing has the focus').toBeFocused();
    await expect(choice(page, PRIVATE), 'it still shows the server\'s state').toBeChecked();
    expect(state.puts).toEqual([]);
    const [yes, no] = [answer(page, CONFIRM_PUBLIC, 'Open it'), answer(page, CONFIRM_PUBLIC, 'Keep it private')];
    await expect(yes).toHaveClass('btn');
    await expect(no).toHaveClass('btn btn-primary');
    const [left, right] = [await yes.boundingBox(), await no.boundingBox()];
    expect(right.x - (left.x + left.width), 'the two answers stand apart').toBeGreaterThanOrEqual(4);

    await answer(page, CONFIRM_PUBLIC, 'Open it').click();
    await expect(choice(page, PUBLIC)).toBeChecked();
    await expect(choice(page, PUBLIC)).toBeFocused();
    await expect(question(page, CONFIRM_PUBLIC)).toHaveCount(0);
    await expect(page.getByText(STARTING, { exact: true })).toHaveCount(0);
    expect(state.puts).toEqual([{ mode: 'public' }]);
  });

  test('W3: closing asks with its own words; Keep it open and Escape send nothing', async ({ page }) => {
    const state = await mock(page, { access: { mode: 'public', source: 'owner' } });
    await openAccounts(page);
    await choice(page, PRIVATE).click();
    await answer(page, CONFIRM_PRIVATE, 'Keep it open').click();
    await expect(question(page, CONFIRM_PRIVATE)).toHaveCount(0);
    await expect(choice(page, PUBLIC)).toBeChecked();
    await expect(choice(page, PUBLIC), 'the focus goes back to the choice in force').toBeFocused();

    await choice(page, PRIVATE).click();
    await expect(answer(page, CONFIRM_PRIVATE, 'Keep it open')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(question(page, CONFIRM_PRIVATE)).toHaveCount(0);
    await expect(choice(page, PUBLIC)).toBeChecked();
    expect(state.puts).toEqual([]);

    await choice(page, PRIVATE).click();
    await answer(page, CONFIRM_PRIVATE, 'Make it private').click();
    await expect(choice(page, PRIVATE)).toBeChecked();
    expect(state.puts).toEqual([{ mode: 'private' }]);
  });

  test('W4: an admin sees the state, disabled, and is told that only the owner can change it', async ({ page }) => {
    const state = await mock(page, { who: ADMIN_SESSION, access: { mode: 'public', source: 'environment' } });
    await openAccounts(page);
    await expect(choice(page, PUBLIC)).toBeChecked();
    await expect(choice(page, PUBLIC)).toBeDisabled();
    await expect(choice(page, PRIVATE)).toBeDisabled();
    const look = (name) => group(page).locator('label', { hasText: name }).evaluate((el) => {
      const [label, radio] = [getComputedStyle(el), getComputedStyle(el.querySelector('input'))];
      return { color: label.color, weight: label.fontWeight, radio: radio.opacity };
    });
    const [inForce, other] = [await look(PUBLIC), await look(PRIVATE)];
    expect(inForce.color, 'the label of the other choice is dimmed').not.toBe(other.color);
    expect(Number(inForce.weight)).toBeGreaterThan(Number(other.weight));
    expect(Number(inForce.radio), 'and so is its radio button').toBeGreaterThan(Number(other.radio));
    // Open sign-up says the same words, so the control's own are the first.
    await expect(page.getByText(OWNER_ONLY, { exact: true }).first()).toBeVisible();
    await expect(page.getByText(STARTING, { exact: true }), 'it speaks to the owner').toHaveCount(0);
    await choice(page, PRIVATE).click({ force: true, timeout: 1000 }).catch(() => {});
    await expect(question(page, CONFIRM_PRIVATE)).toHaveCount(0);
    expect(state.puts).toEqual([]);
  });

  test('W5: a refused save leaves the choice as it was and says why', async ({ page }) => {
    const state = await mock(page, { put: (route) => route.fulfill(json({ success: false, error: 'Only the owner can do this.' }, 403)) });
    await openAccounts(page);
    await choice(page, PUBLIC).click();
    await answer(page, CONFIRM_PUBLIC, 'Open it').click();
    await expect(page.getByText(`${FAILED_PREFIX}Only the owner can do this.`)).toBeVisible();
    await expect(choice(page, PRIVATE)).toBeChecked();
    expect(state.puts.length).toBe(1);
  });

  test('W6: when the settings file can\'t be read, the page says that the brain is staying private', async ({ page }) => {
    await mock(page, { access: { mode: 'private', source: 'unreadable' } });
    await openAccounts(page);
    await expect(choice(page, PRIVATE)).toBeChecked();
    await expect(page.getByText(UNREADABLE, { exact: true })).toBeVisible();
    await expect(page.getByText(STARTING, { exact: true })).toHaveCount(0);
  });

  test('W7: closing the brain ends the notice of an upgrade without a page load', async ({ page }) => {
    await mock(page, { access: { mode: 'public', source: 'first-start', leftPublicByUpgrade: true } });
    await openAccounts(page);
    await expect(page.getByText(NOTICE, { exact: true })).toBeVisible();
    await page.evaluate(() => { window.samePage = true; });
    await choice(page, PRIVATE).click();
    await answer(page, CONFIRM_PRIVATE, 'Make it private').click();
    await expect(choice(page, PRIVATE)).toBeChecked();
    await expect(page.getByText(NOTICE, { exact: true })).toHaveCount(0);
    expect(await page.evaluate(() => window.samePage)).toBe(true);
  });
});
