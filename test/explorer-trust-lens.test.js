'use strict';
/**
 * explorer-trust-lens #1: the trust lens on the Explorer's graph picture, rendered in Node through
 * test/helpers/jsxRender.js (GraphPicture with the real PictureCanvas, PictureCard, PictureFoot and readAll; the
 * network is a fetch stand-in).
 *
 * Story: engineering-team/stories/explorer-trust-lens/1-trust-lens-on-the-picture.md
 * ADR:   engineering-team/decisions/explorer-trust-lens/0001-the-trust-lens-reads-the-owners-picture.md
 *
 *   LR1  off on every visit: the toggle shows unpressed, no pov=owner read is made, cards carry no trust look (AC-1)
 *   LR2  on: one GET …/graph/picture?pov=owner, each card gets its band (class, data-trust, words in its button) (AC-2, AC-6)
 *   LR3  legend: each band present with its count, and the caption names the owner's point of view (AC-4)
 *   LR4  only trusted: hides the below-cutoff card and its lines, and says "n of m" (AC-5)
 *   LR5  unscored: every other author shows "not scored yet", only-trusted is aria-disabled with its reason tied to it (AC-3)
 *   LR6  failed owner read: the picture stays unshaded, no band, no only-trusted, the lens says it could not read trust (AC-7)
 *   LR7  the tapestry picture (externalRead, scope tapestry) gets the same lens (AC-8)
 *   LR8  turning the lens off restores the picture and hides only-trusted
 *   LR9  Fit all keeps the shading on each concept's mark
 *   LR10 while the owner read is under way: no card shaded, no band in the legend, no only-trusted
 *   LR11 the band in words on each concept card (not colour alone); superset cards carry no verdict words
 *   LR12 a refused owner read (401/403) says trust could not be read, not reading for ever
 *   LR13 under only-trusted, Fit all's accessible name counts the concepts shown
 *   LR14 a selected concept that only-trusted hides loses its selection and its preview closes
 *   LR15 a shaded card keeps its selected look beside its band
 *   LR16 turned on again: a fresh owner read, nothing shaded from the last one meanwhile
 *   LR17 after a failed read, off and on again says reading, not failed
 */

const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const GRAPH_PICTURE = path.join(ROOT, 'ui/src/pages/explorer/GraphPicture.jsx');
const { TRUST_WORDS } = require(path.join(ROOT, 'src/lib/explorerTrust.js'));

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);

const OWN = 'a'.repeat(64);
const T = 'b'.repeat(64);
const U = 'c'.repeat(64);
const node = (key, name, author, own) => ({ tapestryKey: key, name, address: null, author, own });

function everyone() {
  const pairs = [
    { concept: node('c-own', 'own concept', OWN, true), superset: node('s-own', 'superset for own', OWN, true), ownProperties: [] },
    { concept: node('c-trusted', 'trusted concept', T, false), superset: node('s-trusted', 'superset for trusted', T, false), ownProperties: [] },
    { concept: node('c-below', 'below concept', U, false), superset: node('s-below', 'superset for below', U, false), ownProperties: [] },
    { concept: node('c-none', 'authorless concept', null, true), superset: null, ownProperties: [] },
  ];
  const relationships = pairs.filter((p) => p.superset).map((p) => ({
    type: 'IS_THE_CONCEPT_FOR', from: p.concept.tapestryKey, to: p.superset.tapestryKey, fromConcept: p.concept.tapestryKey, toConcept: p.concept.tapestryKey,
  }));
  return { pov: { name: 'everyone', observer: null, cutoff: null, scored: null }, kept: 4, leftOut: 0, pairs, relationships, joins: [] };
}
function owner(scored = true) {
  const e = everyone();
  const keep = scored ? ['c-own', 'c-trusted', 'c-none'] : ['c-own', 'c-none'];
  return { ...e, pov: { name: 'owner', observer: OWN, cutoff: 0.02, scored }, kept: keep.length, leftOut: 4 - keep.length,
    pairs: e.pairs.filter((p) => keep.includes(p.concept.tapestryKey)),
    relationships: e.relationships.filter((r) => keep.includes(r.fromConcept)) };
}

