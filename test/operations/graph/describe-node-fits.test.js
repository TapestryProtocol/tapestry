'use strict';
/**
 * graph describe-node says whether the node fits each of its concepts — its own suite, found and run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/77-describe-node-says-whether-a-node-fits.md (AC1–AC6)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0077-describe-node-judges-each-concept-as-list-misfits-does.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/77-describe-node-says-whether-a-node-fits.test-plan.md
 *
 * Stack-free: the real catalog through the harness, over three graphs, each in runs of its own.
 *   MISFITS  test/helpers/misfitsGraph.js's seed with graph list-misfits' SETUP adds (Dutch to beagle; peerLucky, Command
 *            Beagle, scrolled and ace to gadget, each with tolerate), and gizmo given seven problems by graph update-node
 *            with tolerate. Then describe-node on a fixed set of nodes, and list-misfits on every concept their answers
 *            name, from the owner's point of view.
 *   ENUM     test/helpers/enumerationGraph.js's linked seed, Grok One's mixed made a boolean with tolerate, as
 *            list-misfits' ENUM run makes it; then describe-node on bot's elements and list-misfits on their concepts.
 *   PET      the MISFITS graph, where pet is a concept made as create-concept makes one, and word has a JSON schema
 *            whose allowed list of wordTypes holds none of Rex's, as the old install leaves word's schema (ADR
 *            graph-operations-first-slice/0104 Decision 20): create-concept makes pet dog, create-element makes Rex in
 *            it, link-set puts pet dog's superset under pet's; Rex described and the three concepts listed; then
 *            add-to-concept gives Rex his pet section, and the reads again. A child process calls the declaration over
 *            that graph with judgePairs watched and MAX_CONCEPTS shrunk.
 *
 *   DF1  every concept entry has exactly the six fields, each verdict with the fields it implies; every answer validates
 *   DF2  more than five problems: five listed, problemsMore the rest, the five being list-misfits' first five
 *   DF3  Rex: pet fits false, its pet section required, pet dog fits true, word fits true, its allowed list set aside;
 *        after add-to-concept pet, pet dog and word fit
 *   DF4  Rex: list-misfits names him on pet with the same problems, passes him over on pet dog and on word; after,
 *        names him on none of the three
 *   DF5  MISFITS: every node and concept, describe-node's verdict is list-misfits' verdict, with the same problems
 *   DF6  ENUM: the same, with rule 10's misfits; Grok One's rule 7 problem before its rule 10 one
 *   DF7  JSON that isn't there or can't be read: fits null for every concept, in list-misfits' words
 *   DF8  one judge: _misfits.js's judgePairs, which judgeChunk and describe-node call; describe-node judges no other way
 *   DF9  a concept with no schema: fits null in list-misfits' no-schema words, the rest of the answer given
 *   DF10 concepts are conceptsOf's, in order; with MAX_CONCEPTS 1 only the listed one is judged, in one judgePairs call
 *   DF11 the description and the declared result say what fits judges and name graph list-misfits
 *   DF12 with MAX_VALUE shrunk, each problem's path and message is cut to it, the rest of the verdict unchanged
 *   DF13 a node gone while it is read: judgePairs gives it a gone entry, and describe-node's verdict is fits null saying so
 *   DF14 the walk's own check: a concept with no schema is refused no-schema, in list-misfits' words, on concept
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const MG = require('../../helpers/misfitsGraph');
const EG = require('../../helpers/enumerationGraph');

const C = require('../../helpers/conceptGraph');

const { ROOT, assert, show, tmp } = S;
const { DUTCH } = MG;
const { test, run } = S.makeSuite('operations: graph describe-node, fits');

const DESCRIBE = '/api/tapestry/graph/describe-node';
const MISFITS = '/api/tapestry/graph/list-misfits';
const ADD = '/api/tapestry/graph/add-to-concept';
const UPDATE = '/api/tapestry/graph/update-node';
const CREATE_CONCEPT = '/api/tapestry/graph/create-concept';
const CREATE_ELEMENT = '/api/tapestry/graph/create-element';
const LINK_SET = '/api/tapestry/graph/link-set';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/describe-node.js');
const WALKER = path.join(ROOT, 'src/operations/catalog/graph/_misfits.js');
const LM_DECL = path.join(ROOT, 'src/operations/catalog/graph/list-misfits.js');
const RULE7 = 'element-fits-schema';
const RULE10 = 'enumerated-value-allowed';
const ENTRY_KEYS = ['fits', 'name', 'problem', 'problems', 'problemsMore', 'tapestryKey'];
const SHOWN = 5;

const q = (route, params) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.set(k, String(v));
  return `${route}?${u.toString()}`;
};
const describe = (id, node) => ({ id, method: 'GET', url: q(DESCRIBE, { node }), caller: 'owner' });
const misfits = (id, concept) => ({ id, method: 'GET', url: q(MISFITS, { concept, limit: 200 }), caller: 'owner' });
const post = (id, url, body) => ({ id, method: 'POST', url, caller: 'owner', body });

function runOn(file, requests) {
  const r = S.runHarness({ spy: false, scenarios: [{ graphFake: { stateFile: file }, requests, cli: [] }] }, { dir: path.dirname(file) });
  return S.answered(r);
}
function ok(x, id) {
  assert(x && x.status === 200 && x.body && x.body.data, `${id} must answer 200; got ${x && x.status} ${show(x && x.body).slice(0, 600)}`);
  return x.body.data;
}
const entryOf = (d, concept) => (d.concepts || []).find((c) => c.tapestryKey === concept) || null;
const named = (list, key) => (list.elements || []).find((e) => e.tapestryKey === key) || null;
/** Every problem of a list-misfits element's findings, in order, as describe-node lists them. */
const problemsOf = (e) => e.findings.flatMap((f) => f.problems.map((p) => ({ path: p.path, message: p.message })));

