'use strict';
/**
 * The graph the Atoms suites share (story node-reduction-verdict #2; ADR node-reduction-verdict/0002), for
 * test/helpers/cypherGraphFake.js, which runs any statement of test/helpers/cypherEngine.js's subset. So the suites check
 * the graph a write leaves, not how it is written.
 *
 *   seedAtoms(options) → { state, keys, names, entries, data, file(dir), atomize(id, change), key(), hold(node) }
 *     options.missing   what the instance lacks: any of 'atom', 'tapestry-value' (the whole concept), 'atom-superset',
 *                       'tapestry-value-superset' (its superset alone), and the three types' names
 *     options.protect   the ids of the concepts the owner protects: each header is an element of the concept protected,
 *                       which is there only when some are
 *     keys, names       each node's tapestryKey and name by the seed's own id
 *     entries           the store's entries, [tapestryKey, Tapestry JSON], for test/helpers/fieldGraph.js's seedLmdb
 *     data              each word's own data by id, what its Atoms must rebuild: no wordTypes, coreMemberOf, graphContext
 *     atomize(id, change)  lays out the Atoms of a word by hand, as ADR 0002's Context draws them, and answers them as
 *                       fieldsOf's rows, each with its `atom`. `change(row)` may change a row first, or drop it (null)
 *   fieldsOf(seed, id)  the word's fields in path order: { path, parent, property, value }: parent the path above it or
 *                       null for the word, property the property node's id, value null for an object
 *     tapestry(id, ids) adds a tapestry that lists those nodes
 *     set(id, parents)  adds a plain set under each of `parents`
 *     property(id, field, type, parents)  adds a property node for `field` under each of `parents`
 *     moveProperty(id, parent)            takes a property node from where it is, and puts it under `parent`
 *     edit(id, fn)      changes a word's Tapestry JSON in the store and its `data` alike
 *   runScenes(scenes)   Promise of what each scene did. A scene is one graph: { options, before(seed), seed, requests(keys,
 *                       seed) }: options for seedAtoms, before a change to the seed, or a seed already made. The harness holds one graph
 *                       a run, so each scene has a child of its own, POOL at a time, and all read one store. It answers
 *                       { scenes: { name: { seed, before, after, refreshed } }, req('scene/id'), storeBefore, storeAfter }
 *   harnessRun(spec, dir), inPool(jobs)  one harness run that doesn't block, and jobs run POOL at a time
 *   storeIn(dir)        everything the store of a run's folder holds, by key
 *   shapeOf(state, seed, id)  the Atoms the graph holds for the word, in path order, in the same rows, read by walking
 *                       IS_ATOMIZED_INTO from the word; it says what is wrong with each node in `odd`
 *
 * The concepts. Every one but atom, tapestry value and relationship type lies under word, and has a JSON Schema node, a
 * matching property tree and a place in json schema, so a word of theirs passes every check but the ones about its data.
 *
 *   breed   key rabbitBreed: name, origin, ears, note, and size, an object of length, weight and paw, itself an object
 *           of print. lop, by another author's letter, leaves note out and holds one text twice in two places; dutch
 *           shares a value with lop, and two of its values are the keys of a word and of a concept header; twofold is a
 *           pet too
 *   pet     owner, and name. burrow is an element of it alone, and its key is one of dutch's values
 *   gauge   v, whose type is not given, so any value fits. One word for each value that can be no value node, and two
 *           that can
 *   other-pet  the key pet too, and pet's fields. double is an element of both
 *   spare   no elements; its header is one of the values of keeper
 *
 * Its JSON Schemas' json tags, and its property nodes' names in the graph, are stale on purpose: every value comes from
 * Tapestry JSON.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { Worker } = require('worker_threads');
const { emptyState, readState, writeState } = require('./graphFake');
const { ROOT, OWNER, TA, childEnv, answered, tmp } = require('./graphOpsSuite');
const { addSeedList } = require('./firmwareListSeed');

const OTHER = '0e'.repeat(32);
const TYPES = Object.freeze({ INTO: 'IS_ATOMIZED_INTO', OF: 'IS_AN_ATOM_OF', VALUE: 'HAS_TAPESTRY_VALUE' });
const ATOM_HANDLE = `39998:${TA}:atom`;
const VALUE_HANDLE = `39998:${TA}:tapestry-value`;

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const STR = { type: 'string' };
const obj = (properties) => ({ type: 'object', properties });

/** The gauge words: the id and what v holds. '#own', '#tag' and '#change' are keys the seed fills in. */
const GAUGES = [
  ['g-text', 'five'], ['g-long', 'm'.repeat(1978)], ['g-number', 5], ['g-zero', 0], ['g-true', true], ['g-false', false], ['g-null', null], ['g-empty', ''],
  ['g-object', {}], ['g-keyless', '{}'], ['g-own', '#own'], ['g-tag', '#tag'], ['g-change', '#change'],
];

