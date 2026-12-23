import {
  chainsOf, drawable, effectsOf, lineLabel, recordedName, setEndsOf, splitTypes, titleOf, titleParts,
} from '@tapestry/explorerRecent';
import { layout, partsOf } from '@tapestry/explorerRecentPicture';
import { RECENT } from '@tapestry/explorerWords';
import { readPageResult } from './readAll';

/**
 * What the Recent page reads besides the change entries: names, descriptions and neighbours as they are now, from the
 * graph's own reads, through everyone's view so nothing an activity did is left out. A read that is refused (401, 403) or
 * fails throws { refused } or { failure }; the page shows either.
 *
 *   readHistory(query)            one page of change entries: { entries, cursor }
 *   readTypes()                   { concept, names: Map(type → words), keys: [key], reserved: Set, concepts: Set }: the relationship types,
 *                                 the concept that declares them, and the key of every concept, which no lookup tells apart
 *   readNodes(keys)               Map(key → { exists, name })
 *   titlesOf(activities, types)   Map(activity id → title)
 *   readActivity(activity, types) everything the page shows of one activity, see there
 */

const READS = {
  history: '/api/tapestry/graph/history',
  types: '/api/tapestry/graph/list-relationship-types',
  concepts: '/api/tapestry/graph/list-concepts',
  elements: '/api/tapestry/graph/list-elements',
  nodes: '/api/tapestry/graph/lookup-nodes',
  node: '/api/tapestry/graph/describe-node',
  nodeConcepts: '/api/tapestry/graph/list-node-concepts',
  nodeLinks: '/api/tapestry/graph/list-node-relationships',
};
const ROWS = 8;
const AROUND = 6; // changed nodes whose neighbours are drawn
const NEAR = 3; // neighbours drawn for each
const HELD = { concepts: 8, elements: 30, linked: 16 };
const LOOKUP = 100;
const CONCEPT_PAGES = 20;

async function read(path, query) {
  const res = await readPageResult(path, query, null);
  if (!res.data) throw res;
  return res.data;
}

// A node can be gone by the time its part of the page is read; that part is then left out, and nothing else.
// What the app files its own building blocks under: it says nothing of what a node is about.
const WIRING = ['word', 'set', 'superset', 'property'];
const maybe = (promise) => promise.catch((e) => { if (e && e.refused) throw e; return null; });
const everyone = { pov: 'everyone' };

export const readHistory = (query) => read(READS.history, query);

async function readConcepts() {
  const all = new Set();
  let cursor = null;
  for (let page = 0; page < CONCEPT_PAGES; page += 1) {
    const got = await read(READS.concepts, { limit: 200, ...everyone, ...(cursor ? { cursor } : null) });
    got.concepts.forEach((c) => all.add(c.tapestryKey));
    cursor = got.cursor;
    if (!cursor) break;
  }
  return all;
}

export async function readTypes() {
  const [{ concept, types, reserved }, concepts] = await Promise.all([read(READS.types, {}), readConcepts()]);
  const declared = types.filter((t) => t.element);
  return {
    concept: concept && concept.found ? concept.tapestryKey : null,
    names: new Map(declared.filter((t) => t.element.name).map((t) => [t.type, t.element.name])),
    keys: declared.map((t) => t.element.tapestryKey),
    reserved: new Set(reserved),
    concepts,
  };
}

export async function readNodes(keys) {
  const all = [...new Set(keys)].filter(Boolean);
  const pages = [];
  for (let i = 0; i < all.length; i += LOOKUP) pages.push(all.slice(i, i + LOOKUP));
  const answers = await Promise.all(pages.map((page) => read(READS.nodes, [...page.map((k) => ['nodes', k]), ['pov', 'everyone']])));
  return new Map(answers.flatMap((a) => a.nodes).map((n) => [n.tapestryKey, n]));
}

const nameIn = (nodes, key) => { const n = nodes.get(key); return n && n.exists ? n.name || n.workedOutName || null : null; };

/** The concept each of an activity's supersets belongs to, by the superset's key. A node's place never changes, so each is read once. */
const homes = new Map();
async function homesOf(activities) {
  const keys = [...new Set(activities.flatMap(setEndsOf))].filter((k) => !homes.has(k));
  await Promise.all(keys.map(async (key) => {
    const got = await maybe(read(READS.nodeLinks, { node: key, types: 'IS_THE_CONCEPT_FOR', limit: 1, ...everyone }));
    const [at] = got ? got.in.relationships : [];
    if (got) homes.set(key, at ? at.from : null);
  }));
  return new Map([...homes].filter(([, concept]) => concept));
}