// ── MISFITS: list-misfits' SETUP, gizmo's seven problems, then the reads ──
const SETUP_ADDS = (k) => [
  post('add-dutch', ADD, { node: DUTCH, concept: k.beagle, tolerate: true }),
  post('add-peer-lucky', ADD, { node: k.peerLucky, concept: k.gadget, fields: { color: 'blue' }, tolerate: true }),
  post('add-cb', ADD, { node: k.commandBeagle, concept: k.gadget, fields: { color: 'blue' }, tolerate: true }),
  post('add-scr', ADD, { node: k.scrolled, concept: k.gadget, tolerate: true }),
  post('add-ace', ADD, { node: k.ace, concept: k.gadget, tolerate: true }),
  // Seven problems: size the wrong type, color not allowed, and five fields gadget doesn't take.
  post('gizmo-seven', UPDATE, { node: k.gizmo, concept: k.gadget, fields: { size: 'big', color: 'blue', a1: 1, a2: 2, a3: 3, a4: 4, a5: 5 }, tolerate: true }),
];
const SETUP_IDS = ['add-dutch', 'add-peer-lucky', 'add-cb', 'add-scr', 'add-ace', 'gizmo-seven'];
/** The nodes described: misfits of gadget and beagle, nodes that fit, and nodes whose JSON can't be judged. */
const DESCRIBED = (k) => ({
  gizmo: k.gizmo, gadgetPet: k.gadgetPet, twoFaced: k.twoFaced, commandBeagle: k.commandBeagle, peerLucky: k.peerLucky,
  scrolled: k.scrolled, dutch: DUTCH, lop: k.lop, rover: k.rover, lucky: k.lucky, mute: k.mute, garble: k.garble,
  phantom: k.phantom, listy: k.listy, doubleJson: k.doubleJson, twofer: k.twofer, peerGarbled: k.peerGarbled,
  peerBadOwn: k.peerBadOwn, goldie: k.goldie, wordy: k.wordy,
});

/** Describe `nodes` (name → key), then list the misfits of every concept their answers name. */
function describeAndList(file, nodes) {
  const a = runOn(file, Object.entries(nodes).map(([id, key]) => describe(`dn-${id}`, key)));
  const d = Object.fromEntries(Object.keys(nodes).map((id) => [id, ok(a.req(`dn-${id}`), `dn-${id}`)]));
  const concepts = [...new Set(Object.values(d).flatMap((x) => x.concepts.map((c) => c.tapestryKey)))].sort();
  const b = runOn(file, concepts.map((c, i) => misfits(`lm-${i}`, c)));
  const lists = Object.fromEntries(concepts.map((c, i) => [c, b.req(`lm-${i}`)]));
  return { d, lists };
}

let MISFIT_RUN = null;
function misfitRun() {
  if (MISFIT_RUN) return MISFIT_RUN;
  MISFIT_RUN = (async () => {
    const seed = await MG.seedMisfits();
    const k = seed.keys;
    const file = seed.file(tmp('describe-node-fits-misfits-'));
    const a = runOn(file, SETUP_ADDS(k));
    for (const id of SETUP_IDS) {
      const x = a.req(id);
      assert(x.status === 200 && x.body.data && x.body.data.tolerated && x.body.data.tolerated.length > 0, `setup: ${id} saves its change with a misfit tolerated; got ${x.status} ${show(x.body).slice(0, 500)}`);
    }
    const nodes = DESCRIBED(k);
    for (const [id, key] of Object.entries(nodes)) assert(typeof key === 'string' && key, `setup: the seed names ${id}`);
    return { file, k, ...describeAndList(file, nodes) };
  })();
  return MISFIT_RUN;
}

