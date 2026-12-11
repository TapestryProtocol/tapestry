'use strict';
/**
 * The fit readers set word's allowed list of wordTypes aside — its own suite, found and run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/104-a-concepts-superset-goes-under-words.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0104-a-concepts-superset-goes-under-words.md (Decision
 *          20, the owner's ruling on question 1)
 *
 * Stack-free. One child process over test/helpers/graphFake.js's reader, on test/helpers/conceptGraph.js's seed with:
 *   word's JSON schema   firmware's word (39998:<assistant>:word) given a JSON schema node whose schema holds an allowed
 *                        list of wordTypes at word's own path (word.wordTypes.items.enum), as the old install writes it,
 *                        beside other constraints on word's block: slug one of a list, wordTypes at most three, each a
 *                        string, a second list of wordTypes under allOf, and a graphContext required;
 *   another word         OTHER's concept header at 39998:<OTHER>:word, named word with the slug tag word, holding the
 *                        same schema;
 *   cat's list           the instance's own concept cat, whose schema is given the same allowed list at word's own path.
 * The child calls _schemas.js's judge(read).check, and fits, on JSON built for each case, and the rule
 * element-fits-schema's violations on a write's item.
 *
 *   SA1 word's schema: wordTypes off the list fit word, as a node stands and as a write's JSON; with graphContext
 *       missing, a write waits with no problem, and a node as it stands has only the graphContext problem
 *   SA2 word's schema: every other error is kept, at word.wordTypes too: not an array, an item that isn't a string,
 *       more than three, slug off its own list, and an item off the second list under allOf, an enum at another schema
 *       path; each listed without the allowed list's problems
 *   SA3 another author's concept named word, with the same schema: the allowed list is enforced
 *   SA4 an own concept with the same list at word's own path: the list is enforced
 *   SA5 the rule element-fits-schema over a write's item for word finds nothing; for cat, the list's problem; the same
 *       over a node as it stands, its tapestryJson put in the store
 *   SA6 with no assistant key, firmware's word can't be told, and the list is enforced
 *   SA7 graph list-misfits', graph describe-node's and graph create-element's descriptions, and the catalog's row for
 *       list-misfits, say that word's allowed list of wordTypes is set aside
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const C = require('../../helpers/conceptGraph');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite("operations: the fit readers set word's allowed list of wordTypes aside");

const LIST = Object.freeze(['concept-header-a', 'concept-header-b']);
/** Word's schema as the old install leaves it, cut to what the cases judge. */
const WORD_SCHEMA = Object.freeze({
  type: 'object',
  required: ['word', 'graphContext'],
  properties: {
    word: {
      type: 'object',
      required: ['slug', 'wordTypes'],
      properties: {
        slug: { type: 'string', enum: ['lamp-1', 'lamp-2'] },
        wordTypes: { type: 'array', minItems: 1, maxItems: 3, items: { type: 'string', enum: [...LIST] } },
      },
    },
    graphContext: { type: 'object' },
  },
  // A second list of wordTypes, at another schema path: its errors are kept (review round 2, X02).
  allOf: [{ properties: { word: { properties: { wordTypes: { items: { enum: ['word', 'lamp', 'desk', 'light', 'concept-header-a', 7] } } } } } }],
});

let n = 0;
const nextKey = () => `00000000-0000-4000-8000-0000a104${String(n++).padStart(4, '0')}`;
/** A JSON schema node for the header `header` holding `jsonSchema`, with its d, name and json tags. */
function schemaNode(s, header, d, jsonSchema) {
  const uuid = `39999:${header.props.pubkey || C.TA}:${d}`;
  const node = { eid: s.nextEid++, labels: ['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'], props: { uuid, kind: 39999, pubkey: header.props.pubkey || C.TA, name: d, created_at: 1763000000, tapestryKey: nextKey() } };
  s.nodes.push(node);
  [['d', d], ['name', d], ['json', JSON.stringify({ jsonSchema })]].forEach((t, i) => {
    const tag = { eid: s.nextEid++, labels: ['NostrEventTag', 'TapestryNode'], props: { uuid: C.tagUuid(uuid, t, i), type: t[0], value: t[1], tapestryKey: nextKey() } };
    s.nodes.push(tag);
    s.rels.push({ eid: s.nextEid++, type: 'HAS_TAG', from: node.eid, to: tag.eid, props: {} });
  });
  s.rels.push({ eid: s.nextEid++, type: 'IS_THE_JSON_SCHEMA_FOR', from: node.eid, to: header.eid, props: {} });
}

