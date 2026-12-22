'use strict';
/**
 * Unit tests for Advanced, "Neo4j properties" in src/lib (tapestry-explorer-nodes #4): the words, the address
 * (explorerAddress), the trail's address writer (explorerTrail), the new pure module explorerAdvanced, and its alias.
 *
 *   Story: engineering-team/stories/tapestry-explorer-nodes/4-advanced-neo4j-properties.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-nodes/0004-advanced-neo4j-properties.md
 *   Plan:  engineering-team/stories/tapestry-explorer-nodes/4-advanced-neo4j-properties.test-plan.md (AL1-AL9)
 *
 * Stack-free. Expected words come from product-team/guides/tapestry-explorer-design-words.md.
 *
 * EXPECTED NOW (pre-implementation): AL1 to AL9 FAIL because explorerWords.js lacks X196-X204, L23 and L25,
 * explorerAddress.js has no ADVANCED_TABS or advancedOf, explorerTrail.addressOf writes no advanced, and
 * src/lib/explorerAdvanced.js does not exist.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const LIB = (name) => path.join(ROOT, 'src/lib', `${name}.js`);
const VITE = path.join(ROOT, 'ui/vite.config.js');
const ADR = 'ADR tapestry-explorer-nodes/0004';
const NL = String.fromCharCode(10);

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const K = { rover: uuid(1), dog: uuid(2), tag: uuid(3) };

let wc = null;
function words(id) {
  if (!wc) {
    const rows = new Map();
    let hdr = null;
    fs.readFileSync(WORDS_MD, 'utf8').split(NL).forEach((l) => {
      if (!l.startsWith('|')) { hdr = null; return; }
      const c = l.split('|').slice(1, -1).map((s) => s.trim());
      if (c[0] === 'Id') { hdr = c; return; }
      if (!hdr || /^-+$/.test(c[0])) return;
      rows.set(c[0], Object.fromEntries(hdr.map((h, i) => [h, c[i]])));
    });
    wc = rows;
  }
  const r = wc.get(id);
  const raw = r && (r['Exact text'] ?? r['Kind line'] ?? r.Sentence ?? r['Accessible name'] ?? r.Words ?? r.Line);
  assert(raw !== undefined, `test bug: the words file lacks ${id}`);
  return (String(raw).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
}

/** A fresh require of a src/lib module, failing with what is missing when the module or a name is not there. */
function lib(where, name, wanted = []) {
  const file = LIB(name);
  assert(fs.existsSync(file), `${where}: src/lib/${name}.js does not exist yet (${ADR} Decision 7)`);
  for (const k of Object.keys(require.cache)) if (k.includes(`${path.sep}src${path.sep}lib${path.sep}`)) delete require.cache[k];
  const mod = require(file);
  const missing = wanted.filter((w) => typeof mod[w] === 'undefined');
  assert(missing.length === 0, `${where}: src/lib/${name}.js exports no ${missing.join(', ')} (${ADR})`);
  return mod;
}

// ── AL1: the words ──────────────────────────────────────────────────────────────────────────────────────────────

