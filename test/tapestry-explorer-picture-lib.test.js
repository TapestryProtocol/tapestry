'use strict';
/**
 * tapestry-explorer-search-tapestries #3: the pure picture modules under src/lib. The picture address, the new words
 * and fill, and src/lib/explorerPicture.js: card name cutting, name filter matching, legend splitting, own-concept
 * button words and accessible names, visible edge filtering, orthogonal reading-size layout and gutter lane routing,
 * arrowhead SVG paths, "Fit all" plot geometry, and zoom stepping.
 *
 * Story: engineering-team/stories/tapestry-explorer-search-tapestries/3-the-picture-of-a-graph.md
 * ADR:   engineering-team/decisions/tapestry-explorer-search-tapestries/0001-the-picture-of-a-graph.md (Decisions 2 to 5)
 * Plan:  engineering-team/stories/tapestry-explorer-search-tapestries/3-the-picture-of-a-graph.test-plan.md (PL1 to PL6)
 *
 * Stack-free. Every expected string comes from product-team/guides/tapestry-explorer-design-words.md, read and parsed
 * at run time.
 *
 *   PL1  explorerPicture.js is plain CommonJS with no require and no import; explorerAddress.js exports PICTURE_PATH
 *        '/explorer/picture' while keeping CONCEPTS_PATH and NODES_PATH
 *   PL2  explorerWords.js gains RT3, RT4, RT5, L8, L9, L10, L11, L24, X45, X180, X181, X182, X184, X185, X186, X188
 *        and X189 verbatim from the words file, and FILLS.theWholeGraph ('the whole graph')
 *   PL3  cutCardName (70 kept, >70 cut to 69 + U+2026), shownNodeName (X84 when unnamed), matchesPictureFilter,
 *        legendLines, ownConceptText and ownConceptLabel (X184 singular/plural + L24), and lineAccessibleName (RT5
 *        stripped of bold, RT3, RT4, L10)
 *   PL4  visibleEdges: whole-graph vs tapestry scope, pressed X186 types, inter-pair edges drawn only for
 *        selectedConcept on whole graph, dashed join suppressed iff a drawn solid line joins the two pairs
 *   PL5  layoutGraphPicture and arrowHeadPath: 98-concept check figures (1944 x 6624 px, 5 columns), 312 x 72 cards,
 *        96 px internal pair gap, internal IS_THE_CONCEPT_FOR geometry, X184 placement, orthogonal gutter lane routing
 *        with no diagonal segment and no card crossing, solid tips 1 px short of card edges, same-pair HAS_ELEMENT
 *        routed through outer gutters, gutter widening in 16 px / 40 px steps, and 48 px dashed target collision shifts
 *   PL6  layoutFitAll and stepZoom: 98-concept check figures (14 x 7, 1096 x 396 plot, 420 host), lone header single
 *        mark vs paired header + superset marks, three mark looks, 24 px selectedBand, and clamped zoom steps
 *
 * EXPECTED NOW (pre-implementation): PL1 to PL6 FAIL because src/lib/explorerPicture.js does not exist yet,
 * explorerAddress.js exports no PICTURE_PATH, and explorerWords.js holds none of the 17 new picture word ids.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LIB_DIR = path.join(ROOT, 'src/lib');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-search-tapestries/0001';
const PLAN = 'the test plan, "Names this plan fixes"';
const NL = String.fromCharCode(10);
const ELLIPSIS = String.fromCharCode(0x2026);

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

function lib(id, name, why, wanted = []) {
  const file = path.join(LIB_DIR, `${name}.js`);
  assert(fs.existsSync(file), `${id}: src/lib/${name}.js does not exist yet (${why})`);
  delete require.cache[require.resolve(file)];
  const M = require(file);
  for (const w of wanted) {
    const fn = w.endsWith('()');
    const k = fn ? w.slice(0, -2) : w;
    const ok = fn ? typeof M[k] === 'function' : M[k] !== undefined;
    assert(ok, `${id}: src/lib/${name}.js does not export ${w} yet (${why})`);
  }
  return M;
}

const pictureModule = (id, ...wanted) => lib(id, 'explorerPicture', `${ADR} Decisions 2 and 3; ${PLAN}, src/lib/explorerPicture.js`, wanted);
const wordsModule = (id, ...wanted) => lib(id, 'explorerWords', `${ADR} Decision 5; ${PLAN}, src/lib/explorerWords.js`, ['WORDS', 'FILLS', 'fill', ...wanted]);
const addressModule = (id, ...wanted) => lib(id, 'explorerAddress', `${ADR} Decision 4; ${PLAN}, src/lib/explorerAddress.js`, wanted);

let wordsCache = null;
function wordsFile() {
  if (wordsCache) return wordsCache;
  const md = fs.readFileSync(WORDS_MD, 'utf8');
  const rows = new Map();
  let header = null;
  md.split(NL).forEach((line, i) => {
    if (!line.startsWith('|')) { header = null; return; }
    const cells = line.split('|').slice(1, -1).map((s) => s.trim());
    if (cells[0] === 'Id') { header = cells; return; }
    if (!header || /^-+$/.test(cells[0])) return;
    if (cells.length !== header.length) throw new Error(`words file line ${i + 1}: ${cells.length} cells under ${header.length}-column header`);
    rows.set(cells[0], { line: i + 1, cells: Object.fromEntries(header.map((h, k) => [h, cells[k]])) });
  });
  wordsCache = { md, rows };
  return wordsCache;
}
const quoted = (text) => (String(text).match(/"[^"]*"/g) || []).map((q) => q.slice(1, -1));
function words(id, column = 'Exact text') {
  const r = wordsFile().rows.get(id);
  assert(r && column in r.cells, `words file row ${id} lacks column "${column}"`);
  const q = quoted(r.cells[column]);
  assert(q.length > 0, `words file row ${id} holds no quoted string in "${column}"`);
  return q;
}
const fillLocal = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(String(v)), template);

function expectedPictureWords() {
  return {
    RT3: words('RT3', 'Sentence')[0],
    RT4: words('RT4', 'Sentence')[0],
    RT5: words('RT5', 'Sentence')[0],
    L8: words('L8', 'Accessible name')[0],
    L9: words('L9')[0],
    L10: words('L10', 'Accessible name')[0],
    L11: words('L11', 'Accessible name')[0],
    L24: words('L24', 'Accessible name')[0],
    X45: words('X45'),
    X180: words('X180'),
    X181: words('X181')[0],
    X182: words('X182')[0],
    X184: words('X184'),
    X185: words('X185')[0],
    X186: words('X186'),
    X188: words('X188')[0],
    X189: words('X189')[0],
  };
}

function fileWords() {
  return {
    ...expectedPictureWords(),
    X84: words('X84')[0],
    X183: words('X183'),
  };
}

function codeOnly(src) {
  return src.replace(
    /\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:[^'\\\n]|\\[\s\S])*'|"(?:[^"\\\n]|\\[\s\S])*"|`(?:[^`\\]|\\[\s\S])*`/g,
    (m) => (m[0] === '/' ? ' ' : m[0] + m[0]),
  );
}

const mkNode = (key, name) => ({ tapestryKey: key, name, address: null, author: null, own: true });
const mkPair = (key, name, supKey, supName, ownProperties = []) => ({
  concept: mkNode(key, name),
  superset: supKey ? mkNode(supKey, supName) : null,
  ownProperties,
});

test('PL1: src/lib/explorerPicture.js is plain CommonJS with no require and no import; explorerAddress.js exports PICTURE_PATH /explorer/picture while keeping CONCEPTS_PATH and NODES_PATH', () => {
  const file = path.join(LIB_DIR, 'explorerPicture.js');
  assert(fs.existsSync(file), `PL1: src/lib/explorerPicture.js does not exist yet (${ADR} Decision 2)`);
  const code = codeOnly(fs.readFileSync(file, 'utf8'));
  const wrong = [];
  if (!/\bmodule\.exports\b/.test(code)) wrong.push('explorerPicture.js does not use module.exports');
  if (/^\s*export\b/m.test(code)) wrong.push('explorerPicture.js uses an ES export');
  if (/\brequire\s*\(/.test(code)) wrong.push('explorerPicture.js holds a require()');
  if (/^\s*import[\s{*'"]/m.test(code) || /\bimport\s*\(/.test(code)) wrong.push('explorerPicture.js holds an import');

  const A = addressModule('PL1');
  if (A.PICTURE_PATH !== '/explorer/picture') wrong.push(`PICTURE_PATH is ${show(A.PICTURE_PATH)}, want "/explorer/picture"`);
  if (A.CONCEPTS_PATH !== '/explorer/concepts') wrong.push(`CONCEPTS_PATH changed to ${show(A.CONCEPTS_PATH)}`);
  if (A.NODES_PATH !== '/explorer/nodes') wrong.push(`NODES_PATH changed to ${show(A.NODES_PATH)}`);
  assert(wrong.length === 0, `PL1: ${wrong.join('; ')} (${ADR} Decisions 2 and 4)`);
});

test('PL2: explorerWords.js gains the 17 picture word ids verbatim from the words file and FILLS.theWholeGraph', () => {
  const want = expectedPictureWords();
  const wantWholeGraph = words('X189', 'Fill slots')[0];
  const { WORDS, FILLS } = wordsModule('PL2');
  const wrong = [];
  for (const [id, val] of Object.entries(want)) {
    if (!(id in WORDS)) { wrong.push(`WORDS has no ${id}`); continue; }
    if (!same(WORDS[id], val)) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, want ${show(val)}`);
  }
  if (FILLS.theWholeGraph !== wantWholeGraph) wrong.push(`FILLS.theWholeGraph is ${show(FILLS.theWholeGraph)}, want ${show(wantWholeGraph)}`);
  if (FILLS.graph !== 'this graph') wrong.push(`FILLS.graph changed to ${show(FILLS.graph)}`);
  assert(wrong.length === 0, `PL2: ${wrong.join('; ')} (${ADR} Decision 5)`);
});

test('PL3: cutCardName, shownNodeName, matchesPictureFilter, legendLines, ownConceptText, ownConceptLabel and lineAccessibleName follow the design guide and words file', () => {
  const P = pictureModule('PL3', 'cutCardName()', 'shownNodeName()', 'matchesPictureFilter()', 'legendLines()', 'ownConceptText()', 'ownConceptLabel()', 'lineAccessibleName()');
  const W = fileWords();

  const exact70 = 'a'.repeat(70);
  const long71 = `${'b'.repeat(69)}cd`;
  assert(P.cutCardName(exact70) === exact70, '70-character name stays whole');
  assert(P.cutCardName(long71) === `${'b'.repeat(69)}${ELLIPSIS}`, `71-character name cuts to 69 + ellipsis; got ${show(P.cutCardName(long71))}`);
  assert(P.cutCardName('') === '' && P.cutCardName(null) === '', 'empty or null name cuts to empty string');
  assert(P.shownNodeName({ name: null }, W) === W.X84, `unnamed node displays X84 ${show(W.X84)}`);
  assert(P.shownNodeName({ name: long71 }, W) === `${'b'.repeat(69)}${ELLIPSIS}`, 'named node uses cutCardName');

  const pair = mkPair('tk-dog', 'Dog Breed', 'tk-dog-s', 'superset for dog breeds');
  assert(P.matchesPictureFilter(pair, '') === true && P.matchesPictureFilter(pair, '   ') === true, 'empty filter matches every pair');
  assert(P.matchesPictureFilter(pair, 'breed') === true && P.matchesPictureFilter(pair, 'DOG') === true, 'filter matches concept name case-insensitively');
  assert(P.matchesPictureFilter(pair, 'superset') === false, 'filter matches concept name rather than superset caption');

  const lines = P.legendLines(W.X182);
  assert(Array.isArray(lines) && lines.length === 2 && `${lines[0]} ${lines[1]}` === W.X182,
    `legendLines splits X182 into its two sentences; got ${show(lines)}`);

  assert(P.ownConceptText(0, W, fillLocal) === null, '0 own properties gives null');
  assert(P.ownConceptText(1, W, fillLocal) === W.X184[1], `1 own property gives X184 singular ${show(W.X184[1])}`);
  assert(P.ownConceptText(3, W, fillLocal) === fillLocal(W.X184[0], { n: '3' }), '3 own properties gives X184 plural');
  assert(P.ownConceptLabel(1, 'grok bot', W, fillLocal) === fillLocal(W.L24, { words: W.X184[1], concept: 'grok bot' }),
    'ownConceptLabel fills L24 with button words and concept name');

  const nodesByKey = {
    'tk-dog': { name: 'dog', conceptName: 'dog' },
    'tk-dog-s': { name: 'superset for the concept of dogs', conceptName: 'dog' },
    'tk-word': { name: 'word', conceptName: 'word' },
    'tk-word-s': { name: 'superset for the concept of words', conceptName: 'word' },
    'tk-breed': { name: 'dog breed', conceptName: 'dog breed' },
  };
  assert(
    P.lineAccessibleName({ kind: 'solid', type: 'IS_THE_CONCEPT_FOR', from: 'tk-dog', to: 'tk-dog-s' }, nodesByKey, W, fillLocal)
      === fillLocal(W.RT5, { superset: 'superset for the concept of dogs', concept: 'dog' }).replace(/\*\*/g, ''),
    'IS_THE_CONCEPT_FOR accessible name is RT5 with bold markers stripped',
  );
  assert(
    P.lineAccessibleName({ kind: 'solid', type: 'IS_A_SUPERSET_OF', from: 'tk-word-s', to: 'tk-dog-s' }, nodesByKey, W, fillLocal)
      === fillLocal(W.RT3, { 'set B': 'superset for the concept of dogs', 'set A': 'superset for the concept of words' }),
    'IS_A_SUPERSET_OF accessible name is RT3 ({set B} sits inside {set A}.)',
  );
  assert(
    P.lineAccessibleName({ kind: 'solid', type: 'HAS_ELEMENT', from: 'tk-word-s', to: 'tk-dog' }, nodesByKey, W, fillLocal)
      === fillLocal(W.RT4, { node: 'dog', set: 'superset for the concept of words' }),
    'HAS_ELEMENT accessible name is RT4 ({node} is directly in {set}.)',
  );
  assert(
    P.lineAccessibleName({ kind: 'dashed', concepts: ['tk-dog', 'tk-breed'] }, nodesByKey, W, fillLocal)
      === fillLocal(W.L10, { a: 'dog', b: 'dog breed' }),
    'dashed join accessible name is L10',
  );
});