function seedAtoms({ missing = [], protect = [] } = {}) {
  const s = emptyState();
  const keys = {};
  const names = {};
  const entries = [];
  const data = {};
  const nodes = {};
  const lacks = (what) => missing.includes(what);
  const add = (id, labels, props, key = crypto.randomUUID()) => {
    const n = { eid: s.nextEid++, labels: [...labels, 'TapestryNode'], props: { ...props, ...(key === null ? {} : { tapestryKey: key }) } };
    s.nodes.push(n);
    if (id) { keys[id] = key; names[id] = props.name || null; nodes[id] = n; }
    return n;
  };
  const link = (from, type, to) => { s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} }); };
  const tag = (n, props) => { const t = add(null, ['NostrEventTag'], props); link(n, 'HAS_TAG', t); return t; };
  const json = (n, value) => tag(n, { type: 'json', value: JSON.stringify(value) });
  const store = (id, value) => entries.push([keys[id], value]);
  const listItem = (id, name, labels = [], author = TA) => add(id, ['NostrEvent', 'ListItem', ...labels], {
    kind: 39999, uuid: `39999:${author}:${id}`, name, pubkey: author, created_at: 1700000000, ...(author === TA ? {} : { id: crypto.randomBytes(32).toString('hex') }),
  });

  /** A concept's header and superset, with a JSON Schema node when `section` is given. */
  function concept(id, { oKey = id, name = id.replace(/-/g, ' '), section, prefix = '' } = {}) {
    const h = add(id, ['NostrEvent', 'ListHeader', 'ConceptHeader'], { kind: 39998, uuid: `39998:${TA}:${id}`, name, pubkey: TA, created_at: 1700000000 });
    tag(h, { type: 'names', value: name, value1: `${name}s` });
    json(h, {
      word: { slug: `concept-header-${id}`, name: `concept header ${name}`, wordTypes: ['word', 'conceptHeader'] },
      conceptHeader: { oNames: { singular: name, plural: `${name}s` }, oKeys: { singular: oKey, plural: `${oKey}s` }, oSlugs: { singular: id, plural: `${id}s` } },
    });
    const sup = listItem(`${id}-superset`, `superset for the concept of ${name}s`, ['Superset']);
    link(h, 'IS_THE_CONCEPT_FOR', sup);
    const c = { id, oKey, h, sup, js: null };
    if (section) {
      c.js = listItem(`${id}-schema`, `JSON schema for the concept of ${name}s`, ['JSONSchema']);
      link(c.js, 'IS_THE_JSON_SCHEMA_FOR', h);
      const whole = { word: { slug: `${id}-schema`, name: names[`${id}-schema`] }, jsonSchema: { type: 'object', properties: { [oKey]: section } } };
      // The json tag holds the same JSON Schema, for the writes that check a word against it.
      json(c.js, whole);
      store(`${id}-schema`, whole);
      const primary = `primary:${prefix}${oKey}`;
      const pp = listItem(primary, `stale name of ${oKey}`, ['Property']);
      store(primary, { word: { slug: oKey, name: oKey }, property: { key: oKey, type: 'object', schema: { type: 'object' } } });
      link(pp, 'IS_THE_PRIMARY_PROPERTY_FOR', h);
      link(pp, 'IS_A_PROPERTY_OF', c.js);
      c.pp = pp;
      tree(pp, `${prefix}${oKey}`, section);
    }
    return c;
  }
  /** The property nodes of a section, each with the id of its path: rabbitBreed.size.length. The primary property's is primary:rabbitBreed. */
  function tree(parent, at, section) {
    for (const [field, def] of Object.entries(section.properties || {})) {
      const id = `${at}.${field}`;
      const p = listItem(id, `stale name of ${field}`, ['Property']);
      json(p, { word: { name: 'stale' }, property: { key: 'stale', type: 'stale' } });
      store(id, { word: { slug: id, name: `property ${field}` }, property: { key: field, ...(def.type === undefined ? {} : { type: def.type }) } });
      link(p, 'IS_A_PROPERTY_OF', parent);
      if (def.type === 'object') tree(p, id, def);
    }
  }

  // ── word, json schema, and the concepts under word ──
  const word = concept('word', { section: obj({ slug: STR, name: STR, title: STR }) });
  const kinds = listItem('word-kinds', 'word kinds', ['Set']);
  link(word.sup, 'IS_A_SUPERSET_OF', kinds);
  const under = (c) => { link(kinds, 'IS_A_SUPERSET_OF', c.sup); return c; };
  const breed = under(concept('breed', { oKey: 'rabbitBreed', name: 'breed of rabbit', section: obj({
    name: STR, origin: STR, ears: STR, note: STR, size: obj({ length: STR, weight: STR, paw: obj({ print: STR }) }),
  }) }));
  const pet = under(concept('pet', { section: obj({ owner: STR, name: STR }) }));
  const gauge = under(concept('gauge', { section: obj({ v: {} }) }));
  const otherPet = under(concept('other-pet', { oKey: 'pet', prefix: 'other-', section: obj({ owner: STR, name: STR }) }));
  const spare = under(concept('spare', { section: obj({ name: STR }) }));
  const jsonSchema = concept('json-schema', { oKey: 'jsonSchema', name: 'json schema' });
  jsonSchema.js = listItem('json-schema-schema', 'JSON schema for the concept of json schemas', ['JSONSchema']);
  link(jsonSchema.js, 'IS_THE_JSON_SCHEMA_FOR', jsonSchema.h);
  store('json-schema-schema', { word: { slug: 'json-schema-schema' }, jsonSchema: { type: 'object', required: ['jsonSchema'] } });
  for (const c of [word, breed, pet, gauge, otherPet, spare]) link(jsonSchema.sup, 'HAS_ELEMENT', c.js);

  // ── relationship type: the three types of Atoms, and two more, all declared ──
  const types = concept('relationship-type', { oKey: 'relationshipType', name: 'relationship type' });
  for (const alias of ['HAS_ELEMENT', 'CITES', ...Object.values(TYPES)]) {
    if (lacks(alias)) continue;
    const name = alias.toLowerCase().replace(/_/g, ' ');
    const e = listItem(`type-${alias}`, name);
    json(e, { word: { slug: alias, name, wordTypes: ['word', 'relationshipType'] }, relationshipType: { slug: alias, alias, name, category: 'custom', nodeFromType: 'node', nodeToType: 'node' } });
    link(types.sup, 'HAS_ELEMENT', e);
  }

  // ── atom and tapestry value: no JSON Schema, and not under word ──
  for (const [id, oKey] of [['atom', 'atom'], ['tapestry-value', 'tapestryValue']]) {
    if (lacks(id)) continue;
    const c = concept(id, { oKey });
    const v = listItem(`${id}-validation`, `validation node for the concept of ${names[id]}s`);
    link(v, 'IS_THE_VALIDATION_NODE_FOR', c.h);
    if (lacks(`${id}-superset`)) {
      s.rels = s.rels.filter((r) => r.type !== 'IS_THE_CONCEPT_FOR' || r.from !== c.h.eid);
    }
  }

  if (protect.length) {
    const c = concept('protected', { oKey: 'protected' });
    for (const id of protect) link(c.sup, 'HAS_ELEMENT', nodes[id]);
  }

  // ── the words ──
  const change = add('a-change', ['GraphChange'], { at: '2026-12-01T00:00:00.000Z', changes: '[]', keys: [], operation: 'graph create-element', command: 'graph create-element', by: OWNER, byPubkey: OWNER, byRole: 'owner' });
  const put = (id, concepts, sections, { author = TA, extra = {}, name = id } = {}) => {
    const n = listItem(id, name, [], author);
    const its = { word: { slug: id, name, ...(sections.word || {}) }, ...Object.fromEntries(Object.entries(sections).filter(([k]) => k !== 'word')) };
    const whole = { ...its, word: { ...its.word, wordTypes: ['word', ...concepts.map((c) => c.oKey)], coreMemberOf: [{ slug: 'x' }] }, graphContext: { identifiers: { tapestryKey: keys[id] }, parentJsonSchemas: ['one', 'two'] }, ...extra };
    const { coreMemberOf, ...tagged } = whole.word;
    json(n, { ...its, word: tagged });
    for (const c of concepts) link(c.sup, 'HAS_ELEMENT', n);
    store(id, whole);
    data[id] = its;
    return n;
  };
  put('lop', [breed], { rabbitBreed: { name: 'Lop', origin: 'Netherlands', ears: 'lop', size: { length: '13 in', weight: '4 lb', paw: { print: 'wide / flat' } } } }, { author: OTHER, name: 'Lop', extra: { cameFrom: { firmware: 'v1' }, installed: { at: ['x'] } } });
  put('burrow', [pet], { pet: { owner: 'Ann', name: 'burrow' } });
  put('dutch', [breed], { rabbitBreed: { name: 'Dutch', origin: 'Netherlands', ears: keys.burrow, note: keys.pet } }, { name: 'Dutch' });
  put('twofold', [breed, pet], { rabbitBreed: { name: 'twofold' }, pet: { owner: 'Bea' } });
  put('double', [pet, otherPet], { pet: { owner: 'Dee' } });
  put('keeper', [pet], { pet: { owner: 'Cy', name: keys.spare } });
  put('section-text', [breed], { rabbitBreed: 'a text' });
  for (const [id, v] of GAUGES) {
    const n = put(id, [gauge], { gauge: { v } });
    const real = { '#own': keys[id], '#change': keys['a-change'], '#tag': (s.nodes.find((t) => s.rels.some((r) => r.type === 'HAS_TAG' && r.from === n.eid && r.to === t.eid)) || { props: {} }).props.tapestryKey }[v];
    if (real) { data[id].gauge.v = real; entries.find(([k]) => k === keys[id])[1].gauge.v = real; }
  }
  add('loose', ['NostrEvent', 'ListItem'], { kind: 39999, uuid: `39999:${TA}:loose`, name: 'loose', pubkey: TA, created_at: 1700000000 });
  add(null, ['NostrUser'], { pubkey: OWNER, influence: 1 });
  addSeedList(s, { ta: TA });

  const seed = {
    state: s, keys, names, entries, data, nodes, change,
    file(dir) { const f = path.join(dir, 'graph.json'); writeState(f, s); return f; },
    link: (from, type, to) => link(nodes[from], type, nodes[to]),
    /** A tapestry that lists the nodes of `ids`: an element of nothing, which graph describe-tapestry reads. */
    tapestry(id, ids) {
      const t = listItem(id, id);
      json(t, { word: { slug: id, name: id }, graph: { nodes: ids.map((x) => ({ uuid: nodes[x].props.uuid, slug: x })), relationships: [] } });
    },
    /** Adds a plain set, which holds nothing, under each of `parents`. */
    set(id, parents) { listItem(id, id, ['Set']); for (const p of parents) seed.link(p, 'IS_A_SUPERSET_OF', id); },
    property(id, field, type, parents) {
      listItem(id, `stale name of ${field}`, ['Property']);
      store(id, { word: { slug: id, name: `property ${field}` }, property: { key: field, type } });
      for (const p of parents) seed.link(id, 'IS_A_PROPERTY_OF', p);
    },
    moveProperty(id, parent) {
      s.rels = s.rels.filter((r) => !(r.type === 'IS_A_PROPERTY_OF' && r.from === nodes[id].eid));
      seed.link(id, 'IS_A_PROPERTY_OF', parent);
    },
    /** Gives the concept `id` the key `oKey`, in its header's json tag. */
    rekey(id, oKey) {
      const t = s.nodes.find((n) => n.props.type === 'json' && s.rels.some((r) => r.type === 'HAS_TAG' && r.from === nodes[id].eid && r.to === n.eid));
      const j = JSON.parse(t.props.value);
      j.conceptHeader.oKeys.singular = oKey;
      t.props.value = JSON.stringify(j);
    },
    edit(id, fn) { seed.storeSet(id, (j) => { fn(j); return j; }); fn(data[id]); },
    storeSet(id, fn) { const e = entries.find(([k]) => k === keys[id]); e[1] = fn(JSON.parse(JSON.stringify(e[1]))); },
    valueNode(value) {
      const held = s.nodes.find((n) => n.props.tapestryKey === value);
      const v = held || add(null, [], {}, value);
      if (!v.labels.includes('TapestryValue')) { v.labels.push('TapestryValue'); link(nodes['tapestry-value-superset'], 'HAS_ELEMENT', v); }
      return v;
    },
    atomize(id, changeRow = (r) => r) {
      const made = new Map();
      const out = [];
      for (const row of fieldsOf(seed, id)) {
        const r = changeRow({ ...row });
        if (!r || (r.parent && !made.has(r.parent))) continue;
        const a = add(`${id}:${r.path}`, ['Atom'], {});
        made.set(r.path, a);
        link(r.parent ? made.get(r.parent) : nodes[id], TYPES.INTO, a);
        if (r.property) link(a, TYPES.OF, nodes[r.property]);
        if (typeof r.value === 'string') link(a, TYPES.VALUE, seed.valueNode(r.value));
        link(nodes['atom-superset'], 'HAS_ELEMENT', a);
        out.push({ ...r, atom: a.props.tapestryKey });
      }
      return out;
    },
  };
  return seed;
}

