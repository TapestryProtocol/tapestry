'use strict';
/**
 * tapestry-explorer-search-tapestries #6: pure modules for one concept's three pictures.
 *
 * Story: engineering-team/stories/tapestry-explorer-search-tapestries/6-one-concepts-three-pictures.md
 * ADR:   engineering-team/decisions/tapestry-explorer-search-tapestries/0002-one-concepts-three-pictures.md
 * Plan:  engineering-team/stories/tapestry-explorer-search-tapestries/6-one-concepts-three-pictures.test-plan.md
 *
 * Stack-free. Tests WORDS.X179, explorerAddress.js concept picture helpers, and explorerPicture.js layoutMainPicture,
 * buildPropertyTree, and buildSetTree.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const WORDS_JS = path.join(ROOT, 'src/lib/explorerWords.js');
const ADDR_JS = path.join(ROOT, 'src/lib/explorerAddress.js');
const PIC_JS = path.join(ROOT, 'src/lib/explorerPicture.js');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const key = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function wordsFromFile(id) {
  const md = fs.readFileSync(WORDS_MD, 'utf8');
  const row = md.split('\n').find((l) => new RegExp(`^\\|\\s*${id}\\s*\\|`).test(l));
  assert(row, `words file holds row ${id}`);
  const cells = row.split('|').slice(1, -1).map((c) => c.trim());
  const quoted = (cells[2].match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
  return quoted;
}

test('CP-L1: WORDS.X179 matches words file; explorerAddress exports 8-entry TABS, CONCEPT_PICTURES, conceptPicturePath, pictureViewOf, and pageOf picture support', () => {
  delete require.cache[require.resolve(WORDS_JS)];
  delete require.cache[require.resolve(ADDR_JS)];
  const { WORDS } = require(WORDS_JS);
  const A = require(ADDR_JS);
  const wantX179 = wordsFromFile('X179');
  assert(JSON.stringify(WORDS.X179) === JSON.stringify(wantX179), `WORDS.X179=${show(WORDS.X179)}, want ${show(wantX179)}`);
  assert(JSON.stringify(A.TABS) === JSON.stringify(['overview', 'elements', 'sets', 'properties', 'core', 'relationships', 'pictures', 'graphical', 'health-audit']), `TABS=${show(A.TABS)}`);
  assert(JSON.stringify(A.CONCEPT_PICTURES) === JSON.stringify(['main', 'property-tree', 'set-tree']), `CONCEPT_PICTURES=${show(A.CONCEPT_PICTURES)}`);
  assert(A.tabOf('pictures') === 'pictures', 'tabOf("pictures") returns "pictures"');

  const k = key(10);
  assert(A.conceptPicturePath(k, 'main') === `/explorer/concept/${k}/pictures`, 'main path omits picture param');
  assert(A.conceptPicturePath(k, 'set-tree') === `/explorer/concept/${k}/pictures?picture=set-tree`, 'set-tree path carries ?picture=set-tree');
  assert(A.conceptPicturePath(k, 'property-tree', `?route=concepts.${k}&picture=set-tree`) === `/explorer/concept/${k}/pictures?route=concepts.${k}&picture=property-tree`, 'conceptPicturePath preserves route');
  assert(A.conceptPicturePath(k, 'main', `?route=concepts.${k}&picture=set-tree`) === `/explorer/concept/${k}/pictures?route=concepts.${k}`, 'main drops picture param while keeping route');

  assert(A.pictureViewOf('') === 'main' && A.pictureViewOf('?picture=nope') === 'main', 'default/unknown view is main');
  assert(A.pictureViewOf('?picture=property-tree') === 'property-tree', 'parses property-tree');
  assert(A.pictureViewOf('?picture=set-tree') === 'set-tree', 'parses set-tree');

  const pg = A.pageOf(`/explorer/concept/${k}/pictures`, '?picture=set-tree&route=concepts');
  assert(pg.kind === 'concept' && pg.tab === 'pictures' && pg.picture === 'set-tree' && pg.route.length === 1, `pageOf parsed ${show(pg)}`);
});

test('CP-L2: layoutMainPicture draws JSON Schema at left, header middle, superset below on 816x240 host with RT6 and RT5 lines and name-sorted cards', () => {
  delete require.cache[require.resolve(WORDS_JS)];
  delete require.cache[require.resolve(PIC_JS)];
  const { WORDS, fill } = require(WORDS_JS);
  const P = require(PIC_JS);
  assert(typeof P.layoutMainPicture === 'function', 'explorerPicture exports layoutMainPicture');

  const coreNodes = [
    { role: 'conceptHeader', tapestryKey: key(1), name: 'dog' },
    { role: 'superset', tapestryKey: key(2), name: 'superset for the concept of dogs' },
    { role: 'jsonSchema', tapestryKey: key(3), name: 'JSON schema for the concept of dogs' },
  ];
  const l = P.layoutMainPicture({ coreNodes, conceptName: 'dog', selectedKey: key(1), WORDS, fill });
  assert(l.width === 816 && l.height === 240, `Main host is 816x240; got ${l.width}x${l.height}`);
  const byKey = Object.fromEntries(l.cards.map((c) => [c.key, c]));
  assert(byKey[key(3)].x === 0 && byKey[key(3)].y === 0 && byKey[key(3)].roleCaption === WORDS.X183[5], `JSON Schema at (0,0) with X183[5]; got ${show(byKey[key(3)])}`);
  assert(byKey[key(1)].x === 504 && byKey[key(1)].y === 0 && byKey[key(1)].roleCaption === WORDS.X183[0] && byKey[key(1)].selected === true, `Header at (504,0) selected; got ${show(byKey[key(1)])}`);
  assert(byKey[key(2)].x === 504 && byKey[key(2)].y === 168 && byKey[key(2)].roleCaption === WORDS.X183[1], `Superset at (504,168); got ${show(byKey[key(2)])}`);
  assert(l.lines.length === 2 && l.targets.length === 2 && l.labels.length === 2, `2 lines/targets/labels; got ${l.lines.length}`);
  assert(l.labels.map((x) => x.text).includes('IS_THE_JSON_SCHEMA_FOR') && l.labels.map((x) => x.text).includes('IS_THE_CONCEPT_FOR'), 'both relationship labels shown');
  assert(l.targets.some((t) => t.accessibleName === 'JSON schema for the concept of dogs is the JSON Schema of the concept dog.'), `RT6 accessibleName; got ${show(l.targets.map((t) => t.accessibleName))}`);
  assert(l.targets.some((t) => t.accessibleName === 'superset for the concept of dogs is the superset of the concept dog.'), `RT5 accessibleName; got ${show(l.targets.map((t) => t.accessibleName))}`);
  const names = l.cards.map((c) => c.name);
  assert(JSON.stringify(names) === JSON.stringify(['dog', 'JSON schema for the concept of dogs', 'superset for the concept of dogs']), `cards sorted A-Z; got ${show(names)}`);
});

test('CP-L3: layoutMainPicture handles missing JSON Schema (header at left) and missing superset (72 px height)', () => {
  delete require.cache[require.resolve(WORDS_JS)];
  delete require.cache[require.resolve(PIC_JS)];
  const { WORDS, fill } = require(WORDS_JS);
  const P = require(PIC_JS);

  const noSchema = P.layoutMainPicture({
    coreNodes: [
      { role: 'conceptHeader', tapestryKey: key(1), name: 'alpha' },
      { role: 'superset', tapestryKey: key(2), name: 'superset for alpha' },
    ],
    conceptName: 'alpha',
    WORDS,
    fill,
  });
  const header = noSchema.cards.find((c) => c.key === key(1));
  const sup = noSchema.cards.find((c) => c.key === key(2));
  assert(header.x === 0 && header.y === 0 && sup.x === 0 && sup.y === 168 && noSchema.height === 240, `noSchema header at (0,0), superset at (0,168); got ${show([header, sup])}`);
  assert(noSchema.lines.length === 1 && noSchema.lines[0].type === 'IS_THE_CONCEPT_FOR', `only IS_THE_CONCEPT_FOR line; got ${show(noSchema.lines)}`);

  const noSup = P.layoutMainPicture({
    coreNodes: [
      { role: 'conceptHeader', tapestryKey: key(1), name: 'alpha' },
      { role: 'jsonSchema', tapestryKey: key(3), name: 'JSON schema for alpha' },
    ],
    conceptName: 'alpha',
    WORDS,
    fill,
  });
  assert(noSup.height === 72 && noSup.lines.length === 1, `noSup height 72px and 1 line; got height=${noSup.height}, lines=${noSup.lines.length}`);
});

test('CP-L4: buildPropertyTree builds 8-node grok-bot tree with Tree geometry, upward trunk arrowheads, RT12 child targets, and X120 emptyKind for single primary', () => {
  delete require.cache[require.resolve(WORDS_JS)];
  delete require.cache[require.resolve(PIC_JS)];
  const { WORDS, fill } = require(WORDS_JS);
  const P = require(PIC_JS);
  assert(typeof P.buildPropertyTree === 'function', 'explorerPicture exports buildPropertyTree');

  const dogOnly = P.buildPropertyTree({
    properties: [{ tapestryKey: key(10), name: 'primary property for dog', primary: true, parents: [{ tapestryKey: key(99), name: 'JSON schema for dog' }] }],
    WORDS,
    fill,
  });
  assert(dogOnly.emptyKind === 'single-primary' && dogOnly.layout === null, `single-primary returns emptyKind; got ${show(dogOnly)}`);

  const jsKey = key(100);
  const ppKey = key(101);
  const grokProps = [
    { tapestryKey: ppKey, name: 'primary property for grok bot', primary: true, parents: [{ tapestryKey: jsKey, name: 'JSON schema for grok bot' }] },
    { tapestryKey: key(102), name: 'alpha', primary: false, parents: [{ tapestryKey: ppKey, name: 'primary property for grok bot' }] },
    { tapestryKey: key(103), name: 'beta', primary: false, parents: [{ tapestryKey: ppKey, name: 'primary property for grok bot' }] },
    { tapestryKey: key(104), name: 'gamma', primary: false, parents: [{ tapestryKey: key(102), name: 'alpha' }] },
    { tapestryKey: key(105), name: 'delta', primary: false, parents: [{ tapestryKey: key(102), name: 'alpha' }] },
    { tapestryKey: key(106), name: 'epsilon', primary: false, parents: [{ tapestryKey: key(103), name: 'beta' }] },
    { tapestryKey: key(107), name: 'zeta', primary: false, parents: [{ tapestryKey: key(103), name: 'beta' }] },
  ];
  const res = P.buildPropertyTree({ properties: grokProps, selectedKey: key(102), WORDS, fill });
  assert(res.emptyKind === null && res.layout, 'grok-bot builds tree layout');
  const l = res.layout;
  assert(l.cards.length === 8, `8 cards (JSON schema + 7 properties); got ${l.cards.length}`);
  assert(l.targets.length === 7, `7 selectable IS_A_PROPERTY_OF child segments; got ${l.targets.length}`);
  const byKey = Object.fromEntries(l.cards.map((c) => [c.key, c]));
  assert(byKey[jsKey].x === 0 && byKey[jsKey].y === 0 && byKey[jsKey].roleCaption === WORDS.X183[2], `JSON Schema root at (0,0) with X183[2]`);
  assert(byKey[ppKey].x === 204 && byKey[ppKey].y === 120 && byKey[ppKey].roleCaption === WORDS.X183[3], `primary property indented 204,120`);
  assert(byKey[key(102)].selected === true, 'selected card marked');
  // Trunk lines are aria-hidden, and target accessibleNames follow RT12
  const trunks = l.lines.filter((line) => line.segments.every((s) => s.ariaHidden === true));
  assert(trunks.length === 4, `4 parent trunks (js, pp, alpha, beta); got ${trunks.length}`);
  assert(l.targets.some((t) => t.accessibleName === 'alpha sits under primary property for grok bot in the property tree.'), `RT12 target; got ${show(l.targets.map((t) => t.accessibleName))}`);
  // Cards sorted in name order
  const sortedNames = [...l.cards].map((c) => c.name);
  const expectedOrder = [...sortedNames].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  assert(JSON.stringify(sortedNames) === JSON.stringify(expectedOrder), `cards sorted A-Z; got ${show(sortedNames)}`);
});

test('CP-L5: buildSetTree renders multi-parent set once under first parent with RT3 lines from both parents and handles cycles', () => {
  delete require.cache[require.resolve(WORDS_JS)];
  delete require.cache[require.resolve(PIC_JS)];
  const { WORDS, fill } = require(WORDS_JS);
  const P = require(PIC_JS);
  assert(typeof P.buildSetTree === 'function', 'explorerPicture exports buildSetTree');

  const sup = key(200);
  const sA = key(201);
  const sB = key(202);
  const shared = key(203);
  const sets = [
    { tapestryKey: sup, name: 'superset for custom nips', superset: true, inside: [] },
    { tapestryKey: sA, name: 'alpha sets', superset: false, inside: [{ tapestryKey: sup, name: 'superset for custom nips' }] },
    { tapestryKey: sB, name: 'beta sets', superset: false, inside: [{ tapestryKey: sup, name: 'superset for custom nips' }] },
    { tapestryKey: shared, name: 'shared subset', superset: false, inside: [{ tapestryKey: sA, name: 'alpha sets' }, { tapestryKey: sB, name: 'beta sets' }] },
  ];
  const res = P.buildSetTree({ sets, WORDS, fill });
  assert(res.emptyKind === null && res.layout, 'buildSetTree builds layout');
  const l = res.layout;
  assert(l.cards.length === 4, `each set renders once (4 cards); got ${l.cards.length}`);
  assert(l.targets.length === 4, `4 IS_A_SUPERSET_OF lines (2 from sup, 2 into shared); got ${l.targets.length}`);
  assert(l.targets.some((t) => t.accessibleName === 'shared subset sits inside alpha sets.'), 'RT3 line from first parent');
  assert(l.targets.some((t) => t.accessibleName === 'shared subset sits inside beta sets.'), 'RT3 line from second parent');

  // Cycle safety
  const c1 = key(301);
  const c2 = key(302);
  const cyc = P.buildSetTree({
    sets: [
      { tapestryKey: c1, name: 'one', superset: true, inside: [{ tapestryKey: c2, name: 'two' }] },
      { tapestryKey: c2, name: 'two', superset: false, inside: [{ tapestryKey: c1, name: 'one' }] },
    ],
    WORDS,
    fill,
  });
  assert(cyc.layout && cyc.layout.cards.length === 2, 'cycle terminates cleanly with 2 cards');
});

async function run() {
  let passed = 0, failed = 0;
  const failures = [];
  for (const { name, fn } of tests) {
    try {
      await fn();
      console.log(`  PASS  ${name}`);
      passed++;
    } catch (err) {
      console.log(`  FAIL  ${name}\n        ${err.message}`);
      failures.push({ name, message: err.message });
      failed++;
    }
  }
  console.log(`\ntapestry-explorer-concept-pictures-lib: ${passed} passed, ${failed} failed`);
  return { pass: passed, fail: failed, failures, skipped: 0 };
}

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}

module.exports = { run };
