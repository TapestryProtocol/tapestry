'use strict';
/**
 * The Explorer's Wefts tab, on a stand-up that holds Dogs, Stem and the tapestry weft-test. Run on the host:
 *   node test/fiber/explorer-wefts.ui.e2e.js
 * It opens the tab from Concepts and from Findings, exports each kind of file, and previews a tight weft, a broken one and
 * a refused one, pressing Cancel or Close each time. The browser signs in as an admin. What only the owner may ask is sent
 * on from inside the container, as a local caller's, and only as a dry run: a load that would write fails the test.
 * Exporting local isn't pressed, since it may keep a new version. weft-test is exported, here and on the Tapestries page,
 * which keeps a version of it if it changed since the last. Its file is then offered back. Screenshots 15 to 18.
 */
const cp = require('child_process');
const fs = require('fs');
const path = require('path');
const { session } = require('./browser');

const SHOTS = path.join(__dirname, '../../docs/fibercode-v2/screens');
const V2 = path.join(__dirname, '../../src/firmware/v2/fibercode');
const DOGS = fs.readFileSync(path.join(__dirname, 'wefts/dogs.weft'), 'utf8');
/** Two small wefts in a block nobody uses: one concept-less node breaks R1, and no node at all is tight. */
const head = DOGS.match(/^fibercode 1\nweft dogs 1\nwarp [0-9a-f]{64}\n/)[0];
const STRAYS = `${head.replace('weft dogs 1', 'weft strays 1')}n 990011 {"name":"Stray"}\n`;
let failed = 0;
const check = (what, ok, got) => { if (!ok) failed++; console.log(`${ok ? 'pass' : 'FAIL'}  ${what}${ok ? '' : `\n      ${String(got).slice(0, 900)}`}`); };
const inside = (p, body, type = 'application/octet-stream') => {
  const out = cp.execFileSync('docker', ['exec', '-i', 'tapestry-fiber', 'curl', '-s', '-w', '\n%{http_code}', `http://127.0.0.1:7778${p}`, ...(body ? ['-H', `Content-Type: ${type}`, '--data-binary', '@-'] : [])], { input: body || '', encoding: 'utf8', maxBuffer: 64 << 20 });
  const at = out.lastIndexOf('\n');
  return { body: out.slice(0, at), status: Number(out.slice(at + 1)) };
};
const wire = () => JSON.parse(inside('/api/tapestry/rules/check-wire').body).data;