export async function titlesOf(activities, types) {
  const at = await homesOf(activities);
  const parts = activities.map((a) => {
    const effects = effectsOf(a, at);
    return { a, effects, parts: titleParts(a, effects, types.concept) };
  });
  const nodes = await readNodes(parts.flatMap((p) => p.parts.keys || []));
  return new Map(parts.map((p) => [p.a.id, titleOf(p.parts, p.effects, (k) => nameIn(nodes, k))]));
}

async function conceptOf(key) {
  const got = await maybe(read(READS.concepts, { concept: key, counts: 'true', ...everyone }));
  const c = got && got.concepts[0];
  return c ? { description: c.description || null, elements: c.counts ? c.counts.elements : null } : null;
}

async function descriptionOf(key) {
  const got = await maybe(read(READS.node, { node: key, view: 'lean' }));
  const json = got && got.json;
  if (!json || typeof json !== 'object') return null;
  const own = Object.entries(json).find(([part, v]) => part !== 'word' && v && typeof v.description === 'string' && v.description !== '');
  return own ? own[1].description : null;
}

async function linksOf(key, types, limit) {
  const said = [...types.names.keys()].filter((t) => !types.reserved.has(t));
  if (!said.length) return [];
  const got = await maybe(read(READS.nodeLinks, [['node', key], ['limit', limit], ['pov', 'everyone'], ...said.map((t) => ['types', t])]));
  return got ? [...got.out.relationships, ...got.in.relationships].map(({ from, type, to }) => ({ from, type, to })) : [];
}

async function conceptsOf(key) {
  const got = await maybe(read(READS.nodeConcepts, { node: key, ...everyone }));
  return got ? got.concepts.filter((c) => !WIRING.includes(c.key) && c.tapestryKey !== key).map((c) => c.tapestryKey) : [];
}

/** What an install or an import holds now. An entry of either names no node, or only keys, so the graph is asked. */
async function heldOf(effects, types) {
  let concepts;
  let elements;
  let cut = false; // more than was read
  if (effects.installs.length) {
    const names = effects.installs.map((i) => i.name);
    const own = (key) => names.some((n) => (n === null ? /^\d+$/.test(key) : key.startsWith(`${n}#`)));
    concepts = [...types.concepts].filter(own);
    const lists = await Promise.all(concepts.slice(0, HELD.concepts).map(async (concept) => {
      const got = await maybe(read(READS.elements, { concept, limit: HELD.elements, ...everyone }));
      if (got && got.cursor) cut = true;
      return (got ? got.elements : []).map((e) => ({ key: e.tapestryKey, concept }));
    }));
    if (concepts.length > HELD.concepts) cut = true;
    elements = lists.flat().filter((e) => own(e.key) && !concepts.includes(e.key));
    // One that brings relationship types alone holds no concept of its own.
    if (!concepts.length) elements = types.keys.filter(own).map((key) => ({ key, concept: null }));
  } else {
    const keys = effects.bulk.added.length ? effects.bulk.added : effects.bulk.changed;
    const nodes = await readNodes(keys.slice(0, 200));
    const there = [...nodes.values()].filter((n) => n.exists);
    concepts = there.map((n) => n.tapestryKey).filter((k) => types.concepts.has(k));
    if (keys.length > 200 || there.length > concepts.length + HELD.elements) cut = true;
    const rest = there.filter((n) => !types.concepts.has(n.tapestryKey)).slice(0, HELD.elements);
    elements = await Promise.all(rest.map(async (n) => ({ key: n.tapestryKey, concept: (await conceptsOf(n.tapestryKey))[0] || null })));
  }
  const seen = new Set();
  elements = elements.filter((e) => !seen.has(e.key) && seen.add(e.key));
  const links = (await Promise.all(elements.slice(0, HELD.linked).map((e) => linksOf(e.key, types, 10)))).flat();
  const once = new Map(links.map((l) => [`${l.from} ${l.type} ${l.to}`, l]));
  return { concepts, elements, links: [...once.values()], cut };
}

/**
 * One activity as the page shows it:
 *   { effects, title, picture, links, chains, rows, moreRows, types, old, nameOf(key), exists(key), isConcept(key) }
 *   rows  [{ key, name, what: 'concept' | 'node' | 'deleted' | 'type', elements, description, edits, links }]
 *   old   the nodes there before that a new one is now connected to: { count, keys }
 */
