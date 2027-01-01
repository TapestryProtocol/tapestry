'use strict';
/**
 * Stack-free tests for /explorer/wefts: WeftsPage.jsx and ui/src/pages/tapestries/WeftFiles.jsx.
 *
 * Story: engineering-team/stories/tapestry-explorer-finish/24-tests-for-explorer-pages.md
 * Plan:  engineering-team/stories/tapestry-explorer-finish/24-tests-for-explorer-pages.test-plan.md
 *
 * Queries by role, accessible name, heading, link href, and words from src/lib/explorerWords.js (with WeftFiles.jsx's
 * inline words typed verbatim). Does not pin the dialog Escape/focus behaviour.
 */

const { all, text, press } = require('./helpers/jsxRender');
const { mountExplorer, jsonResp } = require('./tapestry-explorer-tapestry.test.js').helpers;
const { WEFTS, WORDS } = require('../src/lib/explorerWords.js');

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const show = (v) => JSON.stringify(v);
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const same = (got, want, what) => assert(show(got) === show(want), `${what}: want ${show(want)}, got ${show(got)}`);
const flat = (n) => text(n).replace(/\s+/g, ' ').trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const settle = async (app) => { await sleep(10); await app.env.settle(); };

const LONG_NAME = 'w'.repeat(120);
const SHA = '0123456789abcdef0123456789abcdef';

function sampleWefts(over = {}) {
  return {
    on: true,
    mayLoad: true,
    warp: { sha256: SHA, inGraph: 1234567 },
    tapestries: [
      { key: 'tap-1', weft: 'dogs-weft', title: 'Dogs', version: '0.2.0', nodes: 14, beneath: [{ name: 'core', least: '1.0.0' }] },
      { key: 'tap-2', weft: 'notes-weft', title: 'notes-weft', version: null, nodes: 0, beneath: [] },
    ],
    wefts: [
      { name: 'local', version: '0.1.0', own: true, stratum: false, inGraph: 12, nodes: 15, retired: 2, beneath: [] },
      { name: LONG_NAME, version: '2.0.0', own: false, stratum: false, inGraph: 50, nodes: 50, beneath: [{ name: 'core', least: '1.0.0' }] },
      { name: 'core', version: '1.0.0', own: false, stratum: true, inGraph: 100, nodes: 100, beneath: [] },
    ],
    ...over,
  };
}

const byRole = (tree, role) => all(tree, (n) => n.props && n.props.role === role);
const headings = (tree, tag) => all(tree, (n) => n.type === tag);
const buttonsNamed = (tree, label) => all(tree, (n) => n.type === 'button' && flat(n) === label);
const buttonAria = (tree, label) => all(tree, (n) => n.type === 'button' && n.props && n.props['aria-label'] === label);
const linksTo = (tree, href) => all(tree, (n) => n.type === 'a' && n.props && n.props.href === href);

async function onWefts(opts, fn) {
  const calls = [];
  const answer = (s) => {
    calls.push(s);
    if (s.includes('/api/tapestry/lifecycle/list-wefts')) {
      return typeof opts.wefts === 'function' ? opts.wefts(s) : jsonResp(200, { success: true, data: opts.wefts || sampleWefts() });
    }
    return null;
  };
  const app = await mountExplorer({ start: '/explorer/wefts', answer, who: opts.who || 'owner' });
  try {
    await settle(app);
    return await fn(app, () => app.env.tree, calls);
  } finally {
    app.cleanup();
  }
}

function spyFetch(handler) {
  const prev = globalThis.fetch;
  const sent = [];
  globalThis.fetch = async (url, init = {}) => {
    const s = typeof url === 'string' ? url : (url && url.url) || String(url);
    const method = (init.method || 'GET').toUpperCase();
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : init.body;
    sent.push({ url: s, method, body });
    const out = handler(s, method, body);
    if (out !== undefined) return out;
    return prev(url, init);
  };
  return { sent, restore: () => { globalThis.fetch = prev; } };
}

