'use strict';
/**
 * Stack-free UI rendering tests for firmware refusal display:
 *   - ImportPage.jsx: refused items show as "Refused" (not "Failed"), the banner warns and counts each item once,
 *     and refused links and labels, and skipped relationships, are counted apart and listed with reasons.
 *   - DListOverview.jsx: full import shows how many items were refused by a firmware lock and how many failed another
 *     way, each item once, with every reason, from the import step and the wiring step.
 *   - DatabaseSettings.jsx: "Wipe Neo4j" shows the firmware-safety-off notice before press, names the place of the
 *     switch, and displays the refusal reason returned by the server. When no answer it can read comes back it says the
 *     wipe may or may not have happened, and reads the counts again.
 */

const { jsxEnv, text, all, buttons, press } = require('./helpers/jsxRender');

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
}

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

/** ImportPage after "Import Selected", with the server's answer `answer`. */
async function importPageShowing(answer) {
  const savedFetch = globalThis.fetch;
  const slugs = answer.results.map((r) => r.slug);
  globalThis.fetch = async (url) => {
    const body = String(url).includes('/api/io/imports/upload')
      ? { success: true, tempId: 'tmp-1', manifest: { exportVersion: 2, rawEvents: slugs.map((slug) => ({ slug })), words: slugs.map((slug) => ({ slug, name: slug, wordTypes: ['word'], hasRawEvent: true })) } }
      : String(url).includes('/api/io/imports/tmp-1/execute')
        ? { success: true, imported: 0, skipped: 0, failed: 0, refusedCount: (answer.refused || []).length, refused: [], conceptsWired: 0, labelsApplied: 0, graphRelsCreated: 0, ...answer }
        : { success: true, exports: [] };
    return { ok: true, json: async () => body };
  };
  try {
    const env = jsxEnv({ stubs: () => ({ 'context/AuthContext': { useAuth: () => ({ user: { classification: 'owner' } }) } }) });
    const mod = env.load('ui/src/pages/io/ImportPage.jsx');
    await env.mount(env.h(mod.default || mod, {}));
    const fileInput = all(env.tree, (n) => n.type === 'input' && n.props.type === 'file')[0];
    assert(fileInput && typeof fileInput.props.onChange === 'function', 'ImportPage must have a file input');
    await fileInput.props.onChange({ target: { files: [{ name: 'test.zip' }], value: 'test.zip' } });
    await env.settle();
    const importBtn = buttons(env.tree).find((b) => /Import Selected/i.test(text(b)));
    assert(importBtn, 'Import Selected button must appear after upload');
    await press(env, importBtn);
    return { rendered: text(env.tree), warns: all(env.tree, (n) => String(n.props.className || '').includes('health-warn')).length > 0 };
  } finally {
    globalThis.fetch = savedFetch;
  }
}

test('ImportPage shows refused items as Refused, counts refused links apart from them, and warns', async () => {
  const { rendered, warns } = await importPageShowing({
    imported: 1,
    refused: [
      { phase: 'node', slug: 'fw', code: 'firmware-node', reason: 'Locked by firmware safety.' },
      { phase: 'relationship', slug: 'ord', type: 'CITES', code: 'firmware-link', reason: 'Firmware link is locked.' },
      { phase: 'relationship', slug: 'ord', type: 'CITES', code: 'firmware-link', reason: 'Another link is locked.' },
    ],
    results: [
      { slug: 'ord', status: 'imported', kind: 39999 },
      { slug: 'fw', status: 'refused', code: 'firmware-node', reason: 'Locked by firmware safety.' },
    ],
  });
  assert(rendered.includes('1 imported, 0 skipped, 1 refused, 0 failed'), `the banner counts each item once; got: ${rendered.slice(-700)}`);
  assert(rendered.includes('2 links or labels refused'), `the banner counts the refused links; got: ${rendered.slice(-700)}`);
  assert(rendered.includes('⊘ Refused'), 'refused item must show Refused badge');
  assert(!rendered.includes('✗ Failed'), 'refused item must not show Failed badge');
  assert(rendered.includes('Firmware link is locked.') && rendered.includes('Another link is locked.'), 'each refused link\'s reason must be shown');
  assert(warns, 'banner must use health-warn when items or links are refused');
});