function fieldsOf(seed, id) {
  const out = [];
  const walk = (value, at, parent) => {
    for (const [k, v] of Object.entries(value)) {
      const p = `${at}.${k}`;
      out.push({ path: p, parent, property: p, value: typeof v === 'string' ? v : null });
      if (isObject(v)) walk(v, p, p);
    }
  };
  for (const [section, value] of Object.entries(seed.data[id])) if (isObject(value)) walk(value, section, null);
  return out.sort((a, b) => byCode(a.path, b.path));
}

function shapeOf(state, seed, id) {
  const node = new Map(state.nodes.map((n) => [n.eid, n]));
  const idOf = new Map(Object.entries(seed.keys).map(([k, v]) => [v, k]));
  const from = (eid, type) => state.rels.filter((r) => r.type === type && r.from === eid).map((r) => node.get(r.to));
  const out = [];
  const odd = [];
  const walk = (at, parent) => {
    for (const a of from(at.eid, TYPES.INTO)) {
      const of = from(a.eid, TYPES.OF);
      const values = from(a.eid, TYPES.VALUE);
      const property = of.length === 1 ? idOf.get(of[0].props.tapestryKey) || null : null;
      const row = { path: property, parent, property, value: values.length ? values[0].props.tapestryKey : null };
      if (of.length !== 1) odd.push(`an Atom under ${parent || id} has ${of.length} ${TYPES.OF} relationships`);
      if (values.length > 1) odd.push(`${property}: ${values.length} ${TYPES.VALUE} relationships`);
      if ([...a.labels].sort().join() !== 'Atom,TapestryNode') odd.push(`${property}: its Atom's labels are ${a.labels.join(', ')}`);
      if (Object.keys(a.props).join() !== 'tapestryKey') odd.push(`${property}: its Atom carries ${Object.keys(a.props).join(', ')}`);
      if (out.some((r) => r.atom === a.props.tapestryKey)) { odd.push(`${property}: an Atom met twice`); continue; }
      out.push({ ...row, atom: a.props.tapestryKey });
      walk(a, property);
    }
  };
  walk(state.nodes.find((n) => n.props.tapestryKey === seed.keys[id]), null);
  return { atoms: out.sort((a, b) => byCode(String(a.path), String(b.path))), odd };
}