let ENUM_RUN = null;
function enumRun() {
  if (ENUM_RUN) return ENUM_RUN;
  ENUM_RUN = (async () => {
    const ctx = await EG.prepareLinked('describe-node-fits-enumerated');
    const a = runOn(ctx.file, [post('g1-mixed', UPDATE, { node: ctx.el.grokOne, fields: { mixed: true }, tolerate: true })]);
    const x = a.req('g1-mixed');
    assert(x.status === 200 && x.body.data.outcome === 'updated', `setup: Grok One's mixed saved with tolerate; got ${x.status} ${show(x.body).slice(0, 500)}`);
    const el = ctx.el;
    const nodes = { grokOne: el.grokOne, grokTwo: el.grokTwo, grokThree: el.grokThree, grokFour: el.grokFour, grokFive: el.grokFive, peerBot: el.peerBot };
    return { ctx, ...describeAndList(ctx.file, nodes) };
  })();
  return ENUM_RUN;
}

// ── PET: pet dog under pet ──
/** An allowed list of wordTypes that holds none of Rex's, as the old install's enumeration step leaves one. */
const WORD_TYPES_LIST = Object.freeze(['concept-header-a', 'concept-header-b']);
/**
 * Word given a JSON schema node whose schema requires a word block with wordTypes, at least one, each on
 * WORD_TYPES_LIST at word's own path (word.wordTypes.items.enum), so Rex fits word only with that list set aside.
 */
function withWordSchema(s, k) {
  const h = s.nodes.find((n) => n.props.tapestryKey === k.word);
  assert(h && h.props.uuid === `39998:${C.TA}:word`, `setup: the seed holds firmware's word at its address; got ${show(h && h.props)}`);
  assert(!s.rels.some((r) => r.type === 'IS_THE_JSON_SCHEMA_FOR' && r.to === h.eid), 'setup: word has no JSON schema node in the seed');
  const json = {
    word: { slug: 'json-schema-for-the-concept-of-words', name: 'JSON schema for the concept of words', wordTypes: ['word', 'jsonSchema'] },
    jsonSchema: {
      type: 'object',
      required: ['word'],
      properties: { word: { type: 'object', required: ['wordTypes'], properties: { wordTypes: { type: 'array', minItems: 1, items: { type: 'string', enum: [...WORD_TYPES_LIST] } } } } },
    },
  };
  const uuid = `39999:${C.TA}:json-schema-for-the-concept-of-words`;
  const node = { eid: s.nextEid++, labels: ['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'], props: { uuid, kind: 39999, pubkey: C.TA, name: 'JSON schema for the concept of words', created_at: 1763000000, tapestryKey: '00000000-0000-4000-8000-00000000a104' } };
  s.nodes.push(node);
  [['d', 'json-schema-for-the-concept-of-words'], ['name', 'JSON schema for the concept of words'], ['json', JSON.stringify(json)]].forEach((t, i) => {
    const tag = { eid: s.nextEid++, labels: ['NostrEventTag', 'TapestryNode'], props: { uuid: C.tagUuid(uuid, t, i), type: t[0], value: t[1], tapestryKey: `00000000-0000-4000-8000-00000000a1${10 + i}` } };
    s.nodes.push(tag);
    s.rels.push({ eid: s.nextEid++, type: 'HAS_TAG', from: node.eid, to: tag.eid, props: {} });
  });
  s.rels.push({ eid: s.nextEid++, type: 'IS_THE_JSON_SCHEMA_FOR', from: node.eid, to: h.eid, props: {} });
}

let PET_RUN = null;
function petRun() {
  if (PET_RUN) return PET_RUN;
  PET_RUN = (async () => {
    const seed = await MG.seedMisfits();
    const k = seed.keys;
    withWordSchema(seed.state, k);
    const file = seed.file(tmp('describe-node-fits-pet-'));
    const made = runOn(file, [post('mk-pet-dog', CREATE_CONCEPT, { name: 'pet dog' })]);
    const c = ok(made.req('mk-pet-dog'), 'mk-pet-dog').concept;
    const petDog = c.conceptHeader;
    const petDogSuperset = c.nodes.superset;
    assert(typeof petDog === 'string' && typeof petDogSuperset === 'string', `setup: create-concept answers pet dog's header and superset; got ${show(c)}`);
    const el = runOn(file, [post('mk-rex', CREATE_ELEMENT, { concept: petDog, name: 'Rex', fields: { description: 'A pet dog' } })]);
    const rex = ok(el.req('mk-rex'), 'mk-rex').element.tapestryKey;
    const before = runOn(file, [
      post('link', LINK_SET, { set: petDogSuperset, parent: k.petSuperset }),
      describe('rex', rex),
      misfits('lm-pet', k.pet),
      misfits('lm-pet-dog', petDog),
      misfits('lm-word', k.word),
    ]);
    const link = ok(before.req('link'), 'link');
    assert(link.outcome === 'linked', `setup: link-set puts pet dog's superset under pet's; got ${show(link)}`);
    // The graph as it stands after the link, for the child.
    const linked = path.join(tmp('describe-node-fits-pet-linked-'), 'graph.json');
    fs.copyFileSync(file, linked);
    const after = runOn(file, [
      post('give', ADD, { node: rex, concept: k.pet, fields: { description: 'A pet' } }),
      describe('rex-after', rex),
      misfits('lm-pet-after', k.pet),
      misfits('lm-pet-dog-after', petDog),
      misfits('lm-word-after', k.word),
    ]);
    const give = ok(after.req('give'), 'give');
    assert(give.tolerated === undefined || give.tolerated.length === 0, `setup: add-to-concept gives Rex a pet section that fits; got ${show(give).slice(0, 500)}`);
    return { k, rex, petDog, petDogSuperset, before, after, linked };
  })();
  return PET_RUN;
}