(async () => {
  const before = wire();
  const s = await session();
  const { page, base } = s;
  const wrong = [];
  page.on('pageerror', (e) => wrong.push(e.message));
  try {
    await page.goto(`${base}/explorer/wefts`);
    await page.getByRole('heading', { name: 'Strata' }).waitFor();
    check('an admin sees the list, with nothing to load or export', await page.getByRole('button', { name: /\.weft|\.warp/ }).count() === 0);

    let wrote = false;
    for (const op of ['list-wefts', 'export-weft', 'load-weft', 'export-tapestry']) {
      await page.route((u) => u.pathname === `/api/tapestry/lifecycle/${op}`, (r) => {
        const u = new URL(r.request().url());
        if (op === 'load-weft' && u.searchParams.get('dryRun') !== 'true') { wrote = true; return r.abort(); }
        const { body, status } = inside(u.pathname + u.search, ['load-weft', 'export-tapestry'].includes(op) ? r.request().postDataBuffer() : null, op === 'export-tapestry' ? 'application/json' : undefined);
        return r.fulfill({ status, contentType: 'application/json', body });
      });
    }
    await page.goto(`${base}/explorer/concepts`);
    await page.getByRole('link', { name: 'Wefts', exact: true }).click();
    const load = page.getByRole('button', { name: 'Load .weft', exact: true });
    await load.waitFor();
    check('the Wefts tab opens /explorer/wefts', new URL(page.url()).pathname === '/explorer/wefts', page.url());
    for (const title of ['Your tapestries', 'Made here', 'Tapestries from .weft files', 'Strata', 'Firmware (warp)']) check(`it has "${title}"`, await page.getByRole('heading', { name: title, exact: true }).count() === 1);
    for (const name of ['weft-test', 'local', 'dogs', 'stem', 'meaning', 'json', 'nostr', 'wot', 'neo4j', 'app']) check(`${name} has Export .weft`, await page.getByRole('button', { name: `Export .weft: ${name}`, exact: true }).count() === 1);
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => localStorage.setItem('tapestry_appearance', 'light'));
    await page.reload(); await load.waitFor(); await page.waitForLoadState('networkidle');
    await page.screenshot({ path: path.join(SHOTS, '15-explorer-wefts.png'), fullPage: true });
    await page.evaluate(() => localStorage.setItem('tapestry_appearance', 'dark'));
    await page.reload(); await load.waitFor(); await page.waitForLoadState('networkidle');
    await page.screenshot({ path: path.join(SHOTS, '16-explorer-wefts-dark.png'), fullPage: true });
    await page.evaluate(() => localStorage.setItem('tapestry_appearance', 'light'));
    await page.reload(); await load.waitFor();

    for (const [button, file, want] of [['Export .weft: meaning', /^meaning.*\.weft$/, 'wefts/meaning.weft'], ['Export .warp: the warp', /\.warp$/, 'warps/firmware-slim.warp']]) {
      const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: button, exact: true }).click()]);
      const got = fs.readFileSync(await download.path(), 'utf8');
      check(`${button} saves ${download.suggestedFilename()}, byte for byte`, file.test(download.suggestedFilename()) && got === fs.readFileSync(path.join(V2, want), 'utf8'), got.slice(0, 200));
    }

    const exportTapestry = async () => {
      const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export .weft: weft-test', exact: true }).click()]);
      await page.getByText(/^Exported weft-test-\d+\.weft/).waitFor();
      return { name: download.suggestedFilename(), text: fs.readFileSync(await download.path(), 'utf8') };
    };
    const mine = await exportTapestry();
    check(`weft-test saves as ${mine.name}, with its numbers in local`, /^weft-test-\d+\.weft$/.test(mine.name) && /^fibercode 1\nweft weft-test \d+\n/.test(mine.text) && /^n 10000000 .*"teapot"/m.test(mine.text), mine.text.slice(0, 300));

    const dialog = page.getByRole('dialog', { name: 'Load .weft' });
    const choose = async (name, text) => { await page.getByLabel('Choose a .weft file').setInputFiles({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(text) }); await dialog.waitFor(); await dialog.getByText('Checking it').waitFor({ state: 'hidden' }); return dialog.innerText(); };
    const bad = await choose('strays.weft', STRAYS);
    check('a broken weft shows its broken rule and "Load it anyway"', /Not tight/.test(bad) && /R1/.test(bad) && /Load it anyway/.test(bad), bad);
    await page.screenshot({ path: path.join(SHOTS, '17-explorer-weft-preview.png') });
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
    check('Cancel closes it', await dialog.count() === 0);
    const no = await choose('notes.weft', 'hello\n');
    check('a file that is not a weft is refused, with nothing to press but Close', /can't be loaded/.test(no) && await dialog.getByRole('button', { name: /^Load/ }).count() === 0, no);
    await dialog.getByRole('button', { name: 'Close', exact: true }).last().click();

    const here = await choose(mine.name, mine.text);
    check("weft-test's own file is already present, with nothing to press but Close", /Nothing to load\..*already present/.test(here) && await dialog.getByRole('button', { name: /^Load/ }).count() === 0, here);
    await dialog.getByRole('button', { name: 'Close', exact: true }).last().click();

    await page.goto(`${base}/tapestry/tapestries`);
    const onRow = page.getByRole('row', { name: /weft-test/ }).getByRole('button', { name: 'Export .weft: weft-test', exact: true });
    await onRow.waitFor();
    check('the Tapestries page has it once, on the tapestry\'s row', await page.getByRole('button', { name: 'Export .weft: weft-test', exact: true }).count() === 1);
    const again = await exportTapestry();
    check('there it gives the same file, and stays on the page', again.text === mine.text && new URL(page.url()).pathname === '/tapestry/tapestries', page.url());
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: path.join(SHOTS, '18-tapestries-weft-test.png'), fullPage: true });

    await page.goto(`${base}/explorer/findings`);
    await page.getByRole('link', { name: 'Load or export a .weft file on the Wefts tab' }).click();
    await load.waitFor();
    check('Findings links to it', new URL(page.url()).pathname === '/explorer/wefts', page.url());
    const after = wire();
    check('nothing was written', !wrote && after.nodes === before.nodes && after.triples === before.triples, JSON.stringify([before.nodes, after.nodes]));
    check('no page threw', wrong.length === 0, wrong.join('; '));
  } catch (e) { check('the run', false, e.stack); } finally { await s.close(); }
  console.log(failed ? `${failed} failed` : 'all passed');
  process.exit(failed ? 1 : 0);
})();