function stubDownloads(doc) {
  const prevCreate = doc.createElement;
  const prevObj = URL.createObjectURL;
  const prevRevoke = URL.revokeObjectURL;
  const saved = [];
  doc.createElement = () => {
    const el = { href: '', download: '', click() { saved.push({ href: el.href, download: el.download }); }, remove() {} };
    return el;
  };
  URL.createObjectURL = () => 'blob:test-weft';
  URL.revokeObjectURL = () => {};
  return {
    saved,
    restore: () => {
      if (prevCreate) doc.createElement = prevCreate; else delete doc.createElement;
      URL.createObjectURL = prevObj;
      URL.revokeObjectURL = prevRevoke;
    },
  };
}

test('WF1: Wefts renders one h1, a named region, and asks list-wefts once; handles reading, failure, retry, gate, off, and unseeded', async () => {
  const held = new Promise(() => {});
  await onWefts({ wefts: () => held }, (app, tree, calls) => {
    const t = tree();
    same(headings(t, 'h1').map(flat), [WEFTS.tab], 'single h1');
    same(all(t, (n) => n.type === 'section' && n.props && n.props['aria-label'] === WEFTS.tab).length, 1, 'named section');
    assert(byRole(t, 'status').map(flat).includes(WEFTS.reading), 'reading status');
    same(calls.filter((u) => u.includes('/api/tapestry/lifecycle/list-wefts')).length, 1, 'list-wefts once');
  });

  let tries = 0;
  await onWefts({
    wefts: () => {
      tries += 1;
      if (tries === 1) return jsonResp(500, { success: false, error: 'Weft store offline' });
      return jsonResp(200, { success: true, data: sampleWefts() });
    },
  }, async (app, tree) => {
    const failBody = flat(tree());
    assert(failBody.includes(WEFTS.failed), 'failure title');
    const detailsBtn = all(tree(), (n) => n.type === 'button' && n.props && n.props['aria-label'] === WORDS.AN10);
    same(detailsBtn.length, 1, 'Show details button');
    await press(app.env, detailsBtn[0]);
    await settle(app);
    assert(flat(tree()).includes('Weft store offline'), 'failure detail after pressing Show details');
    await press(app.env, buttonsNamed(tree(), WORDS.X33)[0]);
    await settle(app);
    same(tries, 2, 'Try again re-sent list-wefts');
    assert(headings(tree(), 'h2').map(flat).includes('Firmware (warp)'), 'recovered to list');
  });

  await onWefts({ wefts: () => jsonResp(401, { success: false }) }, (app, tree) => {
    assert(flat(tree()).includes(WORDS.X29), '401 opens signed-out-during-visit gate');
  });

  await onWefts({ wefts: { on: false } }, (app, tree) => {
    assert(flat(tree()).includes(WEFTS.off), 'off message');
    same(all(tree(), (n) => n.type === 'table').length, 0, 'no tables when off');
  });

  await onWefts({ wefts: { on: true, warp: null, wefts: [] } }, (app, tree) => {
    assert(flat(tree()).includes(WEFTS.unseeded), 'unseeded message');
    same(all(tree(), (n) => n.type === 'table').length, 0, 'no tables when unseeded');
  });
});