export async function readActivity(activity, types) {
  const effects = effectsOf(activity, await homesOf([activity]));
  const parts = titleParts(activity, effects, types.concept);
  const draws = drawable(parts);
  const held = draws && (effects.installs.length || effects.bulk) ? await heldOf(effects, types) : null;

  const around = new Map();
  if (draws && !held) {
    await Promise.all([...effects.changed.keys()].slice(0, AROUND).map(async (key) => {
      const [concepts, links] = await Promise.all([types.concepts.has(key) ? [] : conceptsOf(key), linksOf(key, types, NEAR)]);
      around.set(key, { concepts: concepts.slice(0, 1), links: links.slice(0, NEAR) });
    }));
  }

  const keys = new Set([...(parts.keys || []), ...effects.made.keys(), ...effects.changed.keys(), ...effects.deleted.keys()]);
  for (const m of effects.made.values()) { keys.add(m.concept); keys.add(m.parent); }
  for (const m of effects.members) { keys.add(m.concept); keys.add(m.node); }
  for (const l of effects.links) { keys.add(l.from); keys.add(l.to); }
  for (const near of around.values()) { near.concepts.forEach((k) => keys.add(k)); near.links.forEach((l) => { keys.add(l.from); keys.add(l.to); }); }
  if (held) { held.concepts.forEach((k) => keys.add(k)); held.elements.forEach((e) => keys.add(e.key)); }
  const nodes = await readNodes([...keys]);

  const nameOf = (key) => nameIn(nodes, key) || recordedName(effects, key) || RECENT.noName;
  const exists = (key) => { const n = nodes.get(key); return !!(n && n.exists); };
  const isConcept = (key) => {
    const m = effects.made.get(key) || effects.deleted.get(key);
    return m ? m.what === 'concept' : types.concepts.has(key);
  };
  const drawn = draws ? partsOf(effects, { nameOf, isConcept, typeConcept: types.concept, around, held }) : { nodes: [], links: [] };

  // The summary's rows: new concepts, with the elements put in each counted there; other new nodes; what was edited; what went.
  const split = splitTypes(effects, types.concept);
  const countIn = (concept) => split.others.filter((m) => m.what === 'element' && m.concept === concept).length;
  const newConcepts = split.others.filter((m) => m.what === 'concept');
  const isNew = new Set(newConcepts.map((m) => m.key));
  const heldRows = held ? (held.concepts.length ? held.concepts : held.elements.map((e) => e.key)) : [];
  const all = [
    ...heldRows.map((key) => ({ key, what: isConcept(key) ? 'concept' : 'node', now: true })),
    ...newConcepts.map((m) => ({ key: m.key, what: 'concept', elements: countIn(m.key) })),
    ...split.others.filter((m) => m.what !== 'concept' && !isNew.has(m.concept)).map((m) => ({ key: m.key, what: 'node' })),
    ...[...effects.changed.values()].map((c) => ({
      key: c.key, what: isConcept(c.key) ? 'concept' : 'node', changed: true, edits: c.edits, props: c.props,
      links: effects.links.filter((l) => l.from === c.key),
      members: effects.members.filter((m) => m.node === c.key),
    })),
    ...[...effects.deleted.keys()].map((key) => ({ key, what: 'deleted' })),
  ];
  const rows = await Promise.all(all.slice(0, ROWS).map(async (row) => {
    if (row.what === 'deleted' || !exists(row.key)) return row;
    if (row.what === 'concept') {
      const c = await conceptOf(row.key);
      const elements = row.now && c ? c.elements : row.elements;
      return { ...row, elements, description: c && !row.changed ? c.description : null };
    }
    return row.changed ? row : { ...row, description: await descriptionOf(row.key) };
  }));

  const added = effects.links.filter((l) => l.status === 'added');
  const crossing = added.filter((l) => effects.made.has(l.from) !== effects.made.has(l.to));
  // The same picture twice, roomy and snug: the page takes the one its card has room for.
  const [picture, snug] = [false, true].map((s) => layout(drawn, { snug: s, say: (line) => lineLabel(line, types.names) }));
  if (held && held.cut) {
    const total = effects.bulk ? effects.bulk.nodes : effects.installs.reduce((n, i) => n + i.nodes, 0);
    picture.hidden = Math.max(picture.hidden, total - picture.nodes.length);
    snug.hidden = picture.hidden;
  }
  return {
    effects,
    title: titleOf(parts, effects, nameOf),
    draws,
    picture,
    snug,
    chains: chainsOf(held ? drawn.links.filter((l) => !l.member) : added),
    held: !!held,
    rows,
    moreRows: all.length - rows.length,
    types: split.types.map((t) => t.key),
    old: { count: crossing.length, keys: [...new Set(crossing.map((l) => (effects.made.has(l.from) ? l.to : l.from)))] },
    nameOf,
    exists,
    isConcept,
  };
}