test('AL1: WORDS holds X196, X197, X200, X202, L23, X204 and L25 as strings, and X198 (three), X199 (six), X201 (four) and X203 (two) as lists, each as the words file holds it', () => {
  const { WORDS } = lib('AL1', 'explorerWords', ['WORDS']);
  const wrong = [];
  // X269, the placeholder tab's sentence, is retired (ADR node-reduction/0001 Decision 7); test/tapestry-explorer-reduction-lib.test.js RX2 holds it gone.
  for (const id of ['X196', 'X197', 'X200', 'X202', 'L23', 'X204', 'L25']) {
    const want = words(id)[0];
    if (WORDS[id] !== want) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, want ${show(want)}`);
  }
  for (const [id, n] of [['X198', 3], ['X199', 6], ['X201', 4], ['X203', 2]]) {
    const want = words(id);
    if (want.length !== n) wrong.push(`test bug: the words file's ${id} has ${want.length} strings, want ${n}`);
    if (show(WORDS[id]) !== show(want)) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, want ${show(want)}`);
  }
  assert(wrong.length === 0, `AL1: ${wrong.join('; ')} (${ADR} Decision 7: "adds, verbatim from the words file")`);
});

// ── AL2-AL3: the address ──────────────────────────────────────────────────────────────────────────────────────

test('AL2: explorerAddress gives ADVANCED_TABS ["properties", "stored", "reduction"] and advancedOf: null with no advanced parameter, the tab when it is one, and "properties" for any unknown value or none', () => {
  const A = lib('AL2', 'explorerAddress', ['ADVANCED_TABS', 'advancedOf']);
  assert(show(A.ADVANCED_TABS) === show(['properties', 'stored', 'reduction']), `AL2: ADVANCED_TABS is ["properties", "stored", "reduction"]; got ${show(A.ADVANCED_TABS)}`);
  const cases = [
    ['', null], ['?', null], [`?from=${K.dog}`, null], ['?route=concepts', null],
    ['?advanced=properties', 'properties'], [`?from=${K.dog}&advanced=properties&route=concepts`, 'properties'], ['advanced=properties', 'properties'],
    ['?advanced=stored', 'stored'], [`?from=${K.dog}&advanced=stored&route=concepts`, 'stored'],
    ['?advanced=reduction', 'reduction'], [`?from=${K.dog}&advanced=reduction&route=concepts`, 'reduction'],
    ['?advanced=nonsense', 'properties'], ['?advanced=', 'properties'], ['?advanced', 'properties'],
  ];
  const wrong = cases.filter(([s, want]) => A.advancedOf(s) !== want).map(([s, want]) => `advancedOf(${show(s)}) is ${show(A.advancedOf(s))}, want ${show(want)}`);
  assert(wrong.length === 0, `AL2: ${wrong.join('; ')} (${ADR} Decision 1: "null when the query has no advanced parameter; the value when it is one of ADVANCED_TABS; otherwise ADVANCED_TABS[0]")`);
});

test('AL3: pageOf reads advanced on a node page and keeps its kind, key, tab, from and route; no advanced reads null; nodeAddressOf reads an Advanced address as the node\'s own', () => {
  const A = lib('AL3', 'explorerAddress', ['pageOf', 'readRoute', 'nodeAddressOf']);
  const routeText = `concepts.c-${K.dog}.elements`;
  const route = A.readRoute(routeText);
  assert(Array.isArray(route) && route.length === 3, `test bug: readRoute(${show(routeText)}) gives three steps; got ${show(route)}`);
  const wrong = [];
  const p1 = A.pageOf(`/explorer/node/${K.rover}`, `?from=${K.dog}&advanced=properties&route=${routeText}`);
  if (!(p1.kind === 'node' && p1.key === K.rover && p1.tab === null && p1.from === K.dog && show(p1.route) === show(route) && p1.advanced === 'properties')) wrong.push(`an Advanced address with from and route gives ${show(p1)}`);
  const p2 = A.pageOf(`/explorer/node/${K.rover}`, '');
  if (!(p2.kind === 'node' && p2.advanced === null)) wrong.push(`a node page with no advanced gives advanced ${show(p2.advanced)}, want null`);
  const p3 = A.pageOf(`/explorer/node/${K.rover}/relationships`, '?advanced=properties');
  if (!(p3.kind === 'node' && p3.tab === 'relationships' && p3.advanced === 'properties')) wrong.push(`/relationships with advanced gives ${show(p3)}; Advanced opens from it too`);
  const p4 = A.pageOf(`/explorer/node/${K.rover}`, '?advanced=stored');
  if (p4.advanced !== 'stored') wrong.push(`advanced=stored gives ${show(p4.advanced)}, want "stored"`);
  const n = A.nodeAddressOf(`/explorer/node/${K.rover}`);
  if (!n || n.form !== 'open') wrong.push(`nodeAddressOf of a node's own path is ${show(n)}, want form "open": Advanced keeps the path, so the guard of ADR connections/0005 is untouched`);
  assert(wrong.length === 0, `AL3: ${wrong.join('; ')} (${ADR} Decision 1)`);
});

// ── AL4: the trail's address ─────────────────────────────────────────────────────────────────────────────────

test('AL4: explorerTrail.addressOf writes advanced after from and before route, always on the node\'s own path; with no advanced, the address is as before', () => {
  const A = lib('AL4', 'explorerAddress', ['readRoute']);
  const T = lib('AL4', 'explorerTrail', ['addressOf', 'tabTo']);
  const routeText = `concepts.c-${K.dog}.elements.${K.rover}`;
  const route = A.readRoute(routeText);
  const enc = new URLSearchParams({ route: routeText }).toString();
  const cases = [
    [{ node: K.rover, from: K.dog, advanced: 'properties' }, route, `/explorer/node/${K.rover}?from=${K.dog}&advanced=properties&${enc}`],
    [{ node: K.rover, advanced: 'properties' }, [], `/explorer/node/${K.rover}?advanced=properties`],
    [{ node: K.rover, tab: 'relationships', advanced: 'properties' }, [], `/explorer/node/${K.rover}?advanced=properties`],
    [{ node: K.rover, from: K.dog }, route, `/explorer/node/${K.rover}?from=${K.dog}&${enc}`],
    [{ node: K.rover, tab: 'relationships' }, [], `/explorer/node/${K.rover}/relationships`],
  ];
  const wrong = cases.filter(([t, r, want]) => T.addressOf(t, r) !== want).map(([t, r, want]) => `addressOf(${show(t)}) is ${show(T.addressOf(t, r))}, want ${show(want)}`);
  assert(wrong.length === 0, `AL4: ${wrong.join('; ')} (${ADR} Decision 1: "the query is from, then advanced, then route"; "Advanced always writes the node's own path")`);
});

// ── AL5-AL8: explorerAdvanced ───────────────────────────────────────────────────────────────────────────────

const ADV = ['authorWords', 'tagEntry', 'valueText', 'timestampOf', 'readableDate', 'rawRows', 'shortAddress'];

test('AL5: authorWords gives X201\'s value for each author on record: assistant, owner, another and none', () => {
  const M = lib('AL5', 'explorerAdvanced', ADV);
  const { WORDS } = lib('AL5', 'explorerWords', ['WORDS']);
  const x201 = words('X201');
  const cases = [
    [{ as: 'assistant', pubkey: 'a7173e2c'.repeat(8) }, x201[0]],
    [{ as: 'owner', pubkey: 'e5272de9'.repeat(8) }, x201[1]],
    [{ as: 'another', pubkey: '82b75e47'.repeat(8) }, x201[2]],
    [{ as: 'none', pubkey: null }, x201[3]],
    [null, x201[3]],
  ];
  const wrong = cases.filter(([a, want]) => M.authorWords(a, WORDS) !== want).map(([a, want]) => `authorWords(${show(a)}) is ${show(M.authorWords(a, WORDS))}, want ${show(want)}`);
  assert(wrong.length === 0, `AL5: ${wrong.join('; ')} (${ADR} Decisions 2 and 4)`);
});

test('AL6: tagEntry gives the link\'s words (the worked-out name, or W7 with the owner\'s name or X84), the value as drawn (80 characters, then "…" when longer; none for a json tag node or no value) and L25 as its accessible name', () => {
  const M = lib('AL6', 'explorerAdvanced', ADV);
  const { WORDS } = lib('AL6', 'explorerWords', ['WORDS']);
  const x84 = words('X84')[0];
  const long = 'x'.repeat(80) + 'TAIL';
  const wrong = [];
  const d = M.tagEntry({ tapestryKey: K.tag, type: 'd', preview: 'written-content-schema', length: 22, workedOutName: 'd tag node of JSON schema for the concept of written content' }, 'JSON schema for the concept of written content', WORDS);
  if (!(d && d.words === 'd tag node of JSON schema for the concept of written content' && d.value === 'written-content-schema' && d.label === 'd tag node of JSON schema for the concept of written content · written-content-schema')) wrong.push(`a d tag gives ${show(d)}; want L25's own example`);
  const lg = M.tagEntry({ tapestryKey: K.tag, type: 'description', preview: 'x'.repeat(80), length: long.length, workedOutName: 'description tag node of Rover' }, 'Rover', WORDS);
  if (!(lg && lg.value === `${'x'.repeat(80)}…` && lg.label === `description tag node of Rover · ${'x'.repeat(80)}…`)) wrong.push(`a value longer than 80 characters draws its first 80 then "…"; got ${show(lg)}`);
  const exact = M.tagEntry({ tapestryKey: K.tag, type: 'z', preview: 'y'.repeat(80), length: 80, workedOutName: 'z tag node of Rover' }, 'Rover', WORDS);
  if (!(exact && exact.value === 'y'.repeat(80))) wrong.push(`a value of exactly 80 characters draws whole, no "…"; got ${show(exact)}`);
  const js = M.tagEntry({ tapestryKey: K.tag, type: 'json', preview: '{"word":', length: 409029, workedOutName: 'json tag node of Rover' }, 'Rover', WORDS);
  if (!(js && js.words === 'json tag node of Rover' && js.value === null && js.label === 'json tag node of Rover')) wrong.push(`a json tag node draws no value and is named by its words alone; got ${show(js)}`);
  const none = M.tagEntry({ tapestryKey: K.tag, type: 'o', preview: null, length: null, workedOutName: 'o tag node of Rover' }, 'Rover', WORDS);
  if (!(none && none.value === null && none.label === 'o tag node of Rover')) wrong.push(`a tag with no value draws none; got ${show(none)}`);
  const unnamed = M.tagEntry({ tapestryKey: K.tag, type: 'name', preview: 'n', length: 1, workedOutName: null }, null, WORDS);
  if (!(unnamed && unnamed.words === `name tag node of ${x84}`)) wrong.push(`with no worked-out name and no owner name, the words are W7 with X84; got ${show(unnamed)}`);
  const unnamedJson = M.tagEntry({ tapestryKey: K.tag, type: 'json', preview: '{}', length: 2, workedOutName: null }, 'Rover', WORDS);
  if (!(unnamedJson && unnamedJson.words === 'json tag node of Rover')) wrong.push(`with no worked-out name, a json tag takes W7's first form with the owner's name; got ${show(unnamedJson)}`);
  assert(wrong.length === 0, `AL6: ${wrong.join('; ')} (${ADR} Decision 4, item 1, "Tag nodes · {n}")`);
});

test('AL7: valueText writes a value as text; timestampOf reads a whole or fractional number named created_at or ending in _at or At as seconds (milliseconds from 100,000,000,000) and readableDate writes it as "19 Nov 2026, 17:41 UTC"', () => {
  const M = lib('AL7', 'explorerAdvanced', ADV);
  const wrong = [];
  const texts = [['written content', 'written content'], [1795110103, '1795110103'], [1797101930.5, '1797101930.5'], [true, 'true'], [false, 'false'], [['ListItem', 'JSONSchema'], '["ListItem","JSONSchema"]'], [[1, 2], '[1,2]'], [null, '']];
  for (const [v, want] of texts) if (M.valueText(v) !== want) wrong.push(`valueText(${show(v)}) is ${show(M.valueText(v))}, want ${show(want)}`);
  const dates = [[1795110103, '19 Nov 2026, 17:41 UTC'], [1797101930, '12 Dec 2026, 18:58 UTC'], [1797101930.9, '12 Dec 2026, 18:58 UTC'], [1767225600, '1 Jan 2026, 00:00 UTC']];
  for (const [s, want] of dates) if (M.readableDate(s) !== want) wrong.push(`readableDate(${s}) is ${show(M.readableDate(s))}, want ${show(want)}`);
  const stamps = [
    ['created_at', 1795110103, { seconds: 1795110103, date: '19 Nov 2026, 17:41 UTC' }],
    ['tapestryJsonUpdatedAt', 1797101930, { seconds: 1797101930, date: '12 Dec 2026, 18:58 UTC' }],
    ['tapestryJsonUpdatedAt', 1797101930.25, { seconds: 1797101930.25, date: '12 Dec 2026, 18:58 UTC' }],
    ['seen_at', 1797101930000, { seconds: 1797101930, date: '12 Dec 2026, 18:58 UTC' }],
    ['created_at', '1795110103', null], ['created_at', null, null], ['kind', 39999, null], ['format', 1795110103, null], ['created_at', Number.NaN, null],
  ];
  for (const [n, v, want] of stamps) if (show(M.timestampOf(n, v)) !== show(want)) wrong.push(`timestampOf(${show(n)}, ${show(v)}) is ${show(M.timestampOf(n, v))}, want ${show(want)}`);
  assert(wrong.length === 0, `AL7: ${wrong.join('; ')} (${ADR} Decision 4: "Its text", "A timestamp")`);
});

test('AL8: rawRows keeps the read\'s order and gives each row its name, its text, its date or null, and its first 300 characters when longer (null otherwise); shortAddress is the origin, /explorer/node/ and the key', () => {
  const M = lib('AL8', 'explorerAdvanced', ADV);
  const big = 'j'.repeat(409029);
  const rows = M.rawRows([
    { name: 'created_at', value: 1795110103, type: 'INTEGER NOT NULL' },
    { name: 'kind', value: 39999, type: 'INTEGER NOT NULL' },
    { name: 'value', value: big, type: 'STRING NOT NULL' },
    { name: 'value300', value: 'k'.repeat(300), type: 'STRING NOT NULL' },
  ]);
  const wrong = [];
  if (!Array.isArray(rows) || rows.length !== 4) wrong.push(`four properties give four rows; got ${show(rows && rows.length)}`);
  else {
    if (show(rows.map((r) => r.name)) !== show(['created_at', 'kind', 'value', 'value300'])) wrong.push(`rows keep the read's order; got ${show(rows.map((r) => r.name))}`);
    if (!(rows[0].text === '1795110103' && rows[0].date === '19 Nov 2026, 17:41 UTC' && rows[0].cut === null)) wrong.push(`created_at gives ${show(rows[0])}`);
    if (!(rows[1].text === '39999' && rows[1].date === null && rows[1].cut === null)) wrong.push(`kind gives ${show(rows[1])}`);
    if (!(rows[2].text === big && rows[2].cut === 'j'.repeat(300) && rows[2].date === null)) wrong.push(`a 409,029-character value keeps its whole text and cuts at 300; got text ${rows[2].text && rows[2].text.length}, cut ${rows[2].cut && rows[2].cut.length}`);
    if (rows[3].cut !== null) wrong.push(`a value of exactly 300 characters is not cut; got cut ${show(rows[3].cut && rows[3].cut.length)}`);
  }
  const addr = [[`https://home.tapestry.example`, `https://home.tapestry.example/explorer/node/${K.rover}`], [`https://home.tapestry.example/`, `https://home.tapestry.example/explorer/node/${K.rover}`]];
  for (const [o, want] of addr) if (M.shortAddress(o, K.rover) !== want) wrong.push(`shortAddress(${show(o)}) is ${show(M.shortAddress(o, K.rover))}, want ${show(want)}`);
  if (M.shortAddress('https://home.tapestry.example', 'local#700000') !== 'https://home.tapestry.example/explorer/node/local%23700000') wrong.push('a weft node\'s # is written %23 in its short address');
  assert(wrong.length === 0, `AL8: ${wrong.join('; ')} (${ADR} Decision 4: "A long value"; item 1, "Address of this node")`);
});

// ── AL9: the alias ──────────────────────────────────────────────────────────────────────────────────────────

test('AL9: ui/vite.config.js aliases @tapestry/explorerAdvanced to src/lib/explorerAdvanced.js and lists it in build.commonjsOptions.include', () => {
  const vite = fs.readFileSync(VITE, 'utf8');
  assert(/'@tapestry\/explorerAdvanced':/.test(vite), `AL9: no alias '@tapestry/explorerAdvanced' in ui/vite.config.js (${ADR} Decision 7)`);
  const include = (vite.match(/include:\s*\[([^\]]*)\]/) || [])[1] || '';
  assert(include.includes('explorerAdvanced'), `AL9: build.commonjsOptions.include lists no src/lib/explorerAdvanced (${ADR} Decision 7)`);
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-nodes #4: Advanced lib tests${NL}`);
  for (const t of tests) {
    try {
      await t.fn();
      pass += 1;
      console.log(`  PASS  ${t.name}`);
    } catch (err) {
      fail += 1;
      failures.push({ name: t.name, message: err.message });
      console.log(`  FAIL  ${t.name}${NL}        ${err.message}`);
    }
  }
  console.log(`${NL}  ${pass} passed, ${fail} failed${NL}`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