test('WF2: owner vs admin views, 5 named sections, empty vs populated groups, and worst data', async () => {
  await onWefts({ wefts: sampleWefts() }, (app, tree) => {
    const t = tree();
    same(headings(t, 'h2').map(flat), ['Your tapestries', 'Made here', 'Tapestries from .weft files', 'Strata', 'Firmware (warp)'], 'five h2 sections');
    same(buttonsNamed(t, 'Load .weft').length, 1, 'owner sees Load .weft');
    const tables = all(t, (n) => n.type === 'table');
    same(tables.length, 4, 'four populated tables');
    const heads = all(tables[0], (n) => n.type === 'th').map(flat);
    same(heads, ['Name', 'Version', 'Nodes', 'Sits on', 'File'], 'owner columns include File');
    const body = flat(t);
    assert(body.includes('Dogs (dogs-weft)') && body.includes('not exported yet'), 'title/name and unexported');
    assert(body.includes('12 of 15, 2 retired'), 'partial and retired counts');
    assert(body.includes(LONG_NAME), '120-character unbroken weft name');
    assert(body.includes('1,234,567') && body.includes(SHA.slice(0, 12)), '7-figure warp count and 12-char sha');
    assert(body.includes('the warp alone') && body.includes('core 1.0.0'), 'sits on text');
  });

  const manyRows = Array.from({ length: 120 }, (_, i) => ({
    name: `extra-${i}`, version: '1.0.0', own: false, stratum: false, inGraph: i, nodes: i, beneath: [],
  }));
  await onWefts({
    who: 'admin',
    wefts: sampleWefts({ mayLoad: false, tapestries: [], wefts: manyRows }),
  }, (app, tree) => {
    const t = tree();
    same(buttonsNamed(t, 'Load .weft').length, 0, 'admin sees no Load .weft');
    same(buttonAria(t, 'Export .warp: the warp').length, 0, 'admin sees no Export .warp');
    const tables = all(t, (n) => n.type === 'table');
    same(tables.length, 1, 'empty groups render no tables');
    same(all(tables[0], (n) => n.type === 'th').map(flat), ['Name', 'Version', 'Nodes', 'Sits on'], 'admin columns omit File');
    assert(flat(t).includes('No tapestry has been made here yet.'), 'empty tapestries note');
    assert(flat(t).includes('Nothing has been made in the app yet.'), 'empty made-here note');
    same(all(all(tables[0], (n) => n.type === 'tbody')[0], (n) => n.type === 'tr').length, 120, '120 rows rendered');
  });
});

test('WF3: export covers tapestry, local, weft, and warp, disables buttons while busy, refreshes for local/tapestry, and reports errors', async () => {
  await onWefts({ wefts: sampleWefts() }, async (app, tree) => {
    const dl = stubDownloads(app.doc);
    let resolveTap;
    const pendingTap = new Promise((r) => { resolveTap = r; });
    const spy = spyFetch((u, m, body) => {
      if (u.includes('/export-tapestry') && m === 'POST') {
        assert(body.tapestry === 'tap-1', 'posts tapestry key');
        return pendingTap;
      }
      if (u.includes('/export-local') && m === 'POST') {
        return jsonResp(200, {
          success: true,
          data: { weft: 'local', file: 'local.weft', text: 'x', version: '0.2.0', changed: true, leftOut: 1, sharesBlock: [], leftNodes: [{ name: 'n1' }] },
        });
      }
      if (u.includes('/export-weft?weft=core') && m === 'GET') {
        return jsonResp(200, {
          success: true,
          data: { weft: 'core', file: 'core.weft', text: 'y', changed: false, leftOut: 0 },
        });
      }
      if (u.endsWith('/export-weft') && m === 'GET') {
        return jsonResp(500, { success: false, error: 'disk full' });
      }
      if (u.includes('/list-wefts')) return jsonResp(200, { success: true, data: sampleWefts() });
      return undefined;
    });
    try {
      const pExp = press(app.env, buttonAria(tree(), 'Export .weft: dogs-weft')[0]);
      await settle(app);
      assert(buttonAria(tree(), 'Export .warp: the warp')[0].props.disabled === true, 'export buttons disabled while busy');
      assert(flat(all(tree(), (n) => n.props && n.props['aria-live'] === 'polite')[0]).includes('Writing the file…'), 'busy aria-live text');
      resolveTap(jsonResp(200, {
        success: true,
        data: { weft: 'dogs-weft', outside: true, file: 'dogs.weft', text: 't', version: '0.3.0', changed: true, nodes: 14, leftOut: 0, sharesBlock: [], leftNodes: [] },
      }));
      await pExp;
      await settle(app);
      assert(dl.saved.some((d) => d.download === 'dogs.weft'), 'downloads dogs.weft');
      assert(spy.sent.some((r) => r.url.includes('/list-wefts')), 'refreshes list after tapestry export');

      const listsBeforeLocal = spy.sent.filter((r) => r.url.includes('/list-wefts')).length;
      await press(app.env, buttonAria(tree(), 'Export .weft: local')[0]);
      await settle(app);
      assert(spy.sent.filter((r) => r.url.includes('/list-wefts')).length === listsBeforeLocal + 1, 'refreshes list after local export');
      assert(flat(tree()).includes('Exported local.weft, and kept as version 0.2.0.'), 'local export message');

      await press(app.env, buttonAria(tree(), 'Export .weft: core')[0]);
      await settle(app);
      assert(flat(tree()).includes('Exported core.weft: the same file that was loaded, byte for byte.'), 'unchanged weft export message');

      await press(app.env, buttonAria(tree(), 'Export .warp: the warp')[0]);
      await settle(app);
      assert(byRole(tree(), 'alert').map(flat).some((s) => s.includes("The warp can't be exported. disk full")), 'export error alert');
    } finally {
      spy.restore();
      dl.restore();
    }
  });
});