const PENDING = Symbol('pending');
function useFetch(answer) {
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    const a = answer(String(url));
    if (a === PENDING) return new Promise(() => {});
    return { ok: a.status === 200, status: a.status, json: async () => JSON.parse(JSON.stringify(a.body)) };
  };
  return calls;
}
const okBody = (data) => ({ status: 200, body: { success: true, data } });

async function mountPicture({ ownerAnswer = okBody(owner(true)), scope = 'whole', panels = { opened: [], closed: 0 } } = {}) {
  let ownerReads = 0;
  const answerOwner = () => { ownerReads += 1; return typeof ownerAnswer === 'function' ? ownerAnswer(ownerReads) : ownerAnswer; };
  const calls = useFetch((url) => (url.includes('pov=owner') ? answerOwner() : { status: 500, body: { success: false, error: 'unexpected' } }));
  const env = jsxEnv({
    stubs: () => ({
      'pages/explorer/PanelsContext': { usePanels: () => ({ openPreview(x) { panels.opened.push(x); }, closePreview() { panels.closed += 1; } }) },
      'react-router-dom': { Link: (p) => ({ $el: true, type: 'a', key: undefined, props: { href: p.to, children: p.children } }) },
    }),
  });
  const GraphPicture = env.load(GRAPH_PICTURE).default;
  const read = { state: 'in', value: everyone(), failure: null, retry() {} };
  await env.mount(env.h(GraphPicture, { scope, graphName: scope === 'tapestry' ? 'Dogs' : 'the whole graph', externalRead: read, onReadStatus() {} }));
  return { env, calls, panels };
}

const cards = (tree) => all(tree, (n) => n.type === 'div' && typeof n.props.className === 'string' && n.props.className.split(' ').includes('explorer-picture-node'));
const cardOf = (tree, name) => cards(tree).find((c) => text(c).includes(name));
const btn = (tree, re) => all(tree, (n) => n.type === 'button' && re.test(text(n)))[0];
async function click(env, b) { assert(b, 'button not found'); await b.props.onClick({ preventDefault() {} }); return env.settle(); }
const lensBox = (tree) => all(tree, (n) => n.props && n.props['data-trust-lens'] !== undefined)[0];

test('LR1: off on every visit: unpressed toggle, no owner read, no trust look on cards (AC-1)', async () => {
  const { env, calls } = await mountPicture();
  const toggle = btn(env.tree, new RegExp(TRUST_WORDS.toggle));
  assert(toggle && toggle.props['aria-pressed'] === false, `toggle ${toggle && toggle.props['aria-pressed']}`);
  assert(calls.length === 0, `no read expected while off, got ${show(calls)}`);
  // Seven cards: a concept card and a superset card for each of three pairs, and the lone header.
  assert(cards(env.tree).length === 7 && cards(env.tree).every((c) => c.props['data-trust'] === undefined), `cards must carry no trust while off (${cards(env.tree).length} cards)`);
  assert(env.errors.length === 0, `render errors: ${env.errors.map(String).join('; ')}`);
});

test('LR2: on: one pov=owner read; each card gets its band look and words (AC-2, AC-6)', async () => {
  const { env, calls } = await mountPicture();
  await click(env, btn(env.tree, new RegExp(TRUST_WORDS.toggle)));
  assert(calls.length === 1 && /\/api\/tapestry\/graph\/picture\?pov=owner$/.test(calls[0]), `calls ${show(calls)}`);
  const expect = { 'own concept': 'own', 'trusted concept': 'trusted', 'below concept': 'untrusted', 'authorless concept': 'noAuthor' };
  for (const [name, band] of Object.entries(expect)) {
    const c = cardOf(env.tree, name);
    assert(c && c.props['data-trust'] === band, `${name}: data-trust ${c && c.props['data-trust']}`);
    assert(c.props.className.includes(`explorer-trust-${band}`), `${name}: class ${c.props.className}`);
    const b = all(c, (n) => n.type === 'button')[0];
    assert(text(b).includes(TRUST_WORDS.band[band]), `${name}: button text "${text(b)}" lacks "${TRUST_WORDS.band[band]}"`);
  }
  assert(btn(env.tree, new RegExp(TRUST_WORDS.toggle)).props['aria-pressed'] === true, 'toggle pressed');
});

