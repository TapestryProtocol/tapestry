'use strict';
/**
 * The graph story graph-operations-first-slice #54's suites check (its test plan; ADR graph-operations-first-slice/0054):
 * test/helpers/fieldGraph.js's graph, with one break or more of each of rules 2 to 5 added, for test/helpers/graphFake.js.
 *
 * Rule 2, relationship-type-allowed: the relationship type concept, 39998:<TA>:relationship-type, declares CITES (as
 * test/helpers/graphOpsSuite.js's seedGraph() declares it). rover CITES fido, a declared type. rover, fido and rex MENTION
 * each other in a ring of three links, an undeclared type. Four undeclared types have one link each, between fido and rex,
 * their names holding a colon (HAS:COLON), a plus (A+B), a space (WITH SPACE) and a backtick (BACK`TICK).
 *
 * Rule 3, field-mark-allowed, the first set's marks: dog's breed (a good mark); dog's retired (a field that left the
 * schema: unknown-field); dog's weight, whose field the schema now says holds an object (not-plain); dog's age, whose node
 * no longer hangs on dog's section (mark-without-field); dog's name and otherDog's name (each property-taken: two nodes
 * yield dog_name); and weird's color, whose node also hangs on otherWeird's section (unusable-name, once for each).
 *
 * Rule 4, concept-slug-unique: three of the instance's own concept headers, lamp (slug lamp, key lamp), lamp two (slug
 * lamp, key lantern) and torch (slug torch, key lantern); and another author's header slugged lamp.
 *
 * Rule 5, class-thread-acyclic, sets each with an address unless said: Selfie, under dog's superset and under itself;
 * Ping, under widget's superset, and Pong, under Ping, with Ping under Pong, the link from Pong to Ping held twice;
 * Tri A under pet's superset, Tri B under rock's, Tri C under cat's, with Tri A over Tri B, Tri B over Tri C and Tri C
 * over Tri A; and Card, with no address, under Ping and over Ping.
 *
 * keys holds fieldGraph's keys and these: relationshipType, lamp, lampTwo, torch, otherLamp, Selfie, Ping, Pong,
 * 'Tri A', 'Tri B', 'Tri C', Card. names maps each tapestryKey here back to its name.
 */

const crypto = require('crypto');
const path = require('path');
const FG = require('./fieldGraph');
const { writeState } = require('./graphFake');

const { TA, OTHER } = FG;
const ODD_TYPES = Object.freeze(['HAS:COLON', 'A+B', 'WITH SPACE', 'BACK`TICK']);

function rulesCheckGraph() {
  const seed = FG.seedFields({
    dogFields: { ...FG.DOG_FIELDS, weight: { type: 'object', properties: { kilos: { type: 'number' } } } },
    marks: [['dog', 'breed'], ['dog', 'retired'], ['dog', 'weight'], ['dog', 'age'], ['dog', 'name'], ['otherDog', 'name'], ['weird', 'color']],
    unhook: [['dog', 'age']],
  });
  const s = seed.state;
  const keys = { ...seed.keys };
  const byKey = (k) => s.nodes.find((n) => n.props.tapestryKey === k);
  const add = (labels, props) => { const n = { eid: s.nextEid++, labels: [...labels], props: { ...props, tapestryKey: crypto.randomUUID() } }; s.nodes.push(n); return n; };
  const link = (a, type, b) => { s.rels.push({ eid: s.nextEid++, type, from: a.eid, to: b.eid, props: {} }); };
  const tag = (n, type, value) => { const t = add(['NostrEventTag', 'TapestryNode'], { type, value, uuid: `${n.eid}_${type}` }); link(n, 'HAS_TAG', t); return t; };
  const named = (name, n) => { keys[name] = n.props.tapestryKey; return n; };

  // ── rule 2 ──
  const rtHeader = named('relationshipType', add(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: `39998:${TA}:relationship-type`, name: 'relationship type' }));
  const rtSuperset = add(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: `39999:${TA}:relationship-type-superset`, name: 'relationship types' });
  link(rtHeader, 'IS_THE_CONCEPT_FOR', rtSuperset);
  const cites = add(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: `39999:${TA}:cites`, name: 'cites' });
  tag(cites, 'json', JSON.stringify({ word: { slug: 'CITES', name: 'cites', wordTypes: ['word', 'relationshipType'] }, relationshipType: { slug: 'CITES', alias: 'CITES', name: 'cites', category: 'custom', nodeFromType: 'node', nodeToType: 'node' } }));
  link(rtSuperset, 'HAS_ELEMENT', cites);
  const rover = byKey(keys.rover);
  const fido = byKey(keys.fido);
  const rex = byKey(keys.rex);
  link(rover, 'CITES', fido);
  link(rover, 'MENTIONS', fido);
  link(fido, 'MENTIONS', rex);
  link(rex, 'MENTIONS', rover);
  for (const t of ODD_TYPES) link(fido, t, rex);

  // ── rule 3: weird's color node hangs on otherWeird's section too ──
  link(byKey(keys.weirdProp.color), 'IS_A_PROPERTY_OF', byKey(keys.otherWeirdPp));

  // ── rule 4 ──
  const header = (name, author, slug, oKey) => named(name, add(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
    uuid: `39998:${author}:${slug}-${name.toLowerCase()}`, name, pubkey: author, kind: 39998,
  }));
  for (const [name, author, slug, oKey] of [['lamp', TA, 'lamp', 'lamp'], ['lampTwo', TA, 'lamp', 'lantern'], ['torch', TA, 'torch', 'lantern'], ['otherLamp', OTHER, 'lamp', 'lamp']]) {
    const h = header(name, author, slug, oKey);
    tag(h, 'json', JSON.stringify({ conceptHeader: { oNames: { singular: name, plural: `${name}s` }, oSlugs: { singular: slug, plural: `${slug}s` }, oKeys: { singular: oKey, plural: `${oKey}s` } } }));
  }

  // ── rule 5 ──
  const set = (name, address = true) => named(name, add(address ? ['NostrEvent', 'ListItem', 'Set', 'TapestryNode'] : ['Set', 'TapestryNode'], address ? { uuid: `39999:${TA}:${name.toLowerCase().replace(/ /g, '-')}`, name } : { name }));
  const under = (parent, child) => link(parent, 'IS_A_SUPERSET_OF', child);
  const sup = (c) => byKey(keys[`${c}Superset`]);
  const selfie = set('Selfie');
  under(sup('dog'), selfie);
  under(selfie, selfie);
  const ping = set('Ping');
  const pong = set('Pong');
  under(sup('widget'), ping);
  under(ping, pong);
  under(pong, ping);
  under(pong, ping);
  const triA = set('Tri A');
  const triB = set('Tri B');
  const triC = set('Tri C');
  under(sup('pet'), triA);
  under(sup('rock'), triB);
  under(sup('cat'), triC);
  under(triA, triB);
  under(triB, triC);
  under(triC, triA);
  const card = set('Card', false);
  under(ping, card);
  under(card, ping);

  const names = {};
  for (const [name, k] of Object.entries(keys)) if (typeof k === 'string') names[k] = name;
  return {
    state: s,
    keys,
    names,
    /** Write the state to <dir>/graph.json and return its path. */
    file(dir) { const f = path.join(dir, 'graph.json'); writeState(f, s); return f; },
  };
}

module.exports = { rulesCheckGraph, ODD_TYPES, TA, OTHER };
