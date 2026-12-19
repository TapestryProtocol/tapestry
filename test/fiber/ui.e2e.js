'use strict';
/**
 * The Explorer on the tapestry-fiber stand-up, in a browser, after test/fiber/api.e2e.js has run there. Run on the host:
 *   node test/fiber/ui.e2e.js
 * Screenshots go to docs/fibercode-v2/screens/. It makes one concept, with an element and a set, and leaves them. To show
 * a graph with broken ends it adds one bad node to the fiber database by Cypher, and takes it out again.
 */
const cp = require('child_process');
const fs = require('fs');
const path = require('path');
const { session } = require('./browser');

const OUT = path.join(__dirname, '../../docs/fibercode-v2/screens');
let failed = 0;
const check = (what, ok, got) => { if (!ok) failed++; console.log(`${ok ? 'pass' : 'FAIL'}  ${what}${ok ? '' : `\n      ${String(got).slice(0, 900)}`}`); };

(async () => {
  const s = await session();
  const { page, base } = s;
  const shot = (name) => page.screenshot({ path: path.join(OUT, `${name}.png`) });
  const text = () => page.locator('body').innerText();
  const api = async (p) => (await (await page.request.get(`${base}/api/tapestry/${p}`)).json()).data;
  const cypher = (q) => cp.execFileSync('docker', ['exec', 'tapestry-fiber', 'cypher-shell', '-a', 'bolt://127.0.0.1:7687', '-u', 'neo4j', '-p', s.env.NEO4J_PASSWORD, q]);
  const wrong = [];
  page.on('pageerror', (e) => wrong.push(e.message));
  fs.mkdirSync(OUT, { recursive: true });
  try {
    await page.goto(`${base}/explorer/concepts`);
    await page.getByRole('link', { name: 'nostr relay', exact: true }).waitFor();
    check('the concepts table lists the firmware', true);
    await page.waitForLoadState('networkidle'); // the counts
    await shot('1-concepts');

    const run = Date.now().toString(36);
    const name = `bird ${run}`;
    const robin = `Robin ${run}`;
    await page.getByRole('button', { name: 'New concept' }).click();
    await page.getByRole('textbox', { name: /^Name/ }).first().fill(name);
    await page.getByRole('button', { name: /^(Make|Create|Save|Add) / }).last().click();
    await page.getByText(name).first().waitFor();
    let made;
    for (let i = 0; i < 20 && !made; i++) { made = (await api('graph/list-concepts?limit=200')).concepts.find((c) => c.names.singular === name); if (!made) await page.waitForTimeout(250); }
    check('a concept made in the Explorer', !!made, await text());

    await page.goto(`${base}/explorer/concept/${made.tapestryKey}/elements`);
    await page.getByRole('button', { name: /^New / }).first().click();
    await page.getByRole('textbox', { name: /^name/i }).first().fill(robin);
    await page.getByRole('button', { name: /^(Make|Create|Save|Add) / }).last().click();
    await page.getByRole('link', { name: robin }).first().waitFor();
    check('an element made in the Explorer', true);

    await page.goto(`${base}/explorer/findings`);
    await page.getByText('Tight: no broken ends').waitFor();
    check('Findings says the graph is tight', true);
    await shot('2-findings-tight');

    // A refused write: "barks at" is a relationship type, and a link between two dogs uses it.
    const type = (await api('graph/list-relationship-types')).types.find((t) => t.type === 'BARKS_AT').element.tapestryKey;
    await page.goto(`${base}/explorer/node/${type}`);
    await page.getByRole('button', { name: 'Delete barks at…' }).first().click();
    const confirm = page.getByRole('button', { name: /^Delete/ }).filter({ hasNotText: '…' }).first();
    await confirm.waitFor({ timeout: 8000 }).catch(() => {});
    if (await confirm.count()) await confirm.click();
    await page.getByText('Every link type is a declared relationship type.').waitFor();
    check('the refused delete names the rule and what breaks it', /R2/.test(await text()) && /BARKS_AT/.test(await text()), await text());
    await page.getByRole('alert').first().scrollIntoViewIfNeeded();
    await shot('3-refused-write');
    check('and nothing was deleted', (await api('graph/list-relationship-types')).types.some((t) => t.type === 'BARKS_AT'));

    // A graph already broken, by a write that went round the app: a concept with no superset and no intension.
    cypher("MATCH (s:TapestryNode {tapestryKey: '99008'}) CREATE (s)-[:HAS_ELEMENT]->(:TapestryNode:ListHeader:ConceptHeader {tapestryKey: 'f1be0000-0000-4000-8000-000000000001', name: 'half-made concept', tapestryValue: 'half-made concept', uuid: '39998:fiber-demo:half-made', kind: 39998, created_at: 1})");
    try {
      await page.goto(`${base}/explorer/findings`);
      await page.getByText('2 broken ends').waitFor();
      const t = await text();
      check('Findings lists both broken rules with their sentences', /R5 Every concept has exactly one superset\./.test(t) && /R7 Every concept has exactly one intension\./.test(t), t);
      await shot('4-findings-broken');
      const link = page.locator('.explorer-broken-ends a').first();
      await link.click();
      await page.waitForURL(/\/explorer\/(node|concept)\/f1be0000/);
      await page.getByText('half-made concept').first().waitFor();
      check("a finding's link opens the node", true);
    } finally {
      cypher("MATCH (n:TapestryNode {tapestryKey: 'f1be0000-0000-4000-8000-000000000001'}) DETACH DELETE n");
    }
    await page.goto(`${base}/explorer/findings`);
    await page.getByText('Tight: no broken ends').waitFor();
    check('tight again once it is gone', true);

    // By its links, a weft's node keeps its whole key: the # stays escaped in the address and in the trail.
    await page.goto(`${base}/explorer/concepts`);
    await page.getByRole('link', { name: 'nostr relay', exact: true }).click();
    await page.waitForURL(/\/explorer\/concept\/brainstorm%23100032/);
    await page.getByRole('link', { name: 'Elements' }).first().click();
    await page.getByRole('link', { name: 'nos lol', exact: true }).first().click();
    await page.waitForURL(/\/explorer\/node\/brainstorm%23100054/);
    await page.getByRole('heading', { name: 'nos lol' }).first().waitFor();
    const trail = page.locator('nav.explorer-trail');
    await trail.getByRole('link', { name: /nostr relay/ }).first().click();
    await page.waitForURL(/\/explorer\/concept\/brainstorm%23100032/);
    check("links and the trail lead to a weft's nodes and back", true);

    // The other pages open on firmware v2 nodes, whose keys are numbers, or a weft's name and a number.
    for (const p of ['nodes', 'picture', 'concept/brainstorm%23100032', 'concept/brainstorm%23100032/elements', 'concept/brainstorm%23100032/sets', 'concept/brainstorm%23100032/core', 'concept/brainstorm%23100032/properties', 'concept/brainstorm%23100032/relationships', 'concept/brainstorm%23100032/pictures', 'node/brainstorm%23100050', 'node/brainstorm%23100050/relationships', 'relationship/HAS_ELEMENT/brainstorm%23100049/brainstorm%23100050', 'search?q=relay']) {
      await page.goto(`${base}/explorer/${p}`);
      await page.waitForLoadState('networkidle');
      const t = await text();
      check(`/explorer/${p} opens`, !/could not (read|be read|load)|not found|went wrong|no node|unexpected/i.test(t) && t.length > 300, t);
    }
    check('no script error on any page', wrong.length === 0, wrong.join('; '));
  } catch (e) {
    failed++;
    await shot('failed');
    console.log('FAIL ', e.message, '\n', (await text()).slice(0, 2500));
  } finally { await s.close(); }
  console.log(failed ? `${failed} FAILED` : 'all passed');
  process.exit(failed ? 1 : 0);
})();