let RUN = null;
function childRun() {
  if (RUN) return RUN;
  RUN = (async () => {
    const seed = await C.seedConcepts();
    const s = seed.state;
    const k = seed.keys;
    const byKey = (key) => s.nodes.find((x) => x.props.tapestryKey === key);
    const word = byKey(k.word);
    assert(word && word.props.uuid === `39998:${C.TA}:word`, `setup: firmware's word at its address; got ${show(word && word.props)}`);
    schemaNode(s, word, 'json-schema-for-the-concept-of-words', WORD_SCHEMA);
    // OTHER's concept named word, with the slug tag word and the same schema.
    const other = { eid: s.nextEid++, labels: ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], props: { uuid: `39998:${C.OTHER}:word`, kind: 39998, pubkey: C.OTHER, name: 'word', created_at: 1763000000, tapestryKey: nextKey() } };
    s.nodes.push(other);
    [['d', 'word'], ['names', 'word', 'words'], ['slug', 'word']].forEach((t, i) => {
      const tag = { eid: s.nextEid++, labels: ['NostrEventTag', 'TapestryNode'], props: { uuid: C.tagUuid(other.props.uuid, t, i), type: t[0], value: t[1], ...(t[2] ? { value1: t[2] } : {}), tapestryKey: nextKey() } };
      s.nodes.push(tag);
      s.rels.push({ eid: s.nextEid++, type: 'HAS_TAG', from: other.eid, to: tag.eid, props: {} });
    });
    schemaNode(s, other, 'json-schema-for-the-concept-of-words', WORD_SCHEMA);
    // cat's own schema, given the allowed list at word's own path.
    const cat = byKey(k.cat);
    const catSchema = s.rels.filter((r) => r.type === 'IS_THE_JSON_SCHEMA_FOR' && r.to === cat.eid).map((r) => s.nodes.find((x) => x.eid === r.from));
    assert(catSchema.length === 1, `setup: cat has one JSON schema node; got ${catSchema.length}`);
    const catTag = s.rels.filter((r) => r.type === 'HAS_TAG' && r.from === catSchema[0].eid).map((r) => s.nodes.find((x) => x.eid === r.to)).find((t) => t.props.type === 'json');
    const catJson = JSON.parse(catTag.props.value);
    const catSection = catJson.jsonSchema && typeof catJson.jsonSchema === 'object' ? catJson.jsonSchema : catJson;
    catSection.properties = { ...(catSection.properties || {}), word: { type: 'object', properties: { wordTypes: { type: 'array', items: { type: 'string', enum: [...LIST] } } } } };
    delete catSection.required;
    catTag.props.value = JSON.stringify(catJson);

    const dir = tmp('word-types-list-set-aside-');
    const file = seed.file(dir);
    const outFile = path.join(dir, 'out.json');
    const script = path.join(dir, 'child.js');
    fs.writeFileSync(script, `'use strict';
const ROOT = ${JSON.stringify(ROOT)};
const out = {};
(async () => {
  try {
    const G = require(ROOT + '/test/helpers/graphFake.js');
    Object.assign(require(ROOT + '/src/operations/graph.js'), G.fakeGraph(${JSON.stringify(file)}));
    const read = G.readerOver(G.readState(${JSON.stringify(file)}));
    await require(ROOT + '/src/lib/installedFirmware').ensure(read).catch(() => {});
    const X = require(ROOT + '/src/operations/catalog/graph/_schemas.js');
    const keys = ${JSON.stringify({ word: k.word, other: other.props.tapestryKey, cat: k.cat, rover: k.rover })};
    const gc = { derivedAt: 1 };
    const doc = (word, extra = { graphContext: gc }) => ({ word, ...extra });
    const fitting = { slug: 'lamp-1', wordTypes: ['word', 'lamp'] };
    const cases = {
      offList: [keys.word, doc(fitting)],
      noContext: [keys.word, doc(fitting, {})],
      notArray: [keys.word, doc({ slug: 'lamp-1', wordTypes: 'word' })],
      notString: [keys.word, doc({ slug: 'lamp-1', wordTypes: ['word', 7] })],
      tooMany: [keys.word, doc({ slug: 'lamp-1', wordTypes: ['word', 'lamp', 'desk', 'light'] })],
      slugOff: [keys.word, doc({ slug: 'lamp-9', wordTypes: ['word', 'lamp'] })],
      onList: [keys.word, doc({ slug: 'lamp-1', wordTypes: ['concept-header-a'] })],
      allOfOff: [keys.word, doc({ slug: 'lamp-1', wordTypes: ['word', 'zzz'] })],
      other: [keys.other, doc(fitting)],
      cat: [keys.cat, { word: fitting }],
    };
    const j = X.judge(read);
    for (const [name, [concept, json]] of Object.entries(cases)) {
      out[name] = {
        standing: await j.check(concept, json),
        writing: await j.check(concept, json, { writing: true }),
        fits: await X.fits(read, concept, json),
      };
    }
    out.rule = {
      word: await X.findingsOf(read, 'element-fits-schema', [{ concept: keys.word, json: doc(fitting) }]),
      cat: await X.findingsOf(read, 'element-fits-schema', [{ concept: keys.cat, json: { word: fitting } }]),
    };
    // The rule's other form, a node as it stands: its tapestryJson from the store, judged with nothing written.
    const store = require(ROOT + '/src/lib/tapestry-store.js');
    await store.put(keys.rover, doc(fitting));
    out.rule.wordNode = await X.findingsOf(read, 'element-fits-schema', [{ node: keys.rover, concept: keys.word }]);
    out.rule.catNode = await X.findingsOf(read, 'element-fits-schema', [{ node: keys.rover, concept: keys.cat }]);
    store.close();
  } catch (e) { out.error = String(e && e.stack || e); }
  require('fs').writeFileSync(${JSON.stringify(outFile)}, JSON.stringify(out));
  process.exit(0);
})();
`);
    const env = S.childEnv(dir);
    const child = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8', env, timeout: 180000, maxBuffer: 64 * 1024 * 1024 });
    let out = null;
    try { out = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { /* reported below */ }
    assert(out, `the child wrote no answer: ${(child.stderr || '').slice(-600)}`);
    assert(!out.error, `the child failed: ${String(out.error).slice(0, 800)}`);
    // SA6: the same over the same graph with no assistant key.
    const noKeyFile = path.join(dir, 'out-no-key.json');
    fs.writeFileSync(script.replace(/child\.js$/, 'child-no-key.js'), fs.readFileSync(script, 'utf8').split(JSON.stringify(outFile)).join(JSON.stringify(noKeyFile)));
    const keyless = { ...env };
    delete keyless.TA_PUBKEY;
    spawnSync(process.execPath, [script.replace(/child\.js$/, 'child-no-key.js')], { cwd: ROOT, encoding: 'utf8', env: keyless, timeout: 180000, maxBuffer: 64 * 1024 * 1024 });
    let noKey = null;
    try { noKey = JSON.parse(fs.readFileSync(noKeyFile, 'utf8')); } catch { /* reported in SA6 */ }
    return { out, noKey };
  })();
  return RUN;
}

