'use strict';
/**
 * Loading and exporting wefts on the tapestry-fiber stand-up, through the Tapestries page (ADR fibercode-v2/0002). On the host,
 * over a graph freshly seeded (lifecycle seed-warp) with nothing else loaded:
 *   STEM=<fibercode>/wefts/stem/stem-0.4.0.weft node test/fiber/wefts.e2e.js
 * It loads Dogs and Stem and leaves them loaded. The browser is signed in with the throwaway admin key, and what only the
 * owner may ask is sent on from inside the container, as a local caller's: the owner's own session is not tested.
 */
const cp = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { session } = require('./browser');

const SHOTS = path.join(__dirname, '../../docs/fibercode-v2/screens');
const FILES = path.join(__dirname, '../../src/firmware/v2/fibercode');
const DOGS = fs.readFileSync(path.join(__dirname, 'wefts/dogs.weft'), 'utf8');
const STEM = fs.readFileSync(process.env.STEM, 'utf8');
const sha = (x) => crypto.createHash('sha256').update(x).digest('hex');
let failed = 0;
const check = (what, ok, got) => { if (!ok) failed++; console.log(`${ok ? 'pass' : 'FAIL'}  ${what}${ok ? '' : `\n      ${String(got).slice(0, 900)}`}`); };
const inside = (p, body, type = 'application/json') => cp.execFileSync('docker', ['exec', '-i', 'tapestry-fiber', 'curl', '-s', '-w', '\n%{http_code}', `http://127.0.0.1:7778${p}`, ...(body ? ['-H', `Content-Type: ${type}`, '--data-binary', '@-'] : [])], { input: body || '', encoding: 'utf8', maxBuffer: 64 << 20 });
/** The same without stopping this process, so the browser can be worked while it waits. */
const insideLater = (p, body, type) => new Promise((ok, no) => {
  const child = cp.execFile('docker', ['exec', '-i', 'tapestry-fiber', 'curl', '-s', '-w', '\n%{http_code}', `http://127.0.0.1:7778${p}`, ...(body ? ['-H', `Content-Type: ${type}`, '--data-binary', '@-'] : [])], { encoding: 'utf8', maxBuffer: 64 << 20 }, (e, out) => (e ? no(e) : ok(out)));
  child.stdin.end(body || '');
});
const split = (out) => { const at = out.lastIndexOf('\n'); return { body: out.slice(0, at), status: Number(out.slice(at + 1)) }; };
const ask = (p, body, type) => JSON.parse(split(inside(p, body, type)).body);
const wire = () => ask('/api/tapestry/rules/check-wire').data;

/** Dogs with one more node, in no concept: rule R1. */
const BROKEN = DOGS.replace('weft dogs 1', 'weft strays 1').replace(/(\n)(t )/, '\nn 100011 {"name":"Stray"}\n$2');