/** Everything the store of a run's folder holds, by key. */
function storeIn(dir) {
  const child = spawnSync(process.execPath, ['-e', `
    const store = require(${JSON.stringify(path.join(ROOT, 'src/lib/tapestry-store.js'))});
    const out = {};
    for (const key of store.listKeys(10000)) out[key] = store.get(key);
    process.stdout.write('RESULT:' + JSON.stringify(out));
  `], { cwd: ROOT, encoding: 'utf8', env: childEnv(dir), timeout: 60000, maxBuffer: 64 * 1024 * 1024 });
  const out = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  if (!out) throw new Error(`the store in ${dir} couldn't be read: ${(child.stderr || '').slice(-600)}`);
  return out;
}

const POOL = 5;
/** S.runHarness in a thread of its own, since it waits for its child. A read that never ends is killed, so its suite fails. */
function harnessRun(spec, dir, env = childEnv(dir)) {
  const code = `const { parentPort, workerData: w } = require('worker_threads');
    const r = require(w.suite).runHarness(w.spec, { dir: w.dir, env: w.env, timeout: 60000, killSignal: 'SIGKILL' });
    parentPort.postMessage({ data: r.data, child: { status: r.child.status, stderr: String(r.child.stderr || '') } });`;
  return new Promise((resolve, reject) => {
    const w = new Worker(code, { eval: true, workerData: { suite: path.join(__dirname, 'graphOpsSuite.js'), spec, dir, env } });
    w.once('message', resolve);
    w.once('error', reject);
  });
}