test('PL4: visibleEdges honors scope, pressed X186 relationship types, selectedConcept, and suppression of dashed joins wherever a drawn solid line connects the same two pairs', () => {
  const P = pictureModule('PL4', 'visibleEdges()', 'OPENING_TYPES');
  const pairs = [
    mkPair('c-a', 'alpha', 's-a', 'sup alpha'),
    mkPair('c-b', 'beta', 's-b', 'sup beta'),
    mkPair('c-c', 'gamma', 's-c', 'sup gamma'),
  ];
  const relationships = [
    { type: 'IS_THE_CONCEPT_FOR', from: 'c-a', to: 's-a', fromConcept: 'c-a', toConcept: 'c-a' },
    { type: 'IS_THE_CONCEPT_FOR', from: 'c-b', to: 's-b', fromConcept: 'c-b', toConcept: 'c-b' },
    { type: 'IS_THE_CONCEPT_FOR', from: 'c-c', to: 's-c', fromConcept: 'c-c', toConcept: 'c-c' },
    { type: 'IS_A_SUPERSET_OF', from: 's-a', to: 's-b', fromConcept: 'c-a', toConcept: 'c-b' },
    { type: 'HAS_ELEMENT', from: 's-a', to: 'c-c', fromConcept: 'c-a', toConcept: 'c-c' },
  ];
  const joins = [
    { concepts: ['c-a', 'c-b'], items: [{ kind: 'property', type: 'ENUMERATES' }] },
    { concepts: ['c-a', 'c-c'], items: [{ kind: 'schema', type: 'ENUMERATES' }] },
    { concepts: ['c-b', 'c-c'], items: [{ kind: 'set', type: 'IS_A_SUPERSET_OF' }] },
  ];

  // Opening whole-graph state: no concept selected -> 3 internal lines, 0 inter-pair solid, 0 dashed
  const open = P.visibleEdges({ pairs, relationships, joins, pressedTypes: P.OPENING_TYPES, selectedConcept: null, scope: 'whole' });
  assert(open.internal.length === 3 && open.solid.length === 0 && open.dashed.length === 0,
    `with no selected concept on whole graph, only internal lines draw (call 48); got ${show(open)}`);

  // Select c-a with opening types (IS_THE_CONCEPT_FOR + IS_A_SUPERSET_OF pressed; HAS_ELEMENT unpressed):
  //   - solid IS_A_SUPERSET_OF between c-a and c-b draws -> suppresses dashed join [c-a, c-b]!
  //   - HAS_ELEMENT between c-a and c-c is unpressed (not drawn) -> dashed join [c-a, c-c] DOES draw!
  //   - [c-b, c-c] does not touch c-a -> hidden!
  const selA = P.visibleEdges({ pairs, relationships, joins, pressedTypes: P.OPENING_TYPES, selectedConcept: 'c-a', scope: 'whole' });
  assert(selA.solid.length === 1 && selA.solid[0].type === 'IS_A_SUPERSET_OF', `IS_A_SUPERSET_OF draws for c-a; got ${show(selA.solid)}`);
  assert(selA.dashed.length === 1 && same(selA.dashed[0].concepts, ['c-a', 'c-c']),
    `dashed join [c-a, c-b] is suppressed by solid line while [c-a, c-c] draws because HAS_ELEMENT is off; got ${show(selA.dashed)}`);

  // Turn HAS_ELEMENT on too: now solid HAS_ELEMENT between c-a and c-c draws -> suppresses dashed [c-a, c-c]!
  const selAWithHas = P.visibleEdges({
    pairs, relationships, joins,
    pressedTypes: ['IS_THE_CONCEPT_FOR', 'IS_A_SUPERSET_OF', 'HAS_ELEMENT'],
    selectedConcept: 'c-a', scope: 'whole',
  });
  assert(selAWithHas.solid.length === 2 && selAWithHas.dashed.length === 0,
    `pressing HAS_ELEMENT draws solid HAS_ELEMENT and suppresses dashed [c-a, c-c]; got ${show(selAWithHas)}`);

  // Turn IS_THE_CONCEPT_FOR and IS_A_SUPERSET_OF off: 0 internal, 0 solid, both dashed [c-a, c-b] and [c-a, c-c] draw!
  const nonePressed = P.visibleEdges({ pairs, relationships, joins, pressedTypes: [], selectedConcept: 'c-a', scope: 'whole' });
  assert(nonePressed.internal.length === 0 && nonePressed.solid.length === 0 && nonePressed.dashed.length === 2,
    `releasing solid types reveals suppressed dashed joins; got ${show(nonePressed)}`);

  // Tapestry scope (reusable for story 22): all pairs' edges draw with no selection
  const tap = P.visibleEdges({ pairs, relationships, joins, pressedTypes: P.OPENING_TYPES, selectedConcept: null, scope: 'tapestry' });
  assert(tap.solid.length === 1 && tap.dashed.length === 2, `tapestry scope draws all pairs' edges at once; got ${show(tap)}`);
});

