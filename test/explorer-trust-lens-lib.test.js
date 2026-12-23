'use strict';
/**
 * explorer-trust-lens #1: the trust lens's pure module, src/lib/explorerTrust.js.
 *
 * Story: engineering-team/stories/explorer-trust-lens/1-trust-lens-on-the-picture.md
 * ADR:   engineering-team/decisions/explorer-trust-lens/0001-the-trust-lens-reads-the-owners-picture.md
 *
 * Stack-free. The verdict is the server's own (reads.js C2), read off two answers of graph picture: everyone's and the
 * owner's. The cases pin the five bands, that "not scored" never folds into "below the cutoff", and that "only trusted"
 * takes every line and join of a hidden concept with it.
 *
 *   TL1  bands: own, trusted, untrusted, noAuthor from a scored owner read; counts per band
 *   TL2  unknown: no owner read yet, or one that says scored: false (or null), makes every other author unknown
 *   TL3  canShowOnlyTrusted only for a scored owner read
 *   TL4  withoutUntrusted drops untrusted pairs, their relationships and joins; keeps unknown and noAuthor
 *   TL5  withoutUntrusted on an unscored verdict changes nothing
 *   TL6  cardTrustName and the words: every band has a label and a sentence; the cutoff caption names the owner's view
 *   TL7  pure: zero requires, CJS, no literal pubkey
 *   TL8  a class thread through a hidden concept loses both lines, none is made up; the words say lines go too
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LIB = path.join(ROOT, 'src/lib/explorerTrust.js');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);

function lib() {
  try { return require(LIB); } catch (e) {
    throw new Error(`src/lib/explorerTrust.js does not load (ADR explorer-trust-lens/0001 Consequences): ${e.message}`);
  }
}

const OWN = 'a'.repeat(64);
const T = 'b'.repeat(64);
const U = 'c'.repeat(64);
const node = (key, author, own) => ({ tapestryKey: key, name: key, address: null, author, own });

function everyone() {
  const pairs = [
    { concept: node('c-own', OWN, true), superset: node('s-own', OWN, true), ownProperties: [] },
    { concept: node('c-trusted', T, false), superset: node('s-trusted', T, false), ownProperties: [] },
    { concept: node('c-below', U, false), superset: node('s-below', U, false), ownProperties: [] },
    { concept: node('c-none', null, true), superset: null, ownProperties: [] },
  ];
  const relationships = [
    { type: 'IS_THE_CONCEPT_FOR', from: 'c-below', to: 's-below', fromConcept: 'c-below', toConcept: 'c-below' },
    { type: 'IS_THE_CONCEPT_FOR', from: 'c-trusted', to: 's-trusted', fromConcept: 'c-trusted', toConcept: 'c-trusted' },
    { type: 'HAS_ELEMENT', from: 's-below', to: 'c-trusted', fromConcept: 'c-below', toConcept: 'c-trusted' },
    { type: 'IS_A_SUPERSET_OF', from: 's-own', to: 's-trusted', fromConcept: 'c-own', toConcept: 'c-trusted' },
  ];
  const joins = [
    { concepts: ['c-own', 'c-below'], items: [] },
    { concepts: ['c-own', 'c-trusted'], items: [] },
  ];
  return { pov: { name: 'everyone', observer: null, cutoff: null, scored: null }, kept: 4, leftOut: 0, pairs, relationships, joins };
}
function ownerRead(scored = true) {
  const e = everyone();
  const keep = scored ? ['c-own', 'c-trusted', 'c-none'] : ['c-own', 'c-none'];
  return { ...e, pov: { name: 'owner', observer: OWN, cutoff: 0.02, scored }, kept: keep.length, leftOut: 4 - keep.length, pairs: e.pairs.filter((p) => keep.includes(p.concept.tapestryKey)) };
}

test('TL1: a scored owner read gives own, trusted, untrusted and noAuthor, with counts', () => {
  const { trustVerdicts } = lib();
  const v = trustVerdicts(everyone(), ownerRead(true));
  assert(v.byKey['c-own'] === 'own', `c-own ${v.byKey['c-own']}`);
  assert(v.byKey['c-trusted'] === 'trusted', `c-trusted ${v.byKey['c-trusted']}`);
  assert(v.byKey['c-below'] === 'untrusted', `c-below ${v.byKey['c-below']}`);
  assert(v.byKey['c-none'] === 'noAuthor', `c-none ${v.byKey['c-none']}`);
  assert(show(v.counts) === show({ own: 1, trusted: 1, untrusted: 1, unknown: 0, noAuthor: 1 }), `counts ${show(v.counts)}`);
  assert(v.scored === true && v.cutoff === 0.02 && v.total === 4, `scored/cutoff/total ${show([v.scored, v.cutoff, v.total])}`);
});

test('TL2: with no owner read, or scored false or null, every other author is unknown, never untrusted', () => {
  const { trustVerdicts } = lib();
  for (const [label, owner] of [['no read', null], ['scored false', ownerRead(false)], ['scored null', { ...ownerRead(true), pov: { name: 'owner', scored: null, cutoff: 0.02 } }]]) {
    const v = trustVerdicts(everyone(), owner);
    assert(v.byKey['c-trusted'] === 'unknown' && v.byKey['c-below'] === 'unknown', `${label}: ${show(v.byKey)}`);
    assert(v.byKey['c-own'] === 'own' && v.byKey['c-none'] === 'noAuthor', `${label}: own and noAuthor need no score: ${show(v.byKey)}`);
    assert(v.counts.untrusted === 0 && v.counts.unknown === 2, `${label}: ${show(v.counts)}`);
  }
});

test('TL3: "only trusted" is offered only when the owner read is scored', () => {
  const { trustVerdicts, canShowOnlyTrusted } = lib();
  assert(canShowOnlyTrusted(trustVerdicts(everyone(), ownerRead(true))) === true, 'scored → offered');
  assert(canShowOnlyTrusted(trustVerdicts(everyone(), ownerRead(false))) === false, 'unscored → not offered');
  assert(canShowOnlyTrusted(trustVerdicts(everyone(), null)) === false, 'not read → not offered');
});

test('TL4: withoutUntrusted drops untrusted pairs and every relationship and join that touches them', () => {
  const { trustVerdicts, withoutUntrusted } = lib();
  const e = everyone();
  const out = withoutUntrusted(e, trustVerdicts(e, ownerRead(true)));
  assert(show(out.pairs.map((p) => p.concept.tapestryKey)) === show(['c-own', 'c-trusted', 'c-none']), `pairs ${show(out.pairs.map((p) => p.concept.tapestryKey))}`);
  assert(out.relationships.every((r) => r.fromConcept !== 'c-below' && r.toConcept !== 'c-below'), 'a relationship of c-below survived');
  assert(out.relationships.length === 2, `relationships ${out.relationships.length}`);
  assert(show(out.joins.map((j) => j.concepts)) === show([['c-own', 'c-trusted']]), `joins ${show(out.joins)}`);
  assert(e.pairs.length === 4, 'the input picture must not change');
});

test('TL5: withoutUntrusted on an unscored verdict returns the picture unchanged', () => {
  const { trustVerdicts, withoutUntrusted } = lib();
  const e = everyone();
  const out = withoutUntrusted(e, trustVerdicts(e, ownerRead(false)));
  assert(out.pairs.length === 4 && out.relationships.length === 4 && out.joins.length === 2, show([out.pairs.length, out.relationships.length, out.joins.length]));
});

test('TL6: every band has a label and a sentence; the caption names the owner\'s point of view', () => {
  const { TRUST_WORDS, BANDS, cardTrustName } = lib();
  assert(show(BANDS) === show(['own', 'trusted', 'untrusted', 'unknown', 'noAuthor']), `bands ${show(BANDS)}`);
  for (const b of BANDS) {
    assert(typeof TRUST_WORDS.band[b] === 'string' && TRUST_WORDS.band[b].length > 0, `no label for ${b}`);
    assert(cardTrustName(b).length > 0, `no card sentence for ${b}`);
  }
  assert(/owner/i.test(TRUST_WORDS.caption), `caption ${TRUST_WORDS.caption}`);
  assert(TRUST_WORDS.band.unknown !== TRUST_WORDS.band.untrusted, 'unknown and untrusted must read differently');
  assert(cardTrustName(null) === '', 'no band, no sentence');
});

test('TL7: pure CJS with zero requires and no literal pubkey', () => {
  const src = fs.readFileSync(LIB, 'utf8');
  assert(!/\brequire\(/.test(src) && !/^\s*import\s/m.test(src), 'explorerTrust.js must require and import nothing');
  assert(/module\.exports\s*=/.test(src), 'CJS module.exports');
  assert(!/[0-9a-f]{64}/.test(src), 'no literal pubkey (CLAUDE.md)');
});

test('TL8: a class thread through a hidden concept: both its lines go with it, and the showing line says so', () => {
  const { trustVerdicts, withoutUntrusted, TRUST_WORDS } = lib();
  const e = everyone();
  // trusted → below → own: a superset chain that runs through the concept below the cutoff.
  const chain = [
    { type: 'IS_A_SUPERSET_OF', from: 's-trusted', to: 's-below', fromConcept: 'c-trusted', toConcept: 'c-below' },
    { type: 'IS_A_SUPERSET_OF', from: 's-below', to: 's-own', fromConcept: 'c-below', toConcept: 'c-own' },
  ];
  const pic = { ...e, relationships: [...e.relationships, ...chain] };
  const out = withoutUntrusted(pic, trustVerdicts(pic, ownerRead(true)));
  assert(!out.relationships.some((r) => r.fromConcept === 'c-below' || r.toConcept === 'c-below'), `no line of the chain through c-below may stay: ${show(out.relationships)}`);
  const kept = e.relationships.filter((r) => r.fromConcept !== 'c-below' && r.toConcept !== 'c-below');
  assert(out.relationships.length === kept.length, `only lines that touch the hidden concept go: ${show(out.relationships)}`);
  assert(!out.relationships.some((r) => r.fromConcept === 'c-trusted' && r.toConcept === 'c-own'), 'no line is made up to bridge the gap');
  assert(/line/i.test(TRUST_WORDS.showing), `the showing line says lines go too: ${TRUST_WORDS.showing}`);
  assert(TRUST_WORDS.band.untrusted !== 'Below the trust cutoff', 'an author with no score at all is not "below" anything: the band says not trusted');
});

async function run() {
  let pass = 0; let fail = 0;
  for (const t of tests) {
    try { await t.fn(); console.log(`  ✓ ${t.name}`); pass++; } catch (err) { console.log(`  ✗ ${t.name}`); console.log(`      ${err.message}`); fail++; }
  }
  return { pass, fail };
}
module.exports = { run };