const paths = (r) => r.problems.map((p) => p.path).sort();
const listProblem = (p) => /must be one of concept-header-a, concept-header-b/.test(p.message);

test('SA1 [Decision 20]: word\'s schema: wordTypes off its allowed list fit word, as a node stands and as a write\'s JSON; with graphContext missing, a write waits with no problem and a node as it stands has only that problem', async () => {
  const { out } = await childRun();
  const c = out.offList;
  for (const [how, r] of [['as it stands', c.standing], ['as a write', c.writing], ['fits', c.fits]]) {
    assert(r.fits === true && r.problems.length === 0 && r.problem === null && r.waiting === false, `${how}: fits, nothing listed; got ${show(r)}`);
  }
  const w = out.noContext;
  assert(w.writing.fits === null && w.writing.waiting === true && w.writing.problems.length === 0 && w.fits.fits === null && w.fits.waiting === true, `a write with no graphContext waits, with no problem; got ${show(w.writing)}`);
  assert(w.standing.fits === false && show(paths(w.standing)) === show(["the element's JSON"]) && /graphContext/.test(w.standing.problems[0].message), `as it stands, only graphContext's problem; got ${show(w.standing)}`);
  assert(out.onList.standing.fits === true && out.onList.writing.fits === true, `wordTypes on the list fit too; got ${show(out.onList)}`);
  // What the judge keeps beside a schema stays inside it: no answer carries whether the schema is word's (review round 2, X23).
  for (const r of [c.standing, c.writing, c.fits, w.standing, w.writing, w.fits]) {
    assert(!('word' in r) && !('validate' in r), `an answer carries no word or validate key; got keys ${show(Object.keys(r))}`);
  }
});