test('PL5: layoutGraphPicture and arrowHeadPath match the 98-concept check figures, route strictly orthogonal gutter chains that cross no card, stop solid tips 1 px short, widen congested gutters, and shift colliding dashed targets by 48 px', () => {
  const P = pictureModule('PL5', 'layoutGraphPicture()', 'arrowHeadPath()', 'CARD_W', 'CARD_H', 'PAIR_GAP', 'PAIR_H', 'OPENING_TYPES');
  const W = fileWords();

  // Check figures on 98 concepts (92 pairs + 6 lone headers) at opening whole-graph state: 5 columns, 20 rows -> 1944 x 6624 px
  const pairs98 = Array.from({ length: 98 }, (_, i) => mkPair(
    `c-${i}`,
    `concept ${String(i).padStart(2, '0')}`,
    i < 92 ? `s-${i}` : null,
    i < 92 ? `superset ${String(i).padStart(2, '0')}` : null,
    i === 3 ? [{ tapestryKey: 'p-self', name: 'reportsTo', superset: 's-3' }] : [],
  ));
  const rels98 = pairs98.filter((p) => p.superset).map((p) => ({
    type: 'IS_THE_CONCEPT_FOR', from: p.concept.tapestryKey, to: p.superset.tapestryKey,
    fromConcept: p.concept.tapestryKey, toConcept: p.concept.tapestryKey,
  }));
  const L98 = P.layoutGraphPicture({ pairs: pairs98, relationships: rels98, joins: [], pressedTypes: P.OPENING_TYPES, selectedConcept: null, WORDS: W, fill: fillLocal });
  assert(L98.width === 1944 && L98.height === 6624 && L98.cols === 5 && L98.rows === 20,
    `98 concepts in 5 columns measure 1944 x 6624 px over 20 rows (R3-GraphPicture); got ${show({ width: L98.width, height: L98.height, cols: L98.cols, rows: L98.rows })}`);
  assert(L98.cards.length === 92 * 2 + 6, `92 pairs + 6 lone headers render 190 node cards; got ${L98.cards.length}`);
  assert(L98.ownButtons.length === 1 && L98.ownButtons[0].x === L98.colXs[3] && L98.ownButtons[0].y === L98.rowYs[0] + 98 && L98.ownButtons[0].width === 144,
    `X184 own-concept button sits at (colX, rowY + 98) with width 144; got ${show(L98.ownButtons[0])}`);
  // Internal IS_THE_CONCEPT_FOR check on col 0, row 0: (156, 72) -> (156, 167), label (168, 112, 144, 16), target (168, 98, 144, 44)
  const firstInternal = L98.lines[0];
  assert(firstInternal && same(firstInternal.points, [[156, 72], [156, 167]]),
    `first internal IS_THE_CONCEPT_FOR runs (156, 72) -> (156, 167), 1 px short of superset top 168; got ${show(firstInternal && firstInternal.points)}`);
  const firstLabel = L98.labels[0];
  assert(firstLabel && firstLabel.x === 168 && firstLabel.y === 112 && firstLabel.width === 144 && firstLabel.height === 16,
    `internal label sits at (168, 112, 144, 16); got ${show(firstLabel)}`);

  // Multi-row, multi-edge routing, same-pair HAS_ELEMENT anomaly, gutter widening, and target collision stepping:
  const densePairs = Array.from({ length: 10 }, (_, i) => mkPair(`dc-${i}`, `c${i}`, `ds-${i}`, `s${i}`));
  const denseRels = [
    ...densePairs.map((p) => ({ type: 'IS_THE_CONCEPT_FOR', from: p.concept.tapestryKey, to: p.superset.tapestryKey, fromConcept: p.concept.tapestryKey, toConcept: p.concept.tapestryKey })),
    // Same-pair HAS_ELEMENT on dc-0 (firmware concept header anomaly)
    { type: 'HAS_ELEMENT', from: 'ds-0', to: 'dc-0', fromConcept: 'dc-0', toConcept: 'dc-0' },
    // Cross-row and same-row solid edges from dc-0
    { type: 'IS_A_SUPERSET_OF', from: 'ds-0', to: 'ds-3', fromConcept: 'dc-0', toConcept: 'dc-3' },
    { type: 'IS_A_SUPERSET_OF', from: 'ds-0', to: 'ds-8', fromConcept: 'dc-0', toConcept: 'dc-8' },
    { type: 'HAS_ELEMENT', from: 'ds-0', to: 'dc-9', fromConcept: 'dc-0', toConcept: 'dc-9' },
  ];
  const denseJoins = [
    { concepts: ['dc-0', 'dc-1'], items: [{ kind: 'schema', type: 'ENUMERATES' }] },
    { concepts: ['dc-0', 'dc-2'], items: [{ kind: 'property', type: 'ENUMERATES' }] },
    { concepts: ['dc-0', 'dc-4'], items: [{ kind: 'set', type: 'IS_A_SUPERSET_OF' }] },
    { concepts: ['dc-0', 'dc-5'], items: [{ kind: 'property', type: 'ENUMERATES' }] },
    { concepts: ['dc-0', 'dc-6'], items: [{ kind: 'property', type: 'ENUMERATES' }] },
    { concepts: ['dc-0', 'dc-7'], items: [{ kind: 'property', type: 'ENUMERATES' }] },
  ];
  const LD = P.layoutGraphPicture({
    pairs: densePairs,
    relationships: denseRels,
    joins: denseJoins,
    pressedTypes: ['IS_THE_CONCEPT_FOR', 'IS_A_SUPERSET_OF', 'HAS_ELEMENT'],
    selectedConcept: 'dc-0',
    WORDS: W,
    fill: fillLocal,
  });

  // 1. Every segment is strictly orthogonal and never crosses the interior of any card
  for (const line of LD.lines) {
    assert(line.segments.length >= 1, `${line.id} has at least one segment`);
    for (let sIdx = 0; sIdx < line.segments.length; sIdx++) {
      const seg = line.segments[sIdx];
      const horiz = seg.y1 === seg.y2;
      const vert = seg.x1 === seg.x2;
      assert(horiz || vert, `${line.id} segment ${sIdx} is orthogonal; got (${seg.x1},${seg.y1})->(${seg.x2},${seg.y2})`);
      const minX = Math.min(seg.x1, seg.x2);
      const maxX = Math.max(seg.x1, seg.x2);
      const minY = Math.min(seg.y1, seg.y2);
      const maxY = Math.max(seg.y1, seg.y2);
      for (const card of LD.cards) {
        const crossesX = maxX > card.x && minX < card.x + card.width;
        const crossesY = maxY > card.y && minY < card.y + card.height;
        assert(!(crossesX && crossesY), `${line.id} segment (${seg.x1},${seg.y1})->(${seg.x2},${seg.y2}) crosses card ${card.key} at (${card.x},${card.y},${card.width},${card.height})`);
      }
      const isLast = sIdx === line.segments.length - 1;
      if (line.kind === 'solid' && isLast) {
        assert(typeof seg.arrowPath === 'string' && seg.arrowPath.startsWith('M ') && seg.arrowPath.endsWith(' Z'),
          `solid line ${line.id} last segment carries closed 3-vertex arrowPath; got ${show(seg.arrowPath)}`);
        assert(seg.ariaLabel === line.accessibleName && !seg.ariaHidden, `last segment carries accessibleName`);
      } else if (isLast) {
        assert(seg.arrowPath === null && seg.ariaLabel === line.accessibleName && !seg.ariaHidden, `dashed line last segment has no arrowhead and carries accessibleName`);
      } else {
        assert(seg.ariaHidden === true && seg.arrowPath === null, `earlier segment of multi-segment chain is aria-hidden with no arrowhead`);
      }
    }
  }

  // 2. Congested row gutter widened beyond 96 px in 40 px steps
  assert(LD.rowGutters[0] > 96 && (LD.rowGutters[0] - 96) % 40 === 0,
    `congested row gutter widens beyond 96 px in 40 px steps; got ${show(LD.rowGutters)}`);

  // 3. No two line targets overlap
  for (let i = 0; i < LD.targets.length; i++) {
    for (let j = i + 1; j < LD.targets.length; j++) {
      const a = LD.targets[i];
      const b = LD.targets[j];
      const overlap = a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
      assert(!overlap, `targets ${a.lineId} (${a.x},${a.y},${a.width},${a.height}) and ${b.lineId} (${b.x},${b.y},${b.width},${b.height}) overlap`);
    }
  }
});