test('LR3: the legend names each band present with its count, and whose point of view it is (AC-4)', async () => {
  const { env } = await mountPicture();
  await click(env, btn(env.tree, new RegExp(TRUST_WORDS.toggle)));
  const box = lensBox(env.tree);
  const t = text(box);
  for (const b of ['own', 'trusted', 'untrusted', 'noAuthor']) assert(t.includes(`${TRUST_WORDS.band[b]}1`) || t.includes(`${TRUST_WORDS.band[b]} 1`), `legend lacks ${b}: ${t}`);
  assert(!t.includes(TRUST_WORDS.band.unknown), `no unknown band expected: ${t}`);
  assert(t.includes(TRUST_WORDS.caption), `caption missing: ${t}`);
});

test('LR4: only trusted hides the below-cutoff card and its lines, and says how many show (AC-5)', async () => {
  const { env } = await mountPicture();
  await click(env, btn(env.tree, new RegExp(TRUST_WORDS.toggle)));
  const before = all(env.tree, (n) => n.type === 'svg').length;
  const only = btn(env.tree, new RegExp(TRUST_WORDS.onlyTrusted));
  assert(only && only.props.disabled !== true, 'only-trusted should be offered when scored');
  await click(env, only);
  assert(!cardOf(env.tree, 'below concept'), 'the below-cutoff card must be hidden');
  assert(cards(env.tree).length === 5, `the below pair's two cards go: ${cards(env.tree).length} cards`);
  assert(all(env.tree, (n) => n.type === 'svg').length < before, 'its line must go with it');
  assert(text(lensBox(env.tree)).includes(TRUST_WORDS.showing.replace('{n}', '3').replace('{total}', '4')), `showing line: ${text(lensBox(env.tree))}`);
});

test('LR5: unscored: other authors read "not scored yet", only-trusted is disabled with its reason (AC-3)', async () => {
  const { env } = await mountPicture({ ownerAnswer: okBody(owner(false)) });
  await click(env, btn(env.tree, new RegExp(TRUST_WORDS.toggle)));
  assert(cardOf(env.tree, 'trusted concept').props['data-trust'] === 'unknown', 'trusted author is unknown when unscored');
  assert(cardOf(env.tree, 'below concept').props['data-trust'] === 'unknown', 'below author is unknown, not untrusted, when unscored');
  const only = btn(env.tree, new RegExp(TRUST_WORDS.onlyTrusted));
  assert(only.props.disabled !== true && only.props['aria-disabled'] === true, 'only-trusted is aria-disabled, so keyboards still reach it');
  const reasonId = only.props['aria-describedby'];
  const reason = reasonId && all(env.tree, (n) => n.props && n.props.id === reasonId)[0];
  assert(reason && text(reason).includes(TRUST_WORDS.notScored), `the reason is tied to the button: ${reasonId}`);
  await click(env, only);
  assert(cards(env.tree).length === 7, 'pressing the unavailable button changes nothing');
  assert(text(lensBox(env.tree)).includes(TRUST_WORDS.notScored), `reason missing: ${text(lensBox(env.tree))}`);
});

test('LR6: a failed owner read leaves the picture as it was and says so (AC-7)', async () => {
  const { env } = await mountPicture({ ownerAnswer: { status: 500, body: { success: false, error: 'no' } } });
  await click(env, btn(env.tree, new RegExp(TRUST_WORDS.toggle)));
  assert(cards(env.tree).length === 7, 'all cards stay');
  assert(cards(env.tree).every((c) => c.props['data-trust'] === undefined), 'no card is shaded without the owner read: not even as not scored');
  const t = text(lensBox(env.tree));
  assert(t.includes(TRUST_WORDS.failed), `failure words missing: ${t}`);
  assert(!Object.values(TRUST_WORDS.band).some((w) => t.includes(w)), `no band in the legend after a failed read: ${t}`);
  assert(!btn(env.tree, new RegExp(TRUST_WORDS.onlyTrusted)), 'no only-trusted button after a failed read');
});

test('LR7: the tapestry picture gets the same lens (AC-8)', async () => {
  const { env, calls } = await mountPicture({ scope: 'tapestry' });
  await click(env, btn(env.tree, new RegExp(TRUST_WORDS.toggle)));
  assert(calls.length === 1 && calls[0].includes('pov=owner'), `calls ${show(calls)}`);
  assert(cardOf(env.tree, 'below concept').props['data-trust'] === 'untrusted', 'tapestry cards are judged too');
});