// ── the child: the declaration over PET's linked graph, judgePairs watched, MAX_CONCEPTS shrunk ──
let CHILD = null;
function childRun() {
  if (CHILD) return CHILD;
  CHILD = (async () => {
    const { linked, rex, k } = await petRun();
    const dir = path.dirname(linked);
    const outFile = path.join(dir, 'out.json');
    const script = path.join(dir, 'child.js');
    fs.writeFileSync(script, `'use strict';
const ROOT = ${JSON.stringify(ROOT)};
const out = { calls: [] };
(async () => {
  try {
    const G = require(ROOT + '/test/helpers/graphFake.js');
    Object.assign(require(ROOT + '/src/operations/graph.js'), G.fakeGraph(${JSON.stringify(linked)}));
    const read = G.readerOver(G.readState(${JSON.stringify(linked)}));
    const M = require(${JSON.stringify(WALKER)});
    out.exports = Object.keys(M).sort();
    if (typeof M.judgePairs === 'function') {
      const real = M.judgePairs;
      M.judgePairs = async (r, pairs) => { out.calls.push(pairs.map((p) => p.concept)); return real(r, pairs); };
    }
    const D = require(${JSON.stringify(DECL)});
    const maxConcepts = D.MAX_CONCEPTS;
    const W = require(ROOT + '/src/operations/catalog/graph/_walk.js');
    out.conceptsOf = (await W.conceptsOf(read, [${JSON.stringify(rex)}])).get(${JSON.stringify(rex)});
    out.full = await D.run({ node: ${JSON.stringify(rex)} });
    out.fullCalls = out.calls.splice(0);
    D.MAX_CONCEPTS = 1;
    out.cut = await D.run({ node: ${JSON.stringify(rex)} });
    out.cutCalls = out.calls.splice(0);
    D.MAX_CONCEPTS = maxConcepts;
    const maxValue = D.MAX_VALUE;
    D.MAX_VALUE = 5;
    out.tiny = await D.run({ node: ${JSON.stringify(rex)} });
    D.MAX_VALUE = maxValue;
    out.calls.splice(0);
    const watched = M.judgePairs;
    out.goneDirect = await watched(read, [{ row: { tapestryKey: 'no-such-node' }, concept: ${JSON.stringify(k.pet)} }]);
    M.judgePairs = async (r, pairs) => pairs.map((p) => ({ row: p.row, concept: p.concept, gone: true }));
    out.gone = await D.run({ node: ${JSON.stringify(rex)} });
    M.judgePairs = watched;
    const R = require(ROOT + '/src/operations/reads.js');
    const caught = (e) => ({ code: e.code, message: e.message, extra: e.extra, refusal: e.isRefusal === true });
    try { await M.walk(read, { concept: ${JSON.stringify(k.scroll)}, pov: await R.resolvePov(read, undefined), limit: 10 }); out.walk = 'answered'; } catch (e) { out.walk = caught(e); }
    try { await require(${JSON.stringify(LM_DECL)}).run({ concept: ${JSON.stringify(k.scroll)}, limit: 10 }); out.lm = 'answered'; } catch (e) { out.lm = caught(e); }
  } catch (e) { out.error = String(e && e.stack || e); }
  require('fs').writeFileSync(${JSON.stringify(outFile)}, JSON.stringify(out));
  process.exit(0);
})();
`);
    const child = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 180000, maxBuffer: 64 * 1024 * 1024 });
    let out = null;
    try { out = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { /* reported below */ }
    assert(out, `the child wrote no answer: ${(child.stderr || '').slice(-600)}`);
    assert(!out.error, `the child failed: ${String(out.error).slice(0, 800)}`);
    return out;
  })();
  return CHILD;
}

/**
 * describe-node's verdicts against list-misfits', for every node described and every concept its answer names: a
 * misfit is fits false with the findings' problems; no-json and unreadable-json are fits null in the element's words; a
 * no-schema refusal is fits null in the refusal's words; a node the list passes over is fits true. → counts by verdict.
 */
