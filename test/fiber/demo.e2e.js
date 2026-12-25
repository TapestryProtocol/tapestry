'use strict';
/**
 * The demo on the tapestry-fiber stand-up (docs/fibercode-v2/DEMO.md): every button of the Findings page's panel, then every
 * curl command of that page as written. Run on the host:
 *   node test/fiber/demo.e2e.js
 * The browser is signed in with the throwaway admin key, so each try is an admin's real write. What only the owner may ask,
 * /api/fiber-demo and the raw Cypher, is sent on from inside the container instead, as a local caller's: the owner's own
 * session is not tested. It leaves the graph as it found it.
 */
const cp = require('child_process');
const fs = require('fs');
const path = require('path');
const { session } = require('./browser');

const DOCS = path.join(__dirname, '../../docs/fibercode-v2');
let failed = 0;
const check = (what, ok, got) => { if (!ok) failed++; console.log(`${ok ? 'pass' : 'FAIL'}  ${what}${ok ? '' : `\n      ${String(got).slice(0, 900)}`}`); };
const inside = (p, body) => cp.execFileSync('docker', ['exec', '-i', 'tapestry-fiber', 'curl', '-s', `http://127.0.0.1:7778${p}`, ...(body ? ['-H', 'Content-Type: application/json', '-d', '@-'] : [])], { input: body || '', encoding: 'utf8' });
const found = () => JSON.parse(inside('/api/tapestry/rules/check-wire')).data;
const size = (f) => `${f.tight} ${f.nodes} ${f.triples}`;
const rules = (f) => [...new Set(f.brokenEnds.map((e) => e.rule))].sort().join();

(async () => {
  const start = found();
  check('tight at the start', start.tight, JSON.stringify(start.brokenEnds));
  if (!start.tight) process.exit(1);
  const s = await session();
  const { page, base } = s;
  const shot = async (name) => { await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(150); await page.screenshot({ path: path.join(DOCS, 'screens', `${name}.png`), fullPage: true }); };
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  try {
    await page.goto(`${base}/explorer/findings`);
    await page.getByText('Tight: no broken ends').waitFor();
    await page.waitForLoadState('networkidle');
    check('an admin gets no panel', await page.getByText('Try a bad write').count() === 0);

    for (const p of ['/api/fiber-demo', '/api/neo4j/query']) {
      await page.route((u) => u.pathname === p, (r) => r.fulfill({ contentType: 'application/json', body: inside(p, r.request().postData()) }));
    }
    await page.reload();
    const panel = page.getByRole('region', { name: 'Try a bad write' });
    await panel.waitFor();
    await shot('5-demo-panel');
    for (const [button, want, node] of [
      ['Make a relay a concept', ['R5', 'R7'], 'dcosl brainstorm world'],
      ['Make a link type an intension too', ['R4'], 'has element'],
      ['Delete a link type still in use', ['R2'], 'FIBER_DEMO_LINK'],
    ]) {
      await press(button);
      const alert = panel.getByRole('alert').filter({ hasText: node });
      await alert.waitFor();
      const got = await alert.locator('.explorer-broken-rule').allInnerTexts();
      check(`"${button}" is refused by ${want.join(' and ')}, on ${node}`, got.join() === want.join(), await alert.innerText());
      await page.waitForFunction(() => !document.body.innerText.includes('Sending…'));
      check('  and the graph is as it was', size(found()) === size(start), size(found()));
      if (want[0] === 'R5') await shot('6-demo-refusal');
    }
    await press('Break it behind the check wire');
    await page.getByText('3 broken ends').waitFor();
    check('"Break it" turns Findings red: R5, R6 and R7', rules(found()) === 'r5,r6,r7', JSON.stringify(found().brokenEnds));
    await shot('7-demo-broken');
    await press('Make a relay a concept');
    await panel.getByRole('alert').waitFor();
    check('a broken graph still refuses a new break', found().brokenEnds.length === 3);
    await press('Repair demo damage');
    await page.getByText('Tight: no broken ends').waitFor();
    check('"Repair" leaves the graph as it was', size(found()) === size(start), size(found()));
    await shot('8-demo-repaired');
  } catch (e) {
    failed++;
    console.log('FAIL ', e.message, '\n', (await page.locator('body').innerText()).slice(0, 2000));
  } finally { await s.close(); }

  // DEMO.md's commands, as written, in order: the setup, (a), (b), (c), (d), then the older check's refusal.
  const blocks = [...fs.readFileSync(path.join(DOCS, 'DEMO.md'), 'utf8').matchAll(/```bash\n([\s\S]*?)```/g)].map((m) => m[1]);
  const [setup, a, b, c, d, older] = blocks;
  const sh = (block) => cp.execFileSync('bash', ['-c', `${setup}\n${block}`], { encoding: 'utf8' });
  let out = sh(a);
  check('curl (a) is refused 409 broken-end', /"code":"broken-end"/.test(out) && /HTTP 409/.test(out), out);
  out = sh(b);
  check('curl (b) is saved', JSON.parse(out).success === true && JSON.parse(out).data.length === 1, out);
  out = JSON.parse(sh(c)).data;
  check('curl (c) names R5, R6 and R7', !out.tight && rules(out) === 'r5,r6,r7', JSON.stringify(out));
  out = sh(d);
  check('curl (d) removes one node', JSON.parse(out).data[0].removed === 1, out);
  check('and the graph is as it was', size(found()) === size(start), size(found()));
  out = sh(older);
  check("the older check's refusal is reserved-type", JSON.parse(out).code === 'reserved-type', out);
  console.log(failed ? `${failed} FAILED` : 'all passed');
  process.exit(failed ? 1 : 0);
})();
