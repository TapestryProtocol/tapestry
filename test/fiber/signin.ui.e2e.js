'use strict';
/**
 * Signing in on the Tapestries page shows the .weft buttons without a reload. Run on the host:
 *   node test/fiber/signin.ui.e2e.js
 * The page opens signed out, then signs in through its own button. The owner's key is not ours, so the sign-in answers and
 * the list are stubbed in the browser, the list with what the stand-up gives a local caller. It changes nothing.
 */
const cp = require('child_process');
const { session } = require('./browser');

(async () => {
  const s = await session();
  const { page, base } = s;
  const pubkey = 'ab'.repeat(32);
  let signedIn = false;
  const json = (path, body, status = () => 200) => page.route((u) => u.pathname === path, (r) => r.fulfill({ status: status(), contentType: 'application/json', body: JSON.stringify(body()) }));
  try {
    const list = JSON.parse(cp.execFileSync('docker', ['exec', 'tapestry-fiber', 'curl', '-s', 'http://127.0.0.1:7778/api/tapestry/lifecycle/list-wefts'], { encoding: 'utf8' }));
    await page.addInitScript((pk) => { window.nostr = { getPublicKey: async () => pk, signEvent: async (e) => e }; }, pubkey);
    await json('/api/auth/status', () => ({ authenticated: signedIn, pubkey: signedIn ? pubkey : null }));
    await json('/api/auth/user-classification', () => ({ success: true, classification: signedIn ? 'owner' : 'unauthenticated', pubkey: signedIn ? pubkey : null }));
    await json('/api/auth/verify-user', () => ({ authorized: true, challenge: 'x' }));
    await json('/api/auth/login-user', () => { signedIn = true; return { success: true }; });
    await json('/api/tapestry/lifecycle/list-wefts', () => (signedIn ? list : { success: false, error: 'Sign in as the owner or an admin to do this.' }), () => (signedIn ? 200 : 401));
    await page.goto(`${base}/tapestry/tapestries`);
    await page.waitForLoadState('networkidle');
    const load = page.getByRole('button', { name: 'Load .weft', exact: true });
    if (await load.count()) throw new Error('Load .weft shows while signed out');
    await page.getByRole('button', { name: /sign in|log ?in/i }).first().click();
    await load.waitFor();
    for (const name of ['Export .weft: local', 'Export .weft: stem', 'Export .warp: the warp']) await page.getByRole('button', { name, exact: true }).waitFor();
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT, fullPage: true });
    console.log('pass  signing in on the page shows Load .weft and the export buttons');
  } catch (e) { process.exitCode = 1; console.log(`FAIL  ${e.stack}`); } finally { await s.close(); }
})();