test('ImportPage counts a malformed item once, as failed, and shows why', async () => {
  const reason = 'Event content must be a string';
  const { rendered, warns } = await importPageShowing({
    failed: 1,
    refused: [{ phase: 'node', slug: 'odd', code: 'invalid-event', reason }],
    results: [{ slug: 'odd', status: 'failed', reason, error: reason }],
  });
  assert(rendered.includes('0 imported, 0 skipped, 0 refused, 1 failed'), `one item, one count; got: ${rendered.slice(-700)}`);
  assert(rendered.includes('✗ Failed') && !rendered.includes('⊘ Refused') && rendered.includes(reason), `shown as failed, with its reason; got: ${rendered.slice(-700)}`);
  assert(warns, 'banner must use health-warn when an item failed');
});

test('ImportPage lists the relationships an import skipped, with the reason', async () => {
  const { rendered, warns } = await importPageShowing({
    imported: 1,
    skippedRelationships: [
      { slug: 'ord', reason: 'The relationship type must be text.' },
      { slug: 'ord', from: 'one', to: 'three', type: 'CITES', reason: 'No node is named three.' },
    ],
    results: [{ slug: 'ord', status: 'imported', kind: 39999 }],
  });
  assert(rendered.includes('2 relationships skipped') && rendered.includes('The relationship type must be text.')
    && rendered.includes('one → three (CITES)') && rendered.includes('No node is named three.'), `counted, named and explained; got: ${rendered.slice(-700)}`);
  assert(warns, 'banner must use health-warn when a relationship is skipped');
});

const LIST_OWNER = 'aa'.repeat(32);
const itemUuid = (d) => `39999:${LIST_OWNER}:${d}`;

/**
 * DListOverview after its full import of the items `ds`. `answers` gives event-update's answer by item, `wires`
 * add-node-as-element's; an item in neither succeeds in both.
 */
async function listOverviewShowing(ds, { answers = {}, wires = {} }) {
  const savedFetch = globalThis.fetch;
  const savedWarn = console.warn;
  console.warn = () => {};
  const headerEv = { id: '11'.repeat(32), kind: 39998, pubkey: LIST_OWNER, created_at: 1700000000, content: '', tags: [['d', 'test-list'], ['names', 'test', 'tests']] };
  const strfry = { id: headerEv.id, created_at: headerEv.created_at, name: 'test' };
  let checks = 0;
  const answer = ([status, body] = [200, { success: true }]) => ({ ok: status < 400, status, json: async () => body });
  globalThis.fetch = async (url, opts) => {
    const u = String(url);
    const body = opts && opts.body ? JSON.parse(opts.body) : {};
    const byItem = (table, uuid) => table[ds.find((d) => itemUuid(d) === uuid)];
    if (u.includes('/api/neo4j/event-check')) {
      checks++;
      return answer([200, { success: true, status: checks === 1 ? 'missing_from_neo4j' : 'in_sync', neo4j: checks === 1 ? null : strfry, strfry }]);
    }
    if (u.includes('/api/neo4j/event-update')) return answer(byItem(answers, body.uuid));
    if (u.includes('/api/normalize/add-node-as-element')) {
      const wire = byItem(wires, body.nodeUuid);
      if (wire instanceof Error) throw wire;
      return answer(wire);
    }
    if (u.includes('/api/audit/concept')) return answer([200, { success: true, skeleton: { nodes: [{ role: 'Superset', uuid: itemUuid('test-list-superset') }] } }]);
    return answer();
  };
  try {
    const env = jsxEnv({
      stubs: () => ({
        'react-router-dom': { useOutletContext: () => ({ event: headerEv }) },
        'hooks/useProfiles': { __esModule: true, default: () => ({}) },
        'components/AuthorCell': { __esModule: true, default: () => null },
        'api/normalize': {
          normalizeJson: async () => ({ success: true }),
          normalizeSkeleton: async () => ({ success: true }),
        },
        'api/relay': { queryRelay: async () => ds.map((d, i) => ({ id: `${i + 22}`.repeat(32), kind: 39999, pubkey: LIST_OWNER, tags: [['d', d]] })) },
      }),
    });
    const mod = env.load('ui/src/pages/lists/DListOverview.jsx');
    await env.mount(env.h(mod.default || mod, {}));
    const fullBtn = buttons(env.tree).find((b) => new RegExp(`import ${ds.length} items? as elements`, 'i').test(text(b)));
    assert(fullBtn, `full import button must appear; buttons=${buttons(env.tree).map(text).join(' | ')}`);
    await press(env, fullBtn);
    return text(env.tree);
  } finally {
    globalThis.fetch = savedFetch;
    console.warn = savedWarn;
  }
}
const locked = (error) => [409, { success: false, code: 'firmware-node', error }];