/** Every job of `jobs`, POOL at a time. */
async function inPool(jobs) {
  const todo = [...jobs];
  const worker = async () => { for (let job = todo.shift(); job; job = todo.shift()) await job(); };
  await Promise.all(Array.from({ length: POOL }, worker));
}

/**
 * Stores entries [[key, data]] under <dir>/lmdb. They go by a file: Linux gives one argument of a command 128 KB, and what the
 * scenes of a suite hold together is more. Every write starts before the first is waited for: waited for one by one, each is a
 * write to the disk of its own, and thousands of them take over a minute beside other suites.
 */
function storeAll(dir, entries) {
  const file = path.join(dir, 'entries.json');
  fs.writeFileSync(file, JSON.stringify(entries));
  const script = `const store = require(process.argv[1]);
    (async () => { await Promise.all(JSON.parse(require('fs').readFileSync(process.argv[2], 'utf8')).map(([k, v]) => store.put(k, v))); store.close(); process.stdout.write('STORED'); })()
      .catch((e) => { process.stderr.write(String(e && e.stack || e)); process.exit(1); });`;
  const r = spawnSync(process.execPath, ['-e', script, path.join(ROOT, 'src/lib/tapestry-store.js'), file], { cwd: ROOT, encoding: 'utf8', env: childEnv(dir), timeout: 60000 });
  if (!String(r.stdout).includes('STORED')) throw new Error(`the LMDB entries weren't stored: ${r.error || r.signal || ''} ${(r.stderr || '').slice(-400)}`);
}

