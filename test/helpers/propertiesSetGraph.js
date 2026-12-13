'use strict';
/**
 * A concept's Properties Set, read and shaped over a test/helpers/graphFake.js state — story
 * graph-operations-first-slice #127 (ADR graph-operations-first-slice/0127, Decision 1). The suites that hold the story
 * read what Decision 1 calls "in line" through this file, never through the code under test, so the oracle can't drift
 * with the implementation.
 *
 * Decision 1: for a concept whose header is keyed h, its Properties Set ps (a node an IS_THE_PROPERTIES_SET_FOR link
 * starts at and ends at h) is in line when (a) ps carries the label Set; (b) an IS_A_SUPERSET_OF link runs to ps directly
 * from property's superset; (c) a HAS_ELEMENT link runs from ps to each node of the concept's property tree: the primary
 * property (IS_THE_PRIMARY_PROPERTY_FOR → h, labelled Property) and every Property that reaches it by IS_A_PROPERTY_OF.
 * A HAS_ELEMENT from ps to a node outside the tree is an extra.
 *
 *   propertiesSetsOf(s, header)            the tapestryKeys of the header's Properties Sets, sorted
 *   treeOf(s, header)                      the tapestryKeys of the concept's property tree, sorted
 *   stateOf(s, header, propertySuperset)   [{ ps, labelled, linked, missing: [key], extras: [key], elements: [key] }]
 *   inLine(s, header, propertySuperset)    whether the header has a Properties Set and every one of them is in line
 *   align(s, header, propertySuperset)     makes each of the header's Properties Sets in line, by hand, as the migration
 *                                          would leave it (test fixtures only: a refusal's or a check's starting graph)
 *   propertySupersetOf(s, ta)              the tapestryKey of the superset of the concept at 39998:<ta>:property
 *   addFirmwarePropertiesSet(s, { ta, slug, primary })
 *                                          gives a firmware concept of the seed (a header and its superset) a Properties
 *                                          Set and, unless primary is false, a primary property, as firmware's target
 *                                          makes them (src/firmware/target.js through K.conceptNodes): ListItem, not
 *                                          Set; the Properties Set an element of properties-set's superset; the primary
 *                                          property labelled Property, an element of primary-property's and property's
 *                                          supersets → { ps, pp }
 *   addProperty(s, { parent, name, author, labels, propertySuperset })
 *                                          a property node IS_A_PROPERTY_OF parent, as add-property's catching up
 *                                          leaves one (a direct element of property's superset when given) → key
 *   addPropertiesSet(s, { header, author, labels })
 *                                          a second Properties Set for a header → key
 *   inLinePropertiesSet(s, { header, parent, ta, d, element })
 *                                          a Properties Set for a header that has none, as the migration leaves one:
 *                                          lettered, labelled Set, under `parent` (property's superset) by
 *                                          IS_A_SUPERSET_OF, holding `element` when given → key (for the set writes'
 *                                          refusals over graphs that hold no Properties Set, such as classThreadSeed's)
 *   setUnder(s, { parent, ta, name })      a lettered set under `parent`, as an older link-set could have put one under a
 *                                          Properties Set → key
 */

const crypto = require('crypto');

const PS_LINK = 'IS_THE_PROPERTIES_SET_FOR';
const PP_LINK = 'IS_THE_PRIMARY_PROPERTY_FOR';
const OF = 'IS_A_PROPERTY_OF';
const PROP = 'IS_A_SUPERSET_OF';
const TERM = 'HAS_ELEMENT';
const INIT = 'IS_THE_CONCEPT_FOR';

const node = (s, k) => s.nodes.find((n) => n.props && n.props.tapestryKey === k) || null;
const eidOf = (s, k) => { const n = node(s, k); return n ? n.eid : null; };
const keyOfEid = (s, eid) => { const n = s.nodes.find((x) => x.eid === eid); return n ? n.props.tapestryKey : null; };
const byEid = (s, eid) => s.nodes.find((x) => x.eid === eid) || null;
const sorted = (xs) => [...new Set(xs)].sort();

function propertiesSetsOf(s, header) {
  const h = eidOf(s, header);
  return sorted(s.rels.filter((r) => r.type === PS_LINK && r.to === h).map((r) => keyOfEid(s, r.from)).filter(Boolean));
}