test('DListOverview full import shows refused item count and reason visibly', async () => {
  const rendered = await listOverviewShowing(['ord-ok', 'fw-locked'], { answers: { 'fw-locked': locked('Firmware node is locked.') } });
  assert(rendered.includes('1 item refused'), `DListOverview must show "1 item refused"; got: ${rendered}`);
  assert(rendered.includes('Firmware node is locked.'), `DListOverview must show refusal reason; got: ${rendered}`);
  assert(!/not imported/i.test(rendered), `nothing failed another way; got: ${rendered}`);
});

test('DListOverview full import shows a refusal from the wiring step', async () => {
  const rendered = await listOverviewShowing(['ord-ok', 'fw-locked'], { wires: { 'fw-locked': locked('Firmware link is locked.') } });
  assert(rendered.includes('1 item refused') && rendered.includes('Firmware link is locked.'), `the wiring refusal is counted and explained; got: ${rendered}`);
});

test('DListOverview full import counts an item refused at both steps once, with both reasons', async () => {
  const rendered = await listOverviewShowing(['ord-ok', 'fw-locked'], { answers: { 'fw-locked': locked('Firmware node is locked.') }, wires: { 'fw-locked': locked('Firmware link is locked.') } });
  assert(rendered.includes('1 item refused'), `one item, one count; got: ${rendered}`);
  assert(rendered.includes('Firmware node is locked.') && rendered.includes('Firmware link is locked.'), `both reasons are shown; got: ${rendered}`);
});

test('DListOverview full import shows another kind of failure as not imported, never as refused', async () => {
  const rendered = await listOverviewShowing(['ord-ok', 'gone', 'odd', 'cut', 'fw-locked'], {
    answers: { gone: [200, { success: false, error: 'Event not found in strfry' }], 'fw-locked': locked('Firmware node is locked.') },
    wires: { odd: [500, { success: false, error: 'Could not add the element.' }], cut: new Error('The connection closed.') },
  });
  assert(rendered.includes('1 item refused'), `only the locked item is refused; got: ${rendered}`);
  assert(rendered.includes('3 items not imported in full'), `the other three are counted apart; got: ${rendered}`);
  for (const reason of ['Event not found in strfry', 'Could not add the element.', 'The connection closed.']) assert(rendered.includes(reason), `"${reason}" is shown; got: ${rendered}`);
});

