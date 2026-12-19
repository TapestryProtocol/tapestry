'use strict';
/**
 * A browser signed in to the tapestry-fiber stand-up with its throwaway admin key (FIBER_TEST_SECRET in .env.fiber), through
 * the app's own sign-in. → { page, base, close }. It only ever opens 127.0.0.1:17778.
 */
const fs = require('fs');
const path = require('path');

async function session() {
  const { chromium } = require('playwright');
  const { finalizeEvent, getPublicKey } = require('nostr-tools/pure');
  const env = Object.fromEntries(fs.readFileSync(path.join(__dirname, '../../.env.fiber'), 'utf8').split('\n').filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
  const secret = Uint8Array.from(Buffer.from(env.FIBER_TEST_SECRET, 'hex'));
  const base = 'http://127.0.0.1:17778';
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/run/current-system/sw/bin/chromium', args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  const { challenge } = await (await context.request.post(`${base}/api/auth/verify-user`, { data: { pubkey: getPublicKey(secret) } })).json();
  const event = finalizeEvent({ kind: 22242, created_at: Math.floor(Date.now() / 1000), tags: [['challenge', challenge]], content: 'Tapestry authentication' }, secret);
  const login = await (await context.request.post(`${base}/api/auth/login-user`, { data: { event } })).json();
  if (!login.success) throw new Error(`sign-in failed: ${JSON.stringify(login)}`);
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  return { page, base, env, close: () => browser.close() };
}

module.exports = { session };