(async () => {
  const start = wire();
  check('tight at the start', start.tight, JSON.stringify(start.brokenEnds));
  const { page, base, close } = await session();
  const shot = async (name, whole) => { await page.waitForTimeout(200); await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: !!whole }); };
  try {
    await page.goto(`${base}/tapestry/tapestries`);
    await page.getByRole('heading', { name: 'Strata' }).waitFor();
    check('an admin sees the list, with nothing to load or export', await page.getByRole('button', { name: /\.weft|\.warp/ }).count() === 0);

    const owner = { 'list-wefts': null, 'load-weft': 'application/octet-stream', 'export-weft': null };
    const took = {};
    for (const [op, type] of Object.entries(owner)) {
      await page.route((u) => u.pathname === `/api/tapestry/lifecycle/${op}`, async (r) => {
        const u = new URL(r.request().url());
        const began = Date.now();
        const { body, status } = split(await insideLater(u.pathname + u.search, type ? r.request().postDataBuffer() : null, type || undefined));
        took[op + u.search] = Date.now() - began;
        return r.fulfill({ status, contentType: 'application/json', body });
      });
    }
    await page.reload();
    const dialog = page.getByRole('dialog', { name: 'Load .weft' });
    const choose = async (name, text) => { await page.getByLabel('Choose a .weft file').setInputFiles({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(text) }); await dialog.getByText('Checking it').waitFor({ state: 'hidden' }); };
    const shut = () => dialog.getByRole('button', { name: /^(Cancel|Close)$/ }).last().click();
    await page.getByRole('button', { name: 'Load .weft' }).waitFor();

    // What can't be loaded, or shouldn't be. Each is judged before anything is written.
    await choose('strays.weft', BROKEN);
    const bad = await dialog.innerText();
    check('a node in no concept shows R1 before the load', /Not tight/.test(bad) && /R1/.test(bad) && /Stray/.test(bad), bad);
    await shot('10-weft-broken');
    await shut();
    for (const [what, name, text, says, pic] of [
      ['a weft for another warp', 'other-warp.weft', DOGS.replace(/warp [0-9a-f]{64}/, `warp ${'ab'.repeat(32)}`), /warp/i],
      ['a weft whose stratum is missing', 'missing-stratum.weft', DOGS.replace(/(warp [0-9a-f]{64}\n)/, '$1on cats 1\n'), /cats/, '12-weft-refused'],
      ['a weft that needs a newer stratum', 'newer-stratum.weft', DOGS.replace(/(warp [0-9a-f]{64}\n)/, '$1on meaning 9\n'), /meaning/],
      ['a file that is not fibercode', 'notes.weft', 'hello\n', /./],
    ]) {
      await choose(name, text);
      const alert = await dialog.getByRole('alert').innerText();
      check(`${what} is refused: ${alert.replace(/\s+/g, ' ').slice(0, 170)}`, /can't be loaded/.test(alert) && says.test(alert) && await dialog.getByRole('button', { name: /^Load/ }).count() === 0, alert);
      if (pic) await shot(pic);
      await shut();
    }
    const still = wire();
    check('and the graph is as it was', still.nodes === start.nodes && still.triples === start.triples && still.tight, JSON.stringify(still).slice(0, 300));

    for (const [name, title, text, pic] of [['dogs.weft', 'dogs', DOGS], ['stem-0.4.0.weft', 'stem', STEM, '9-weft-preview']]) {
      await choose(name, text);
      const seen = await dialog.innerText();
      check(`${title}: the preview is tight`, /✅ Tight/.test(seen), seen);
      if (pic) await shot(pic);
      const before = wire();
      await dialog.getByRole('button', { name: `Load ${title}`, exact: true }).click();
      await dialog.getByText(/^Loaded/).waitFor({ timeout: 120000 });
      const said = await dialog.innerText();
      const now = wire();
      check(`${title}: loaded, and the graph is tight: ${before.nodes} → ${now.nodes} nodes, ${before.triples} → ${now.triples} links`, now.tight, said);
      console.log(`      preview ${took['load-weft?dryRun=true']} ms, load ${took['load-weft?']  ?? took['load-weft']} ms`);
      await shut();
    }
    await page.getByRole('cell', { name: 'stem', exact: true }).waitFor();
    await shot('11-tapestries-stem-loaded', true);

    const files = { meaning: 'wefts/meaning.weft', json: 'wefts/json.weft', nostr: 'wefts/nostr.weft', wot: 'wefts/wot.weft', neo4j: 'wefts/neo4j.weft', app: 'wefts/app.weft' };
    for (const name of [...Object.keys(files), 'dogs', 'stem', 'the warp']) {
      const want = files[name] ? fs.readFileSync(path.join(FILES, files[name])) : { dogs: DOGS, stem: STEM }[name] || fs.readFileSync(path.join(FILES, 'warps/firmware-slim.warp'));
      const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: `${name === 'the warp' ? 'Export .warp' : 'Export .weft'}: ${name}`, exact: true }).click()]);
      const got = fs.readFileSync(await download.path());
      check(`${name}: exported as ${download.suggestedFilename()}, byte for byte (${sha(got).slice(0, 12)}…)`, sha(got) === sha(want), `${sha(got)} for ${sha(want)}`);
    }
    await page.goto(`${base}/explorer/findings`);
    await page.getByText('Tight: no broken ends').waitFor();
    await page.getByRole('rowheader', { name: 'stem' }).waitFor();
    await shot('13-findings-wefts', true);
  } finally { await close(); }
  console.log(failed ? `${failed} failed` : 'all pass');
  process.exitCode = failed ? 1 : 0;
})().catch((e) => { console.error(e); process.exit(1); });