test('SA2 [Decision 20]: word\'s schema: every other error is kept, at word.wordTypes too, and listed without the allowed list\'s', async () => {
  const { out } = await childRun();
  const want = { notArray: ['word.wordTypes'], notString: ['word.wordTypes.1'], tooMany: ['word.wordTypes'], slugOff: ['word.slug'], allOfOff: ['word.wordTypes.1'] };
  for (const [name, at] of Object.entries(want)) {
    for (const how of ['standing', 'writing', 'fits']) {
      const r = out[name][how];
      assert(r.fits === false, `${name} ${how}: doesn't fit; got ${show(r)}`);
      assert(show(paths(r)) === show(at) && !r.problems.some(listProblem), `${name} ${how}: problems at ${at.join(', ')} alone, none of the allowed list; got ${show(r.problems)}`);
      if (name === 'allOfOff') assert(/must be one of word, lamp/.test(r.problems[0].message), `${name} ${how}: the second list's problem; got ${show(r.problems)}`);
    }
  }
});

test('SA3 [Decision 20]: another author\'s concept named word, with the same schema: the allowed list is enforced', async () => {
  const { out } = await childRun();
  for (const how of ['standing', 'writing', 'fits']) {
    const r = out.other[how];
    assert(r.fits === false && show(paths(r)) === show(['word.wordTypes.0', 'word.wordTypes.1']) && r.problems.every(listProblem), `${how}: misfit at word.wordTypes.0 and .1, by the list; got ${show(r)}`);
  }
});

test('SA4 [Decision 20]: an own concept with the same allowed list at word\'s own path: the list is enforced', async () => {
  const { out } = await childRun();
  for (const how of ['standing', 'writing', 'fits']) {
    const r = out.cat[how];
    assert(r.fits === false && show(paths(r)) === show(['word.wordTypes.0', 'word.wordTypes.1']) && r.problems.every(listProblem), `${how}: misfit at word.wordTypes.0 and .1, by the list; got ${show(r)}`);
  }
});

test('SA5 [Decision 20]: the rule element-fits-schema over a write\'s item and over a node as it stands: nothing for word; the list\'s problem for cat', async () => {
  const { out } = await childRun();
  assert(Array.isArray(out.rule.word) && out.rule.word.length === 0, `no finding for word; got ${show(out.rule.word)}`);
  const f = out.rule.cat;
  assert(f.length === 1 && f[0].code === 'invalid-fields' && f[0].problems.every(listProblem), `one invalid-fields finding for cat, the list's; got ${show(f)}`);
  assert(Array.isArray(out.rule.wordNode) && out.rule.wordNode.length === 0, `a node as it stands: no finding for word; got ${show(out.rule.wordNode)}`);
  const g = out.rule.catNode;
  assert(g.length === 1 && g[0].code === 'invalid-fields' && g[0].problems.length === 2 && g[0].problems.every(listProblem), `a node as it stands: cat's list is enforced; got ${show(g)}`);
});

test('SA6 [Decision 20]: with no assistant key, firmware\'s word can\'t be told from another, and the list is enforced', async () => {
  const { noKey } = await childRun();
  assert(noKey && !noKey.error, `the child ran with no assistant key; got ${show(noKey).slice(0, 500)}`);
  const r = noKey.offList.standing;
  assert(r.fits === false && r.problems.every(listProblem) && r.problems.length === 2, `the list is enforced; got ${show(r)}`);
});

test('SA7 [Decision 20]: list-misfits\', describe-node\'s and create-element\'s descriptions and the catalog\'s list-misfits row say word\'s allowed list of wordTypes is set aside', async () => {
  const said = /allowed list of `?wordTypes`?[^.]*(?:is set aside|set aside)|set aside[^.]*allowed list of `?wordTypes`?/;
  for (const op of ['list-misfits', 'describe-node', 'create-element']) {
    const file = path.join(ROOT, 'src/operations/catalog/graph', `${op}.js`);
    delete require.cache[require.resolve(file)];
    const d = require(file).description;
    assert(said.test(d) && /\bword\b/.test(d), `graph ${op}'s description says word's allowed list of wordTypes is set aside; got ${show(d).slice(0, 300)}`);
  }
  const row = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n').find((l) => l.startsWith('| `list-misfits` |'));
  assert(row && said.test(row), `the catalog's list-misfits row says so; got ${show(row).slice(0, 300)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