test('WF4: Load .weft dialog validates files, previews tight and not-tight with optional fields and 50-end cap, confirms, handles refusal, and refreshes', async () => {
  await onWefts({ wefts: sampleWefts() }, async (app, tree) => {
    const fileInput = () => all(tree(), (n) => n.type === 'input' && n.props && n.props.type === 'file')[0];
    const chooseFiles = async (files) => {
      const evt = { target: { files, value: 'picked' } };
      await fileInput().props.onChange(evt);
      await settle(app);
    };

    // Invalid file selection.
    await chooseFiles([{ name: 'bad.json' }]);
    same(byRole(tree(), 'dialog').length, 1, 'dialog opens on invalid choice');
    assert(flat(byRole(tree(), 'dialog')[0]).includes('Choose one .weft file, with its .text file if it has one.'), 'invalid file message');
    await press(app.env, buttonsNamed(byRole(tree(), 'dialog')[0], 'Close')[0]);
    same(byRole(tree(), 'dialog').length, 0, 'Close dismisses dialog');

    const badEnds = Array.from({ length: 55 }, (_, i) => ({
      rule: 'r2', says: 'Needs a concept.', tapestryKey: `k-${i}`, name: `bad-${i}`,
    }));
    const weftFile = new File(['weft-bytes'], 'demo.weft');
    const textFile = new File(['text-bytes'], 'demo.text');
    let resolveDry;
    const pendingDry = new Promise((r) => { resolveDry = r; });
    const spy = spyFetch((u, m) => {
      if (u.includes('/load-weft') && u.includes('dryRun=true') && m === 'POST') return pendingDry;
      if (u.includes('/load-weft') && u.includes('acceptBroken=true') && m === 'POST') {
        return jsonResp(200, { success: true, data: { weft: { name: 'demo', version: '2.0.0' }, nodes: 3, triples: 4 } });
      }
      if (u.includes('/list-wefts')) return jsonResp(200, { success: true, data: sampleWefts() });
      if (u.includes('/list-graphs')) return jsonResp(200, { success: true, data: { counts: { tapestry: 0 }, tapestries: [] } });
      return undefined;
    });
    try {
      const p = chooseFiles([weftFile, textFile]);
      await settle(app);
      assert(flat(byRole(tree(), 'dialog')[0]).includes('Checking it against the whole graph…'), 'dry-run busy message');
      assert(buttonAria(byRole(tree(), 'dialog')[0], 'Close')[0].props.disabled === true, 'close disabled while checking');
      resolveDry(jsonResp(200, {
        success: true,
        data: {
          weft: { name: 'demo', version: '2.0.0', beneath: [{ name: 'core', least: '1.0.0' }] },
          was: '1.0.0',
          nodes: 3,
          triples: 4,
          tight: false,
          brokenEnds: badEnds,
          existing: 1,
          described: 2,
          relabelled: 1,
          changesKept: 1,
          retired: [{ name: 'r1' }, { name: 'r2' }, { name: 'r3' }, { name: 'r4' }, { name: 'r5' }, { name: 'r6' }],
          moves: [{ tapestryKey: 'm1', concept: 'dog', name: 'Rover', from: 'old', to: 'new', value: 'bark' }],
          movesKept: [{ tapestryKey: 'm2', name: 'Spot', from: 'a', to: 'b' }],
          linksRetired: 2,
          linksKept: 1,
          skipped: 1,
        },
      }));
      await p;
      const dlg = byRole(tree(), 'dialog')[0];
      const dText = flat(dlg);
      assert(dText.includes('Not tight: it would add 55 broken ends.'), 'not-tight alert');
      assert(dText.includes('And 5 more.'), 'broken ends capped at 50');
      assert(dText.includes('bad-49') && !dText.includes('bad-50'), 'broken ends list omits entries past 50');
      assert(dText.includes('and 1 more') && dText.includes('bark') && dText.includes('Spot (a and b)'), 'optional preview fields');
      assert(dText.includes('2 nodes would get their description from its text file.'), 'described line');
      await press(app.env, buttonsNamed(dlg, 'Load it anyway')[0]);
      await settle(app);
      const doneDlg = byRole(tree(), 'dialog')[0];
      assert(flat(doneDlg).includes('Loaded demo 2.0.0: 3 nodes and 4 links.'), 'loaded status');
      assert(linksTo(doneDlg, '/explorer/findings').length === 1, 'links to /explorer/findings');
      assert(spy.sent.some((r) => r.url.includes('/list-wefts')), 'refreshes list-wefts after load');
      assert(spy.sent.some((r) => r.url.includes('/list-graphs')), 'refreshes list-graphs after load');
      await press(app.env, buttonsNamed(doneDlg, 'Close')[0]);
    } finally {
      spy.restore();
    }

    // Tight preview uses "Load <name>", and refusal displays error message.
    const spy2 = spyFetch((u, m) => {
      if (u.includes('/load-weft') && u.includes('dryRun=true') && m === 'POST') {
        return jsonResp(200, {
          success: true,
          data: { weft: { name: 'tight-pack', version: '1.0.0', beneath: [] }, nodes: 1, triples: 1, tight: true, brokenEnds: [] },
        });
      }
      if (u.includes('/load-weft') && m === 'POST') {
        return jsonResp(409, { success: false, code: 'bad-version', error: 'version clash' });
      }
      return undefined;
    });
    try {
      await chooseFiles([weftFile]);
      const dlg = byRole(tree(), 'dialog')[0];
      assert(flat(dlg).includes('Tight: the whole graph with it has no new broken end.'), 'tight message');
      await press(app.env, buttonsNamed(dlg, 'Load tight-pack')[0]);
      await settle(app);
      assert(byRole(byRole(tree(), 'dialog')[0], 'alert').map(flat).some((s) => s.includes("It can't be loaded. version clash")), 'refusal alert');
    } finally {
      spy2.restore();
    }
  });
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  for (const t of tests) {
    try {
      await t.fn();
      pass += 1;
    } catch (err) {
      fail += 1;
      failures.push({ test: t.name, message: err.message || String(err) });
      console.error(`  FAIL: ${t.name}\n    ${err.message}`);
    }
  }
  console.log(`tapestry-explorer-wefts: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures, skipped: 0 };
}

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}
module.exports = { run };