async function runDatabaseSettingsWipe({ role = 'owner', wipeResponses, statsSequence }) {
  const savedFetch = globalThis.fetch;
  let statsCalls = 0;
  let wipeCalls = 0;
  const requestedUrls = [];
  globalThis.fetch = async (url, opts) => {
    const u = String(url);
    requestedUrls.push({ url: u, method: (opts && opts.method) || 'GET', body: opts && opts.body });
    if (u.includes('/api/strfry/scan/count')) {
      return { ok: true, json: async () => ({ count: 10 }) };
    }
    if (u.includes('/api/neo4j/wipe')) {
      const idx = Math.min(wipeCalls, wipeResponses.length - 1);
      wipeCalls++;
      const answer = wipeResponses[idx];
      if (answer instanceof Error) throw answer;
      const [status, body] = answer;
      return { ok: status < 400, status, json: async () => { if (body instanceof Error) throw body; return body; } };
    }
    if (u.includes('/api/neo4j/query')) {
      const idx = Math.min(statsCalls, statsSequence.length - 1);
      statsCalls++;
      const row = statsSequence[idx];
      return { ok: true, json: async () => ({ success: true, data: [row] }) };
    }
    return { ok: true, json: async () => ({ success: true }) };
  };
  try {
    const env = jsxEnv({
      stubs: () => ({
        'context/AuthContext': { useAuth: () => ({ user: { classification: role } }) },
      }),
    });
    const mod = env.load('ui/src/pages/settings/DatabaseSettings.jsx');
    const DatabaseSettings = mod.default || mod;
    await env.mount(env.h(DatabaseSettings, {}));

    const before = text(env.tree);
    const wipeBtn = buttons(env.tree).find((b) => /Wipe Neo4j/i.test(text(b)));
    assert(wipeBtn, `Wipe Neo4j button must render for ${role}`);
    await press(env, wipeBtn);

    const confirmBtn = buttons(env.tree).find((b) => /Yes, wipe it/i.test(text(b)));
    assert(confirmBtn, 'Confirmation button must appear after first click');
    await press(env, confirmBtn);

    return { before, after: text(env.tree), statsCalls, wipeCalls, requestedUrls };
  } finally {
    globalThis.fetch = savedFetch;
  }
}

test('DatabaseSettings shows firmware-safety-off notice before Wipe Neo4j press, calls POST /api/neo4j/wipe with no query, and displays 409 refusal reason', async () => {
  const { before, after, statsCalls, wipeCalls, requestedUrls } = await runDatabaseSettingsWipe({
    role: 'owner',
    statsSequence: [{ nodes: 5, rels: 8 }],
    wipeResponses: [[409, {
      success: false,
      code: 'firmware-node',
      error: 'Wiping the Neo4j graph requires firmware safety to be turned off first. Nothing changed.',
    }]],
  });
  assert(/Requires firmware safety to be turned off/i.test(before),
    `Wipe Neo4j must warn about firmware safety before pressing; got: ${before}`);
  assert(before.includes("Firmware safety in the Explorer's account menu"), `the notice names the place of the switch; got: ${before}`);
  assert(!/Settings\s*→\s*Firmware/i.test(before), `the notice names no other place; got: ${before}`);
  assert(wipeCalls === 1, `expected 1 POST /api/neo4j/wipe call; got ${wipeCalls}`);
  const wipeReq = requestedUrls.find((r) => r.url.includes('/api/neo4j/wipe'));
  assert(wipeReq && wipeReq.method === 'POST' && !wipeReq.body,
    `wipe must POST with no body; got ${JSON.stringify(wipeReq)}`);
  assert(statsCalls === 1, `409 refusal should not re-read counts; got ${statsCalls}`);
  assert(after.includes('Wiping the Neo4j graph requires firmware safety to be turned off first.'),
    `refusal reason must display after Wipe Neo4j refusal; got: ${after}`);
});

test('DatabaseSettings shows the server 403 reason when an admin presses Wipe Neo4j', async () => {
  const { after, statsCalls } = await runDatabaseSettingsWipe({
    role: 'admin',
    statsSequence: [{ nodes: 5, rels: 8 }],
    wipeResponses: [[403, { success: false, error: 'Only the owner can do this.' }]],
  });
  assert(after.includes('Only the owner can do this.'), `admin must see 403 reason; got: ${after}`);
  assert(statsCalls === 1, `403 should not re-read counts; got ${statsCalls}`);
});