test('PL6: layoutFitAll and stepZoom compute 98-concept check figures (14 x 7, 1096 x 396 plot, 420 host), lone vs paired marks, three mark looks, 24 px selectedBand, and clamped zoom steps', () => {
  const P = pictureModule('PL6', 'layoutFitAll()', 'stepZoom()', 'ZOOM_STEPS', 'DEFAULT_ZOOM_INDEX');
  const pairs98 = Array.from({ length: 98 }, (_, i) => mkPair(
    `c-${i}`,
    i === 5 ? 'dog' : i === 6 ? 'dog breed' : `concept ${i}`,
    i < 92 ? `s-${i}` : null,
    i < 92 ? `superset ${i}` : null,
  ));

  const fit = P.layoutFitAll({ pairs: pairs98, selectedConcept: 'c-5', filterText: 'dog' });
  assert(fit.cols === 14 && fit.rows === 7 && fit.plotWidth === 1096 && fit.plotHeight === 396 && fit.hostHeight === 420,
    `98 concepts fit in 14 x 7, 1096 x 396 plot inside 420 host (R3-GraphPictureAll); got ${show({ cols: fit.cols, rows: fit.rows, plotWidth: fit.plotWidth, plotHeight: fit.plotHeight, hostHeight: fit.hostHeight })}`);
  assert(fit.marks[5].look === 'selected' && fit.marks[6].look === 'matched' && fit.marks[0].look === 'default',
    `marks distinguish selected, matched and default looks; got ${show([fit.marks[5].look, fit.marks[6].look, fit.marks[0].look])}`);
  assert(fit.marks[0].header.width === 56 && fit.marks[0].header.height === 16 && fit.marks[0].superset && fit.marks[0].superset.height === 12 && fit.marks[0].superset.y === fit.marks[0].header.y + 24,
    `paired mark draws 56x16 header and 56x12 superset 8 px below; got ${show(fit.marks[0])}`);
  assert(fit.marks[95].superset === null, `lone concept header draws no superset mark; got ${show(fit.marks[95])}`);
  assert(fit.selectedBand && fit.selectedBand.name === 'dog' && fit.selectedBand.height === 24 && fit.selectedBand.y === fit.marks[5].y + 36,
    `selectedBand reserves 24 px below the selected mark; got ${show(fit.selectedBand)}`);

  assert(P.ZOOM_STEPS[P.DEFAULT_ZOOM_INDEX] === 1, 'DEFAULT_ZOOM_INDEX points to 1x');
  assert(P.stepZoom(0, -1) === 0 && P.stepZoom(P.ZOOM_STEPS.length - 1, 1) === P.ZOOM_STEPS.length - 1, 'stepZoom clamps at both bounds');
  assert(P.stepZoom(2, 1) === 3 && P.stepZoom(2, -1) === 1, 'stepZoom increments and decrements within bounds');
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-search-tapestries #3: picture pure modules under src/lib${NL}`);
  for (const t of tests) {
    try {
      await t.fn();
      pass++;
      console.log(`  PASS  ${t.name}`);
    } catch (err) {
      fail++;
      failures.push({ name: t.name, message: err.message });
      console.log(`  FAIL  ${t.name}${NL}        ${err.message}`);
    }
  }
  console.log(`${NL}  ${pass} passed, ${fail} failed${NL}`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
