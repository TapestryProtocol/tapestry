'use strict';
/**
 * Stack-free UI rendering tests for firmware refusal display:
 *   - ImportPage.jsx: refused items show as "Refused" (not "Failed"), banner warns with refused count,
 *     and refused links/labels are listed with reasons.
 *   - DListOverview.jsx: full import shows how many items were refused and each refusal reason.
 *   - DatabaseSettings.jsx: "Wipe Neo4j" shows the firmware-safety-off notice before press, and
 *     displays the refusal reason returned by the server.
 */

const { jsxEnv, text, all, buttons, press } = require('./helpers/jsxRender');

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
}

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

test('ImportPage renders refused items and refused links as Refused with count and health-warn banner', async () => {
  const savedFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes('/api/io/imports/upload')) {
      return {
        ok: true,
        json: async () => ({
          success: true,
          tempId: 'tmp-1',
          manifest: {
            exportVersion: 2,
            rawEvents: [{ slug: 'ord' }, { slug: 'fw' }],
            words: [
              { slug: 'ord', name: 'Ordinary', wordTypes: ['word'], hasRawEvent: true },
              { slug: 'fw', name: 'Firmware', wordTypes: ['word'], hasRawEvent: true },
            ],
          },
        }),
      };
    }
    if (String(url).includes('/api/io/imports/tmp-1/execute')) {
      return {
        ok: true,
        json: async () => ({
          success: true,
          imported: 1,
          skipped: 0,
          failed: 0,
          refusedCount: 2,
          refused: [
            { phase: 'node', slug: 'fw', code: 'firmware-node', reason: 'Locked by firmware safety.' },
            { phase: 'relationship', slug: 'ord', type: 'CITES', code: 'firmware-link', reason: 'Firmware link is locked.' },
          ],
          conceptsWired: 0,
          labelsApplied: 0,
          graphRelsCreated: 0,
          results: [
            { slug: 'ord', status: 'imported', kind: 39999 },
            { slug: 'fw', status: 'refused', code: 'firmware-node', reason: 'Locked by firmware safety.' },
          ],
        }),
      };
    }
    return { ok: true, json: async () => ({ success: true, exports: [] }) };
  };
  try {
    const env = jsxEnv({
      stubs: () => ({
        'context/AuthContext': { useAuth: () => ({ user: { classification: 'owner' } }) },
      }),
    });
    const mod = env.load('ui/src/pages/io/ImportPage.jsx');
    const ImportPage = mod.default || mod;
    await env.mount(env.h(ImportPage, {}));

    // Trigger file upload handler directly
    const fileInput = all(env.tree, (n) => n.type === 'input' && n.props.type === 'file')[0];
    assert(fileInput && typeof fileInput.props.onChange === 'function', 'ImportPage must have a file input');
    await fileInput.props.onChange({ target: { files: [{ name: 'test.zip' }], value: 'test.zip' } });
    await env.settle();

    const importBtn = buttons(env.tree).find((b) => /Import Selected/i.test(text(b)));
    assert(importBtn, 'Import Selected button must appear after upload');
    await press(env, importBtn);

    const rendered = text(env.tree);
    assert(rendered.includes('2 refused'), `banner must show "2 refused"; got: ${rendered.slice(0, 500)}`);
    assert(rendered.includes('⊘ Refused'), 'refused item must show Refused badge');
    assert(!rendered.includes('✗ Failed'), 'refused item must not show Failed badge');
    assert(rendered.includes('Firmware link is locked.'), 'refused link reason must be shown');
    const warnBanner = all(env.tree, (n) => String(n.props.className || '').includes('health-warn'));
    assert(warnBanner.length > 0, 'banner must use health-warn when items or links are refused');
  } finally {
    globalThis.fetch = savedFetch;
  }
});