test('LR8: turning the lens off restores every card and clears only-trusted', async () => {
  const { env } = await mountPicture();
  const toggle = () => btn(env.tree, new RegExp(TRUST_WORDS.toggle));
  await click(env, toggle());
  await click(env, btn(env.tree, new RegExp(TRUST_WORDS.onlyTrusted)));
  await click(env, toggle());
  assert(cards(env.tree).length === 7 && cards(env.tree).every((c) => c.props['data-trust'] === undefined), 'all seven cards back, no trust look');
  await click(env, toggle());
  assert(cards(env.tree).length === 7, 'only-trusted does not come back by itself when the lens turns on again');
});

test('LR9: Fit all keeps the shading: each concept\'s mark carries its band while the lens is on', async () => {
  const { env } = await mountPicture();
  await click(env, btn(env.tree, new RegExp(TRUST_WORDS.toggle)));
  await click(env, btn(env.tree, /^Fit all$/));
  const marks = all(env.tree, (n) => n.type === 'g' && n.props['data-trust'] !== undefined);
  const bands = marks.map((m) => m.props['data-trust']).sort();
  assert(show(bands) === show(['noAuthor', 'own', 'trusted', 'untrusted']), `marks ${show(bands)}`);
  assert(marks.every((m) => String(m.props.className).includes(`explorer-trust-${m.props['data-trust']}`)), 'each mark takes its band class');
  await click(env, btn(env.tree, new RegExp(TRUST_WORDS.toggle)));
  assert(all(env.tree, (n) => n.type === 'g' && n.props['data-trust'] !== undefined).length === 0, 'no band on marks once the lens is off');
});

test('LR10: while the owner read is under way, nothing is shaded and the legend waits (AC-7)', async () => {
  const { env } = await mountPicture({ ownerAnswer: PENDING });
  await click(env, btn(env.tree, new RegExp(TRUST_WORDS.toggle)));
  assert(cards(env.tree).every((c) => c.props['data-trust'] === undefined), 'no card is shaded while trust is being read');
  const t = text(lensBox(env.tree));
  assert(t.includes(TRUST_WORDS.reading), `reading words missing: ${t}`);
  assert(!Object.values(TRUST_WORDS.band).some((w) => t.includes(w)), `no band in the legend while reading: ${t}`);
  assert(!btn(env.tree, new RegExp(TRUST_WORDS.onlyTrusted)), 'no only-trusted button while reading');
});

test('LR11: a band shows in words on each concept card, not by colour alone; a superset card carries no verdict words (AC-6)', async () => {
  const { env } = await mountPicture();
  await click(env, btn(env.tree, new RegExp(TRUST_WORDS.toggle)));
  const tagOf = (c) => all(c, (n) => typeof n.props.className === 'string' && n.props.className.split(' ').includes('explorer-trust-tag'))[0];
  for (const [name, band] of Object.entries({ 'own concept': 'own', 'trusted concept': 'trusted', 'below concept': 'untrusted', 'authorless concept': 'noAuthor' })) {
    const tag = tagOf(cardOf(env.tree, name));
    assert(tag && text(tag) === TRUST_WORDS.band[band], `${name}: visible tag "${tag && text(tag)}"`);
  }
  const sup = cardOf(env.tree, 'superset for below');
  assert(sup.props['data-trust'] === 'untrusted', 'the superset shares its concept\'s look');
  assert(!tagOf(sup), 'no tag on a superset card');
  assert(!text(sup).includes(TRUST_WORDS.band.untrusted), `no verdict words on a superset card: ${text(sup)}`);
});

test('LR12: a refused owner read (401 or 403) says trust could not be read, and does not wait for ever (AC-7)', async () => {
  const { env } = await mountPicture({ ownerAnswer: { status: 403, body: { success: false, error: 'refused' } } });
  await click(env, btn(env.tree, new RegExp(TRUST_WORDS.toggle)));
  const t = text(lensBox(env.tree));
  assert(t.includes(TRUST_WORDS.failed) && !t.includes(TRUST_WORDS.reading), `refused read: ${t}`);
});

