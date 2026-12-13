'use strict';
/**
 * tapestry-explorer-connections #7: pure relationship helper module (explorerRelationship.js), relationship
 * address & route steps (explorerAddress.js), trail rules & rule (f) (explorerTrail.js), K19/RS9/RL3 word record
 * support (explorerWord.js), and design-words parity (explorerWords.js).
 *
 *   Story: engineering-team/stories/tapestry-explorer-connections/7-a-relationships-page.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-connections/0003-a-relationships-page.md (Decisions 2-5)
 *   Plan:  engineering-team/stories/tapestry-explorer-connections/7-a-relationships-page.test-plan.md (RL1-RL12)
 *
 * Stack-free. All strings come verbatim from product-team/guides/tapestry-explorer-design-words.md.
 *
 * EXPECTED NOW (pre-implementation): RL1 to RL12 FAIL because src/lib/explorerRelationship.js does not exist yet
 * and explorerAddress.js, explorerTrail.js, explorerWord.js, explorerWords.js lack relationship page support.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LIB_DIR = path.join(ROOT, 'src/lib');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-connections/0003';
const NL = String.fromCharCode(10);

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);

function same(a, b) {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => same(v, b[i]));
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a).filter((k) => a[k] !== undefined).sort();
    const kb = Object.keys(b).filter((k) => b[k] !== undefined).sort();
    return same(ka, kb) && ka.every((k) => same(a[k], b[k]));
  }
  return false;
}

function lib(id, name, wanted = []) {
  const file = path.join(LIB_DIR, `${name}.js`);
  assert(fs.existsSync(file), `${id}: src/lib/${name}.js does not exist yet (${ADR})`);
  delete require.cache[require.resolve(file)];
  const M = require(file);
  for (const w of wanted) {
    const fn = w.endsWith('()');
    const k = fn ? w.slice(0, -2) : w;
    assert(fn ? typeof M[k] === 'function' : M[k] !== undefined, `${id}: src/lib/${name}.js must export ${w}`);
  }
  return M;
}

let wordsCache = null;
function wordsFile() {
  if (wordsCache) return wordsCache;
  const rows = new Map();
  let header = null;
  fs.readFileSync(WORDS_MD, 'utf8').split(NL).forEach((line, i) => {
    if (!line.startsWith('|')) { header = null; return; }
    const cells = line.split('|').slice(1, -1).map((s) => s.trim());
    if (cells[0] === 'Id') { header = cells; return; }
    if (!header || /^-+$/.test(cells[0])) return;
    rows.set(cells[0], { line: i + 1, cells: Object.fromEntries(header.map((h, k) => [h, cells[k]])) });
  });
  wordsCache = rows;
  return rows;
}
function words(id, column = 'Exact text') {
  const r = wordsFile().get(id);
  assert(r && column in r.cells, `words file row ${id} lacks "${column}"`);
  return (String(r.cells[column]).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
}
function codeOnly(src) {
  return src.replace(
    /\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:[^'\\\n]|\\[\s\S])*'|"(?:[^"\\\n]|\\[\s\S])*"|`(?:[^`\\]|\\[\s\S])*`/g,
    (m) => (m[0] === '/' ? ' ' : m[0] + m[0]),
  );
}

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const K = { dog: uuid(1), sup: uuid(2), set: uuid(3), prop: uuid(4), schema: uuid(5), rover: uuid(6), header: uuid(7), other: uuid(8) };

test('RL1: src/lib/explorerRelationship.js is plain CJS with zero require and zero import', () => {
  const file = path.join(LIB_DIR, 'explorerRelationship.js');
  assert(fs.existsSync(file), `RL1: src/lib/explorerRelationship.js does not exist yet (${ADR} Decision 3)`);
  const code = codeOnly(fs.readFileSync(file, 'utf8'));
  assert(/\bmodule\.exports\b/.test(code) && !/\brequire\s*\(/.test(code) && !/^\s*(export|import)\b/m.test(code),
    'RL1: plain CJS with zero require/import');
});

test('RL2: explorerWords.js holds K19, K20, RS9, RL3, RT1-RT12, X159-X161 verbatim and FILLS thisRelationship/relationshipRecord', () => {
  const { WORDS, FILLS } = lib('RL2', 'explorerWords', ['WORDS', 'FILLS']);
  assert(same(WORDS.K19, { kind: words('K19', 'Kind line')[0], sentence: words('K19', 'Sentence under the title')[0] }),
    `RL2: K19 mismatch; got ${show(WORDS.K19)}`);
  assert(same(WORDS.K20, { kind: words('K20', 'Kind line')[0] }), `RL2: K20 mismatch; got ${show(WORDS.K20)}`);
  assert(WORDS.RS9 === words('RS9', 'Sentence')[0] && WORDS.RL3 === words('RL3', 'Line')[0], 'RL2: RS9 and RL3 mismatch');
  for (let i = 1; i <= 12; i++) {
    const id = `RT${i}`;
    assert(WORDS[id] === words(id, 'Sentence')[0], `RL2: ${id} mismatch`);
  }
  assert(same(WORDS.X159, words('X159')) && WORDS.X160 === words('X160')[0] && WORDS.X161 === words('X161')[0],
    'RL2: X159-X161 mismatch');
  assert(FILLS.thisRelationship === 'this relationship' && FILLS.relationshipRecord === 'the word that records this relationship',
    `RL2: FILLS mismatch; got ${show([FILLS.thisRelationship, FILLS.relationshipRecord])}`);
});

test('RL3: sentenceFor builds RT1 to RT12 and returns null for HAS_TAG, FOLLOWS, AUTHORS, CORRESPONDS_TO, REFERENCES, SOURCED_FROM, custom, or ordinary-set ENUMERATES', () => {
  const { sentenceFor } = lib('RL3', 'explorerRelationship', ['sentenceFor()']);
  const { WORDS, parts } = lib('RL3', 'explorerWords', ['WORDS', 'parts()']);
  const text = (res) => res ? parts(WORDS[res.id], res.fills).map((p) => p.text).join('') : null;

  assert(text(sentenceFor({ type: 'ENUMERATES', from: { name: 'sup', concept: { name: 'dog breed' } }, to: { name: 'breed', labels: ['Property'] } }))
    === 'breed is set to take its values from the concept dog breed.', 'RL3: RT1');
  assert(text(sentenceFor({ type: 'ENUMERATES', from: { name: 'sup', concept: { name: 'dog breed' } }, to: { name: 'schema', concept: { name: 'dog' } } }))
    === 'An ENUMERATES relationship runs from the superset of the concept dog breed to the JSON Schema of the concept dog.', 'RL3: RT2');
  assert(sentenceFor({ type: 'ENUMERATES', from: { name: 'ordinary set', concept: null }, to: { name: 'breed', labels: ['Property'] } }) === null,
    'RL3: ordinary set ENUMERATES gives null');

  assert(text(sentenceFor({ type: 'IS_A_SUPERSET_OF', from: { name: 'animals' }, to: { name: 'dogs' } })) === 'dogs sits inside animals.', 'RL3: RT3');
  assert(text(sentenceFor({ type: 'HAS_ELEMENT', from: { name: 'superset for the concept of dogs' }, to: { name: 'Rover' } }))
    === 'Rover is directly in superset for the concept of dogs.', 'RL3: RT4');

  const hdr = { name: 'dog', labels: ['ConceptHeader', 'ListHeader'] };
  assert(text(sentenceFor({ type: 'IS_THE_CONCEPT_FOR', from: hdr, to: { name: 'dog superset' } })) === 'dog superset is the superset of the concept dog.', 'RL3: RT5');
  assert(text(sentenceFor({ type: 'IS_THE_JSON_SCHEMA_FOR', from: { name: 'schema' }, to: hdr })) === 'schema is the JSON Schema of the concept dog.', 'RL3: RT6');
  assert(text(sentenceFor({ type: 'IS_THE_PRIMARY_PROPERTY_FOR', from: { name: 'pp' }, to: hdr })) === 'pp is the primary property of the concept dog.', 'RL3: RT7');
  assert(text(sentenceFor({ type: 'IS_THE_PROPERTIES_SET_FOR', from: { name: 'props' }, to: hdr })) === 'props is the set of properties of the concept dog.', 'RL3: RT8');
  assert(text(sentenceFor({ type: 'IS_THE_PROPERTY_TREE_GRAPH_FOR', from: { name: 'pt' }, to: hdr })) === 'pt is the property tree graph of the concept dog.', 'RL3: RT9');
  assert(text(sentenceFor({ type: 'IS_THE_CONCEPT_GRAPH_FOR', from: { name: 'cg' }, to: hdr })) === 'cg is the concept graph of the concept dog.', 'RL3: RT10');
  assert(text(sentenceFor({ type: 'IS_THE_CORE_GRAPH_FOR', from: { name: 'cn' }, to: hdr })) === 'cn is the core nodes graph of the concept dog.', 'RL3: RT11');
  assert(text(sentenceFor({ type: 'IS_A_PROPERTY_OF', from: { name: 'breed' }, to: { name: 'dog' } })) === 'breed sits under dog in the property tree.', 'RL3: RT12');

  for (const ty of ['HAS_TAG', 'FOLLOWS', 'AUTHORS', 'CORRESPONDS_TO', 'REFERENCES', 'SOURCED_FROM', 'CITES']) {
    assert(sentenceFor({ type: ty, from: { name: 'a' }, to: { name: 'b' } }) === null, `RL3: ${ty} gives null`);
  }
});

test('RL4: relationshipOutcome, recordOutcome, endLabel, and ownPropertyRows cover error codes and value types', () => {
  const M = lib('RL4', 'explorerRelationship', ['relationshipOutcome()', 'recordOutcome()', 'endLabel()', 'ownPropertyRows()']);
  assert(M.relationshipOutcome(401, {}) === 'refused' && M.relationshipOutcome(403, {}) === 'refused', 'RL4: 401/403 refused');
  assert(M.relationshipOutcome(404, { code: 'unknown-relationship' }) === 'not-found'
    && M.relationshipOutcome(404, { code: 'unknown-node' }) === 'not-found'
    && M.relationshipOutcome(400, { code: 'invalid-input', input: 'type' }) === 'not-found', 'RL4: 404/400 not-found');
  assert(M.relationshipOutcome(500, {}) === 'failed' && M.relationshipOutcome(200, { data: {} }) === 'failed', 'RL4: failed');
  assert(M.relationshipOutcome(200, { data: { type: 'HAS_ELEMENT', from: { tapestryKey: K.sup }, to: { tapestryKey: K.rover }, properties: {} } }) === 'in', 'RL4: in');
  assert(M.recordOutcome(401, {}) === 'refused' && M.recordOutcome(500, {}) === 'failed'
    && M.recordOutcome(200, { data: { record: null } }) === 'in', 'RL4: recordOutcome');
  assert(same(M.endLabel({ name: null, workedOutName: 'person 12345678…' }), { text: 'person 12345678…', workedOut: true }), 'RL4: endLabel workedOut');
  assert(same(M.ownPropertyRows({ z: 1, a: '', list: ['x', 2], obj: { k: 1 } }), [
    { key: 'a', value: null },
    { key: 'list', value: { items: [{ text: 'x' }, { text: '2' }] } },
    { key: 'obj', value: { json: '{"k":1}' } },
    { key: 'z', value: { text: '1' } },
  ]), 'RL4: ownPropertyRows');
  assert(same(M.ownPropertyRows({}), []), 'RL4: empty ownPropertyRows');
});

test('RL5 & RL6: explorerAddress relationshipPath, route r- step (unencoded under URLSearchParams), and pageOf', () => {
  const A = lib('RL5', 'explorerAddress', ['RELATIONSHIP_PATH', 'relationshipPath()', 'readRoute()', 'writeRoute()', 'pageOf()']);
  assert(A.RELATIONSHIP_PATH === '/explorer/relationship', 'RL5: RELATIONSHIP_PATH');
  assert(A.relationshipPath('HAS_ELEMENT', K.sup, K.rover) === `/explorer/relationship/HAS_ELEMENT/${K.sup}/${K.rover}`, 'RL5: relationshipPath');
  const step = { relationship: { type: 'HAS_ELEMENT', from: K.sup, to: K.rover } };
  const route = [step, { table: 'relationships' }];
  const encoded = A.writeRoute(route);
  assert(encoded === `r-HAS_ELEMENT-${K.sup}-${K.rover}.relationships`, `RL5: writeRoute ${encoded}`);
  assert(new URLSearchParams({ route: encoded }).toString() === `route=${encoded}`, 'RL5: never percent-encoded');
  assert(same(A.readRoute(encoded), route), 'RL5: readRoute round-trips');
  assert(A.readRoute(`r-BAD-${K.sup}`) === null, 'RL5: malformed r- step gives null');

  const p = A.pageOf(`/explorer/relationship/IS_A_SUPERSET_OF/${K.sup}/${K.set}`, `?route=${encoded}`);
  assert(same({ kind: p.kind, type: p.type, from: p.from, to: p.to, route: p.route },
    { kind: 'relationship', type: 'IS_A_SUPERSET_OF', from: K.sup, to: K.set, route }), 'RL6: pageOf relationship');
  assert(A.pageOf(`/explorer/relationship/HAS_ELEMENT/${K.sup}`, '').kind === null, 'RL6: short relationship path gives kind null');
});

test('RL7-RL9: explorerTrail addressOf, linkTo, stepLinks (including node relationships), dropGone, stepLabel, ruleF', () => {
  const A = lib('RL7', 'explorerAddress', ['pageOf()']);
  const T = lib('RL7', 'explorerTrail', ['addressOf()', 'linkTo()', 'stepLinks()', 'dropGone()', 'stepLabel()', 'ruleF()']);
  const W = lib('RL7', 'explorerWords', ['WORDS']).WORDS;
  const relTarget = { relationship: { type: 'HAS_ELEMENT', from: K.sup, to: K.rover } };
  const trail = [{ table: 'concepts' }, { concept: K.dog }, { table: 'elements' }, { node: K.rover }];
  const href = T.linkTo(trail, relTarget, { table: 'relationships' });
  assert(href === `/explorer/relationship/HAS_ELEMENT/${K.sup}/${K.rover}?route=concepts.c-${K.dog}.elements.${K.rover}.relationships`,
    `RL7: linkTo relationship; got ${href}`);

  const fullTrail = [...trail, { table: 'relationships' }, relTarget];
  const links = T.stepLinks(fullTrail);
  assert(links[5] === `/explorer/node/${K.rover}/relationships?from=${K.dog}&route=concepts.c-${K.dog}.elements`,
    `RL8: stepLinks back to word Relationships tab preserving ?from and route; got ${links[5]}`);
  assert(links[6] === null, 'RL8: current relationship step link is null');
  assert(T.stepLabel(relTarget, new Map(), W) === 'HAS_ELEMENT', 'RL7: stepLabel shows type');
  assert(same(T.dropGone([relTarget], new Set([K.rover])), [{ cut: true }]), 'RL7: dropGone cuts relationship with gone end');

  const relPage = A.pageOf(`/explorer/relationship/HAS_ELEMENT/${K.sup}/${K.rover}`, '');
  assert(T.ruleF(relPage, undefined) === null, 'RL9: ruleF waits while from.place undefined');
  assert(same(T.ruleF(relPage, { as: 'superset', concept: { tapestryKey: K.dog, name: 'dog' } }),
    [{ table: 'concepts' }, { concept: K.dog }, { table: 'sets' }, { node: K.sup }, { table: 'relationships' }]), 'RL9: ruleF superset');
  assert(same(T.ruleF(relPage, null), [{ table: 'nodes' }, { node: K.sup }, { table: 'relationships' }]), 'RL9: ruleF outside node');
});

test('RL10-RL12: explorerWord handles relationshipRecord K19 and cause no-document -> TL3, RS9, RL3', () => {
  const M = lib('RL10', 'explorerWord', ['kindLine()', 'reasonsOf()', 'lineOf()', 'tierOf()', 'markOf()']);
  const { WORDS } = lib('RL10', 'explorerWords', ['WORDS']);
  assert(same(M.kindLine([{ tapestryKey: K.other, name: 'relationship' }, { tapestryKey: K.dog, name: 'word' }], { relationshipRecord: true }),
    { id: 'K19', fills: {} }), 'RL10: kindLine K19 for relationshipRecord');
  assert(M.kindLine([{ tapestryKey: K.dog, name: 'dog' }], { relationshipRecord: false }).id === 'K5', 'RL10: non-record keeps K5');

  const chk = { schema: { tapestryKey: K.schema, name: 'schema' }, concept: { tapestryKey: K.other, name: 'relationship', key: 'relationship' }, outcome: 'unchecked', cause: 'no-document', problem: null, findings: [] };
  const rs = M.reasonsOf(chk, { built: false, builtAt: null, json: 'missing', checks: [chk] }, WORDS);
  assert(same(rs, [{ id: 'RS9', form: 0, fills: {}, mono: [], details: null }]), `RL11: RS9; got ${show(rs)}`);
  assert(M.lineOf(rs[0]) === 'RL3', 'RL11: RL3 under RS9');
  assert(M.markOf(chk) === 'unchecked', 'RL12: markOf unchecked');
  const tier = M.tierOf([{ tapestryKey: K.schema, concept: K.other }], K.other, { answer: { checks: [chk] }, failed: false });
  assert(tier.id === 'TL3', `RL12: TL3; got ${show(tier)}`);
});

async function run() {
  let pass = 0, fail = 0;
  const failures = [];
  console.log(`${NL}=== tapestry-explorer-relationship-lib (tapestry-explorer-connections #7) ===`);
  for (const t of tests) {
    try { await t.fn(); pass++; console.log(`  PASS  ${t.name}`); }
    catch (err) { fail++; failures.push({ name: t.name, message: err.message }); console.log(`  FAIL  ${t.name}${NL}        ${err.message}`); }
  }
  console.log(`${NL}tapestry-explorer-relationship-lib: ${pass} passed, ${fail} failed`);
  return { pass, fail, skipped: 0, failures };
}
module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
