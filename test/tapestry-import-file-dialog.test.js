'use strict';
/**
 * firmware-from-file #4: the Import from file dialog, after a real import, warns in plain words about each node whose
 * stored Tapestry JSON it could not bring in line with the graph, and says nothing when every one was rebuilt. Rendered in
 * Node from the outside.
 *
 * Story: engineering-team/stories/firmware-from-file/4-newer-import-refreshes-stored-json.md (AC4, AC5)
 * ADR:   engineering-team/decisions/firmware-from-file/0003-newer-import-refreshes-stored-json.md (Decision 4)
 * Plan:  engineering-team/stories/firmware-from-file/4-newer-import-refreshes-stored-json.test-plan.md
 *
 * Stack-free: ui/src/pages/tapestries/ImportFromFile.jsx loaded by test/helpers/jsxRender.js, with a fetch that answers the
 * dry run and the import as a test gives them; react-router-dom's Link drawn as an a. The file picker is the input's
 * change, given one file. Generic made-up names; the keys are stand-ins. Its own importFile.mjs (and the exportFile.mjs
 * that imports) is the real module: jsxRender's TypeScript transpile keeps a .mjs file an ES module, which it can't
 * evaluate, so this suite transpiles them as CommonJS itself (loadMjs) and hands the result to jsxRender as that import.
 *
 * The ADR leaves the warning's words to the Implementer, so these cases pin what it must do, not its sentences: name each
 * node (its key when it has no name), grouped by outcome, a failed one with how to repair it (open it in the Explorer and
 * save it once) and a kept one saying its stored copy was kept; and show nothing about the stored copies when every node
 * was rebuilt.
 *
 *   DW1  [AC5; AC4] some nodes not rebuilt: the result names each; the failed ones together with how to repair them
 *        (save it once, in the Explorer), the kept ones apart from them, saying their stored copy was kept
 *   DW2  [AC5] a node with no name is named by its key
 *   DW3  [AC5] every node rebuilt: no warning, and cacheRebuilt is not shown
 *   DW4  [Decision 4] the old sentence that named a "cache rebuild" command is gone, from the dialog and its source
 *   DW5  [Decision 4] an answer from before this story (no cacheRebuilt or cacheNotRebuilt, cacheOutOfDate 0) shows the
 *        result with no warning
 *
 * EXPECTED at Test Design: DW1 and DW2 fail (the dialog names no node); DW4 fails (the old sentence shows). DW3 and DW5
 * pass today, as guards: each also checks the result was drawn, so neither is vacuous.
 */

const fs = require('fs');
const path = require('path');
const S = require('./helpers/graphOpsSuite');
const { jsxEnv, all, text, buttons, press } = require('./helpers/jsxRender');

const { ROOT, assert } = S;
const show = (x) => String(S.show(x));
const { test, run } = S.makeSuite('firmware-from-file #4: the Import from file dialog warns about stored copies not rebuilt');

const FILE = path.join(ROOT, 'ui/src/pages/tapestries/ImportFromFile.jsx');
const IMPORT_MJS = path.join(ROOT, 'ui/src/pages/tapestries/importFile.mjs');

/** A ui/src .mjs file and the .mjs files it imports, as CommonJS: the real code, loaded where jsxRender can't. */
function loadMjs(file, cache = new Map()) {
  if (cache.has(file)) return cache.get(file).exports;
  const ts = require('typescript');
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    fileName: file.replace(/\.mjs$/, '.js'),
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText;
  const module = { exports: {} };
  cache.set(file, module);
  const req = (spec) => (spec.startsWith('.') ? loadMjs(path.resolve(path.dirname(file), spec), cache) : require(spec));
  // eslint-disable-next-line no-new-func
  new Function('exports', 'require', 'module', code)(module.exports, req, module);
  return module.exports;
}
const key = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const TA = 'c'.repeat(64);
const ROOT_KEY = key(1);
const root = { address: `39999:${TA}:tapestry-workshop-1`, key: ROOT_KEY, name: 'Workshop' };
const counts = { nodes: 0, changed: 2, unchanged: 5, relationships: 0, relationshipsRemoved: 0, relationshipsChanged: 0, nodesByLabel: {}, relationshipsByType: {}, linksRestored: 0, reused: 0 };
const PLAN = { success: true, data: { dryRun: true, root, counts, changed: [], reports: [] } };
const FAILED = { key: key(11), name: 'Flywheel Unrebuilt', outcome: 'failed', why: 'the store write broke' };
const KEPT = { key: key(12), name: 'Pulley Kept Here', outcome: 'kept', why: 'the stored entry was not written by the derive step, so it may hold what the graph does not' };
const UNNAMED = { key: key(13), name: null, outcome: 'failed', why: 'the derive step\'s read broke' };
const REBUILT_ONLY = { key: key(14), name: 'Crank Rebuilt Quietly' };
const result = (extra) => ({
  success: true,
  data: {
    dryRun: false, root, counts, changed: [], reports: [],
    change: { id: key(2), at: '2026-12-16T12:00:01.000Z', by: { role: 'owner', pubkey: TA }, operation: 'import file', changes: [] },
    landed: { nodes: 0, relationships: 0, nodesByLabel: {}, relationshipsByType: {} },
    ...extra,
  },
});
/** What a warning about stored copies would say: none of it may show when every node was rebuilt. */
const WARNING_WORDS = /stored cop|stored json|cache|rebuil|may (still )?(show|differ)|save it/i;