function agree(d, lists, nodes) {
  const seen = { true: 0, false: 0, null: 0 };
  for (const [id, x] of Object.entries(d)) {
    const key = nodes[id];
    for (const c of x.concepts) {
      const at = `${id} in ${c.name || c.tapestryKey}`;
      const l = lists[c.tapestryKey];
      assert(l, `${at}: list-misfits ran on the concept`);
      seen[String(c.fits)]++;
      if (l.status !== 200) {
        assert(l.status === 409 && l.body.code === 'no-schema', `${at}: list-misfits answers, or refuses no-schema; got ${l.status} ${show(l.body).slice(0, 300)}`);
        assert(c.fits === null && c.problem === l.body.error, `${at}: list-misfits refuses no-schema, so fits is null in the refusal's words; got ${show(c)} beside ${show(l.body.error)}`);
        continue;
      }
      const e = named(l.body.data, key);
      if (!e) {
        assert(c.fits === true && c.problems.length === 0 && c.problemsMore === 0 && c.problem === null, `${at}: list-misfits passes it over, so it fits; got ${show(c)}`);
      } else if (e.outcome === 'misfit') {
        const all = problemsOf(e);
        assert(c.fits === false && c.problem === null, `${at}: list-misfits names it a misfit, so fits is false; got ${show(c)}`);
        assert(show(c.problems) === show(all.slice(0, SHOWN)) && c.problemsMore === Math.max(0, all.length - SHOWN), `${at}: its problems are list-misfits', the first ${SHOWN} and how many more; got ${show(c)} beside ${show(all)}`);
      } else {
        assert(c.fits === null && c.problems.length === 0 && c.problemsMore === 0 && c.problem === e.problem, `${at}: list-misfits names it ${e.outcome}, so fits is null in its words; got ${show(c)} beside ${show(e.problem)}`);
      }
    }
  }
  return seen;
}