async function runScenes(list) {
  const shared = tmp('atoms-');
  const scenes = {};
  for (const [name, scene] of Object.entries(list)) {
    const seed = scene.seed || seedAtoms(scene.options);
    if (scene.before) scene.before(seed);
    const dir = tmp(`atoms-${name}-`);
    const file = seed.file(dir);
    const env = { ...childEnv(dir), TAPESTRY_LMDB_PATH: path.join(shared, 'lmdb') };
    scenes[name] = { seed, dir, file, env, before: readState(file), requests: scene.requests(seed.keys, seed) };
  }
  storeAll(shared, Object.values(scenes).flatMap((s) => s.seed.entries));
  const storeBefore = storeIn(shared);
  await inPool(Object.values(scenes).map((s) => async () => {
    const r = await harnessRun({ spy: true, scenarios: [{ graphFake: { stateFile: s.file, engine: 'cypher' }, requests: s.requests }] }, s.dir, s.env);
    s.a = answered(r);
    s.after = readState(s.file);
    s.refreshed = r.data.runs.refreshFromGraph || [];
  }));
  const req = (at) => { const [name, ...id] = at.split('/'); return scenes[name].a.req(id.join('/')); };
  return { scenes, req, storeBefore, storeAfter: storeIn(shared) };
}

module.exports = { runScenes, inPool, harnessRun, storeIn, seedAtoms, fieldsOf, shapeOf, TYPES, ATOM_HANDLE, VALUE_HANDLE, OTHER, GAUGES };