/** Mount the dialog, pick a file, press Import with `answer` as the import's answer → { env, tree, sent }. */
async function importWith(answer) {
  const sent = [];
  globalThis.fetch = async (url, opts = {}) => {
    sent.push({ url: String(url), method: opts.method });
    const body = String(url).includes('dryRun=true') ? PLAN : answer;
    return { ok: true, status: 200, json: async () => body };
  };
  const env = jsxEnv({ stubs: (h) => ({
    'react-router-dom': { Link: ({ to, children }) => h('a', { href: to }, children) },
    'pages/tapestries/importFile.mjs': loadMjs(IMPORT_MJS),
  }) });
  const ImportFromFile = env.load(FILE).default;
  let tree = await env.mount(env.h(ImportFromFile, {}));
  const input = all(tree, (n) => n.type === 'input' && n.props.type === 'file')[0];
  assert(input && typeof input.props.onChange === 'function', 'setup: the dialog has its file input');
  await input.props.onChange({ target: { files: [{ name: 'workshop.json', arrayBuffer: async () => new Uint8Array([123, 125]).buffer }] } });
  tree = await env.settle();
  const go = buttons(tree).find((b) => text(b).trim() === 'Import');
  assert(go, `setup: the preview offers Import; got ${show(buttons(tree).map(text))}`);
  tree = await press(env, go);
  const shown = text(tree);
  assert(shown.includes(ROOT_KEY), `setup: the import's result is drawn, with the tapestry's key; got ${shown.slice(0, 400)}`);
  assert(sent.some((x) => !x.url.includes('dryRun=true')), 'setup: the import was sent');
  return { env, tree, sent };
}
/** The host elements whose text holds `needle` and none of `others`. */
const holding = (tree, needle, others) => all(tree, (n) => n.type !== '#root' && text(n).includes(needle) && others.every((o) => !text(n).includes(o)));

test('DW1 [AC5; AC4]: the result names each node not rebuilt, failed ones with how to repair them, kept ones apart', async () => {
  const { tree } = await importWith(result({ cacheRebuilt: [REBUILT_ONLY], cacheNotRebuilt: [FAILED, KEPT], cacheOutOfDate: 2 }));
  const shown = text(tree);
  for (const x of [FAILED, KEPT]) assert(shown.includes(x.name), `the result names ${x.name}; got ${shown.slice(0, 900)}`);
  const failedBlock = holding(tree, FAILED.name, [KEPT.name]).filter((n) => /save/i.test(text(n)) && /explorer/i.test(text(n)));
  assert(failedBlock.length > 0, `${FAILED.name} (failed) is shown with how to repair it: open it in the Explorer and save it once, apart from the kept node; got ${shown.slice(0, 900)}`);
  const keptBlock = holding(tree, KEPT.name, [FAILED.name]).filter((n) => /kept/i.test(text(n)));
  assert(keptBlock.length > 0, `${KEPT.name} (kept) is shown with its stored copy kept, apart from the failed node; got ${shown.slice(0, 900)}`);
});

test('DW2 [AC5]: a node with no name is named by its key', async () => {
  const { tree } = await importWith(result({ cacheRebuilt: [], cacheNotRebuilt: [UNNAMED], cacheOutOfDate: 1 }));
  const shown = text(tree);
  assert(shown.includes(UNNAMED.key), `the result names the unnamed node by its key, ${UNNAMED.key}; got ${shown.slice(0, 900)}`);
  assert(WARNING_WORDS.test(shown), `with a warning about its stored copy; got ${shown.slice(0, 900)}`);
});

test('DW3 [AC5]: every node rebuilt: no warning, and the rebuilt nodes are not listed', async () => {
  const { tree } = await importWith(result({ cacheRebuilt: [REBUILT_ONLY], cacheNotRebuilt: [], cacheOutOfDate: 0 }));
  const shown = text(tree);
  assert(!WARNING_WORDS.test(shown), `no warning about stored copies; got ${shown.match(WARNING_WORDS)} in ${shown.slice(0, 900)}`);
  assert(!shown.includes(REBUILT_ONLY.name) && !shown.includes(REBUILT_ONLY.key), `cacheRebuilt is not shown in the dialog (ADR 0003 Decision 4); got ${shown.slice(0, 900)}`);
});

test('DW4 [Decision 4]: the sentence naming a "cache rebuild" command is gone', async () => {
  const { tree } = await importWith(result({ cacheRebuilt: [], cacheNotRebuilt: [FAILED, KEPT], cacheOutOfDate: 2 }));
  const shown = text(tree);
  assert(!/cache rebuild/i.test(shown), `the dialog names no "cache rebuild" command, which doesn't exist; got ${shown.slice(0, 900)}`);
  assert(!/could not be rebuilt; cache rebuild can/.test(fs.readFileSync(FILE, 'utf8')), 'ImportFromFile.jsx no longer holds the sentence "… could not be rebuilt; cache rebuild can."');
});

test('DW5 [Decision 4]: an answer with no cacheRebuilt or cacheNotRebuilt shows the result with no warning', async () => {
  const { tree } = await importWith(result({ cacheOutOfDate: 0 }));
  const shown = text(tree);
  assert(!WARNING_WORDS.test(shown), `no warning; got ${shown.match(WARNING_WORDS)} in ${shown.slice(0, 900)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