test('DListOverview full import shows refused item count and reason visibly', async () => {
  const savedFetch = globalThis.fetch;
  const savedWarn = console.warn;
  console.warn = () => {};
  const headerEv = {
    id: '11'.repeat(32),
    kind: 39998,
    pubkey: 'aa'.repeat(32),
    created_at: 1700000000,
    content: '',
    tags: [['d', 'test-list'], ['names', 'test', 'tests']],
  };
  let checkedCount = 0;
  globalThis.fetch = async (url, opts) => {
    const u = String(url);
    if (u.includes('/api/neo4j/event-check')) {
      checkedCount++;
      return {
        ok: true,
        json: async () => ({
          success: true,
          status: checkedCount === 1 ? 'missing_from_neo4j' : 'in_sync',
          neo4j: checkedCount === 1 ? null : { id: headerEv.id, created_at: headerEv.created_at, name: 'test' },
          strfry: { id: headerEv.id, created_at: headerEv.created_at, name: 'test' },
        }),
      };
    }
    if (u.includes('/api/neo4j/event-update')) {
      const body = opts && opts.body ? JSON.parse(opts.body) : {};
      if (body.uuid && body.uuid.includes(':fw-locked')) {
        return { ok: false, status: 409, json: async () => ({ success: false, code: 'firmware-node', error: 'Firmware node is locked.' }) };
      }
      return { ok: true, json: async () => ({ success: true }) };
    }
    if (u.includes('/api/audit/concept')) {
      return { ok: true, json: async () => ({ success: true, skeleton: { nodes: [] } }) };
    }
    return { ok: true, json: async () => ({ success: true }) };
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
        'api/relay': {
          queryRelay: async () => ([
            { id: '22'.repeat(32), kind: 39999, pubkey: 'aa'.repeat(32), tags: [['d', 'ord-ok']] },
            { id: '33'.repeat(32), kind: 39999, pubkey: 'aa'.repeat(32), tags: [['d', 'fw-locked']] },
          ]),
        },
      }),
    });
    const mod = env.load('ui/src/pages/lists/DListOverview.jsx');
    const DListOverview = mod.default || mod;
    await env.mount(env.h(DListOverview, {}));

    const fullBtn = buttons(env.tree).find((b) => /import 2 items as elements/i.test(text(b)));
    assert(fullBtn, `full import button must appear; buttons=${buttons(env.tree).map(text).join(' | ')}`);
    await press(env, fullBtn);

    const rendered = text(env.tree);
    assert(rendered.includes('1 item refused'), `DListOverview must show "1 item refused"; got: ${rendered}`);
    assert(rendered.includes('Firmware node is locked.'), `DListOverview must show refusal reason; got: ${rendered}`);
  } finally {
    globalThis.fetch = savedFetch;
    console.warn = savedWarn;
  }
});

test('DatabaseSettings shows firmware-safety-off notice before Wipe Neo4j press and displays refusal reason', async () => {
  const savedFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts) => {
    const u = String(url);
    if (u.includes('/api/strfry/scan/count')) {
      return { ok: true, json: async () => ({ count: 10 }) };
    }
    if (u.includes('/api/neo4j/query')) {
      const body = opts && opts.body ? JSON.parse(opts.body) : {};
      if (/DETACH DELETE/i.test(body.cypher || '')) {
        return {
          ok: false,
          status: 409,
          json: async () => ({
            success: false,
            code: 'firmware-node',
            error: 'Write queries on /api/neo4j/query require firmware safety turned off. Nothing changed.',
          }),
        };
      }
      return { ok: true, json: async () => ({ success: true, data: [{ nodes: 5, rels: 8 }] }) };
    }
    return { ok: true, json: async () => ({ success: true }) };
  };
  try {
    const env = jsxEnv({
      stubs: () => ({
        'context/AuthContext': { useAuth: () => ({ user: { classification: 'owner' } }) },
      }),
    });
    const mod = env.load('ui/src/pages/settings/DatabaseSettings.jsx');
    const DatabaseSettings = mod.default || mod;
    await env.mount(env.h(DatabaseSettings, {}));

    const before = text(env.tree);
    assert(/Requires firmware safety to be turned off/i.test(before),
      `Wipe Neo4j must warn about firmware safety before pressing; got: ${before}`);

    const wipeBtn = buttons(env.tree).find((b) => /Wipe Neo4j/i.test(text(b)));
    assert(wipeBtn, 'Wipe Neo4j button must render for owner');
    await press(env, wipeBtn);

    const confirmBtn = buttons(env.tree).find((b) => /Yes, wipe it/i.test(text(b)));
    assert(confirmBtn, 'Confirmation button must appear after first click');
    await press(env, confirmBtn);

    const after = text(env.tree);
    assert(after.includes('Write queries on /api/neo4j/query require firmware safety turned off.'),
      `refusal reason must display after Wipe Neo4j refusal; got: ${after}`);
  } finally {
    globalThis.fetch = savedFetch;
  }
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
