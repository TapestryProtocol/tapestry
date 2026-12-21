'use strict';
/**
 * tapestry-explorer-concept-headers-only #1: the pure pieces of the picture "Concept headers only" under src/lib. Its
 * words, the address that carries which picture is in view, and src/lib/explorerHeadersPicture.js: the hubs that fold
 * into a count, the layout (cards, groups, families, gutters and lanes, the band), the line targets, what a selection
 * lights, and the scale of "Fit all".
 *
 * Story: engineering-team/stories/tapestry-explorer-concept-headers-only/1-the-picture-concept-headers-only.md
 * ADR:   engineering-team/decisions/tapestry-explorer-concept-headers-only/0001-the-picture-concept-headers-only.md
 *        (Decisions 4 and 5)
 * Plan:  engineering-team/stories/tapestry-explorer-concept-headers-only/1-the-picture-concept-headers-only.test-plan.md
 *        (HL1 to HL7; HL8 and HL9 added at review round 1; HL9b at review round 2)
 * Review: engineering-team/reviews/tapestry-explorer-concept-headers-only/1-the-picture-concept-headers-only.md
 *        (round 1, Non-blocking 6 and 8; round 2, Non-blocking 7)
 *
 * Stack-free. Every expected string comes from product-team/guides/tapestry-explorer-design-words.md, read at run time.
 * The check figures come from the saved read of the owner's instance (test/helpers/conceptHeadersFixture.js), which
 * also laid out the clickable page ConceptHeadersOnly.html.
 *
 *   HL1  explorerHeadersPicture.js is plain CommonJS with no require and no import, and exports foldHubs,
 *        layoutHeadersPicture, placeTargets, lightOf and fitScale
 *   HL2  explorerWords.js holds X248 to X268, RT14 to RT17 and L26 to L30 verbatim
 *   HL3  explorerAddress.js: pictureChoiceOf reads picture=headers, and picturePath(graphKey, choice) writes it beside
 *        graph; with no choice it is the address of "Concepts with their supersets", as today
 *   HL4  foldHubs: the owner's two counts (word subsumes 61, not under graperank, ruling, web of trust; concept header
 *        has 91, none left out), 84 lines drawn (27, 9, 48), eight own lines; more than a quarter and at least 10;
 *        arriving counts; a line either end folds is not drawn; a line to itself counts for neither; left out at any
 *        depth for SUBSUMES; more than 5 left out names none
 *   HL5  layoutHeadersPicture: the whole graph 5,304 by 3,856 with 92 cards and 84 lines, the tapestry bot team 1,224
 *        by 456, the tapestry physics 816 by 444 with its two lines at the upper and lower thirds, a graph with no
 *        line 1,128 by 240; card heights by their rows; dashes; straight segments that cross no card; where each kind
 *        meets a card, tips 1 px short; lines run down; lanes; the band in name order, five to a row, 48 px apart
 *   HL6  placeTargets: one 44 by 44 target for each line, in the lines' order, centered on a segment of its own line,
 *        touching no card and no other target
 *   HL7  lightOf: a concept lights its lines and keeps the cards they join; a line lights itself and keeps its two
 *        cards; a count tints the cards it stands for; an own-line button keeps its card; nothing selected, nothing
 *        muted. fitScale: the width of the box, never above 1
 *   HL8  (review round 1, N8) routeRows on a concept's PROVIDES_VALUES_FOR line to itself keeps only the ENUMERATES
 *        into a property, since X184 counts properties only; between two concepts it keeps every ENUMERATES, the one
 *        into a JSON Schema node too
 *   HL9  (review round 1, N6) routeRows on a concept's HAS_INSTANCE line to itself keeps only the HAS_ELEMENT of each
 *        route (B14: X258's preview lists "each HAS_ELEMENT that makes the line", RT4); between two concepts it keeps
 *        every step
 *   HL9b (review round 2, N7) on that line to itself, two routes that reach one holding set give its HAS_ELEMENT one
 *        row, in the order of the routes; between two concepts every step of every route stays
 *
 * EXPECTED NOW (pre-implementation): HL1 and HL4 to HL7 FAIL because src/lib/explorerHeadersPicture.js does not exist
 * yet; HL2 because explorerWords.js holds none of the 30 new ids; HL3 because explorerAddress.js exports no
 * pictureChoiceOf.
 *
 * EXPECTED NOW (review round 1, before its fixes): HL8 and HL9 FAIL because routeRows gives every step of every route
 * a row, whatever the line.
 *
 * EXPECTED NOW (review round 2, before its fixes): HL9b FAILS because routeRows gives the shared HAS_ELEMENT a row for
 * each route that reaches it.
 */

const fs = require('fs');
const path = require('path');
const FX = require('./helpers/conceptHeadersFixture');

const ROOT = path.resolve(__dirname, '..');
const LIB_DIR = path.join(ROOT, 'src/lib');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-concept-headers-only/0001';
const PLAN = 'the test plan, "Names this plan fixes"';
const NL = String.fromCharCode(10);

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const sameSet = (a, b) => a.length === b.length && [...a].sort().join('|') === [...b].sort().join('|');

function lib(id, name, why, wanted = []) {
  const file = path.join(LIB_DIR, `${name}.js`);
  assert(fs.existsSync(file), `${id}: src/lib/${name}.js does not exist yet (${why})`);
  delete require.cache[require.resolve(file)];
  const M = require(file);
  for (const w of wanted) {
    const fn = w.endsWith('()');
    const k = fn ? w.slice(0, -2) : w;
    assert(fn ? typeof M[k] === 'function' : M[k] !== undefined, `${id}: src/lib/${name}.js does not export ${w} yet (${why})`);
  }
  return M;
}
const pictureModule = (id, ...wanted) => lib(id, 'explorerHeadersPicture', `${ADR} Decision 4; ${PLAN}`, wanted);
const wordsModule = (id) => lib(id, 'explorerWords', `${ADR} Decision 5`, ['WORDS', 'FILLS', 'fill()']);
const addressModule = (id, ...wanted) => lib(id, 'explorerAddress', `${ADR} Decision 5; ${PLAN}`, wanted);