test('DatabaseSettings shows fixed 500 refusal message without refreshing counts on database refusal', async () => {
  const { after, statsCalls } = await runDatabaseSettingsWipe({
    role: 'owner',
    statsSequence: [{ nodes: 5, rels: 8 }],
    wipeResponses: [[500, { success: false, error: 'Could not wipe the Neo4j graph. Nothing changed.' }]],
  });
  assert(after.includes('Could not wipe the Neo4j graph. Nothing changed.'), `500 refusal must display; got: ${after}`);
  assert(statsCalls === 1, `500 refusal should not re-read counts; got ${statsCalls}`);
});

test('DatabaseSettings shows outcome-unknown message and re-reads database counts', async () => {
  const { before, after, statsCalls } = await runDatabaseSettingsWipe({
    role: 'owner',
    statsSequence: [{ nodes: 5, rels: 8 }, { nodes: 0, rels: 0 }],
    wipeResponses: [[500, {
      success: false,
      code: 'outcome-unknown',
      error: 'The wipe commit could not be confirmed, so the Neo4j graph may or may not have been wiped. Check the database counts; wiping again is safe.',
    }]],
  });
  assert(before.includes('5') && before.includes('8'), `before must show initial counts; got: ${before}`);
  assert(after.includes('may or may not have been wiped'), `outcome-unknown message must display; got: ${after}`);
  assert(statsCalls === 2, `outcome-unknown must re-read counts; got ${statsCalls}`);
  assert(after.includes('0'), `after must show refreshed count 0; got: ${after}`);
});

test('DatabaseSettings says a wipe may or may not have happened, and re-reads the counts, when no answer it can read comes back', async () => {
  const notJson = () => new SyntaxError('Unexpected token < in JSON at position 0');
  for (const [what, answer] of [
    ['a proxy\'s 504 page', [504, notJson()]],
    ['a 200 that is not JSON', [200, notJson()]],
    ['a dropped connection', new TypeError('Failed to fetch')],
    ['an empty JSON answer', [502, null]],
    ['a proxy\'s own JSON', [504, { error: 'Gateway timeout' }]],
  ]) {
    const { after, statsCalls, wipeCalls } = await runDatabaseSettingsWipe({
      role: 'owner',
      statsSequence: [{ nodes: 5, rels: 8 }, { nodes: 0, rels: 0 }],
      wipeResponses: [answer],
    });
    assert(wipeCalls === 1, `[${what}] the page doesn't wipe again by itself; got ${wipeCalls}`);
    assert(/may or may not have been wiped/.test(after) && /may still be running/.test(after) && /wiping again is safe/i.test(after),
      `[${what}] the page says what it knows and what to do; got: ${after}`);
    assert(!/Unexpected token|Failed to fetch|Gateway timeout|Failed to wipe|nothing changed/i.test(after), `[${what}] and nothing else; got: ${after}`);
    assert(statsCalls === 2, `[${what}] the counts are read again; got ${statsCalls}`);
  }
});

test('DatabaseSettings shows deleted count and refreshes counts on successful wipe', async () => {
  const { after, statsCalls } = await runDatabaseSettingsWipe({
    role: 'owner',
    statsSequence: [{ nodes: 5, rels: 8 }, { nodes: 0, rels: 0 }],
    wipeResponses: [[200, { success: true, deleted: 5 }]],
  });
  assert(after.includes('5 nodes removed'), `success must show deleted count; got: ${after}`);
  assert(statsCalls === 2, `success must refresh counts; got ${statsCalls}`);
});

async function run() {
  let pass = 0;
  let fail = 0;
  for (const t of tests) {
    try {
      await t.fn();
      console.log(`  PASS  ${t.name}`);
      pass++;
    } catch (err) {
      console.log(`  FAIL  ${t.name}\n        ${(err && err.message) || err}`);
      fail++;
    }
  }
  console.log(`\nfirmware-refusal-pages: ${pass} passed, ${fail} failed`);
  return { pass, fail };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
module.exports = { run };
