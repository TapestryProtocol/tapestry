'use strict';
/**
 * The graph story dlist-watchlist #3's suites seed for test/helpers/graphFake.js: graph list-misfits (ADR
 * dlist-watchlist/0003). It starts from test/helpers/membershipGraph.js's seed, whose header says what it holds:
 * beagle (rabbit breed's stand-in: its schema requires a beagle section with a name, a slug and a description), gadget
 * (its section requires name, slug and size, an integer, takes color only as red or green, and nothing else) with
 * gizmo, gadgetPet and twoFaced, scroll (no schema), and the elements whose JSON can't be read or that have none.
 *
 * To that it adds:
 *   dutch    OTHER's letter "Dutch", its JSON only { "name": "Dutch" }, in no concept, as Vinney's Dutch reached the
 *            owner's instance (stories dlist-watchlist #1 and #2 seed it the same way)
 *   lop      OTHER's letter "Lop", its JSON { "name": "Lop" }, in beagle by its letter's own z tag: an import's element
 *            with no beagle section anywhere, never added with tolerate
 *   OTHER's NostrUser, scored OTHER_SCORE (0.2, above the 0.05 cutoff), as the watchlist adopts only items whose author
 *            ranks: so OTHER's elements count from the owner's point of view. Nobody else is scored, so the admin's
 *            and the stranger's elements are left out of it.
 *
 * → membershipGraph's seed ({ state, keys, uuids, file, … }) with keys.dutch, keys.lop and keys.otherUser.
 */

const crypto = require('crypto');
const C = require('./conceptGraph');
const M = require('./membershipGraph');

const { OTHER } = M;
const OTHER_SCORE = 0.2;
const DUTCH = '00000000-0000-4000-8000-0000000000f1';
const DUTCH_UUID = `39999:${OTHER}:dutch-0a1b2c3d`;
const DUTCH_LETTER = JSON.stringify({ name: 'Dutch' });
const DUTCH_DESC = 'A small rabbit breed with a white blaze and saddle';
const LOP = '00000000-0000-4000-8000-0000000000e1';
const OTHER_USER = '00000000-0000-4000-8000-0000000000d1';

/** One of OTHER's letters, with its tags d, name, the extra ones and json. */
function letterNode(s, { key, d, name, json, extraTags = [], tagKey }) {
  const uuid = `39999:${OTHER}:${d}`;
  const node = {
    eid: s.nextEid++,
    labels: ['NostrEvent', 'ListItem', 'TapestryNode'],
    props: { uuid, kind: 39999, pubkey: OTHER, name, created_at: 1763000000, id: crypto.createHash('sha256').update(`event ${uuid}`).digest('hex'), tapestryKey: key },
  };
  s.nodes.push(node);
  [['d', d], ['name', name], ...extraTags, ['json', json]].forEach((t, i) => {
    const tag = { eid: s.nextEid++, labels: ['NostrEventTag', 'TapestryNode'], props: { uuid: C.tagUuid(uuid, t, i), type: t[0], value: t[1], tapestryKey: tagKey(i) } };
    s.nodes.push(tag);
    s.rels.push({ eid: s.nextEid++, type: 'HAS_TAG', from: node.eid, to: tag.eid, props: {} });
  });
  return node;
}

/** membershipGraph's seed, with Dutch, Lop and OTHER's score. */
async function seedMisfits() {
  const seed = await M.seedMemberships();
  const s = seed.state;
  const k = seed.keys;
  letterNode(s, { key: DUTCH, d: 'dutch-0a1b2c3d', name: 'Dutch', json: DUTCH_LETTER, tagKey: (i) => `00000000-0000-4000-8000-0000000000f${i + 2}` });
  const beagle = s.nodes.find((n) => n.props.tapestryKey === k.beagle);
  const sup = s.nodes.find((n) => n.props.tapestryKey === k.beagleSuperset);
  const lop = letterNode(s, { key: LOP, d: 'lop-1a2b3c4d', name: 'Lop', json: JSON.stringify({ name: 'Lop' }), extraTags: [['z', beagle.props.uuid]], tagKey: (i) => `00000000-0000-4000-8000-0000000000e${i + 2}` });
  s.rels.push({ eid: s.nextEid++, type: 'HAS_ELEMENT', from: sup.eid, to: lop.eid, props: {} });
  s.nodes.push({ eid: s.nextEid++, labels: ['NostrUser', 'TapestryNode'], props: { pubkey: OTHER, influence: OTHER_SCORE, tapestryKey: OTHER_USER } });
  k.dutch = DUTCH;
  k.lop = LOP;
  k.otherUser = OTHER_USER;
  return seed;
}

module.exports = { seedMisfits, OTHER, OTHER_SCORE, DUTCH, DUTCH_UUID, DUTCH_LETTER, DUTCH_DESC, LOP };