test('LR13: under only-trusted, Fit all names the concepts it shows, not the ones it hides', async () => {
  const { env } = await mountPicture();
  await click(env, btn(env.tree, new RegExp(TRUST_WORDS.toggle)));
  await click(env, btn(env.tree, new RegExp(TRUST_WORDS.onlyTrusted)));
  await click(env, btn(env.tree, /^Fit all$/));
  const plot = all(env.tree, (n) => n.type === 'svg' && n.props.role === 'img')[0];
  assert(plot && /\b3\b/.test(plot.props['aria-label']) && !/\b4\b/.test(plot.props['aria-label']), `plot label: ${plot && plot.props['aria-label']}`);
});

test('LR14: a selected concept that only-trusted hides is no longer selected, and its preview closes', async () => {
  const { env, panels } = await mountPicture();
  const below = () => all(cardOf(env.tree, 'below concept'), (n) => n.type === 'button')[0];
  await click(env, below());
  assert(below().props['aria-pressed'] === true, 'selected first');
  const closedBefore = panels.closed;
  await click(env, btn(env.tree, new RegExp(TRUST_WORDS.toggle)));
  await click(env, btn(env.tree, new RegExp(TRUST_WORDS.onlyTrusted)));
  assert(panels.closed > closedBefore, 'the hidden concept\'s preview closes');
  await click(env, btn(env.tree, new RegExp(TRUST_WORDS.onlyTrusted)));
  assert(below().props['aria-pressed'] === false, 'it comes back unselected');
});

test('LR15: a shaded card keeps its selected look beside its band (AC-6)', async () => {
  const { env } = await mountPicture();
  await click(env, btn(env.tree, new RegExp(TRUST_WORDS.toggle)));
  await click(env, all(cardOf(env.tree, 'trusted concept'), (n) => n.type === 'button')[0]);
  const cls = cardOf(env.tree, 'trusted concept').props.className;
  assert(cls.includes('explorer-picture-node-selected') && cls.includes('explorer-trust-trusted'), `class ${cls}`);
});

test('LR16: turned on again, the lens reads trust afresh and shows nothing from the last read meanwhile (AC-7)', async () => {
  const { env, calls } = await mountPicture({ ownerAnswer: (n) => (n === 1 ? okBody(owner(true)) : PENDING) });
  const toggle = () => btn(env.tree, new RegExp(TRUST_WORDS.toggle));
  await click(env, toggle());
  assert(cards(env.tree).some((c) => c.props['data-trust'] === 'trusted'), 'the first read shades the cards');
  await click(env, toggle());
  await click(env, toggle());
  assert(calls.filter((c) => c.includes('pov=owner')).length === 2, `a second owner read: ${show(calls)}`);
  assert(cards(env.tree).every((c) => c.props['data-trust'] === undefined), 'no card is shaded from the last read while the new one runs');
  const t = text(lensBox(env.tree));
  assert(t.includes(TRUST_WORDS.reading) && !Object.values(TRUST_WORDS.band).some((w) => t.includes(w)), `reading again: ${t}`);
});

test('LR17: after a failed read, turning the lens off and on again says it is reading, not that it failed (AC-7)', async () => {
  const { env } = await mountPicture({ ownerAnswer: (n) => (n === 1 ? { status: 500, body: { success: false, error: 'no' } } : PENDING) });
  const toggle = () => btn(env.tree, new RegExp(TRUST_WORDS.toggle));
  await click(env, toggle());
  assert(text(lensBox(env.tree)).includes(TRUST_WORDS.failed), 'the first read failed');
  await click(env, toggle());
  await click(env, toggle());
  const t = text(lensBox(env.tree));
  assert(t.includes(TRUST_WORDS.reading) && !t.includes(TRUST_WORDS.failed), `retrying: ${t}`);
});

async function run() {
  const saved = globalThis.fetch;
  let pass = 0; let fail = 0;
  try {
    for (const t of tests) {
      try { await t.fn(); console.log(`  ✓ ${t.name}`); pass++; } catch (err) { console.log(`  ✗ ${t.name}`); console.log(`      ${err.message}`); fail++; }
    }
  } finally { globalThis.fetch = saved; }
  return { pass, fail };
}
module.exports = { run };