// ── AC1 ──
test('DF1 [AC1, Decision 2]: every concept entry has exactly the six fields, each verdict with what it implies, and every answer validates', async () => {
  const m = await misfitRun();
  const e = await enumRun();
  const p = await petRun();
  delete require.cache[require.resolve(DECL)];
  const schema = require(DECL).result.schema;
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  const answers = [...Object.entries(m.d), ...Object.entries(e.d), ['rex', ok(p.before.req('rex'), 'rex')], ['rex-after', ok(p.after.req('rex-after'), 'rex-after')]];
  const verdicts = new Set();
  for (const [id, d] of answers) {
    assert(valid(d), `${id}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
    for (const c of d.concepts) {
      verdicts.add(String(c.fits));
      assert(show(Object.keys(c).sort()) === show(ENTRY_KEYS), `${id}: an entry has exactly ${ENTRY_KEYS.join(', ')}; got ${show(c)}`);
      assert(Number.isInteger(c.problemsMore) && c.problemsMore >= 0, `${id}: problemsMore is a count; got ${show(c)}`);
      if (c.fits === true) assert(c.problems.length === 0 && c.problemsMore === 0 && c.problem === null, `${id}: fits true has no problems and no problem; got ${show(c)}`);
      else if (c.fits === false) {
        assert(c.problems.length >= 1 && c.problems.length <= SHOWN && c.problem === null, `${id}: fits false has one to ${SHOWN} problems and no problem; got ${show(c)}`);
        for (const x of c.problems) assert(show(Object.keys(x).sort()) === show(['message', 'path']) && typeof x.path === 'string' && x.path && typeof x.message === 'string' && x.message, `${id}: each problem is { path, message }; got ${show(x)}`);
        assert(c.problems.length === SHOWN || c.problemsMore === 0, `${id}: more are counted only past ${SHOWN}; got ${show(c)}`);
      } else {
        assert(c.fits === null && c.problems.length === 0 && c.problemsMore === 0 && typeof c.problem === 'string' && c.problem.length > 0, `${id}: fits null has no problems and says why; got ${show(c)}`);
      }
    }
  }
  assert(show([...verdicts].sort()) === show(['false', 'null', 'true']), `the answers here hold all three verdicts; got ${show([...verdicts])}`);
});

test('DF2 [AC1, Decision 2]: gizmo, with seven problems: five listed, problemsMore 2, the first five list-misfits gives, in order', async () => {
  const { d, lists, k } = await misfitRun();
  const c = entryOf(d.gizmo, k.gadget);
  const e = named(lists[k.gadget].body.data, k.gizmo);
  assert(e && e.outcome === 'misfit', `list-misfits names gizmo; got ${show(e)}`);
  const all = problemsOf(e);
  assert(all.length === 7, `gizmo has seven problems: size, color and five fields gadget doesn't take; got ${show(all)}`);
  assert(c && c.fits === false && c.problems.length === SHOWN && c.problemsMore === 2, `five listed and two more; got ${show(c)}`);
  assert(show(c.problems) === show(all.slice(0, SHOWN)), `the five are list-misfits' first five, in order; got ${show(c.problems)} beside ${show(all)}`);
});

// ── AC2 ──
// On this seed word's schema holds an allowed list of wordTypes, none of them Rex's, at word's own path: the fit readers
// set it aside (ADR graph-operations-first-slice/0104 Decision 20), so Rex fits word as he would with no list.
test('DF3 [AC2; ADR 0104 Decision 20]: Rex, in pet dog, linked under pet with no pet section: pet fits false, its pet section required, pet dog fits true, word fits true with its allowed list set aside; after add-to-concept pet, pet dog and word fit', async () => {
  const { before, after, k, petDog } = await petRun();
  const d = ok(before.req('rex'), 'rex');
  // Word is among Rex's concepts: create-concept put pet dog's superset under word's (story #104).
  assert(show(d.concepts.map((c) => c.tapestryKey).sort()) === show([k.pet, petDog, k.word].sort()), `Rex's concepts are pet, pet dog and word; got ${show(d.concepts)}`);
  const w = entryOf(d, k.word);
  assert(w.fits === true && w.problems.length === 0 && w.problem === null, `word: fits true, its allowed list of wordTypes set aside; got ${show(w)}`);
  const pet = entryOf(d, k.pet);
  const dog = entryOf(d, petDog);
  assert(pet.fits === false, `pet: fits false; got ${show(pet)}`);
  // A section missing at the top is a problem with the JSON as a whole, as the element writes name one.
  assert(pet.problems.some((p) => p.path === "the element's JSON" && /`pet` is required/.test(p.message)), `pet: a problem says its pet section is required; got ${show(pet.problems)}`);
  assert(dog.fits === true && dog.problems.length === 0, `pet dog: fits true; got ${show(dog)}`);
  const a = ok(after.req('rex-after'), 'rex-after');
  assert(entryOf(a, k.pet).fits === true && entryOf(a, petDog).fits === true && entryOf(a, k.word).fits === true, `after add-to-concept gives the pet section, pet, pet dog and word fit; got ${show(a.concepts)}`);
  // add-to-concept's own answer judges word through the same judge: no problem of the allowed list (review round 2, C06).
  const give = ok(after.req('give'), 'give');
  const gw = (give.concepts || []).find((c) => c.concept === k.word);
  assert(gw && gw.fits !== false && gw.problems.length === 0, `add-to-concept's concepts: word with no problem; got ${show(give.concepts)}`);
});

// ── AC3 ──
test('DF4 [AC3; ADR 0104 Decision 20]: Rex: list-misfits names him on pet with the same problems, passes him over on pet dog and on word; after, names him on none of the three', async () => {
  const { before, after, rex, k, petDog } = await petRun();
  const d = ok(before.req('rex'), 'rex');
  const lists = { [k.pet]: before.req('lm-pet'), [petDog]: before.req('lm-pet-dog'), [k.word]: before.req('lm-word') };
  const e = named(ok(lists[k.pet], 'lm-pet'), rex);
  assert(e && e.outcome === 'misfit' && e.findings.some((f) => f.rule === RULE7), `list-misfits on pet names Rex, by ${RULE7}; got ${show(e)}`);
  assert(!named(ok(lists[petDog], 'lm-pet-dog'), rex), 'list-misfits on pet dog passes Rex over');
  // Word, which Rex's concepts now hold (story #104), has a schema here, and its allowed list is set aside.
  assert(!named(ok(lists[k.word], 'lm-word'), rex), 'list-misfits on word passes Rex over');
  agree({ rex: d }, lists, { rex });
  const a = ok(after.req('rex-after'), 'rex-after');
  assert(!named(ok(after.req('lm-pet-after'), 'lm-pet-after'), rex) && !named(ok(after.req('lm-pet-dog-after'), 'lm-pet-dog-after'), rex) && !named(ok(after.req('lm-word-after'), 'lm-word-after'), rex), 'after, list-misfits names Rex on none of the three');
  agree({ rex: a }, { [k.pet]: after.req('lm-pet-after'), [petDog]: after.req('lm-pet-dog-after'), [k.word]: after.req('lm-word-after') }, { rex });
});

test('DF5 [AC3]: MISFITS: for every node described and every concept it names, describe-node\'s verdict is list-misfits\' verdict, with the same problems', async () => {
  const { d, lists, k } = await misfitRun();
  const seen = agree(d, lists, DESCRIBED(k));
  assert(seen.true > 0 && seen.false > 0 && seen.null > 0, `the nodes here hold each verdict; got ${show(seen)}`);
  assert(entryOf(d.twoFaced, k.gadget).fits === false && entryOf(d.gadgetPet, k.gadget).fits === true, 'twoFaced doesn\'t fit gadget; gadgetPet does');
  assert(entryOf(d.dutch, k.beagle).fits === false, 'Dutch, added with its description missing, doesn\'t fit beagle');
});

test('DF6 [AC3]: ENUM: rule 10\'s misfits are fits false with the field list-misfits names; Grok One\'s rule 7 problem comes before its rule 10 one', async () => {
  const { d, lists, ctx } = await enumRun();
  const el = ctx.el;
  const seen = agree(d, lists, { grokOne: el.grokOne, grokTwo: el.grokTwo, grokThree: el.grokThree, grokFour: el.grokFour, grokFive: el.grokFive, peerBot: el.peerBot });
  assert(seen.false > 0 && seen.true > 0, `the nodes here hold misfits and fits; got ${show(seen)}`);
  for (const [id, field] of [['grokFour', 'bot.projects'], ['grokFive', 'bot.project'], ['peerBot', 'bot.project']]) {
    const c = entryOf(d[id], ctx.c.bot);
    assert(c.fits === false && show(c.problems.map((p) => p.path)) === show([field]), `${id}: bot fits false, its one problem at ${field}; got ${show(c)}`);
  }
  const one = entryOf(d.grokOne, ctx.c.bot);
  assert(one.fits === false && /mixed/.test(`${one.problems[0].path} ${one.problems[0].message}`) && one.problems[one.problems.length - 1].path === 'bot.project', `Grok One: rule 7's mixed first, rule 10's bot.project last; got ${show(one)}`);
  for (const id of ['grokTwo', 'grokThree']) assert(entryOf(d[id], ctx.c.bot).fits === true, `${id} fits bot`);
});

test('DF7 [AC3, Decision 2]: JSON that isn\'t there or can\'t be read: fits null for every concept, in list-misfits\' words', async () => {
  const { d, lists, k } = await misfitRun();
  for (const id of ['mute', 'garble', 'phantom', 'listy', 'doubleJson', 'twofer', 'peerGarbled', 'peerBadOwn']) {
    assert(d[id].concepts.length > 0, `${id} has concepts`);
    for (const c of d[id].concepts) assert(c.fits === null && typeof c.problem === 'string' && c.problem.length > 0, `${id} in ${c.name}: fits null, saying why; got ${show(c)}`);
    const e = named(lists[k.beagle].body.data, k[id]);
    assert(e && entryOf(d[id], k.beagle).problem === e.problem, `${id}: the words are list-misfits' ${e && e.outcome}; got ${show(entryOf(d[id], k.beagle))} beside ${show(e)}`);
  }
});

// ── AC4 ──
test('DF8 [AC4, Decision 1]: one judge: _misfits.js\'s judgePairs, which judgeChunk and describe-node call; describe-node judges no other way', async () => {
  const out = await childRun();
  assert(out.exports.includes('judgePairs'), `_misfits.js exports judgePairs; got ${show(out.exports)}`);
  assert(out.fullCalls.length === 1, `describe-node judges through judgePairs, once; got ${show(out.fullCalls)}`);
  const walker = fs.readFileSync(WALKER, 'utf8');
  const chunk = walker.slice(walker.indexOf('async function judgeChunk'));
  assert(/judgePairs\(/.test(chunk.slice(0, chunk.indexOf('\n}\n'))), 'judgeChunk calls judgePairs');
  const src = fs.readFileSync(DECL, 'utf8');
  assert(/require\('\.\/_misfits'\)/.test(src) && /judgePairs\(/.test(src), 'describe-node.js requires ./_misfits and calls judgePairs');
  for (const name of ['findingsOf', 'jsonFrom', 'nodesWithJson', 'Sch.fits', 'toleratedOf']) assert(!src.includes(name), `describe-node.js calls no ${name} of its own`);
  assert(!/findingsOf|jsonFrom/.test(fs.readFileSync(LM_DECL, 'utf8').replace(/Sch\.findingsOf\(read, W\.RULE7, \[\{ concept: key, json: \{\} \}\]\)/, '')), 'list-misfits.js judges no element but through the walk');
});

// ── AC5 ──
test('DF9 [AC5, Decision 4]: scrolled\'s entry for scroll, which has no schema: fits null in list-misfits\' no-schema words; gadget judged, the rest answered', async () => {
  const { d, lists, k } = await misfitRun();
  const scroll = entryOf(d.scrolled, k.scroll);
  const l = lists[k.scroll];
  assert(l.status === 409 && l.body.code === 'no-schema', `list-misfits refuses scroll no-schema; got ${l.status} ${show(l.body).slice(0, 300)}`);
  assert(scroll && scroll.fits === null && scroll.problem === l.body.error, `scroll: fits null in the refusal's words; got ${show(scroll)} beside ${show(l.body.error)}`);
  assert(entryOf(d.scrolled, k.gadget).fits === false, `gadget is judged beside it; got ${show(entryOf(d.scrolled, k.gadget))}`);
  assert(d.scrolled.fields && d.scrolled.relationships && d.scrolled.provenance, 'the rest of the answer is there');
});

// ── AC6 ──
test('DF10 [AC6, Decision 3]: concepts are conceptsOf\'s, in order; with MAX_CONCEPTS 1 only the listed one is judged, in one judgePairs call', async () => {
  const out = await childRun();
  const strip = (list) => list.map((c) => ({ tapestryKey: c.tapestryKey, name: c.name }));
  assert(show(strip(out.full.concepts)) === show(out.conceptsOf), `the entries' keys and names are conceptsOf's, in order; got ${show(out.full.concepts)} beside ${show(out.conceptsOf)}`);
  assert(show(out.fullCalls) === show([out.conceptsOf.map((c) => c.tapestryKey)]), `one judgePairs call over every listed concept, in order; got ${show(out.fullCalls)}`);
  assert(out.cut.concepts.length === 1 && out.cut.conceptsMore === true && show(out.cut.concepts[0]) === show(out.full.concepts[0]), `cut to one: the first entry, judged the same, conceptsMore; got ${show(out.cut.concepts)}`);
  assert(show(out.cutCalls) === show([[out.conceptsOf[0].tapestryKey]]), `only the listed concept is judged; got ${show(out.cutCalls)}`);
});

test('DF11 [AC6]: the description and the declared result say what fits judges and name graph list-misfits', async () => {
  delete require.cache[require.resolve(DECL)];
  const D = require(DECL);
  const text = D.description;
  for (const w of ['fits', RULE7, RULE10, 'graph list-misfits', 'derived cache', 'whatever pov is', 'graphContext', 'refuses nothing', 'graph add-to-concept', 'pov=everyone']) assert(text.includes(w), `the description names ${w}`);
  const item = D.result.schema.properties.concepts.items;
  assert(show([...item.required].sort()) === show(ENTRY_KEYS), `the declared entry requires ${ENTRY_KEYS.join(', ')}; got ${show(item.required)}`);
  assert(show(item.properties.fits.type) === show('boolean') && item.properties.fits.nullable === true, 'fits is a boolean that may be null');
  assert(item.properties.problems.maxItems === SHOWN && item.properties.problemsMore.minimum === 0, `problems holds at most ${SHOWN}; problemsMore counts from 0`);
  assert(/graph list-misfits/.test(item.properties.problemsMore.description), 'problemsMore\'s description names graph list-misfits for the rest');
  assert(show(item.properties.problems.items) === show(require(path.join(ROOT, 'src/operations/catalog/graph/_elements.js')).PROBLEM), 'each problem is the element writes\' PROBLEM');
});

test('DF12 [AC1, Decision 2]: with MAX_VALUE 5, each problem\'s path and message is cut to five characters, the rest of the verdict unchanged', async () => {
  const out = await childRun();
  assert(out.tiny.concepts.length === out.full.concepts.length, `the same concepts; got ${show(out.tiny.concepts)}`);
  let cut = 0;
  out.full.concepts.forEach((c, i) => {
    const t = out.tiny.concepts[i];
    assert(t.fits === c.fits && t.problemsMore === c.problemsMore && t.problem === c.problem && t.problems.length === c.problems.length, `${c.name}: the verdict stands; got ${show(t)} beside ${show(c)}`);
    c.problems.forEach((p, j) => {
      const q = t.problems[j];
      assert(q.path === p.path.slice(0, 5) && q.message === p.message.slice(0, 5), `${c.name}: problem ${j} cut to five; got ${show(q)} beside ${show(p)}`);
      if (p.path.length > 5 || p.message.length > 5) cut++;
    });
  });
  assert(cut > 0, `at least one problem was longer than five characters; got ${show(out.full.concepts)}`);
});

test('DF13 [AC1, Decision 2]: a node gone while it is read: a gone entry from judgePairs, and fits null saying so', async () => {
  const out = await childRun();
  const { k } = await petRun();
  assert(show(out.goneDirect) === show([{ row: { tapestryKey: 'no-such-node' }, concept: k.pet, gone: true }]), `judgePairs over a key no node has: one gone entry; got ${show(out.goneDirect)}`);
  assert(out.gone.concepts.length === out.full.concepts.length, `every listed concept still has its entry; got ${show(out.gone.concepts)}`);
  for (const c of out.gone.concepts) {
    assert(c.fits === null && c.problems.length === 0 && c.problemsMore === 0 && /went while it was read/.test(c.problem), `${c.name}: fits null, saying the node went; got ${show(c)}`);
  }
});

test('DF14 [AC5, Decision 4]: the walk\'s own check refuses a concept with no schema no-schema, in list-misfits\' words, on concept', async () => {
  const out = await childRun();
  assert(out.walk && out.walk.refusal && out.walk.code === 'no-schema' && out.walk.extra.input === 'concept', `the walk refuses no-schema on concept; got ${show(out.walk)}`);
  assert(out.lm && out.lm.code === 'no-schema' && out.walk.message === out.lm.message, `in list-misfits' words; got ${show(out.walk)} beside ${show(out.lm)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
