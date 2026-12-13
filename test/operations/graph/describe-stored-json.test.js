'use strict';
/**
 * graph describe-stored-json: one word's three stored JSON places (`json` tag nodes in Neo4j,
 * `tapestryValue` in Neo4j, and `Tapestry JSON` in the Tapestry LMDB) checked strictly on
 * their own against every validation node of the word's concepts.
 *
 *   Story: engineering-team/stories/tapestry-explorer-nodes/5-advanced-stored-json.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-nodes/0005-advanced-stored-json.md (Decision 2)
 *   Plan:  engineering-team/stories/tapestry-explorer-nodes/5-advanced-stored-json.test-plan.md (SJ1-SJ6)
 *
 * Stack-free. Runs through test/helpers/operationsHarness.js with engine: 'cypher' and a
 * per-run temporary Tapestry LMDB directory (`S.childEnv(dir)`).
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const Ajv = require('ajv');
const S = require('../../helpers/graphOpsSuite');
const { emptyState, writeState } = require('../../helpers/graphFake');

const { ROOT, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph describe-stored-json');

const NAME = 'describe-stored-json';
const ROUTE = `/api/tapestry/graph/${NAME}`;
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const STORE = path.join(ROOT, 'src/lib/tapestry-store.js');
const ADR = 'ADR tapestry-explorer-nodes/0005';

const uk = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const K = {
  // Concepts
  wordConcept: uk(1),
  wordSup: uk(2),
  wordSchema: uk(3),
  dogConcept: uk(11),
  dogSup: uk(12),
  dogSchema: uk(13),
  // Elements under test
  today: uk(101),      // json tag (missing graphContext), tapestryValue === name, never built
  rover: uk(102),      // json tag passes dog, tapestryValue empty, LMDB held + builtAt
  builtGone: uk(103),  // json tag holds JSON, builtAt set, nothing in LMDB
  twoTags: uk(104),    // two json tag nodes ordered by tapestryKey
  twoTagA: uk(201),
  twoTagB: uk(202),
  badTv: uk(105),      // tapestryValue broken non-JSON !== name
  nonObj: uk(106),     // json tag holds invalid string, LMDB holds array (non-object)
  tvJson: uk(107),     // tapestryValue holds valid JSON
  change: uk(199),
};

const WORD_SCHEMA_OBJ = {
  type: 'object',
  required: ['word', 'graphContext'],
  properties: {
    word: {
      type: 'object',
      required: ['name', 'wordTypes'],
      properties: {
        name: { type: 'string' },
        wordTypes: { type: 'array', items: { type: 'string' }, contains: { const: 'dog' } },
      },
    },
    graphContext: { type: 'object' },
  },
};

const DOG_SCHEMA_OBJ = {
  type: 'object',
  required: ['dog'],
  properties: {
    dog: {
      type: 'object',
      required: ['name'],
      properties: { name: { type: 'string' } },
    },
  },
};

const DOG_VALID_NO_GC = { word: { name: 'Rover', wordTypes: ['word', 'dog'] }, dog: { name: 'Rover' } };
const DOG_VALID_WITH_GC = { ...DOG_VALID_NO_GC, graphContext: { elementOf: { direct: ['dog'] } } };
const WRITTEN_TAG = { word: { name: 'written content', wordTypes: ['word', 'jsonSchema'] } };

const q = (route, params) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.set(k, String(v));
  const qs = u.toString();
  return qs ? `${route}?${qs}` : route;
};
const get = (id, params = {}, caller = 'owner') => ({ id, method: 'GET', url: q(ROUTE, params), caller });

function writeLmdbEntries(dir, entries) {
  const child = spawnSync(process.execPath, ['-e', `
    const store = require(${JSON.stringify(STORE)});
    for (const [key, val, updatedAt] of ${JSON.stringify(entries)}) {
      store.put(key, val, { updatedAt });
    }
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 60000 });
  assert(child.status === 0, `test bug: writeLmdbEntries failed: ${(child.stderr || '').slice(-400)}`);
}

function listLmdbKeys(dir) {
  const child = spawnSync(process.execPath, ['-e', `
    const store = require(${JSON.stringify(STORE)});
    const out = {};
    for (const k of store.listKeys(1000)) out[k] = store.get(k);
    process.stdout.write('OUT:' + JSON.stringify(out));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 60000 });
  return JSON.parse((child.stdout || '').split('OUT:')[1] || '{}');
}

function seedState(dir) {
  const st = emptyState();
  const addNode = (labels, props) => { const eid = st.nextEid++; st.nodes.push({ eid, labels, props }); return eid; };
  const addRel = (from, type, to) => { st.rels.push({ eid: st.nextEid++, type, from, to, props: {} }); };
  const wireTag = (ownerEid, key, type, value) => {
    const t = addNode(['NostrEventTag', 'TapestryNode'], { tapestryKey: key, type, uuid: `tag:${key}`, value });
    addRel(ownerEid, 'HAS_TAG', t);
  };

  const REL = require(path.join(ROOT, 'src/lib/installedFirmware')).rel();
  // Concept: word (oKey 'word') + Concept: dog (oKey 'dog')
  const wc = addNode(['ConceptHeader', 'ListHeader', 'TapestryNode'], { tapestryKey: K.wordConcept, name: 'word', pubkey: TA });
  const ws = addNode(['Superset', 'TapestryNode'], { tapestryKey: K.wordSup, name: 'words' });
  const wSchema = addNode(['ListItem', 'JSONSchema', 'TapestryNode'], { tapestryKey: K.wordSchema, name: 'JSON schema for the concept of words', pubkey: TA });
  addRel(wc, REL.INIT, ws);
  addRel(wSchema, REL.SCHEMA, wc);
  wireTag(wc, uk(301), 'names', JSON.stringify({ singular: 'word', plural: 'words' }));
  wireTag(wSchema, uk(302), 'json', JSON.stringify(WORD_SCHEMA_OBJ));

  const dc = addNode(['ConceptHeader', 'ListHeader', 'TapestryNode'], { tapestryKey: K.dogConcept, name: 'dog', pubkey: TA });
  const ds = addNode(['Superset', 'TapestryNode'], { tapestryKey: K.dogSup, name: 'dogs' });
  const dSchema = addNode(['ListItem', 'JSONSchema', 'TapestryNode'], { tapestryKey: K.dogSchema, name: 'JSON schema for the concept of dogs', pubkey: TA });
  addRel(dc, REL.INIT, ds);
  addRel(dSchema, REL.SCHEMA, dc);
  wireTag(dc, uk(303), 'names', JSON.stringify({ singular: 'dog', plural: 'dogs' }));
  wireTag(dSchema, uk(304), 'json', JSON.stringify(DOG_SCHEMA_OBJ));

  // Element: today (json tag misses graphContext, tapestryValue equals node name, never built)
  const todayEid = addNode(['ListItem', 'TapestryNode'], {
    tapestryKey: K.today,
    name: 'Written element',
    tapestryValue: 'Written element',
    pubkey: TA,
  });
  addRel(ds, REL.TERM, todayEid);
  wireTag(todayEid, uk(401), 'json', JSON.stringify(WRITTEN_TAG));

  // Element: rover (json tag valid for dog without graphContext, empty tapestryValue, built + held in LMDB)
  const roverEid = addNode(['ListItem', 'TapestryNode'], {
    tapestryKey: K.rover,
    name: 'Rover',
    tapestryJsonUpdatedAt: 1794813660, // 2026-11-16T07:21:00Z
    pubkey: TA,
  });
  addRel(ds, REL.TERM, roverEid);
  addRel(ws, REL.TERM, roverEid);
  wireTag(roverEid, uk(402), 'json', JSON.stringify(DOG_VALID_NO_GC));

  // Element: builtGone (builtAt set, missing in LMDB)
  const builtGoneEid = addNode(['ListItem', 'TapestryNode'], {
    tapestryKey: K.builtGone,
    name: 'dog schema sample',
    tapestryJsonUpdatedAt: 1794813780, // 2026-11-16T07:23:00Z
    pubkey: TA,
  });
  addRel(ds, REL.TERM, builtGoneEid);
  wireTag(builtGoneEid, uk(403), 'json', JSON.stringify(DOG_VALID_NO_GC));

  // Element: twoTags (two json tag nodes ordered by tapestryKey)
  const twoEid = addNode(['ListItem', 'TapestryNode'], { tapestryKey: K.twoTags, name: 'tag', pubkey: TA });
  addRel(ds, REL.TERM, twoEid);
  wireTag(twoEid, K.twoTagB, 'json', JSON.stringify(DOG_VALID_NO_GC));
  wireTag(twoEid, K.twoTagA, 'json', JSON.stringify(DOG_VALID_NO_GC));

  // Element: badTv (arbitrary non-json tapestryValue !== name)
  const badTvEid = addNode(['ListItem', 'TapestryNode'], { tapestryKey: K.badTv, name: 'Rover', tapestryValue: '{broken' });
  addRel(ds, REL.TERM, badTvEid);

  // Element: nonObj (non-json tag + array in LMDB)
  const nonObjEid = addNode(['ListItem', 'TapestryNode'], { tapestryKey: K.nonObj, name: 'Non object' });
  addRel(ds, REL.TERM, nonObjEid);
  wireTag(nonObjEid, uk(404), 'json', 'not-valid-json');

  // Element: tvJson (tapestryValue holds JSON)
  const tvJsonEid = addNode(['ListItem', 'TapestryNode'], {
    tapestryKey: K.tvJson,
    name: 'Value JSON',
    tapestryValue: JSON.stringify(DOG_VALID_NO_GC),
  });
  addRel(ds, REL.TERM, tvJsonEid);

  // Change entry (excluded)
  addNode(['GraphChange', 'TapestryNode'], { tapestryKey: K.change, operation: 'update-node' });

  const file = path.join(dir, 'graph.json');
  writeState(file, st);
  writeLmdbEntries(dir, [
    [K.rover, DOG_VALID_WITH_GC, 1794813660],
    [K.nonObj, [1, 2, 3], 1794813660],
  ]);
  return { file, st };
}

let CACHED = null;
function harness() {
  if (CACHED) return CACHED;
  const dir = tmp(`${NAME}-run-`);
  const { file } = seedState(dir);
  const beforeGraph = S.readState(file);
  const beforeStore = listLmdbKeys(dir);
  const unknown = crypto.randomUUID();

  const a = S.answered(S.runHarness({
    spy: true,
    scenarios: [{
      graphFake: { stateFile: file },
      requests: [
        get('today-all', { node: K.today }),
        get('rover-all', { node: K.rover }),
        get('rover-tags', { node: K.rover, place: 'json-tags' }),
        get('rover-tv', { node: K.rover, place: 'tapestry-value' }),
        get('rover-tj', { node: K.rover, place: 'tapestry-json' }),
        get('built-gone', { node: K.builtGone, place: 'tapestry-json' }),
        get('two-tags', { node: K.twoTags, place: 'json-tags' }),
        get('bad-tv', { node: K.badTv, place: 'tapestry-value' }),
        get('non-obj-tags', { node: K.nonObj, place: 'json-tags' }),
        get('non-obj-tj', { node: K.nonObj, place: 'tapestry-json' }),
        get('tv-json', { node: K.tvJson, place: 'tapestry-value' }),
        get('missing', { node: unknown }),
        get('change', { node: K.change }),
        get('bad-key', { node: 'not-a-key' }),
        get('visitor', { node: K.rover }, 'visitor'),
      ],
    }],
  }, { dir }));

  const afterGraph = S.readState(file);
  const afterStore = listLmdbKeys(dir);
  CACHED = { a, dir, beforeGraph, afterGraph, beforeStore, afterStore };
  return CACHED;
}

const ok = (id) => {
  const { a } = harness();
  const res = a.req(id);
  assert(res.status === 200 && res.body && res.body.success === true, `${id}: want 200 success; got ${res.status} ${show(res.body)}`);
  return res.body.data;
};

test('SJ1: result validates against declared schema and is strictly read-only on Neo4j and LMDB', () => {
  const { beforeGraph, afterGraph, beforeStore, afterStore } = harness();
  const decl = require(DECL);
  const validate = new Ajv({ allErrors: true, strict: false }).compile(decl.result.schema);
  for (const id of ['today-all', 'rover-all', 'rover-tags', 'rover-tv', 'rover-tj', 'built-gone', 'two-tags', 'bad-tv', 'non-obj-tags', 'non-obj-tj', 'tv-json']) {
    const data = ok(id);
    const valid = validate(data);
    assert(valid, `SJ1 (${id}): schema mismatch: ${show(validate.errors)}`);
  }
  assert(show({ nodes: afterGraph.nodes, rels: afterGraph.rels }) === show({ nodes: beforeGraph.nodes, rels: beforeGraph.rels }),
    'SJ1: Neo4j graph must remain unchanged');
  assert(show(afterStore) === show(beforeStore), 'SJ1: Tapestry LMDB must remain unchanged');
});

test('SJ2: json-tags evaluates 1 tag, 2 tags in tapestryKey order, and invalid non-JSON text cleanly', () => {
  const two = ok('two-tags');
  assert(two.place === 'json-tags' && two.tapestryValue === null && two.tapestryJson === null, 'SJ2: single place leaves others null');
  assert(two.jsonTags.length === 2 && two.jsonTags[0].tapestryKey === K.twoTagA && two.jsonTags[1].tapestryKey === K.twoTagB,
    `SJ2: two json tags ordered by tapestryKey; got ${show(two.jsonTags.map((t) => t.tapestryKey))}`);
  assert(two.jsonTags.every((t) => t.holds === 'json' && t.checks.length === 1 && t.checks[0].outcome === 'passes'),
    'SJ2: both tags checked independently against dog schema');

  const nonObj = ok('non-obj-tags');
  assert(nonObj.jsonTags.length === 1 && nonObj.jsonTags[0].holds === 'non-json' && nonObj.jsonTags[0].checks.length === 0,
    'SJ2: broken JSON tag holds non-json with zero checks');
});

test('SJ3: tapestry-value distinguishes equalsName, broken non-JSON, valid JSON, and absent values', () => {
  const today = ok('today-all');
  assert(today.tapestryValue.holds === 'non-json' && today.tapestryValue.equalsName === true && today.tapestryValue.checks.length === 0,
    `SJ3: today tapestryValue === name; got ${show(today.tapestryValue)}`);
  assert(today.jsonTags[0].holds === 'json' && today.builtAt === null, 'SJ3: today never built');

  const badTv = ok('bad-tv');
  assert(badTv.tapestryValue.holds === 'non-json' && badTv.tapestryValue.equalsName === false,
    'SJ3: arbitrary non-JSON text does not set equalsName');

  const emptyTv = ok('rover-tv');
  assert(emptyTv.tapestryValue.holds === 'nothing' && emptyTv.tapestryValue.equalsName === false && emptyTv.tapestryValue.text === null,
    'SJ3: absent tapestryValue reports nothing');

  const validTv = ok('tv-json');
  assert(validTv.tapestryValue.holds === 'json' && validTv.tapestryValue.checks[0].outcome === 'passes',
    'SJ3: JSON in tapestryValue validates against concept schemas');
});

test('SJ4: tapestry-json reports independent LMDB validation, built-but-gone, never-built, and non-object LMDB entries', () => {
  const rover = ok('rover-tj');
  assert(rover.tapestryJson.holds === 'json' && typeof rover.tapestryJson.builtAt === 'string', 'SJ4: rover LMDB held');
  const wordCheck = rover.tapestryJson.checks.find((c) => c.concept.tapestryKey === K.wordConcept);
  const dogCheck = rover.tapestryJson.checks.find((c) => c.concept.tapestryKey === K.dogConcept);
  assert(wordCheck && wordCheck.outcome === 'passes' && dogCheck && dogCheck.outcome === 'passes',
    `SJ4: rover LMDB with graphContext passes both dog & word schemas; got ${show(rover.tapestryJson.checks)}`);

  // Compare strict check on rover's json tag (lacks graphContext) vs LMDB (holds graphContext):
  const roverTags = ok('rover-tags');
  const tagWordCheck = roverTags.jsonTags[0].checks.find((c) => c.concept.tapestryKey === K.wordConcept);
  assert(tagWordCheck && tagWordCheck.outcome === 'fails' && tagWordCheck.findings.some((f) => f.keyword === 'required' && f.params.missingProperty === 'graphContext'),
    'SJ4: json tag without graphContext fails word schema strictly');

  const gone = ok('built-gone');
  assert(gone.tapestryJson.holds === 'nothing' && typeof gone.tapestryJson.builtAt === 'string',
    'SJ4: built-gone preserves builtAt and reports nothing held');

  const arr = ok('non-obj-tj');
  assert(arr.tapestryJson.holds === 'non-json' && arr.tapestryJson.checks.length === 0 && arr.tapestryJson.text === '[1,2,3]',
    `SJ4: non-object LMDB entry reads as non-json with text; got ${show(arr.tapestryJson)}`);
});

test('SJ5: Neo4j-only places succeed when Tapestry LMDB path fails; tapestry-json fails cleanly', () => {
  const dir = tmp(`${NAME}-broken-lmdb-`);
  try {
    const { file } = seedState(dir);
    const badLmdbFile = path.join(dir, 'not-a-dir');
    fs.writeFileSync(badLmdbFile, 'corrupt');
    const a = S.answered(S.runHarness({
      spy: false,
      scenarios: [{
        graphFake: { stateFile: file },
        requests: [
          get('tags-ok', { node: K.rover, place: 'json-tags' }),
          get('tv-ok', { node: K.tvJson, place: 'tapestry-value' }),
          get('lmdb-fail', { node: K.rover, place: 'tapestry-json' }),
        ],
      }],
    }, { dir, env: { ...S.childEnv(dir), TAPESTRY_LMDB_PATH: badLmdbFile } }));
    assert(a.req('tags-ok').status === 200, 'SJ5: json-tags succeeds even when LMDB is unreadable');
    assert(a.req('tv-ok').status === 200, 'SJ5: tapestry-value succeeds even when LMDB is unreadable');
    assert(a.req('lmdb-fail').status >= 500, `SJ5: tapestry-json fails when LMDB cannot open; got ${a.req('lmdb-fail').status}`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('SJ6: refusals on unknown node, change entry, invalid key, and non-admin caller', () => {
  const { a, dir } = harness();
  try {
    assert(a.req('missing').status === 404 && a.req('missing').body.code === 'unknown-node', 'SJ6: unknown key -> 404 unknown-node');
    assert(a.req('change').status === 404 && a.req('change').body.code === 'unknown-node', 'SJ6: change entry -> 404 unknown-node');
    assert(a.req('bad-key').status === 400 && a.req('bad-key').body.code === 'invalid-input', 'SJ6: bad key -> 400 invalid-input');
    assert(a.req('visitor').status === 403 || a.req('visitor').status === 401, 'SJ6: visitor refused');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