function treeOf(s, header) {
  const h = eidOf(s, header);
  const pps = s.rels.filter((r) => r.type === PP_LINK && r.to === h).map((r) => byEid(s, r.from)).filter((n) => n && n.labels.includes('Property'));
  const seen = new Set();
  const q = [];
  for (const pp of pps) { seen.add(pp.eid); q.push(pp.eid); }
  while (q.length) {
    const at = q.shift();
    for (const r of s.rels) {
      if (r.type !== OF || r.to !== at || seen.has(r.from)) continue;
      const n = byEid(s, r.from);
      if (!n || !n.labels.includes('Property')) continue;
      seen.add(n.eid);
      q.push(n.eid);
    }
  }
  return sorted([...seen].map((e) => keyOfEid(s, e)));
}

function stateOf(s, header, propertySuperset) {
  const tree = treeOf(s, header);
  const sup = eidOf(s, propertySuperset);
  return propertiesSetsOf(s, header).map((ps) => {
    const e = eidOf(s, ps);
    const n = byEid(s, e);
    const elements = sorted(s.rels.filter((r) => r.type === TERM && r.from === e).map((r) => keyOfEid(s, r.to)));
    return {
      ps,
      labelled: n.labels.includes('Set'),
      linked: s.rels.some((r) => r.type === PROP && r.from === sup && r.to === e),
      parentLinks: s.rels.filter((r) => r.type === PROP && r.from === sup && r.to === e).length,
      missing: tree.filter((k) => !elements.includes(k)),
      extras: elements.filter((k) => !tree.includes(k)),
      elements,
    };
  });
}

function inLine(s, header, propertySuperset) {
  const st = stateOf(s, header, propertySuperset);
  return st.length > 0 && st.every((x) => x.labelled && x.linked && x.missing.length === 0);
}

function align(s, header, propertySuperset) {
  const sup = eidOf(s, propertySuperset);
  if (sup === null) throw new Error('align: no property superset in the state');
  for (const x of stateOf(s, header, propertySuperset)) {
    const n = node(s, x.ps);
    if (!n.labels.includes('Set')) n.labels.push('Set');
    if (!x.linked) s.rels.push({ eid: s.nextEid++, type: PROP, from: sup, to: n.eid, props: {} });
    for (const k of x.missing) s.rels.push({ eid: s.nextEid++, type: TERM, from: n.eid, to: eidOf(s, k), props: {} });
  }
  return s;
}

function propertySupersetOf(s, ta) {
  const h = s.nodes.find((n) => n.props && n.props.uuid === `39998:${ta}:property` && !n.labels.includes('NostrEventTag'));
  if (!h) return null;
  const r = s.rels.find((x) => x.type === INIT && x.from === h.eid);
  return r ? keyOfEid(s, r.to) : null;
}

const supersetAt = (s, ta, slug) => s.nodes.find((n) => n.props && n.props.uuid === `39999:${ta}:${slug}-superset`) || null;

function lettered(s, { uuid, labels, name, author, tags = [] }) {
  const n = { eid: s.nextEid++, labels: ['NostrEvent', ...labels, 'TapestryNode'], props: { uuid, kind: 39999, pubkey: author, name, created_at: 1763000000, id: crypto.createHash('sha256').update(`event ${uuid}`).digest('hex'), tapestryKey: crypto.randomUUID() } };
  s.nodes.push(n);
  tags.forEach((t, i) => {
    const tn = { eid: s.nextEid++, labels: ['NostrEventTag', 'TapestryNode'], props: { uuid: crypto.createHash('sha256').update(`${uuid}:${t.join(',')}:${i}`).digest('hex'), type: t[0], value: t[1] === undefined ? '' : String(t[1]), tapestryKey: crypto.randomUUID() } };
    s.nodes.push(tn);
    s.rels.push({ eid: s.nextEid++, type: 'HAS_TAG', from: n.eid, to: tn.eid, props: {} });
  });
  return n;
}