// ── the words file, read at run time ─────────────────────────────────────────────────────────────────────────────

let wordsCache = null;
function wordsFile() {
  if (wordsCache) return wordsCache;
  const rows = new Map();
  let header = null;
  fs.readFileSync(WORDS_MD, 'utf8').split(NL).forEach((line) => {
    if (!line.startsWith('|')) { header = null; return; }
    const cells = line.split('|').slice(1, -1).map((s) => s.trim());
    if (cells[0] === 'Id') { header = cells; return; }
    if (!header || /^-+$/.test(cells[0])) return;
    rows.set(cells[0], Object.fromEntries(header.map((h, k) => [h, cells[k]])));
  });
  wordsCache = rows;
  return rows;
}
function words(id, column) {
  const r = wordsFile().get(id);
  assert(r, `words file has no row ${id}`);
  const col = column || Object.keys(r)[Object.keys(r).length === 4 ? 2 : 1];
  const q = (String(r[col]).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
  assert(q.length > 0, `words file row ${id} holds no quoted string in "${col}"`);
  return q;
}

/** Each new id as explorerWords.js must hold it: a string for one quoted text, a list for several. */
function expectedWords() {
  const out = {};
  for (let n = 248; n <= 268; n++) {
    const q = words(`X${n}`, 'Exact text');
    out[`X${n}`] = q.length === 1 ? q[0] : q;
  }
  for (const id of ['RT14', 'RT15', 'RT16', 'RT17']) {
    const q = words(id, 'Sentence');
    out[id] = q.length === 1 ? q[0] : q;
  }
  for (const id of ['L26', 'L27', 'L28', 'L29', 'L30']) out[id] = words(id, 'Accessible name')[0];
  return out;
}

// ── the fixture, folded and laid out ─────────────────────────────────────────────────────────────────────────────

const VIEWS = { whole: 'whole', bot: 'bot team', physics: 'physics', none: 'reading list' };
const cache = new Map();
function view(id, which) {
  const M = pictureModule(id, 'foldHubs()', 'layoutHeadersPicture()');
  if (cache.has(which)) return cache.get(which);
  const answer = FX.answer(VIEWS[which]);
  const folded = M.foldHubs(answer.concepts, answer.lines);
  const layout = M.layoutHeadersPicture({ concepts: answer.concepts, lines: answer.lines, folds: folded });
  const out = { M, answer, folded, layout, key: (name) => FX.headerKey(name), card: (name) => layout.cards.find((c) => c.key === FX.headerKey(name)) };
  cache.set(which, out);
  return out;
}

const segsOf = (l) => l.points.slice(1).map((q, i) => [l.points[i], q]);
const inside = (c, x1, y1, x2, y2) => Math.max(x1, x2) > c.x && Math.min(x1, x2) < c.x + c.w && Math.max(y1, y2) > c.y && Math.min(y1, y2) < c.y + c.h;
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

// ── HL1 to HL3: the module, the words, the address ───────────────────────────────────────────────────────────────

test('HL1: explorerHeadersPicture.js is plain CommonJS with no require and no import, and exports foldHubs, layoutHeadersPicture, placeTargets, lightOf and fitScale', () => {
  pictureModule('HL1', 'foldHubs()', 'layoutHeadersPicture()', 'placeTargets()', 'lightOf()', 'fitScale()');
  const src = fs.readFileSync(path.join(LIB_DIR, 'explorerHeadersPicture.js'), 'utf8');
  assert(!/\brequire\s*\(/.test(src) && !/^\s*import\s/m.test(src), `HL1: explorerHeadersPicture.js holds no require and no import, as every pure Explorer module (${ADR} Decision 4)`);
  assert(/module\.exports\s*=/.test(src), 'HL1: explorerHeadersPicture.js exports through module.exports');
});

test('HL2: explorerWords.js holds X248 to X268, RT14 to RT17 and L26 to L30 verbatim from the words file', () => {
  const { WORDS } = wordsModule('HL2');
  const want = expectedWords();
  const wrong = Object.entries(want).filter(([k, v]) => show(WORDS[k]) !== show(v)).map(([k, v]) => `${k}: want ${show(v)}, got ${show(WORDS[k])}`);
  assert(wrong.length === 0, `HL2: ${wrong.length} of ${Object.keys(want).length} new ids differ from the words file (${ADR} Decision 5): ${wrong.slice(0, 4).join('; ')}`);
});

test('HL3: pictureChoiceOf reads picture=headers, and picturePath(graphKey, choice) writes it beside graph; with no choice it is the address of "Concepts with their supersets"', () => {
  const A = addressModule('HL3', 'pictureChoiceOf()', 'picturePath()', 'PICTURE_PATH');
  assert(A.pictureChoiceOf('?picture=headers') === 'headers' && A.pictureChoiceOf('?graph=x&picture=headers') === 'headers',
    `HL3: picture=headers is the choice "headers"; got ${show([A.pictureChoiceOf('?picture=headers'), A.pictureChoiceOf('?graph=x&picture=headers')])}`);
  for (const s of ['', '?', '?graph=x', '?picture=other', '?picture=']) {
    assert(A.pictureChoiceOf(s) === 'supersets', `HL3: an address with no picture, or another, opens "Concepts with their supersets" ("supersets"): ${show(s)} gave ${show(A.pictureChoiceOf(s))}`);
  }
  const tk = FX.tapestryKey('bot team');
  const parse = (p) => { const u = new URL(p, 'https://h.example'); return { path: u.pathname, graph: u.searchParams.get('graph'), picture: u.searchParams.get('picture') }; };
  assert(show(parse(A.picturePath(null, 'headers'))) === show({ path: A.PICTURE_PATH, graph: null, picture: 'headers' }),
    `HL3: the whole graph's "Concept headers only" is ${A.PICTURE_PATH}?picture=headers; got ${A.picturePath(null, 'headers')}`);
  assert(show(parse(A.picturePath(tk, 'headers'))) === show({ path: A.PICTURE_PATH, graph: tk, picture: 'headers' }),
    `HL3: a tapestry's keeps graph beside picture=headers; got ${A.picturePath(tk, 'headers')}`);
  assert(A.picturePath(null) === A.PICTURE_PATH && A.picturePath(tk) === `${A.PICTURE_PATH}?graph=${tk}` && A.picturePath(tk, 'supersets') === `${A.PICTURE_PATH}?graph=${tk}`,
    `HL3: "Concepts with their supersets" keeps today's address, with no picture; got ${show([A.picturePath(null), A.picturePath(tk), A.picturePath(tk, 'supersets')])}`);
});

// ── HL4: hubs fold ───────────────────────────────────────────────────────────────────────────────────────────────

/** A made-up graph: concepts c00 to c<n-1>, and lines [type, from, to] by index. */
function synthetic(n, lines) {
  const name = (i) => `c${String(i).padStart(2, '0')}`;
  const concepts = Array.from({ length: n }, (_, i) => ({ tapestryKey: FX.keyOf(`syn:${name(i)}`), name: name(i), address: null, author: null, own: true }));
  const k = (i) => concepts[i].tapestryKey;
  const order = ['SUBSUMES', 'HAS_INSTANCE', 'PROVIDES_VALUES_FOR'];
  const ls = lines.map(([type, a, b]) => ({ type, from: k(a), to: k(b), properties: type === 'PROVIDES_VALUES_FOR' ? 1 : 0, routes: [[]], routesLeftOut: 0, a, b }))
    .sort((x, y) => x.a - y.a || order.indexOf(x.type) - order.indexOf(y.type) || x.b - y.b)
    .map(({ a, b, ...l }) => l);
  return { concepts, lines: ls, k };
}
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

test('HL4: foldHubs: the owner\'s two counts and 84 lines drawn; more than a quarter and at least 10; arriving counts; a line either end folds is not drawn; a line to itself counts for neither; left out at any depth; past 5 names none', () => {
  const { folded, key } = view('HL4', 'whole');
  assert(folded && Array.isArray(folded.counts) && Array.isArray(folded.drawn) && Array.isArray(folded.own),
    `HL4: foldHubs answers { counts, drawn, own } (${PLAN}); got ${show(folded && Object.keys(folded))}`);
  const brief = (c) => ({ concept: c.concept, type: c.type, dir: c.dir, n: c.n });
  assert(show(folded.counts.map(brief)) === show([
    { concept: key('concept header'), type: 'HAS_INSTANCE', dir: 'leaving', n: 91 },
    { concept: key('word'), type: 'SUBSUMES', dir: 'leaving', n: 61 },
  ]), `HL4: two counts fold on the owner's graph, in name order of their cards: concept header has 91 concepts as instances, word subsumes 61; no arriving count; got ${show(folded.counts.map(brief))}`);
  const [ch, word] = folded.counts;
  const names = FX.names('whole');
  assert(show(ch.leftOut) === show([]) && ch.stands.length === 91 && sameSet(ch.stands, names.filter((n) => n !== 'concept header').map(key)),
    `HL4: concept header's count stands for every other concept, and leaves none out (X255); got ${show({ leftOut: ch.leftOut, stands: ch.stands.length })}`);
  assert(show(word.leftOut) === show(['graperank', 'ruling', 'web of trust'].map(key)) && word.stands.length === 61,
    `HL4: word's count leaves out graperank, ruling and web of trust, in name order, which nothing under word reaches at any depth (X254); got ${show(word.leftOut)}`);
  const byType = (t) => folded.drawn.filter((l) => l.type === t).length;
  assert(folded.drawn.length === 84 && byType('SUBSUMES') === 27 && byType('HAS_INSTANCE') === 9 && byType('PROVIDES_VALUES_FOR') === 48,
    `HL4: once they fold, 84 lines are drawn: 27 SUBSUMES, 9 HAS_INSTANCE, 48 PROVIDES_VALUES_FOR; got ${show({ n: folded.drawn.length, S: byType('SUBSUMES'), H: byType('HAS_INSTANCE'), P: byType('PROVIDES_VALUES_FOR') })}`);
  assert(folded.drawn.every((l) => l.from !== l.to), 'HL4: no drawn line runs from a concept to itself');
  const own = folded.own.map((o) => `${FX.names('whole').find((n) => key(n) === o.concept)}:${o.type}`);
  assert(show(own) === show(['concept header:HAS_INSTANCE', 'grok bot:PROVIDES_VALUES_FOR', 'memory fact:PROVIDES_VALUES_FOR', 'physics document:PROVIDES_VALUES_FOR',
    'physics glossary entry:PROVIDES_VALUES_FOR', 'physics idea:PROVIDES_VALUES_FOR', 'physics manuscript:PROVIDES_VALUES_FOR', 'ruling:PROVIDES_VALUES_FOR']),
  `HL4: own lines, one for each concept to itself, in name order: X184's then X258's on one card; got ${show(own)}`);
  assert(folded.own.every((o) => o.line && o.line.from === o.concept && o.line.to === o.concept), 'HL4: each own line carries its line');

  const M = pictureModule('HL4', 'foldHubs()');
  // 40 concepts: 10 SUBSUMES from c00 are not more than a quarter; 11 are.
  const ten = synthetic(40, range(1, 10).map((i) => ['SUBSUMES', 0, i]));
  assert(M.foldHubs(ten.concepts, ten.lines).counts.length === 0, 'HL4: 10 lines among 40 concepts are not more than a quarter: no count');
  const eleven = synthetic(40, range(1, 11).map((i) => ['SUBSUMES', 0, i]));
  const f11 = M.foldHubs(eleven.concepts, eleven.lines);
  assert(f11.counts.length === 1 && f11.counts[0].n === 11 && f11.drawn.length === 0, `HL4: 11 of 40 fold into one count and none is drawn; got ${show(f11.counts.map((c) => c.n))}, ${f11.drawn.length} drawn`);
  // 20 concepts: 6 lines are more than a quarter but fewer than 10.
  const six = synthetic(20, range(1, 6).map((i) => ['HAS_INSTANCE', 0, i]));
  assert(M.foldHubs(six.concepts, six.lines).counts.length === 0, 'HL4: 6 lines among 20 concepts are fewer than 10: no count');
  // 16 concepts: 12 PROVIDES_VALUES_FOR arrive at c00; each leaving end holds one line.
  const arr = synthetic(16, range(1, 12).map((i) => ['PROVIDES_VALUES_FOR', i, 0]));
  const fa = M.foldHubs(arr.concepts, arr.lines);
  assert(fa.counts.length === 1 && fa.counts[0].dir === 'arriving' && fa.counts[0].type === 'PROVIDES_VALUES_FOR' && fa.counts[0].concept === arr.k(0) && fa.counts[0].n === 12,
    `HL4: lines that arrive at one concept fold too (X253); got ${show(fa.counts.map((c) => ({ dir: c.dir, type: c.type, n: c.n })))}`);
  assert(fa.drawn.length === 0, `HL4: a line its arriving end folds is not drawn, though its leaving end holds one line; got ${fa.drawn.length} drawn`);
  assert(show(fa.counts[0].leftOut) === show([13, 14, 15].map(arr.k)) && show(fa.counts[0].stands) === show(range(1, 12).map(arr.k)),
    `HL4: an arriving count stands for the concepts at the other end and leaves out, in name order, those with no such line; got ${show(fa.counts[0])}`);
  // A line to itself counts for neither end: 10 lines and one to itself among 40 do not fold.
  const selfish = synthetic(40, [...range(1, 10).map((i) => ['PROVIDES_VALUES_FOR', 0, i]), ['PROVIDES_VALUES_FOR', 0, 0]]);
  const fs2 = M.foldHubs(selfish.concepts, selfish.lines);
  assert(fs2.counts.length === 0 && fs2.own.length === 1 && fs2.drawn.length === 10, `HL4: a line to itself counts toward no fold and stands as an own line; got ${show({ counts: fs2.counts.length, own: fs2.own.length, drawn: fs2.drawn.length })}`);
  // SUBSUMES left out at any depth: c12 sits under c05, which c00 subsumes.
  const deep = synthetic(16, [...range(1, 11).map((i) => ['SUBSUMES', 0, i]), ['SUBSUMES', 5, 12]]);
  const fd = M.foldHubs(deep.concepts, deep.lines);
  assert(fd.counts.length === 1 && show(fd.counts[0].leftOut) === show([13, 14, 15].map(deep.k)),
    `HL4: for SUBSUMES "left out" means not under the concept at any depth, so c12, under c05, is not left out; got ${show(fd.counts[0] && fd.counts[0].leftOut)}`);
  assert(fd.drawn.length === 1 && fd.drawn[0].from === deep.k(5), 'HL4: the line from c05 to c12 is drawn');
  // More than 5 left out names none.
  const many = synthetic(20, range(1, 11).map((i) => ['SUBSUMES', 0, i]));
  const fm = M.foldHubs(many.concepts, many.lines);
  assert(fm.counts.length === 1 && fm.counts[0].leftOut === null, `HL4: with 8 left out, more than 5, the count names none (leftOut null, D73); got ${show(fm.counts[0] && fm.counts[0].leftOut)}`);
});

// ── HL5: the layout ──────────────────────────────────────────────────────────────────────────────────────────────

function geometry(where, v) {
  const { layout } = v;
  const cardOf = new Map(layout.cards.map((c) => [c.key, c]));
  const dash = { SUBSUMES: '', HAS_INSTANCE: '2 4', PROVIDES_VALUES_FOR: '6 6' };
  const thirds = (c, y) => [c.y + c.h / 2, c.y + c.h / 3, c.y + (2 * c.h) / 3].includes(y);
  layout.lines.forEach((l, i) => {
    const a = cardOf.get(l.from);
    const b = cardOf.get(l.to);
    const tag = `${where} line ${i} (${l.type})`;
    assert(a && b, `${tag}: joins two cards of the picture`);
    assert(l.dash === dash[l.type], `${tag}: dash ${show(dash[l.type])} (D70); got ${show(l.dash)}`);
    assert(Array.isArray(l.head) && l.head.length === 3, `${tag}: a filled head of three corners`);
    const segs = segsOf(l);
    assert(segs.length >= 1 && segs.every(([p, q]) => (p[0] === q[0]) !== (p[1] === q[1])), `${tag}: a chain of straight segments that turn only at right angles; got ${show(l.points)}`);
    for (const c of layout.cards) for (const [p, q] of segs) assert(!inside(c, p[0], p[1], q[0], q[1]), `${tag}: crosses no card; a segment ${show([p, q])} enters the card at ${show([c.x, c.y])}`);
    const s = l.points[0];
    const e = l.points[l.points.length - 1];
    if (l.type === 'PROVIDES_VALUES_FOR') {
      assert((s[0] === a.x || s[0] === a.x + a.w) && thirds(a, s[1]), `${tag}: leaves a side edge of its card at the middle or a third; got ${show(s)} on ${show(a)}`);
      assert((e[0] === b.x - 1 || e[0] === b.x + b.w + 1) && thirds(b, e[1]), `${tag}: its tip stops 1 px short of a side edge of the card it points at, at the middle or a third; got ${show(e)} on ${show(b)}`);
    } else {
      const fx = l.type === 'SUBSUMES' ? a.w / 3 : (2 * a.w) / 3;
      assert(s[0] === a.x + fx && s[1] === a.y + a.h, `${tag}: leaves the bottom edge of its card at ${l.type === 'SUBSUMES' ? 'a third' : 'two thirds'} of its width; got ${show(s)} on ${show(a)}`);
      assert(e[0] === b.x + fx && e[1] === b.y - 1, `${tag}: its tip stops 1 px short of the top edge of the card below, at the same fraction; got ${show(e)} on ${show(b)}`);
      assert(a.y + a.h < b.y, `${tag}: runs down: every card stands below each concept that subsumes it or has it as an instance by a drawn line`);
    }
  });
  // Lanes: two lines' segments that run along one another lie 16 px apart or more, or share a trunk.
  const segs = layout.lines.flatMap((l, i) => segsOf(l).map(([p, q]) => ({ i, l, p, q, v: p[0] === q[0] })));
  for (let x = 0; x < segs.length; x++) {
    for (let y = x + 1; y < segs.length; y++) {
      const A = segs[x];
      const B = segs[y];
      if (A.i === B.i || A.v !== B.v) continue;
      if (A.l.type === B.l.type && (A.l.from === B.l.from || A.l.to === B.l.to)) continue;
      const span = (S) => (S.v ? [Math.min(S.p[1], S.q[1]), Math.max(S.p[1], S.q[1])] : [Math.min(S.p[0], S.q[0]), Math.max(S.p[0], S.q[0])]);
      const [a1, a2] = span(A);
      const [b1, b2] = span(B);
      if (Math.min(a2, b2) - Math.max(a1, b1) <= 0) continue;
      const gap = Math.abs((A.v ? A.p[0] : A.p[1]) - (B.v ? B.p[0] : B.p[1]));
      assert(gap >= 16, `${where}: lines ${A.i} and ${B.i} run side by side ${gap} px apart; lanes stand 16 px apart, and only lines of one kind leaving or arriving at one card share a trunk`);
    }
  }
}

function heights(v, want) {
  for (const c of v.layout.cards) {
    const name = v.answer.concepts.find((x) => x.tapestryKey === c.key).name;
    assert(c.w === 312 && c.h === (want[name] || 72), `card ${name}: 312 wide and ${want[name] || 72} high (72, and 36 for each count or own-line button, 32 for a line of names); got ${c.w} by ${c.h}`);
  }
}

test('HL5: layoutHeadersPicture: the whole graph 5,304 by 3,856 with 92 cards and 84 lines; card heights by their rows; dashes; straight segments that cross no card; where each kind meets a card; lines run down; lanes; the band in name order', () => {
  const v = view('HL5', 'whole');
  const { layout } = v;
  assert(layout && Array.isArray(layout.cards) && Array.isArray(layout.lines), `HL5: layoutHeadersPicture answers { width, height, cards, lines, band } (${PLAN}); got ${show(layout && Object.keys(layout))}`);
  assert(layout.width === 5304 && layout.height === 3856, `HL5: the whole graph is 5,304 by 3,856 px (the story's check figures); got ${layout.width} by ${layout.height}`);
  assert(layout.cards.length === 92 && layout.lines.length === 84, `HL5: 92 cards and 84 lines; got ${layout.cards.length} and ${layout.lines.length}`);
  assert(layout.lines.every((l, i) => l.from === v.folded.drawn[i].from && l.to === v.folded.drawn[i].to && l.type === v.folded.drawn[i].type),
    'HL5: layout.lines are the drawn lines, one for one, in their order');
  heights(v, { 'concept header': 176, word: 140, 'grok bot': 108, 'memory fact': 108, 'physics document': 108, 'physics glossary entry': 108, 'physics idea': 108, 'physics manuscript': 108, ruling: 108 });
  geometry('HL5 whole graph', v);
  const band = layout.cards.filter((c) => c.band);
  const bandNames = band.map((c) => v.answer.concepts.find((x) => x.tapestryKey === c.key).name);
  const lonely = FX.names('whole').filter((n) => !v.folded.drawn.some((l) => l.from === v.key(n) || l.to === v.key(n)));
  assert(bandNames.length === 28 && show(bandNames) === show(lonely), `HL5: the 28 cards with no line of their own once the counts fold stand in the band, in name order; got ${show(bandNames)}`);
  assert(layout.band && layout.band.rule === true && layout.band.caption === true && layout.band.noLines === false,
    `HL5: a hairline rule over the band, and the caption X260 since counts fold lines; got ${show(layout.band)}`);
  band.forEach((c, i) => {
    assert(c.x === 48 + (i % 5) * 360, `HL5: band card ${i} stands ${48 + (i % 5) * 360} px from the left, five to a row, 48 px apart; got ${c.x}`);
    if (i % 5) assert(c.y === band[i - 1].y, `HL5: band card ${i} shares its row's top`);
  });
  assert(band[0].y === layout.band.top + 72, `HL5: the band's cards start 72 px under the rule; got ${band[0].y} under ${layout.band.top}`);
  const groupsBottom = Math.max(...layout.cards.filter((c) => !c.band).map((c) => c.y + c.h));
  assert(layout.band.top === groupsBottom + 96, `HL5: the rule stands 96 px under the groups' lowest card (their 48 px margin, then 48 px); got ${layout.band.top}, the cards end at ${groupsBottom}`);
  assert(layout.height === Math.max(...band.map((c) => c.y + c.h)) + 48, 'HL5: the picture ends 48 px under the band');
});

test('HL5b: the tapestry bot team is 1,224 by 456 with six cards and nine PROVIDES_VALUES_FOR lines; physics is 816 by 444, its two lines at the upper and lower thirds of the facing edges and physics stub alone in the band; a graph with no line is 1,128 by 240 under X261', () => {
  const bot = view('HL5b', 'bot');
  assert(bot.layout.width === 1224 && bot.layout.height === 456 && bot.layout.cards.length === 6 && bot.layout.lines.length === 9 && bot.layout.lines.every((l) => l.type === 'PROVIDES_VALUES_FOR'),
    `HL5b: bot team: 1,224 by 456, six cards, nine PROVIDES_VALUES_FOR lines; got ${show({ w: bot.layout.width, h: bot.layout.height, cards: bot.layout.cards.length, lines: bot.layout.lines.length })}`);
  heights(bot, { 'grok bot': 108, 'memory fact': 108, ruling: 108 });
  assert(bot.layout.band === null && !bot.layout.cards.some((c) => c.band), `HL5b: bot team has no band; got ${show(bot.layout.band)}`);
  geometry('HL5b bot team', bot);

  const ph = view('HL5b', 'physics');
  assert(ph.layout.width === 816 && ph.layout.height === 444, `HL5b: physics is 816 by 444; got ${ph.layout.width} by ${ph.layout.height}`);
  geometry('HL5b physics', ph);
  const gl = ph.card('physics glossary entry');
  const ms = ph.card('physics manuscript');
  const stub = ph.card('physics stub');
  assert(gl.x + gl.w < ms.x && gl.y === ms.y, `HL5b: physics glossary entry stands left of physics manuscript in one row; got ${show([gl, ms])}`);
  const there = ph.layout.lines.find((l) => l.from === gl.key);
  const back = ph.layout.lines.find((l) => l.from === ms.key);
  assert(show(there.points) === show([[gl.x + gl.w, gl.y + gl.h / 3], [ms.x - 1, ms.y + ms.h / 3]]),
    `HL5b: the line from the card on the left stands at the upper third at both ends (D77); got ${show(there.points)}`);
  assert(show(back.points) === show([[ms.x, ms.y + (2 * ms.h) / 3], [gl.x + gl.w + 1, gl.y + (2 * gl.h) / 3]]),
    `HL5b: the line back stands at the lower third at both ends (D77); got ${show(back.points)}`);
  assert(stub.band === true && ph.layout.cards.filter((c) => c.band).length === 1 && stub.x === 48 && stub.y === ph.layout.band.top + 72,
    `HL5b: physics stub stands alone in the band; got ${show(stub)}`);
  assert(ph.layout.band.rule === true && ph.layout.band.caption === false && ph.layout.band.noLines === false, `HL5b: physics's band has its rule and no X260, since no count folds; got ${show(ph.layout.band)}`);

  const none = view('HL5b', 'none');
  assert(none.layout.width === 1128 && none.layout.height === 240 && none.layout.lines.length === 0,
    `HL5b: three concepts and no line: 1,128 by 240 (48 px and 360 for each card, the cards 72 px under the heading); got ${none.layout.width} by ${none.layout.height}`);
  assert(none.layout.band && none.layout.band.noLines === true && none.layout.band.rule === false && none.layout.band.caption === false,
    `HL5b: with no line at all every card stands under X261, with no rule (D74); got ${show(none.layout.band)}`);
  assert(show(none.layout.cards.map((c) => c.x)) === show([48, 408, 768]) && none.layout.cards.every((c) => c.band && c.y === none.layout.band.top + 72),
    `HL5b: the cards stand in name order in one row; got ${show(none.layout.cards.map((c) => [c.x, c.y]))}`);
});

// ── HL6: the line targets ────────────────────────────────────────────────────────────────────────────────────────

test('HL6: placeTargets gives each line one 44 by 44 target, in the lines\' order, centered on a segment of its own line, touching no card and no other target', () => {
  for (const which of ['whole', 'bot', 'physics']) {
    const v = view('HL6', which);
    const M = pictureModule('HL6', 'placeTargets()');
    const targets = M.placeTargets(v.layout.lines, v.layout);
    assert(Array.isArray(targets) && targets.length === v.layout.lines.length, `HL6 ${which}: one target for each line; got ${targets && targets.length} for ${v.layout.lines.length}`);
    targets.forEach((t, i) => {
      assert(t.line === i && t.w === 44 && t.h === 44, `HL6 ${which}: target ${i} is line ${i}'s, 44 by 44; got ${show(t)}`);
      const cx = t.x + 22;
      const cy = t.y + 22;
      const on = segsOf(v.layout.lines[i]).some(([p, q]) => (p[0] === q[0] ? cx === p[0] && cy >= Math.min(p[1], q[1]) && cy <= Math.max(p[1], q[1]) : cy === p[1] && cx >= Math.min(p[0], q[0]) && cx <= Math.max(p[0], q[0])));
      assert(on, `HL6 ${which}: target ${i}'s center ${show([cx, cy])} lies on a segment of its own line ${show(v.layout.lines[i].points)}`);
      for (const c of v.layout.cards) assert(!overlap(t, c), `HL6 ${which}: target ${i} touches no card; it touches the card at ${show([c.x, c.y])}`);
      for (let j = 0; j < i; j++) assert(!overlap(t, targets[j]), `HL6 ${which}: target ${i} touches no other target; it touches target ${j}`);
    });
  }
});

// ── HL7: what a selection lights, and Fit all ────────────────────────────────────────────────────────────────────

test('HL7: lightOf lights a concept\'s lines and keeps the cards they join, a line alone with its two cards, tints the cards a count stands for, keeps an own-line button\'s card; nothing selected, nothing muted. fitScale fits the box and never grows', () => {
  const v = view('HL7', 'whole');
  const M = pictureModule('HL7', 'lightOf()', 'fitScale()');
  assert(M.lightOf({ selection: null, folds: v.folded, layout: v.layout }) === null, 'HL7: with nothing selected lightOf answers null, and nothing is lit or muted');
  const gb = v.key('grok bot');
  const lc = M.lightOf({ selection: { kind: 'concept', key: gb }, folds: v.folded, layout: v.layout });
  const want = v.layout.lines.map((l, i) => (l.from === gb || l.to === gb ? i : -1)).filter((i) => i >= 0);
  assert(lc && show(lc.lit) === show(want) && want.length > 0, `HL7: selecting grok bot lights each drawn line it leaves or meets; got ${show(lc && lc.lit)}, want ${show(want)}`);
  const joined = new Set([gb, ...want.flatMap((i) => [v.layout.lines[i].from, v.layout.lines[i].to])]);
  assert(sameSet(lc.unmuted, [...joined]) && lc.tinted.length === 0, `HL7: the cards its lit lines join keep their names, and every other card is muted; got ${show(lc.unmuted.length)} unmuted for ${joined.size}`);
  const lonely = v.layout.cards.find((c) => c.band).key;
  const ll = M.lightOf({ selection: { kind: 'concept', key: lonely }, folds: v.folded, layout: v.layout });
  assert(ll.lit.length === 0 && show(ll.unmuted) === show([lonely]), `HL7: a concept with no line of its own lights nothing and keeps only its own card; got ${show(ll)}`);

  const line = M.lightOf({ selection: { kind: 'line', index: want[0] }, folds: v.folded, layout: v.layout });
  const L0 = v.layout.lines[want[0]];
  assert(show(line.lit) === show([want[0]]) && sameSet(line.unmuted, [L0.from, L0.to]) && line.tinted.length === 0,
    `HL7: selecting a line lights that line alone, and its two cards stay as they are; got ${show(line)}`);

  const word = v.folded.counts.find((c) => c.concept === v.key('word'));
  const cnt = M.lightOf({ selection: { kind: 'count', concept: word.concept, type: word.type, dir: word.dir }, folds: v.folded, layout: v.layout });
  assert(cnt.lit.length === 0 && sameSet(cnt.tinted, word.stands) && sameSet(cnt.unmuted, [...word.stands, word.concept]),
    `HL7: a count lights nothing, tints the 61 cards it stands for and mutes every other card but its own; got ${show({ lit: cnt.lit.length, tinted: cnt.tinted.length, unmuted: cnt.unmuted.length })}`);

  const own = M.lightOf({ selection: { kind: 'own', concept: gb, type: 'PROVIDES_VALUES_FOR' }, folds: v.folded, layout: v.layout });
  assert(own.lit.length === 0 && own.tinted.length === 0 && show(own.unmuted) === show([gb]), `HL7: an own-line button keeps its own card; got ${show(own)}`);

  assert(M.fitScale(5304, 1000) === 1000 / 5304 && M.fitScale(816, 1000) === 1 && M.fitScale(1000, 1000) === 1,
    `HL7: Fit all scales the picture to the width of the box and never above its own size; got ${show([M.fitScale(5304, 1000), M.fitScale(816, 1000), M.fitScale(1000, 1000)])}`);
});

// ── HL8 and HL9 (review round 1): the rows behind an own-line button ─────────────────────────────────────────────────

/** Made-up nodes for HL8 and HL9: two concepts a and b (keyed by their headers), a's superset, a set under it. */
const node = (text, name) => ({ tapestryKey: FX.keyOf(text), name });
const RA = node('header:route a', 'route a');
const RB = node('header:route b', 'route b');
const SUP_A = node('node:superset for the concept of route as', 'superset for the concept of route as');
const SET_A = node('node:some route as', 'some route as');
const routeNameOf = (k) => (k === RA.tapestryKey ? RA.name : k === RB.tapestryKey ? RB.name : null);
const rowBrief = (r) => `${r.type} ${r.from.name} > ${r.to.name}${r.toKind ? ` ${r.toKind}` : ''}`;

test('HL8 (review round 1): routeRows on a concept\'s PROVIDES_VALUES_FOR line to itself keeps only the ENUMERATES into a property; between two concepts it keeps every ENUMERATES, the JSON Schema too', () => {
  const M = pictureModule('HL8', 'routeRows()');
  const { WORDS, fill } = wordsModule('HL8');
  const into = (owner) => ({
    first: node(`property:${owner.name}:first`, 'first'),
    second: node(`property:${owner.name}:second`, 'second'),
    schema: node(`node:JSON schema for the concept of ${owner.name}s`, `JSON schema for the concept of ${owner.name}s`),
  });
  const enumerates = (to, toKind) => [{ type: 'ENUMERATES', from: SUP_A, to, toKind }];
  const line = (to, t) => ({ type: 'PROVIDES_VALUES_FOR', from: RA.tapestryKey, to: to.tapestryKey, properties: 2,
    routes: [enumerates(t.first, 'property'), enumerates(t.second, 'property'), enumerates(t.schema, 'schema')], routesLeftOut: 0 });

  const own = into(RA);
  const self = M.routeRows(line(RA, own), routeNameOf, WORDS, fill);
  const wantSelf = [`ENUMERATES ${SUP_A.name} > first property`, `ENUMERATES ${SUP_A.name} > second property`];
  assert(show(self.map(rowBrief)) === show(wantSelf),
    `HL8: X184's rows are the concept's properties only, one row each: a self ENUMERATES into its own JSON Schema node makes no row, as it makes no line (${ADR} Decision 2; B14; review round 1, N8); want ${show(wantSelf)}, got ${show(self.map(rowBrief))}`);

  const other = into(RB);
  const between = M.routeRows(line(RB, other), routeNameOf, WORDS, fill);
  const wantBetween = [`ENUMERATES ${SUP_A.name} > first property`, `ENUMERATES ${SUP_A.name} > second property`, `ENUMERATES ${SUP_A.name} > ${other.schema.name} schema`];
  assert(show(between.map(rowBrief)) === show(wantBetween),
    `HL8: between two concepts "Behind this line" (X268) keeps each ENUMERATES, the JSON Schema's too (B14: "for PROVIDES_VALUES_FOR each ENUMERATES"); want ${show(wantBetween)}, got ${show(between.map(rowBrief))}`);
});

test('HL9 (review round 1): routeRows on a concept\'s HAS_INSTANCE line to itself keeps only each route\'s HAS_ELEMENT (X258, RT4); between two concepts it keeps every step', () => {
  const M = pictureModule('HL9', 'routeRows()');
  const { WORDS, fill } = wordsModule('HL9');
  const through = (header) => [{ type: 'IS_A_SUPERSET_OF', from: SUP_A, to: SET_A }, { type: 'HAS_ELEMENT', from: SET_A, to: header }];
  const line = (to) => ({ type: 'HAS_INSTANCE', from: RA.tapestryKey, to: to.tapestryKey, properties: 0, routes: [through(to)], routesLeftOut: 0 });

  const self = M.routeRows(line(RA), routeNameOf, WORDS, fill);
  const wantSelf = [`HAS_ELEMENT ${SET_A.name} > ${RA.name}`];
  assert(show(self.map(rowBrief)) === show(wantSelf),
    `HL9: X258's preview lists each HAS_ELEMENT that makes the line, one row each (B14, RT4; review round 1, N6), not the IS_A_SUPERSET_OF above it; want ${show(wantSelf)}, got ${show(self.map(rowBrief))}`);
  assert(self.length === 1 && self[0].label === fill(words('L30', 'Accessible name')[0], { type: 'HAS_ELEMENT', from: SET_A.name, to: RA.name }),
    `HL9: the row's link is named by L30; got ${show(self[0] && self[0].label)}`);

  const between = M.routeRows(line(RB), routeNameOf, WORDS, fill);
  const wantBetween = [`IS_A_SUPERSET_OF ${SUP_A.name} > ${SET_A.name}`, `HAS_ELEMENT ${SET_A.name} > ${RB.name}`];
  assert(show(between.map(rowBrief)) === show(wantBetween),
    `HL9: between two concepts "Behind this line" (X268) keeps the route and its HAS_ELEMENT (B14: "for HAS_INSTANCE the route and its HAS_ELEMENT"); want ${show(wantBetween)}, got ${show(between.map(rowBrief))}`);
});

test('HL9b (review round 2): on a concept\'s HAS_INSTANCE line to itself, two routes that reach one holding set give its HAS_ELEMENT one row, the rows in the order of the routes; between two concepts every step of every route stays', () => {
  const M = pictureModule('HL9b', 'routeRows()');
  const { WORDS, fill } = wordsModule('HL9b');
  const SET_B = node('node:some route bs', 'some route bs');
  const SET_X = node('node:route set x', 'route set x');
  const SET_Y = node('node:route set y', 'route set y');
  const direct = (holder, header) => [{ type: 'IS_A_SUPERSET_OF', from: SUP_A, to: holder }, { type: 'HAS_ELEMENT', from: holder, to: header }];
  const through = (mid, holder, header) => [{ type: 'IS_A_SUPERSET_OF', from: SUP_A, to: mid }, { type: 'IS_A_SUPERSET_OF', from: mid, to: holder }, { type: 'HAS_ELEMENT', from: holder, to: header }];
  // Three routes in the answer's order: one to SET_B, then two that reach SET_A, through SET_X and through SET_Y.
  const line = (to) => ({ type: 'HAS_INSTANCE', from: RA.tapestryKey, to: to.tapestryKey, properties: 0,
    routes: [direct(SET_B, to), through(SET_X, SET_A, to), through(SET_Y, SET_A, to)], routesLeftOut: 0 });

  const self = M.routeRows(line(RA), routeNameOf, WORDS, fill);
  const wantSelf = [`HAS_ELEMENT ${SET_B.name} > ${RA.name}`, `HAS_ELEMENT ${SET_A.name} > ${RA.name}`];
  assert(show(self.map(rowBrief)) === show(wantSelf),
    `HL9b: X258's preview lists each HAS_ELEMENT that makes the line once, in the order of the routes, though two routes reach ${SET_A.name} (B14, RT4: "each HAS_ELEMENT that makes the line"; review round 2, Non-blocking 7: no repeated row with one link name and target); want ${show(wantSelf)}, got ${show(self.map(rowBrief))}`);
  const labels = self.map((x) => x.label);
  assert(new Set(labels).size === labels.length, `HL9b: no two rows share a link name (L30); got ${show(labels)}`);

  const between = M.routeRows(line(RB), routeNameOf, WORDS, fill);
  const wantBetween = [
    `IS_A_SUPERSET_OF ${SUP_A.name} > ${SET_B.name}`, `HAS_ELEMENT ${SET_B.name} > ${RB.name}`,
    `IS_A_SUPERSET_OF ${SUP_A.name} > ${SET_X.name}`, `IS_A_SUPERSET_OF ${SET_X.name} > ${SET_A.name}`, `HAS_ELEMENT ${SET_A.name} > ${RB.name}`,
    `IS_A_SUPERSET_OF ${SUP_A.name} > ${SET_Y.name}`, `IS_A_SUPERSET_OF ${SET_Y.name} > ${SET_A.name}`, `HAS_ELEMENT ${SET_A.name} > ${RB.name}`,
  ];
  assert(show(between.map(rowBrief)) === show(wantBetween),
    `HL9b: between two concepts nothing changes: "Behind this line" (X268) keeps every step of every route, route by route (B14: "for HAS_INSTANCE the route and its HAS_ELEMENT"); want ${show(wantBetween)}, got ${show(between.map(rowBrief))}`);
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
  console.log(`tapestry-explorer-headers-picture-lib: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures, skipped: 0 };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
module.exports = { run };
