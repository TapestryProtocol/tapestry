'use strict';
/**
 * `local` in a browser, after test/fiber/local.e2e.js has made something on the stand-up. Run on the host:
 *   node test/fiber/local.ui.e2e.js
 * It exports local from the Tapestries page twice, and opens a node made here from a search, from a list and by its short
 * address, where a # left bare would lose the key's number. The browser signs in as an admin; the owner's two calls are passed
 * on inside the container, where a local caller is the owner. It changes nothing but the kept version. Screenshot 14.
 */
const cp = require('child_process');
const fs = require('fs');
const path = require('path');
const { session } = require('./browser');

let failed = 0;
const check = (what, ok, got) => { if (!ok) failed++; console.log(`${ok ? 'pass' : 'FAIL'}  ${what}${ok ? '' : `\n      ${String(got).slice(0, 900)}`}`); };

(async () => {
  const s = await session();
  const { page, base } = s;
  const wrong = [];
  page.on('pageerror', (e) => wrong.push(e.message));
  try {
    for (const op of ['list-wefts', 'export-local']) {
      await page.route((u) => u.pathname === `/api/tapestry/lifecycle/${op}`, (r) => {
        const post = r.request().method() === 'POST' ? ['-H', 'Content-Type: application/json', '-d', '{}'] : [];
        const body = cp.execFileSync('docker', ['exec', 'tapestry-fiber', 'curl', '-s', `http://127.0.0.1:7778/api/tapestry/lifecycle/${op}`, ...post], { encoding: 'utf8', maxBuffer: 64 << 20 });
        return r.fulfill({ status: JSON.parse(body).success ? 200 : 409, contentType: 'application/json', body });
      });
    }
    await page.goto(`${base}/tapestry/tapestries`);
    const button = page.getByRole('button', { name: 'Export .weft: local', exact: true });
    await button.waitFor();
    const save = async () => {
      const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
      check(`saved as ${download.suggestedFilename()}`, /^local-\d+\.weft$/.test(download.suggestedFilename()), download.suggestedFilename());
      return fs.readFileSync(await download.path(), 'utf8');
    };
    const first = await save();
    check('the file is a weft named local', /^fibercode 1\nweft local \d+\nwarp [0-9a-f]{64}\n/.test(first), first);
    await page.getByText(/Exported local-\d+\.weft/).first().waitFor();
    const again = await save();
    check('exported again with nothing made since: the same file', again === first, again);
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: path.join(__dirname, '../../docs/fibercode-v2/screens/14-local-weft.png') });

    const name = 'Brown Betty';
    const key = `local#${(first.match(/^n (\d+) .*"Brown Betty"/m) || [])[1]}`;
    const at = `/explorer/node/${key.replace('#', '%23')}`;
    const opens = async (what) => {
      await page.waitForURL((u) => u.pathname === at);
      await page.getByRole('heading', { name }).first().waitFor();
      check(`${what} opens ${at}`, true);
    };
    await page.goto(`${base}/explorer/search?q=${encodeURIComponent(name)}`);
    await page.getByRole('link', { name }).first().click();
    await opens('a search result');
    await page.goto(`${base}${at}?advanced=properties`);
    await page.getByText(/^Checking who/).waitFor({ state: 'hidden' });
    await page.waitForLoadState('networkidle');
    const advanced = await page.locator('body').innerText();
    check('its short address is whole', advanced.includes(`${base}${at}`), advanced);
    await page.goto(`${base}${at}`);
    await opens('its address');
    check('no page threw', wrong.length === 0, wrong.join('; '));
  } catch (e) { check('the run', false, e.stack); } finally { await s.close(); }
  console.log(failed ? `${failed} failed` : 'all passed');
  process.exit(failed ? 1 : 0);
})();
