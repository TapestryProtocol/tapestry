'use strict';
/**
 * The first install in a browser, on the tapestry-setup stand-up with an empty graph. Run on the host:
 *   scripts/setup-start-over.sh && node test/fiber/setup.ui.e2e.js
 * It signs in as the owner with the throwaway key in .env.setup, so OWNER_PUBKEY there must be that key's. It presses each
 * step, once with the file host stopped, opens the page again halfway, and ends in the Explorer. Every answer the browser
 * gets is searched for the files' addresses. Screenshots go to docs/first-install/screens.
 */
const cp = require('child_process');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { finalizeEvent, getPublicKey } = require('nostr-tools/pure');

const ROOT = path.join(__dirname, '../..');
const SHOTS = path.join(ROOT, 'docs/first-install/screens');
const BASE = 'http://127.0.0.1:17779';
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.setup'), 'utf8').split('\n').filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
let failed = 0;
const check = (what, ok, got) => { if (!ok) failed++; console.log(`${ok ? 'pass' : 'FAIL'}  ${what}${ok ? '' : `\n      ${String(got).slice(0, 900)}`}`); };
const inside = (p) => JSON.parse(cp.execFileSync('docker', ['exec', 'tapestry-setup', 'curl', '-s', `http://127.0.0.1:7778${p}`], { encoding: 'utf8', maxBuffer: 64 << 20 })).data;

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/run/current-system/sw/bin/chromium', args: ['--no-sandbox'] });
  // A new instance is private: a visitor who hasn't signed in is sent to the sign-in page, and the state isn't read out.
  const visitor = await browser.newContext();
  const front = await visitor.newPage();
  await front.goto(`${BASE}/explorer`);
  check('a visitor who is not signed in gets the sign-in page', new URL(front.url()).pathname === '/sign-in', front.url());
  const closed = await visitor.request.get(`${BASE}/api/tapestry/lifecycle/setup-status`);
  check('and no answer about the setup', closed.status() === 401, closed.status());
  await visitor.close();
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  const secret = Uint8Array.from(Buffer.from(env.SETUP_TEST_SECRET, 'hex'));
  const { challenge } = await (await context.request.post(`${BASE}/api/auth/verify-user`, { data: { pubkey: getPublicKey(secret) } })).json();
  const event = finalizeEvent({ kind: 22242, created_at: Math.floor(Date.now() / 1000), tags: [['challenge', challenge]], content: 'Tapestry authentication' }, secret);
  const login = await (await context.request.post(`${BASE}/api/auth/login-user`, { data: { event } })).json();
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  const wrong = [];
  const leaks = [];
  page.on('pageerror', (e) => wrong.push(e.message));
  page.on('response', async (r) => { if (r.url().includes('/api/')) { const t = await r.text().catch(() => ''); if (/files\/|\.warp\b.*http|http:\/\/files/.test(t)) leaks.push(r.url()); } });
  const shot = async (name) => { await page.mouse.move(5, 5); await page.waitForTimeout(400); await page.screenshot({ path: path.join(SHOTS, name), fullPage: true }); };
  const button = (name) => page.getByRole('button', { name, exact: true });
  const bar = (name) => page.getByRole('progressbar', { name: `Installing ${name}` });
  const seen = async (name, end) => { // the bar's numbers until the step ends
    const out = [];
    for (;;) {
      const now = await bar(name).getAttribute('aria-valuenow', { timeout: 300 }).catch(() => null);
      if (now !== null && out[out.length - 1] !== Number(now)) out.push(Number(now));
      if (await end()) return out;
      await page.waitForTimeout(150);
    }
  };
  const rises = (list) => list.every((n, i) => !i || n >= list[i - 1]);
  try {
    check('signed in as the owner', login.success, JSON.stringify(login));
    const before = inside('/api/tapestry/lifecycle/setup-status');
    check('the graph starts blank', before.graph === 'blank', JSON.stringify(before));

    await page.goto(`${BASE}/explorer`);
    await button('Install Firmware').waitFor();
    check('/explorer opens the setup while the graph is blank', new URL(page.url()).pathname === '/explorer/setup', page.url());
    check('only the firmware can be installed', await button('Install Firmware').isEnabled() && await button('Install Foundation').isDisabled() && await button('Install Dogs').isDisabled());
    await page.waitForLoadState('networkidle');
    await shot('1-blank.png');

    cp.execFileSync('docker', ['stop', 'tapestry-setup-files']);
    await button('Install Firmware').click();
    await page.getByRole('alert').waitFor();
    check('a host that is down is told as a failure', /Firmware could not be installed/.test(await page.getByRole('alert').innerText()));
    const said = await page.getByRole('alert').innerText();
    check('it says why, and names no address', /couldn't be downloaded/.test(said) && !/http|files/.test(said.replace(/file couldn/, '')), said);
    await shot('2-failed.png');
    check('and nothing was written', inside('/api/tapestry/lifecycle/setup-status').graph === 'blank');
    cp.execFileSync('docker', ['start', 'tapestry-setup-files']);
    await page.waitForTimeout(1500);

    await button('Try again').click();
    const first = await seen('Firmware', () => button('Install Foundation').isEnabled());
    check(`the firmware's bar moves and never goes back (${first.join(' ')})`, first.length > 4 && rises(first));
    check('then it has a tick, and the foundation is next', await page.getByText('Installed', { exact: true }).count() === 1);
    await shot('3-firmware-installed.png');

    await button('Install Foundation').click();
    await page.waitForTimeout(700);
    await shot('4-foundation-running.png');
    const at = Number(await bar('Foundation').getAttribute('aria-valuenow'));
    await page.reload();
    await bar('Foundation').waitFor();
    check(`opened again halfway, the page shows the running step (${at}%)`, Number(await bar('Foundation').getAttribute('aria-valuenow')) >= at);
    await button('Go to Home').waitFor({ timeout: 180000 });
    check('the foundation is in, and the way on is open', await button('Go to Home').isEnabled());

    await button('Install Dogs').click();
    await page.getByText('Installed', { exact: true }).nth(2).waitFor();
    await shot('5-ready.png');
    await page.evaluate(() => localStorage.setItem('tapestry_appearance', 'dark'));
    await page.reload(); await button('Go to Home').waitFor(); await page.waitForLoadState('networkidle');
    await shot('6-ready-dark.png');
    await page.evaluate(() => localStorage.setItem('tapestry_appearance', 'light'));
    await page.reload(); await button('Go to Home').waitFor();

    await button('Go to Home').click();
    await page.waitForURL((u) => u.pathname === '/');
    await page.waitForLoadState('networkidle');
    await shot('7-home.png');
    await page.goto(`${BASE}/explorer`);
    await page.waitForURL('**/explorer/concepts');
    await page.getByRole('link', { name: 'concept', exact: true }).first().waitFor();
    await page.waitForLoadState('networkidle');
    await shot('8-explorer.png');
    check('after that /explorer opens the Concepts table', true);

    const wire = inside('/api/tapestry/rules/check-wire');
    check(`the whole graph is tight: ${wire.nodes} nodes, ${wire.triples} links`, wire.tight && wire.nodes === 177 && wire.triples === 347, JSON.stringify(wire).slice(0, 300));
    check('no answer held an address', leaks.length === 0, leaks.join(' '));
    check('no page threw', wrong.length === 0, wrong.join('; '));
  } catch (e) { check('the run', false, e.stack); await shot('error.png').catch(() => {}); } finally {
    cp.execFileSync('docker', ['start', 'tapestry-setup-files']);
    await browser.close();
  }
  console.log(failed ? `${failed} failed` : 'all passed');
  process.exit(failed ? 1 : 0);
})();
