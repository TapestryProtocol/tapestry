'use strict';
/**
 * The graph story graph-operations-first-slice #49's suites seed for test/helpers/graphFake.js (ADR
 * graph-operations-first-slice/0049: graph add-to-concept and remove-from-concept take a concept header). It starts
 * from add-to-concept's seed, test/helpers/membershipGraph.js, which says what it holds (beagle, pet with walkers and
 * lapPets, gadget whose schema wants size, an integer, dog, golden retriever, json-data-type, relationship, word, the
 * twelve firmware concepts, other authors' headers, and the rest), and changes it where a concept header is the node:
 *
 *   concept-header  every header the assistant authored is an element of the concept-header concept, directly under its
 *                   superset, as create-concept and a firmware reinstall's pass 1d½ leave them (beagle, pet, mouse, cat,
 *                   json-data-type, relationship, golden retriever, the firmware headers already were). The seed's
 *                   base leaves the assistant's other headers in no concept, found only by their labels. Other
 *                   authors' headers stay so here (relay, OTHER's word and set, the widgets but claimedHeader), as an
 *                   import leaves them before the next reinstall: Decision 1's "found by label" is reached, and the
 *                   relay's header, once in pet, is a header whose only concept is pet (ADR 0049 Amendment 1, item 1;
 *                   HA21)
 *   nodeType        firmware's node-type concept (39998:<TA>:node-type), its header's JSON the file's, and its
 *                   superset, which holds word's header: the firmware manifest's elements.node-types existing-node
 *                   { concept: word, core-node-type: concept-header }, as install's pass 1c wires it, with no section
 *   dogBreed        firmware's dog-breed concept, the same, whose superset holds golden retriever's header: the
 *                   manifest's elements.dog-breeds existing-node { concept: golden-retriever } (pass 1c)
 *   claimedHeader   the second widget header, another author's (keys.widgets[1]), an element of pet directly under its
 *                   superset, its letter carrying a z naming pet's header: a membership their letter claims (AC4's
 *                   author-claim). It is also an element of the concept-header concept, as a reinstall's pass 1d½
 *                   leaves it, so pet isn't its last concept and the guard node-has-a-concept, which judges a header
 *                   like any node (ADR 0049 Amendment 1, item 1), leaves the author's claim to apply, as story 22's RM39
 *                   has the guard answer first for any node's last concept
 *
 * keys gains nodeType, nodeTypeSuperset, dogBreed, dogBreedSuperset, claimedHeader and conceptHeaderSuperset; uuids the
 * same where a node has an address. Nothing else of the base seed changes.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const MG = require('./membershipGraph');
const C = require('./conceptGraph');

const { TA, OTHER } = MG;
const ROOT = path.resolve(__dirname, '..', '..');
const FIRMWARE = path.join(ROOT, 'firmware/versions/v1.0.0/concepts');

const hex = (x) => crypto.createHash('sha256').update(String(x)).digest('hex');
const fwJson = (...parts) => JSON.parse(fs.readFileSync(path.join(FIRMWARE, ...parts), 'utf8'));

async function seedHeaderElements() {
  const seed = await MG.seedMemberships();
  const s = seed.state;
  const keys = seed.keys;
  const uuids = seed.uuids;

  const add = (labels, props) => { const n = { eid: s.nextEid++, labels: [...new Set(labels)], props: { ...props } }; if (!n.props.tapestryKey) n.props.tapestryKey = crypto.randomUUID(); s.nodes.push(n); return n; };
  const link = (a, type, b) => { s.rels.push({ eid: s.nextEid++, type, from: a.eid, to: b.eid, props: {} }); };
  const has = (a, type, b) => s.rels.some((r) => r.from === a.eid && r.to === b.eid && r.type === type);
  const nodeOf = (key) => s.nodes.find((n) => n.props.tapestryKey === key) || null;
  const named = (name, n) => { keys[name] = n.props.tapestryKey; if (n.props.uuid) uuids[name] = n.props.uuid; return n; };
  const tagCount = (node) => s.rels.filter((r) => r.from === node.eid && r.type === 'HAS_TAG').length;
  const tag = (node, t, i) => {
    const props = { uuid: C.tagUuid(node.props.uuid || node.props.tapestryKey, t, i), type: t[0], value: t[1] === undefined ? '' : t[1], tapestryKey: crypto.randomUUID() };
    if (t[2]) props.value1 = t[2];
    link(node, 'HAS_TAG', add(['NostrEventTag', 'TapestryNode'], props));
  };
  /** A node as the import leaves the assistant's event: NostrEvent, ListHeader or ListItem, an id, its tags. */
  const letter = ({ uuid, kind = 39999, tags, roleLabels = [] }) => {
    const nameTag = tags.find((t) => t[0] === 'name') || tags.find((t) => t[0] === 'names') || [];
    const n = add(['NostrEvent', kind === 39998 ? 'ListHeader' : 'ListItem', ...roleLabels, 'TapestryNode'], { uuid, kind, pubkey: TA, name: nameTag[1] || '', created_at: 1763000000, id: hex(`event ${uuid}`) });
    tags.forEach((t, i) => tag(n, t, i));
    return n;
  };
  /** A firmware concept as install leaves one: its header, its JSON the file's, and its superset. */
  const fwConcept = (slug, name) => {
    const json = fwJson(slug, 'concept-header.json');
    const header = named(name, letter({ uuid: `39998:${TA}:${slug}`, kind: 39998, tags: [['d', slug], ['names', json.conceptHeader.oNames.singular, json.conceptHeader.oNames.plural], ['slug', slug], ['json', JSON.stringify(json)]], roleLabels: ['ConceptHeader'] }));
    const superset = named(`${name}Superset`, letter({ uuid: `39999:${TA}:${slug}-superset`, tags: [['d', `${slug}-superset`], ['name', `superset for the concept of ${json.conceptHeader.oNames.plural}`]], roleLabels: ['Superset'] }));
    link(header, 'IS_THE_CONCEPT_FOR', superset);
    return { header, superset };
  };

  const chSup = named('conceptHeaderSuperset', nodeOf(keys.supersets['concept-header']));
  if (!chSup) throw new Error("headerElementGraph: the base seed has no concept-header concept's superset");

  // ── firmware's own header memberships (the manifest's elements, install's pass 1c) ──
  const nodeType = fwConcept('node-type', 'nodeType');
  link(nodeType.superset, 'HAS_ELEMENT', nodeOf(keys.word));
  const dogBreed = fwConcept('dog-breed', 'dogBreed');
  link(dogBreed.superset, 'HAS_ELEMENT', nodeOf(keys.goldenRetriever));

  // ── the concept-header concept holds every header the assistant authored ──
  for (const n of s.nodes.filter((x) => x.labels.includes('ConceptHeader') && x.props.pubkey === TA)) {
    if (!has(chSup, 'HAS_ELEMENT', n)) link(chSup, 'HAS_ELEMENT', n);
  }

  // ── another author's header in pet, which their letter claims ──
  const petSup = nodeOf(keys.petSuperset);
  const claimed = named('claimedHeader', nodeOf(keys.widgets[1]));
  link(petSup, 'HAS_ELEMENT', claimed);
  link(chSup, 'HAS_ELEMENT', claimed);
  tag(claimed, ['z', nodeOf(keys.pet).props.uuid], tagCount(claimed));

  return { ...seed, state: s, keys, uuids };
}

module.exports = { TA, OTHER, seedHeaderElements };