function addFirmwarePropertiesSet(s, { ta, slug, primary = true }) {
  const header = s.nodes.find((n) => n.props && n.props.uuid === `39998:${ta}:${slug}` && !n.labels.includes('NostrEventTag'));
  if (!header) throw new Error(`addFirmwarePropertiesSet: no header at 39998:${ta}:${slug}`);
  const json = { word: { slug: `the-set-of-properties-for-the-concept-of-${slug}s`, name: `the set of properties for the concept of ${slug}s`, wordTypes: ['word', 'set', 'propertiesSet'] }, set: { slug: `properties-for-the-concept-of-${slug}s`, name: `properties for the concept of ${slug}s` }, propertiesSet: {} };
  const ps = lettered(s, { uuid: `39999:${ta}:${slug}-properties`, labels: ['ListItem'], name: json.word.name, author: ta, tags: [['d', `${slug}-properties`], ['name', json.word.name], ['z', `39998:${ta}:properties-set`], ['json', JSON.stringify(json)]] });
  s.rels.push({ eid: s.nextEid++, type: PS_LINK, from: ps.eid, to: header.eid, props: {} });
  const psSup = supersetAt(s, ta, 'properties-set');
  if (psSup) s.rels.push({ eid: s.nextEid++, type: TERM, from: psSup.eid, to: ps.eid, props: {} });
  let pp = null;
  if (primary) {
    const pj = { word: { slug: `primary-property-for-the-concept-of-${slug}s`, name: `primary property for the concept of ${slug}s`, wordTypes: ['word', 'property', 'primaryProperty'] }, property: { key: slug, type: 'object' }, primaryProperty: {} };
    pp = lettered(s, { uuid: `39999:${ta}:${slug}-primary-property`, labels: ['ListItem', 'Property'], name: pj.word.name, author: ta, tags: [['d', `${slug}-primary-property`], ['name', pj.word.name], ['z', `39998:${ta}:primary-property`], ['json', JSON.stringify(pj)]] });
    s.rels.push({ eid: s.nextEid++, type: PP_LINK, from: pp.eid, to: header.eid, props: {} });
    for (const m of ['primary-property', 'property']) { const sup = supersetAt(s, ta, m); if (sup) s.rels.push({ eid: s.nextEid++, type: TERM, from: sup.eid, to: pp.eid, props: {} }); }
  }
  return { ps: ps.props.tapestryKey, pp: pp ? pp.props.tapestryKey : null };
}

function addProperty(s, { parent, name, author, labels = ['ListItem', 'Property'], propertySuperset = null }) {
  const p = node(s, parent);
  const d = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${crypto.createHash('sha256').update(String(p.props.uuid)).digest('hex').slice(0, 8)}`;
  const json = { word: { slug: d, name, wordTypes: ['word', 'property'] }, property: { key: name, type: 'string' } };
  const n = lettered(s, { uuid: `39999:${author}:${d}`, labels, name, author, tags: [['d', d], ['name', name], ['json', JSON.stringify(json)]] });
  s.rels.push({ eid: s.nextEid++, type: OF, from: n.eid, to: p.eid, props: {} });
  if (propertySuperset) s.rels.push({ eid: s.nextEid++, type: TERM, from: eidOf(s, propertySuperset), to: n.eid, props: {} });
  return n.props.tapestryKey;
}

function addPropertiesSet(s, { header, author, labels = ['ListItem'], d }) {
  const h = node(s, header);
  const n = lettered(s, { uuid: `39999:${author}:${d}`, labels, name: `another set of properties (${d})`, author, tags: [['d', d], ['name', `another set of properties (${d})`]] });
  s.rels.push({ eid: s.nextEid++, type: PS_LINK, from: n.eid, to: h.eid, props: {} });
  return n.props.tapestryKey;
}

function inLinePropertiesSet(s, { header, parent, ta, d, element = null }) {
  const h = node(s, header);
  const n = lettered(s, { uuid: `39999:${ta}:${d}`, labels: ['ListItem', 'Set'], name: `the set of properties (${d})`, author: ta, tags: [['d', d], ['name', `the set of properties (${d})`]] });
  s.rels.push({ eid: s.nextEid++, type: PS_LINK, from: n.eid, to: h.eid, props: {} });
  if (parent) s.rels.push({ eid: s.nextEid++, type: PROP, from: eidOf(s, parent), to: n.eid, props: {} });
  if (element) s.rels.push({ eid: s.nextEid++, type: TERM, from: n.eid, to: eidOf(s, element), props: {} });
  return n.props.tapestryKey;
}

function setUnder(s, { parent, ta, name }) {
  const d = `set-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const n = lettered(s, { uuid: `39999:${ta}:${d}`, labels: ['ListItem', 'Set'], name, author: ta, tags: [['d', d], ['name', name], ['s', node(s, parent).props.uuid]] });
  s.rels.push({ eid: s.nextEid++, type: PROP, from: eidOf(s, parent), to: n.eid, props: {} });
  return n.props.tapestryKey;
}

module.exports = { inLinePropertiesSet, setUnder, PS_LINK, PP_LINK, propertiesSetsOf, treeOf, stateOf, inLine, align, propertySupersetOf, addFirmwarePropertiesSet, addProperty, addPropertiesSet };
