'use strict';
/**
 * What add-to-concept and remove-from-concept share — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/22-add-to-concept-and-remove-from-concept.md (AC5's
 *          readers, AC7's rule, AC9's derive step)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0022-add-to-concept-and-remove-from-concept.md
 *          (Decisions 2, 5, 6, 10–12, 14, 16)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/22-add-to-concept-and-remove-from-concept.test-plan.md
 *
 * Stack-free and mostly unit-level. F.overlaySections runs in this process (it is pure). The reads run in a child
 * process with the TA set (S.childEnv), over test/helpers/membershipGraph.js's seed through graphFake's readerOver, as
 * the rule suites run theirs; each case answers { value } or { error }, so a piece that isn't built yet fails its own
 * tests, naming what is missing. The derive step runs in a child with Neo4j, the store and the resolver stubbed in
 * require.cache, as element-schemas' SC9 runs it. update-node's words run through the harness.
 *
 *   MS1  F.overlaySections: whole sections replaced; own keys added to a wordTypes list at its end, sorted; JSON with no
 *        word block, or a wordTypes that isn't a list, left so; a __proto__ key stays an own key; neither input changed
 *   MS2  elementsOf lays the owner's sections over the json tag; a node with sections beside and no json tag reads as
 *        them; a json tag that can't be read is still a problem
 *   MS3  the derive step, then the rule: the rule's check form judges a node's tapestryJson (ADR 0042), so the owner's
 *        sections reach it through deriveWord's overlay. Derived and kept in a store stub, as ADR 0042's SC9 runs it: the
 *        owner's section fits where the letter's has none, and replaces the letter's whole (Amendment 1, item 12)
 *   MS4  deriveWord lays tapestryOwnSections over its base, from the json tag or from a cache entry
 *   MS5  the derive step reads tapestryOwnSections: deriveByKey hands it to the deriver (NODE_FIELDS)
 *   MS6  F.conceptsOfNodes(read, keys, { without }) leaves those relationships out of the walk
 *   MS7  M1 (M.waysIn) and M2 (M.reaches), over the fake
 *   MS8  M.keptIn: json-tag for the instance's own node, beside for every other, firmware's own elements among them
 *   MS9  M.firmwareMembership answers from the installed-firmware list (story 110): a membership it names, a concept it
 *        makes the node an element of, null for the owner's; with no list, the unlisted words
 *   MS10 the rule node-has-a-concept loads: refuses, its one refusal last-concept (409); loading it opens nothing
 *   MS11 its guard form { node, concept, set }: a finding when the call would leave the node in no concept but word,
 *        none for a repeat, a reserved key, a tag or anything apply refuses
 *   MS12 its check form { node }: names each node no concept but word reaches; tags and change entries exempt; person
 *        nodes and placeholders not
 *   MS13 the rulebook's entry 8, in its format
 *   MS14 relationship-type-allowed says HAS_ELEMENT is made and taken out by add-to-concept, remove-from-concept and
 *        create-element
 *   MS15 update-node's not-an-element and no-section name graph add-to-concept, no longer "to come"
 *   MS16 the catalog's two rows say what was built and name the ADR
 *   MS17 changes.js's header says what the membership changes use
 *   MS18 the new modules require nothing that signs
 *   Review round 1 (ADR Amendment 2):
 *   MS19 update-node's no-section words and add-to-concept's description say add-to-concept gives the section a node
 *        lacks (item 1)
 *   MS20 rulebook entry 7 says add-to-concept calls the check; entry 8 says word reaches "through the other concepts'
 *        supersets under its own"; both elements are regenerated to match (item 7)
 *   MS21 add-to-concept and remove-from-concept publish no-superset and not-installed worded for themselves (item 7)
 *   MS22 ledger rows carry follow-ups 1, 2, 3 and 5, follow-up 1's with the other half of the provenance gap (item 8)
 *   Review round 2 (ADR Amendment 3):
 *   MS23 letters' description says it finds the relationship events through the relationship concept, and one signed
 *        since the last reinstall can be missing (item 3)
 *   Review round 5 (the review's R5-1):
 *   MS24 say.memberMisfit's way on through two or three concepts, called directly with header-shaped objects, since no
 *        seeded call reaches it: each concept by its own label and key, in order, under one set, then update-node with
 *        the named concept's key (a guard of what the code does)
 *   MS25 the letters descriptions say what mends each kind of letter (export nostr, owner-signed, export retract)
 *   Story graph-operations-first-slice #49 (ADR graph-operations-first-slice/0049; its test plan; the story's own suite
 *   is header-as-element.test.js):
 *   HA16 M.keptIn: beside for a firmware concept's header, json-tag for the instance's own other headers, beside for
 *        another author's (Decision 3)
 *   HA9b M.firmwareMembership names a header membership the installed-firmware list holds, as the manifest's elements
 *        entries make them, from the parent concept's superset to the header (Decision 4; story 110)
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');

const { ROOT, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: what add-to-concept and remove-from-concept share');

const ADR = 'ADR graph-operations-first-slice/0022';
const FIELDS = path.join(ROOT, 'src/operations/catalog/graph/_fields.js');
const MEMBERSHIPS = 'src/operations/catalog/graph/_memberships.js';
const RULE = 'node-has-a-concept';
const RULE_FILE = `src/operations/rules/${RULE}.js`;
const NOBODY = '00000000-0000-4000-8000-0000000000c4';
const NOSET = '00000000-0000-4000-8000-0000000000d4';

// ── MS1: the overlay, in this process ──
function overlay() {
  const F = require(FIELDS);
  if (typeof F.overlaySections !== 'function') throw new Error(`F.overlaySections does not exist yet in src/operations/catalog/graph/_fields.js (${ADR} Decision 5)`);
  return F.overlaySections;
}

test('MS1 [Decision 5]: F.overlaySections replaces whole sections, adds the keys a wordTypes list lacks at its end, sorted, keeps __proto__ an own key, and changes neither input', () => {
  const overlaySections = overlay();
  const json = { word: { slug: 'dog--rex', wordTypes: ['word', 'dog'] }, dog: { name: 'Rex', breed: 'irishSetter' }, cat: { name: 'Tom' } };
  const own = { dog: { name: 'Rex' }, zebra: { stripes: 3 }, beagle: { name: 'Rex' } };
  const was = { json: show(json), own: show(own) };
  const out = overlaySections(json, own);
  assert(out !== json && show(out.dog) === show({ name: 'Rex' }), `each section in own replaces json's of its key whole: breed is gone; got ${show(out.dog)}`);
  assert(show(out.cat) === show({ name: 'Tom' }) && show(out.zebra) === show({ stripes: 3 }) && show(out.beagle) === show({ name: 'Rex' }), `the others stay, and own's new sections join; got ${show(out)}`);
  assert(show(out.word.wordTypes) === show(['word', 'dog', 'beagle', 'zebra']) && out.word.slug === 'dog--rex', `wordTypes gains the keys of own it lacks, at its end, sorted; got ${show(out.word)}`);
  assert(show(json) === was.json && show(own) === was.own, 'it gives a copy: json and own are as they were');
  const bare = overlaySections({ dog: { name: 'Rex' } }, { beagle: { name: 'Rex' } });
  assert(!('word' in bare) && show(bare.beagle) === show({ name: 'Rex' }), `JSON with no word block gets none; got ${show(bare)}`);
  const text = overlaySections({ word: { wordTypes: 'word' } }, { beagle: {} });
  assert(text.word.wordTypes === 'word', `a wordTypes that isn't a list is left as it is; got ${show(text.word)}`);
  const proto = overlaySections({ dog: {} }, JSON.parse('{"__proto__": {"polluted": true}}'));
  assert(Object.prototype.hasOwnProperty.call(proto, '__proto__') && show(proto.__proto__) === show({ polluted: true }) && Object.getPrototypeOf(proto) === Object.prototype && ({}).polluted === undefined,
    `a key called __proto__ stays an own key, built with Object.fromEntries; got ${show(Object.getOwnPropertyNames(proto))}`);
  const none = overlaySections(json, {});
  assert(none !== json && show(none) === show(json), 'with no sections beside, a copy of json');
});

// ── the reads, in a child over the seed ──
/** Every string a value holds, in its keys and values, Maps and Sets included: what a structure names, whatever its shape. */
const STRINGS = `function strings(x, out = [], depth = 0) {
  if (depth > 8 || out.length > 5000) return out;
  if (typeof x === 'string') { out.push(x); return out; }
  if (x instanceof Map) { for (const [k, v] of x) { strings(k, out, depth + 1); strings(v, out, depth + 1); } return out; }
  if (x instanceof Set || Array.isArray(x)) { for (const v of x) strings(v, out, depth + 1); return out; }
  if (x && typeof x === 'object') { for (const [k, v] of Object.entries(x)) { out.push(k); strings(v, out, depth + 1); } }
  return out;
}`;

function readsChild() {
  const dir = tmp('memberships-shared-');
  const script = path.join(dir, 'child.js');
  const outFile = path.join(dir, 'out.json');
  fs.writeFileSync(script, `'use strict';
const fs = require('fs');
const ROOT = ${JSON.stringify(ROOT)};
const out = { cases: {} };
${STRINGS}
const need = (rel, why) => { const p = ROOT + '/' + rel; if (!fs.existsSync(p)) throw new Error(rel + ' does not exist yet (${ADR} ' + why + ')'); return require(p); };
const fn = (obj, name, rel, why) => { if (!obj || typeof obj[name] !== 'function') throw new Error(name + ' is not in ' + rel + ' yet (${ADR} ' + why + ')'); return obj[name].bind(obj); };
async function c(name, f) { try { out.cases[name] = { value: await f() }; } catch (e) { out.cases[name] = { error: String((e && e.message) || e) }; } }
(async () => {
  try {
    const { readerOver } = require(ROOT + '/test/helpers/graphFake.js');
    const MG = require(ROOT + '/test/helpers/membershipGraph.js');
    const IF = require(ROOT + '/test/helpers/installedFirmwareGraph.js');
    const R = require(ROOT + '/src/lib/installedFirmware.js');
    const seed = await MG.seedMemberships();
    // Story graph-operations-first-slice #110: what firmware made is read from the installed-firmware list.
    IF.addList(seed.state, { ta: MG.TA, ...MG.firmwareListOf(seed.state) });
    const k = seed.keys;
    out.keys = Object.fromEntries(Object.entries(k).filter(([, v]) => typeof v === 'string'));
    out.uuids = seed.uuids;
    out.own = { peerItem: null, fwNumber: null, personInPet: null, peerTwoOwn: null };
    for (const n of Object.keys(out.own)) out.own[n] = JSON.parse(seed.state.nodes.find((x) => x.props.tapestryKey === k[n]).props.tapestryOwnSections);
    const read = readerOver(seed.state);
    R.invalidate();
    await R.ensure(read);
    const F = require(ROOT + '/src/operations/catalog/graph/_fields.js');
    const N = require(ROOT + '/src/operations/catalog/graph/_nodes.js');
    const rules = require(ROOT + '/src/operations/rules');
    const M = () => need(${JSON.stringify(MEMBERSHIPS)}, 'Implementation notes');
    const rule = () => {
      const r = rules.findRule(${JSON.stringify(RULE)});
      if (r) return r;
      const left = rules.loadRules().problems.find((p) => p.file === 'rules/${RULE}.js');
      if (!fs.existsSync(ROOT + '/${RULE_FILE}')) throw new Error('rule ${RULE} isn\\'t loaded: ${RULE_FILE} does not exist yet (${ADR} Decision 12)');
      throw new Error('rule ${RULE} isn\\'t loaded: the rules loader left it out' + (left ? ': ' + left.problem : ''));
    };
    const relOf = async (a, b) => {
      const rows = await read('MATCH (a:TapestryNode {tapestryKey: $a})-[r:HAS_ELEMENT]->(b:TapestryNode {tapestryKey: $b}) RETURN elementId(r) AS id', { a, b });
      if (!rows.length) throw new Error('the seed has no HAS_ELEMENT from ' + a + ' to ' + b);
      return rows[0].id;
    };
    const pairs = (rows) => rows.map((r) => r.key + '>' + r.concept).sort();

    await c('elementsOf', async () => {
      const pet = await F.conceptOf(read, k.pet);
      const els = await F.elementsOf(read, pet, 1000);
      const want = ['peerItem', 'fwNumber', 'personInPet', 'peerGarbled', 'peerTwoOwn', 'whiskers'];
      return Object.fromEntries(els.filter((e) => want.some((n) => k[n] === e.key)).map((e) => [Object.keys(k).find((n) => k[n] === e.key), { json: e.json, problem: e.problem }]));
    });
    await c('without', async () => {
      const cn = (keys, opts) => (opts === undefined ? F.conceptsOfNodes(read, keys) : F.conceptsOfNodes(read, keys, opts));
      return {
        walkerMax: pairs(await cn([k.walkerMax])),
        walkerMaxWithout: pairs(await cn([k.walkerMax], { without: [await relOf(k.walkers, k.walkerMax)] })),
        setItemWithout: pairs(await cn([k.setItem], { without: [await relOf(k.beagleSuperset, k.setItem)] })),
        bothWithout: pairs(await cn([k.setItem, k.walkerMax], { without: [await relOf(k.walkers, k.walkerMax)] })),
        emptyWithout: pairs(await cn([k.walkerMax], { without: [] })),
      };
    });
    await c('waysIn', async () => {
      const waysIn = fn(M(), 'waysIn', ${JSON.stringify(MEMBERSHIPS)}, 'Decision 10, M1');
      const ways = async (anchor, node) => (await waysIn(read, { anchor, node })).map((r) => ({ from: r.from, rel: typeof r.rel }));
      return {
        setItemFromSuperset: await ways(k.beagleSuperset, k.setItem),
        setItemFromSet: await ways(k.showBeagles, k.setItem),
        walkerMaxFromDog: await ways(k.dogSuperset, k.walkerMax),
        roverFromSet: await ways(k.showBeagles, k.rover),
        wordyFromBeagle: await ways(k.beagleSuperset, k.wordy),
      };
    });
    await c('reaches', async () => {
      const reaches = fn(M(), 'reaches', ${JSON.stringify(MEMBERSHIPS)}, 'Decision 10, M2');
      const r = async (concept, anchor) => Boolean(await reaches(read, { concept, anchor }));
      return {
        petWalkers: await r(k.pet, k.walkers), petDog: await r(k.pet, k.dogSuperset), dogGolden: await r(k.dog, k.goldenRetrieverSuperset),
        goldenDog: await r(k.goldenRetriever, k.dogSuperset), beagleCommon: await r(k.beagle, k.commonSet), wordCommon: await r(k.word, k.commonSet),
        beagleOwn: await r(k.beagle, k.beagleSuperset),
      };
    });
    await c('keptIn', async () => {
      const keptIn = fn(M(), 'keptIn', ${JSON.stringify(MEMBERSHIPS)}, 'Decision 2');
      const o = {};
      for (const n of ['whiskers', 'patch', 'ghosty', 'snowy', 'ace', 'drifter', 'personNode', 'placeholder', 'firmwareRover', 'fwInteger']) o[n] = keptIn(await N.whoseNode(read, k[n]));
      return o;
    });
    // Story graph-operations-first-slice #49 (ADR graph-operations-first-slice/0049 Decision 3): keptIn for concept headers.
    await c('keptInHeaders', async () => {
      const keptIn = fn(M(), 'keptIn', ${JSON.stringify(MEMBERSHIPS)}, 'Decision 2');
      const o = {};
      const at = { beagle: k.beagle, pet: k.pet, jsonDataType: k.jsonDataType, relationship: k.relationship, dog: k.dog, word: k.word, fwConceptHeader: k.fw['concept-header'], fwSet: k.fw.set, relay: k.relay, widget: k.widgets[0] };
      for (const [n, key] of Object.entries(at)) o[n] = keptIn(await N.whoseNode(read, key));
      return o;
    });
    // Story graph-operations-first-slice #110: firmwareMembership answers from the installed-firmware list.
    const what = async (st, keys, node, ways, left = []) => {
      const at = (n) => st.nodes.find((x) => x.props.tapestryKey === keys[n]).props.uuid;
      const fm = fn(M(), 'firmwareMembership', ${JSON.stringify(MEMBERSHIPS)}, 'story 110');
      const r = await fm(read, { facts: { uuid: at(node) }, ways: ways.map((w) => ({ uuid: at(w) })), left: left.map((c) => ({ uuid: at(c) })) });
      return r ? r.what : null;
    };
    const addresses = (st, keys) => Object.fromEntries(Object.entries(keys).filter(([, v]) => typeof v === 'string').map(([n, key]) => [n, (st.nodes.find((x) => x.props.tapestryKey === key) || { props: {} }).props.uuid]).filter(([, u]) => u));
    await c('firmwareMembership', async () => ({
      state: R.firmwareState(), list: R.listAddress(), at: addresses(seed.state, k),
      integer: await what(seed.state, k, 'fwInteger', ['numericTypes']),
      rover: await what(seed.state, k, 'firmwareRover', ['walkers'], ['dog']),
      number: await what(seed.state, k, 'fwNumber', ['petSuperset'], ['pet']),
      whiskers: await what(seed.state, k, 'whiskers', ['petSuperset'], ['pet']),
      nodeless: await fn(M(), 'firmwareMembership', ${JSON.stringify(MEMBERSHIPS)}, 'story 110')(read, { facts: {}, ways: [], left: [] }),
    }));
    // The same seed with no list: every membership the assistant's nodes hold might be firmware's.
    await c('firmwareMembershipUnlisted', async () => {
      const bare = await MG.seedMemberships();
      R.invalidate();
      await R.ensure(readerOver(bare.state));
      try {
        return { state: R.firmwareState(), message: (R.unlisted() || {}).message || null, integer: await what(bare.state, bare.keys, 'fwInteger', ['numericTypes']) };
      } finally { R.invalidate(); await R.ensure(read); }
    });
    // Story #49's header memberships, in header-as-element's seed with its list.
    await c('firmwareMembershipHeaders', async () => {
      const HE = require(ROOT + '/test/helpers/headerElementGraph.js');
      const hs = await HE.seedHeaderElements();
      IF.addList(hs.state, { ta: MG.TA, ...MG.firmwareListOf(hs.state) });
      R.invalidate();
      await R.ensure(readerOver(hs.state));
      try {
        return {
          state: R.firmwareState(), list: R.listAddress(), at: addresses(hs.state, hs.keys),
          word: await what(hs.state, hs.keys, 'word', ['nodeTypeSuperset']),
          golden: await what(hs.state, hs.keys, 'goldenRetriever', ['dogBreedSuperset']),
          beagle: await what(hs.state, hs.keys, 'beagle', ['petSuperset'], ['pet']),
        };
      } finally { R.invalidate(); await R.ensure(read); }
    });
    await c('rule', async () => { const r = rule(); return { name: r.name, summary: r.summary, refuses: r.refuses, refusals: r.refusals }; });
    await c('guard', async () => {
      const r = rule();
      const g = async (node, concept, set) => r.violations([set === undefined ? { node, concept } : { node, concept, set }], read);
      return {
        twoHome: await g(k.twoHome, k.pet), whiskers: await g(k.whiskers, k.pet), walkerMax: await g(k.walkerMax, k.dog),
        walkerMaxSet: await g(k.walkerMax, k.dog, k.walkers), setItemSet: await g(k.setItem, k.beagle, k.showBeagles),
        commonOnly: await g(k.commonOnly, k.beagle), wordy: await g(k.wordy, k.beagle), repeat: await g(k.lucky, k.pet),
        reserved: await g(k.wordOnly, k.word), noNode: await g(${JSON.stringify(NOBODY)}, k.pet), noConcept: await g(k.whiskers, ${JSON.stringify(NOBODY)}),
        noSet: await g(k.whiskers, k.pet, ${JSON.stringify(NOSET)}), tag: await g(k.luckyJsonTag, k.beagle),
      };
    });
    await c('check', async () => {
      const r = rule();
      const one = async (node) => r.violations([{ node }], read);
      return {
        whiskers: await one(k.whiskers), wordOnly: await one(k.wordOnly), loner: await one(k.loner), personNode: await one(k.personNode),
        placeholder: await one(k.placeholder), tag: await one(k.luckyJsonTag), entry: await one(k.G), nobody: await one(${JSON.stringify(NOBODY)}),
        personInPet: await one(k.personInPet), fwInteger: await one(k.fwInteger), commonOnly: await one(k.commonOnly),
        many: await r.violations([k.whiskers, k.wordOnly, k.loner, k.luckyJsonTag, k.G, k.personInPet, k.commonOnly].map((node) => ({ node })), read),
      };
    });
    await c('reservedType', async () => {
      const r = rules.findRule('relationship-type-allowed');
      return r.violations([{ type: 'HAS_ELEMENT', from: k.beagleSuperset, to: k.lucky }], read);
    });
  } catch (e) { out.error = String((e && e.stack) || e); }
  fs.writeFileSync(${JSON.stringify(outFile)}, JSON.stringify(out));
  process.exit(0);
})();
`);
  const child = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 120000, maxBuffer: 64 * 1024 * 1024 });
  if (!fs.existsSync(outFile)) return { error: `the reads' child must answer: ${(child.stderr || '').slice(-600)}` };
  const out = JSON.parse(fs.readFileSync(outFile, 'utf8'));
  if (out.error) return { error: `the reads' child failed: ${out.error.split('\n').slice(0, 3).join(' | ')}` };
  return out;
}
let READS = null;
function reads() {
  if (!READS) READS = readsChild();
  if (READS.error) throw new Error(READS.error);
  return READS;
}
function value(name) {
  const c = reads().cases[name];
  assert(c, `case ${name} ran`);
  if (c.error) throw new Error(c.error);
  return c.value;
}
const key = (n) => reads().keys[n];

test('MS2 [Decision 6, AC5]: elementsOf lays the owner\'s sections over the json tag; sections beside and no json tag read as them; a json tag that can\'t be read is still a problem', () => {
  const e = value('elementsOf');
  const own = reads().own;
  const pi = e.peerItem;
  assert(pi && pi.problem === null && show(pi.json.pet) === show(own.peerItem.pet) && pi.json.beagle && show(pi.json.word.wordTypes) === show(['word', 'beagle', 'pet']),
    `peerItem reads as its letter with the owner's pet section laid over it, pet's key in wordTypes, so a mark's copy comes from that section (AC9); got ${show(pi)}`);
  assert(e.fwNumber && show(e.fwNumber.json.pet) === show(own.fwNumber.pet) && e.fwNumber.json.jsonDataType, `firmware's number reads with the owner's section beside its file's; got ${show(e.fwNumber)}`);
  assert(e.personInPet && e.personInPet.problem === null && show(e.personInPet.json) === show(own.personInPet), `a person with sections beside and no json tag reads as {} with them, not as a problem; got ${show(e.personInPet)}`);
  assert(e.peerTwoOwn && show(e.peerTwoOwn.json.pet) === show(own.peerTwoOwn.pet) && show(e.peerTwoOwn.json.graph) === show(own.peerTwoOwn.graph), `the owner's pet section replaces the author's whole; got ${show(e.peerTwoOwn)}`);
  assert(e.peerGarbled && e.peerGarbled.json === null && typeof e.peerGarbled.problem === 'string', `a json tag that can't be read is still a problem, sections beside or not; got ${show(e.peerGarbled)}`);
  assert(e.whiskers && e.whiskers.json && e.whiskers.json.pet && e.whiskers.problem === null, 'a node of the instance\'s own reads as its json tag, as before');
});

// ── MS3: the derive step, then the rule, as ADR 0042's SC9 runs them ──
/**
 * The rule's check form judges a node's tapestryJson, from the tapestry-store (ADR 0042 Decision 2), so the owner's
 * sections reach it only through the derive step's overlay (ADR 0022 Decision 6; Amendment 1, item 12). The cases come
 * from membershipGraph's seed: each node's letter (its json tag) and its tapestryOwnSections, and pet's schema as today's
 * create-concept made it. A child runs the real deriveWord and the real rule, with Neo4j, the store and the resolver
 * stubbed in require.cache, as element-schemas' SC9 does: the stubbed database answers by the parameters a statement
 * takes, as a graph holding the one node (tapestryKey k) in pet would. Whatever deriveWord builds goes in the store stub,
 * and the rule's { node, concept } check reads it from there.
 */
async function deriveThenJudge() {
  const MG = require('../../helpers/membershipGraph');
  const C = require('../../helpers/conceptGraph');
  const seed = await MG.seedMemberships();
  const s = seed.state;
  const k = seed.keys;
  const nodeOf = (key) => s.nodes.find((n) => n.props.tapestryKey === key);
  const jsonTag = (key) => (C.tags(s, key).find((t) => t.type === 'json') || {}).value;
  const schemaRel = s.rels.find((r) => r.type === 'IS_THE_JSON_SCHEMA_FOR' && r.to === nodeOf(k.pet).eid);
  const petSchema = jsonTag(s.nodes.find((n) => n.eid === schemaRel.from).props.tapestryKey);
  const caseOf = (label, key, { own, json } = {}) => {
    const n = nodeOf(key);
    return { label, uuid: n.props.uuid, name: n.props.name, json: json !== undefined ? json : jsonTag(key), own: own !== undefined ? own : (n.props.tapestryOwnSections || null) };
  };
  const short = JSON.parse(jsonTag(k.peerTwoOwn));
  delete short.pet.description;
  const cases = [
    // Sentinels: they hold today, so a failure below is the overlay's, not the stubs'.
    caseOf('a letter that fits', k.whiskers),
    caseOf('a letter that falls short', k.peerTwoOwn, { own: null, json: JSON.stringify(short) }),
    caseOf('peerItem', k.peerItem),
    caseOf('peerTwoOwn', k.peerTwoOwn),
  ];
  const own = { peerItem: JSON.parse(nodeOf(k.peerItem).props.tapestryOwnSections), peerTwoOwn: JSON.parse(nodeOf(k.peerTwoOwn).props.tapestryOwnSections) };
  const dir = tmp('memberships-derive-judge-');
  const script = path.join(dir, 'child.js');
  const outFile = path.join(dir, 'out.json');
  fs.writeFileSync(script, `'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = ${JSON.stringify(ROOT)};
const out = { cases: {} };
const stub = (rel, exports) => { const f = require.resolve(path.join(ROOT, rel)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };
let current = null;
const rowsFor = (q, p) => {
  const text = String(q);
  p = p || {};
  if (Array.isArray(p.keys)) return p.keys.flatMap((key) => current.threads.map((c) => ({ concept: c, key })));
  if (typeof p.key === 'string' && /IS_THE_JSON_SCHEMA_FOR/.test(text)) {
    const nodes = current.schemas[p.key] || [];
    const head = { name: current.names[p.key] || p.key, uuid: p.key + '-address' };
    if (!nodes.length) return [{ ...head, schema: null, schemaUuid: null, json: null }];
    return nodes.map((n) => ({ ...head, schema: n.key, schemaUuid: n.uuid, json: n.json }));
  }
  if (typeof p.key === 'string' && /GraphChange/.test(text)) return p.key === current.node.tapestryKey ? [{ name: current.node.name, uuid: current.node.uuid }] : [];
  if (/tag\\.value AS value/.test(text)) return current.json === undefined || current.json === null ? [] : [{ value: current.json }];
  return [];
};
stub('src/lib/neo4j-driver', { runCypher: async (q, p) => rowsFor(q, p), writeCypher: async () => [] });
const mem = new Map();
stub('src/lib/tapestry-store', {
  get: (key) => mem.get(key),
  put: async (key, data, meta) => { const env = { updatedAt: 1, ...(meta || {}), data }; mem.set(key, env); return env; },
  remove: async (key) => mem.delete(key),
});
stub('src/lib/tapestry-resolve', { isLmdbRef: () => false, resolveValue: () => null, resolveDeep: (v) => v });
(async () => {
  try {
    const deriveWord = require(path.join(ROOT, 'src/lib/derivers/word.js'));
    const rule = require(path.join(ROOT, 'src/operations/rules/index.js')).findRule('element-fits-schema');
    if (!rule) throw new Error('the rule element-fits-schema is not loaded');
    const store = require(path.join(ROOT, 'src/lib/tapestry-store'));
    const read = async (q, p) => rowsFor(q, p);
    for (const c of ${JSON.stringify(cases)}) {
      mem.clear();
      current = {
        node: { tapestryKey: 'k', uuid: c.uuid, name: c.name, elementId: 'e', labels: ['NostrEvent', 'ListItem', 'TapestryNode'], ...(c.own ? { tapestryOwnSections: c.own } : {}) },
        json: c.json, threads: ['pc'], schemas: { pc: [{ key: 'psk', uuid: 'ps', json: ${JSON.stringify(petSchema)} }] }, names: { pc: 'pet' },
      };
      const derived = await deriveWord({ ...current.node });
      await store.put('k', derived);
      const found = await rule.violations([{ node: 'k', concept: 'pc' }], read);
      out.cases[c.label] = {
        pet: derived && derived.pet !== undefined ? derived.pet : null,
        findings: found.map((v) => ({ concept: v.concept || null, code: v.code, missing: v.missing === true, message: v.message, problems: (v.problems || []).map((x) => x.message) })),
      };
    }
  } catch (e) { out.error = String((e && e.stack) || e); }
  fs.writeFileSync(${JSON.stringify(outFile)}, JSON.stringify(out));
  process.exit(0);
})();
`);
  const child = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 120000 });
  let out = null;
  try { out = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { /* reported below */ }
  assert(out, `the derive-then-judge child wrote no answer: ${(child.stderr || '').slice(-600)}`);
  assert(!out.error, `the derive-then-judge child failed: ${String(out.error).slice(0, 600)}`);
  return { cases: out.cases, own };
}

test('MS3 [Decision 6, Amendment 1 item 12]: derived, then judged: the rule fits pet through the owner\'s section where the letter has none, and the owner\'s section replaces the letter\'s whole', async () => {
  const { cases, own } = await deriveThenJudge();
  const findingsOf = (label) => { const c = cases[label]; assert(c, `case ${label} ran`); return c.findings; };
  // The plumbing, before the overlay: what deriveWord builds reaches the rule through the store stub, and is judged.
  const fits = findingsOf('a letter that fits');
  assert(show(fits) === show([]), `a letter whose pet section fits, derived and kept, fits pet: the store stub holds what the derive step built, so nothing is missing; got ${show(fits)}`);
  const short = findingsOf('a letter that falls short');
  assert(short.length === 1 && short[0].code === 'invalid-fields' && !short[0].missing && /pet\.description/.test(short[0].message), `a letter whose pet section lacks its description, derived and kept, is one finding naming pet.description; got ${show(short)}`);
  // The overlay.
  const item = findingsOf('peerItem');
  assert(show(item) === show([]) && show(cases.peerItem.pet) === show(own.peerItem.pet),
    `peerItem's letter has no pet section; the owner's, beside it, reaches its tapestryJson through deriveWord's overlay, which the rule judges: it fits pet (Decision 6); got ${show(item)}, the derived pet section ${show(cases.peerItem.pet)}`);
  const two = findingsOf('peerTwoOwn');
  assert(show(cases.peerTwoOwn.pet) === show(own.peerTwoOwn.pet) && two.length === 1 && two[0].code === 'invalid-fields' && !two[0].missing && /pet\.description/.test(two[0].message),
    `peerTwoOwn's letter's pet section has a description; the owner's, which replaces it whole in the tapestryJson, has none: one finding, naming pet.description (Decision 5); got ${show(two)}, the derived pet section ${show(cases.peerTwoOwn.pet)}`);
});

// ── MS4–MS5: the derive step, its database, store and resolver stubbed ──
function deriveChild() {
  const dir = tmp('memberships-derive-');
  const script = path.join(dir, 'child.js');
  const outFile = path.join(dir, 'out.json');
  const author = { word: { slug: 'beagle--peer', name: 'beagle: Peer', wordTypes: ['word', 'beagle'] }, beagle: { name: 'Peer', slug: 'peer', description: "the author's" } };
  const own = { pet: { name: 'Peer', slug: 'peer', description: "the owner's" }, beagle: { name: 'Peer', slug: 'peer', description: "the owner's beagle words" } };
  const cache = { word: { slug: 'beagle--peer', name: 'beagle: Peer', wordTypes: ['word', 'beagle'] }, beagle: { name: 'Peer', slug: 'peer', description: 'cached' }, graphContext: { derivedAt: 1 } };
  fs.writeFileSync(script, `'use strict';
const path = require('path');
const ROOT = ${JSON.stringify(ROOT)};
const out = {};
const stub = (rel, exports) => { const f = require.resolve(path.join(ROOT, rel)); require.cache[f] = { id: f, filename: f, loaded: true, exports }; };
let current = { json: null, cache: undefined, own: null };
const queries = [];
const put = [];
stub('src/lib/neo4j-driver', {
  runCypher: async (q) => {
    queries.push(q);
    if (/tag\\.value AS value/.test(q)) return current.json === null ? [] : [{ value: current.json }];
    if (/MATCH \\(n(:TapestryNode)? \\{tapestryKey: \\$key\\}\\) RETURN/.test(q)) {
      const row = { tapestryKey: 'k', uuid: 'u', name: 'Peer', slug: null, kind: 39999, pubkey: ${JSON.stringify(TA)}, labels: ['NostrEvent', 'ListItem', 'TapestryNode'], elementId: 'e' };
      if (/tapestryOwnSections/.test(q)) row.tapestryOwnSections = current.own;
      return [row];
    }
    return [];
  },
  writeCypher: async () => [],
});
stub('src/lib/tapestry-store', { get: () => current.cache, put: async (key, data) => { put.push({ key, data }); return { updatedAt: 1763000009 }; } });
stub('src/lib/tapestry-resolve', { isLmdbRef: () => false, resolveValue: () => null });
(async () => {
  try {
    const deriveWord = require(path.join(ROOT, 'src/lib/derivers/word.js'));
    const node = (own) => ({ uuid: 'u', tapestryKey: 'k', name: 'Peer', labels: ['NostrEvent', 'ListItem', 'TapestryNode'], elementId: 'e', ...(own === undefined ? {} : { tapestryOwnSections: own }) });
    current = { json: ${JSON.stringify(JSON.stringify(author))}, cache: undefined, own: null };
    out.fromTag = await deriveWord(node(${JSON.stringify(JSON.stringify(own))}));
    current = { json: null, cache: { data: ${JSON.stringify(cache)} }, own: null };
    out.fromCache = await deriveWord(node(${JSON.stringify(JSON.stringify({ pet: own.pet }))}));
    current = { json: ${JSON.stringify(JSON.stringify(author))}, cache: undefined, own: null };
    out.without = await deriveWord(node(undefined));
    const engine = require(path.join(ROOT, 'src/lib/tapestry-derive.js'));
    engine.registerDeriver('ListItem', deriveWord);
    current = { json: ${JSON.stringify(JSON.stringify(author))}, cache: undefined, own: ${JSON.stringify(JSON.stringify({ pet: own.pet }))} };
    await engine.deriveByKey('k');
    out.byKey = put.length ? put[put.length - 1].data : null;
  } catch (e) { out.error = String(e && e.stack || e); }
  require('fs').writeFileSync(${JSON.stringify(outFile)}, JSON.stringify(out));
  process.exit(0);
})();
`);
  const child = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 120000 });
  let out = null;
  try { out = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { /* reported below */ }
  assert(out, `the derive child wrote no answer: ${(child.stderr || '').slice(-600)}`);
  assert(!out.error, `the derive child failed: ${String(out.error).slice(0, 600)}`);
  return { out, own, author, cache };
}
let DERIVE = null;
const derive = () => { if (!DERIVE) DERIVE = deriveChild(); return DERIVE; };

test('MS4 [Decision 6]: deriveWord lays tapestryOwnSections over its base, from the json tag or from a cache entry, so the node\'s tapestryJson holds the owner\'s sections', () => {
  const { out, own, author } = derive();
  const t = out.fromTag;
  assert(show(t.pet) === show(own.pet) && show(t.beagle) === show(own.beagle), `over the json tag's JSON: the owner's pet section joins, and the owner's beagle section replaces the author's whole; got ${show({ pet: t.pet, beagle: t.beagle })}`);
  assert(show(t.word.wordTypes) === show(['word', 'beagle', 'pet']), `wordTypes gains pet, laid over before the word block is built; got ${show(t.word)}`);
  const c = out.fromCache;
  assert(show(c.pet) === show(own.pet) && c.beagle.description === 'cached', `over a cache entry with a word block, the base deriveWord uses then: the owner's pet section joins; got ${show({ pet: c.pet, beagle: c.beagle })}`);
  const w = out.without;
  assert(!('pet' in w) && show(w.beagle) === show(author.beagle), 'a node with no sections beside derives as before');
});

test('MS5 [Decision 6]: the derive step reads tapestryOwnSections: deriveByKey finds the node with it and hands it to the deriver (NODE_FIELDS)', () => {
  const { out, own } = derive();
  assert(out.byKey && show(out.byKey.pet) === show(own.pet), `the node read by its key carries tapestryOwnSections to deriveWord, so the JSON it stores holds the owner's section (src/lib/tapestry-derive.js NODE_FIELDS); got ${show(out.byKey && Object.keys(out.byKey))}`);
});

test('MS6 [Decision 10]: F.conceptsOfNodes(read, keys, { without }) leaves those relationships out of the walk, so "the concepts reaching a node" keeps one definition', () => {
  const v = value('without');
  const k = reads().keys;
  assert(show(v.walkerMax) === show([`${k.walkerMax}>${k.dog}`, `${k.walkerMax}>${k.pet}`].sort()), `walkerMax, through walkers, is dog's and pet's (the walk as it is); got ${show(v.walkerMax)}`);
  assert(show(v.walkerMaxWithout) === show([]), `without walkers' link to it, no concept reaches it; got ${show(v.walkerMaxWithout)}`);
  assert(show(v.setItemWithout) === show([`${k.setItem}>${k.beagle}`]), `without beagle's superset's own link, beagle still reaches setItem through show beagles; got ${show(v.setItemWithout)}`);
  assert(show(v.bothWithout) === show([`${k.setItem}>${k.beagle}`]), `a relationship of one node doesn't change another's; got ${show(v.bothWithout)}`);
  assert(show(v.emptyWithout) === show(v.walkerMax), `an empty without changes nothing; got ${show(v.emptyWithout)}`);
});

test('MS7 [Decision 10, Amendment 1]: M1 finds every HAS_ELEMENT into the node from the anchor or below it; M2 whether a concept\'s class thread reaches the anchor', () => {
  const w = value('waysIn');
  const k = reads().keys;
  const froms = (rows) => rows.map((r) => r.from).sort();
  assert(show(froms(w.setItemFromSuperset)) === show([k.beagleSuperset, k.showBeagles].sort()) && w.setItemFromSuperset.every((r) => r.rel === 'string'), `from beagle's superset: its own link and show beagles', each with its relationship's elementId; got ${show(w.setItemFromSuperset)}`);
  assert(show(froms(w.setItemFromSet)) === show([k.showBeagles]), `from show beagles: its link alone; got ${show(w.setItemFromSet)}`);
  assert(show(froms(w.walkerMaxFromDog)) === show([k.walkers]), `from dog's superset: walkers', the set below it; got ${show(w.walkerMaxFromDog)}`);
  assert(show(w.roverFromSet) === show([]), `none from a set that doesn't hold it; got ${show(w.roverFromSet)}`);
  assert(show(froms(w.wordyFromBeagle)) === show([k.commonSet]), `from beagle's superset to Wordy: the set beagle and word share; got ${show(w.wordyFromBeagle)}`);
  const r = value('reaches');
  const want = { petWalkers: true, petDog: false, dogGolden: true, goldenDog: false, beagleCommon: true, wordCommon: true, beagleOwn: true };
  for (const [name, b] of Object.entries(want)) assert(r[name] === b, `${name}: ${b}; got ${show(r)}`);
});

test('MS8 [Decision 2]: M.keptIn: json-tag for the instance\'s own node, beside for another author\'s, a person\'s, a placeholder and firmware\'s own elements', () => {
  const v = value('keptIn');
  const want = { whiskers: 'json-tag', patch: 'json-tag', ghosty: 'json-tag', snowy: 'beside', ace: 'beside', drifter: 'beside', personNode: 'beside', placeholder: 'beside', firmwareRover: 'beside', fwInteger: 'beside' };
  for (const [n, kept] of Object.entries(want)) assert(v[n] === kept, `${n}: ${kept}; got ${show(v)}`);
});

test('MS9 [Decision 11; story 110 AC3]: M.firmwareMembership answers from the installed-firmware list: the membership it names, the concept it makes the node an element of, null for the owner\'s; with no list, the unlisted words', () => {
  const v = value('firmwareMembership');
  const list = `the installed-firmware list (${v.list})`;
  assert(v.state === 'listed' && v.list === `39999:${TA}:installed-firmware`, `the seed carries a list and the reader read it; got ${show({ state: v.state, list: v.list })}`);
  assert(v.integer === `${list}, which names the membership of ${v.at.fwInteger} in ${v.at.numericTypes}`, `(b) json-data-type's manifest edge numeric-types → integer: the list names it; got ${show(v.integer)}`);
  assert(v.rover === `${list}, which makes ${v.at.firmwareRover} an element of ${v.at.dog}`, `(a) leaving dog by a way the list doesn't name: the list makes rover an element of dog, as its element file did; got ${show(v.rover)}`);
  assert(v.number === null && v.whiskers === null && v.nodeless === null, `the owner's membership of firmware's number in pet, the owner's whiskers, and no node: null; got ${show({ number: v.number, whiskers: v.whiskers, nodeless: v.nodeless })}`);
  const u = value('firmwareMembershipUnlisted');
  assert(u.state === 'unlisted' && typeof u.message === 'string' && u.integer === u.message, `with no list, the unlisted words, not a guess; got ${show(u)}`);
});

test('MS10 [AC7, Decision 12]: the rule node-has-a-concept loads, refuses, with one refusal, last-concept (409); loading it opens nothing', () => {
  const r = value('rule');
  assert(r.name === RULE && typeof r.summary === 'string' && r.summary.trim() && r.refuses === true, `its name, a summary, refuses: true; got ${show(r)}`);
  assert(show((r.refusals || []).map((x) => `${x.code}:${x.status}`)) === show(['last-concept:409']) && String(r.refusals[0].when).trim(), `its one refusal is last-concept, 409, saying when; got ${show(r.refusals)}`);
  const child = spawnSync(process.execPath, ['-e', `
    const ROOT = ${JSON.stringify(ROOT)};
    const rules = require(ROOT + '/src/operations/rules');
    rules.loadRules();
    const has = (rel) => Object.keys(require.cache).some((f) => f.endsWith(rel));
    const opened = () => ['src/lib/neo4j-driver.js', 'src/lib/tapestry-store.js', 'src/api/normalize/firmware.js', 'src/utils/assistantKeys.js'].filter(has);
    const afterRules = opened();
    let afterMemberships = null;
    if (require('fs').existsSync(ROOT + '/${MEMBERSHIPS}')) { require(ROOT + '/${MEMBERSHIPS}'); afterMemberships = opened(); }
    process.stdout.write('RESULT:' + JSON.stringify({ loaded: !!rules.findRule(${JSON.stringify(RULE)}), afterRules, afterMemberships }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('memberships-load-')), timeout: 60000 });
  const line = (child.stdout || '').split('RESULT:')[1];
  const o = line ? JSON.parse(line) : null;
  assert(o && o.loaded, `the loader loads the rule; got ${line} ${(child.stderr || '').slice(-300)}`);
  assert(show(o.afterRules) === show([]) && show(o.afterMemberships) === show([]), `loading the rule, and _memberships.js, opens nothing: no driver, store, firmware or key (ADR graph-operations-foundation/0001 Decision 10); got ${show(o)}`);
});

test('MS11 [AC7, Decision 12]: as remove-from-concept\'s guard, a finding when the call would leave the node in no concept but word; none for a repeat, a reserved key, a tag or anything apply refuses', () => {
  const v = value('guard');
  const k = reads().keys;
  for (const name of ['twoHome', 'setItemSet', 'wordy', 'repeat', 'reserved', 'noNode', 'noConcept', 'noSet', 'tag']) {
    assert(Array.isArray(v[name]) && v[name].length === 0, `${name}: no finding; got ${show(v[name])}`);
  }
  for (const name of ['whiskers', 'walkerMax', 'walkerMaxSet', 'commonOnly']) {
    const f = v[name];
    assert(Array.isArray(f) && f.length === 1 && f[0].code === 'last-concept' && f[0].item && f[0].item.node, `${name}: one last-concept finding, naming its item; got ${show(f)}`);
  }
  const m = String(v.whiskers[0].message);
  assert((m.includes(k.pet) || /\bpet\b/.test(m)) && /add-to-concept/.test(m) && /delete-node/.test(m), `it names the concept and the way on: add the node to another concept first, or delete it (Decision 12); got ${m}`);
  assert(/word/.test(String(v.commonOnly[0].message)) || /no concept/.test(String(v.commonOnly[0].message)), `a node beagle and word reach, taken out of beagle, is left in no concept but word: word doesn't count (D9); got ${show(v.commonOnly)}`);
});

test('MS12 [AC7, Decision 12]: as a check, it names each node no concept but word reaches; tags and change entries are exempt, person nodes and placeholders aren\'t', () => {
  const v = value('check');
  const k = reads().keys;
  for (const name of ['whiskers', 'tag', 'entry', 'nobody', 'personInPet', 'fwInteger', 'commonOnly']) {
    assert(Array.isArray(v[name]) && v[name].length === 0, `${name}: no finding; got ${show(v[name])}`);
  }
  for (const name of ['wordOnly', 'loner', 'personNode', 'placeholder']) {
    const f = v[name];
    assert(Array.isArray(f) && f.length === 1 && f[0].code === 'last-concept' && f[0].item && f[0].item.node === k[name], `${name}: one finding, naming it (Consequences, follow-up 6); got ${show(f)}`);
  }
  assert(/word/.test(String(v.wordOnly[0].message)), `as a check it says no concept but word reaches the node; got ${show(v.wordOnly)}`);
  const many = (v.many || []).map((f) => f.item && f.item.node).sort();
  assert(show(many) === show([k.loner, k.wordOnly].sort()), `over many nodes at once, exactly those no concept but word reaches; got ${show(v.many)}`);
});

test('MS13 [AC7, Decision 12]: the rulebook\'s entry 8 says the rule, that it refuses, how a check finds what breaks it, and its source, in the entry format', () => {
  const doc = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_RULES.md'), 'utf8');
  const at = doc.search(/^## 8\. `node-has-a-concept`$/m);
  assert(at >= 0, `docs/GRAPH_RULES.md has no entry "## 8. \`node-has-a-concept\`" yet (${ADR} Decision 12)`);
  const next = doc.slice(at + 3).search(/^## /m);
  const entry = next >= 0 ? doc.slice(at, at + 3 + next) : doc.slice(at);
  const field = (label) => { const m = entry.match(new RegExp(`^- \\*\\*${label.replace(/ /g, ' ')}:\\*\\* ([\\s\\S]*?)(?=^- \\*\\*|(?![\\s\\S]))`, 'm')); return m ? m[1] : null; };
  for (const label of ['Says', 'Kind', 'Refuses or reports', 'Check', 'Repair', 'Enforced by', 'Status', 'Source']) {
    assert((entry.match(new RegExp(`^- \\*\\*${label}:\\*\\*`, 'gm')) || []).length === 1, `entry 8 has its ${label} once; got ${show(entry.slice(0, 400))}`);
  }
  assert(/word/.test(field('Says')) && /concept/.test(field('Says')), `its Says: every node is an element of a concept other than word; got ${show(field('Says'))}`);
  assert(/`last-concept`/.test(field('Refuses or reports')) && /409/.test(field('Refuses or reports')), `it refuses, last-concept (409); got ${show(field('Refuses or reports'))}`);
  assert(/remove-from-concept/.test(field('Enforced by')) && /node-has-a-concept\.js/.test(field('Enforced by')), `it is the guard of graph remove-from-concept, its code in src/operations/rules/node-has-a-concept.js; got ${show(field('Enforced by'))}`);
  assert(/enforced/.test(field('Status')) && /graph-operations-first-slice\/0022/.test(field('Source')), `enforced, from ${ADR}; got ${show([field('Status'), field('Source')])}`);
});

test('MS14 [Decision 16]: relationship-type-allowed says HAS_ELEMENT is made and taken out by graph add-to-concept, remove-from-concept and create-element', () => {
  const v = value('reservedType');
  const m = String((v[0] || {}).message);
  assert(v.length === 1 && v[0].code === 'reserved-type', `HAS_ELEMENT is still reserved; got ${show(v)}`);
  assert(/add-to-concept/.test(m) && /remove-from-concept/.test(m) && /create-element/.test(m), `the reserved-type message names the three operations; got ${m}`);
});

test('MS15 [Decision 16]: update-node\'s not-an-element and no-section name graph add-to-concept, no longer "to come"', () => {
  const MG = require('../../helpers/membershipGraph');
  return MG.seedMemberships().then((seed) => {
    const k = seed.keys;
    const file = seed.file(tmp('memberships-update-node-'));
    const r = S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests: [
      { id: 'not-an-element', method: 'POST', url: '/api/tapestry/graph/update-node', caller: 'owner', body: { node: k.wordOnly, fields: { description: 'x' } } },
      { id: 'no-section', method: 'POST', url: '/api/tapestry/graph/update-node', caller: 'owner', body: { node: k.walkerMax, concept: k.pet, fields: { description: 'x' } } },
    ] }] }, { dir: path.dirname(file) });
    const a = S.answered(r);
    for (const [id, code] of [['not-an-element', 'not-an-element'], ['no-section', 'no-section']]) {
      const x = a.req(id);
      assert(x.status === 409 && x.body.code === code, `the path under test ran: update-node refuses ${code}; got ${x.status} ${show(x.body).slice(0, 300)}`);
      assert(/add-to-concept/.test(String(x.body.error)) && !/to come/.test(String(x.body.error)), `${code} names graph add-to-concept as built: no "(A10.22, to come)"; got ${x.body.error}`);
    }
    const src = fs.readFileSync(path.join(ROOT, 'src/operations/catalog/graph/update-node.js'), 'utf8');
    const left = src.split('\n').filter((l) => l.includes('(A10.22, to come)')).length;
    assert(left === 0, `none of update-node's words still calls graph add-to-concept "(A10.22, to come)", not-its-concept's included (Amendment 1, item 9); ${left} line(s) still do`);
  });
});

test('MS16 [Decision 16]: the catalog\'s two rows give add-to-concept and remove-from-concept as built, each naming its rule and the ADR', () => {
  const lines = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n');
  const add = lines.find((l) => l.startsWith('| `add-to-concept` |')) || '';
  const rm = lines.find((l) => l.startsWith('| `remove-from-concept` |')) || '';
  for (const [name, row, rule] of [['add-to-concept', add, '`element-fits-schema`'], ['remove-from-concept', rm, '`node-has-a-concept`']]) {
    assert(row.includes('graph-operations-first-slice/0022') && row.includes(rule) && row.includes('`set?`') && !/`concept` or `set`/.test(row),
      `${name}'s row names ${ADR}, its rule ${rule}, and its inputs as built (concept, set?); got ${show(row).slice(0, 400)}`);
  }
  assert(add.includes('`fields?`'), 'add-to-concept takes fields?');
});

test('MS17 [Decision 14]: changes.js\'s header says which change fields the membership changes use', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/operations/changes.js'), 'utf8');
  const header = src.slice(0, src.indexOf('const CHANGE'));
  assert(/graph-operations-first-slice\/0022/.test(header), `the comment before CHANGE names ${ADR}, as each ADR that uses change fields does (changes.js:28–35)`);
});

test('MS18: the new modules require nothing that signs, publishes or reads a key', () => {
  const files = ['src/operations/catalog/graph/add-to-concept.js', 'src/operations/catalog/graph/remove-from-concept.js', MEMBERSHIPS, RULE_FILE];
  for (const f of files) {
    const abs = path.join(ROOT, f);
    if (!fs.existsSync(abs)) throw new Error(`${f} does not exist yet (${ADR} Implementation notes)`);
    const src = fs.readFileSync(abs, 'utf8');
    const bad = (src.match(/require\(\s*['"][^'"]*['"]\s*\)/g) || []).filter((r) => /nostr-tools|normalize\/helpers|secureKeyStorage|child_process|strfry|signing/.test(r));
    assert(bad.length === 0, `${f} must require nothing that signs (ADR 0004 Decision 10); it requires ${show(bad)}`);
  }
});

// ── review round 1 (ADR Amendment 2) ──
/** A word saying a section is missing, in what follows the first mention of add-to-concept. */
const LACKS = /\b(lacks|lacking|missing|doesn't have|does not have|has no|without)\b/i;
const afterAddToConcept = (text) => { const s = String(text || ''); const i = s.indexOf('add-to-concept'); return i < 0 ? '' : s.slice(i); };

test('MS19 [Amendment 2 item 1]: update-node\'s no-section words and add-to-concept\'s description say add-to-concept gives a node the section it lacks', async () => {
  const MG = require('../../helpers/membershipGraph');
  const seed = await MG.seedMemberships();
  const file = seed.file(tmp('memberships-no-section-'));
  const r = S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests: [
    { id: 'no-section', method: 'POST', url: '/api/tapestry/graph/update-node', caller: 'owner', body: { node: seed.keys.walkerMax, concept: seed.keys.pet, fields: { description: 'x' } } },
  ] }] }, { dir: path.dirname(file) });
  const x = S.answered(r).req('no-section');
  assert(x.status === 409 && x.body.code === 'no-section', `the path under test ran: walkerMax, in pet through walkers with no pet section, is refused no-section by update-node; got ${x.status} ${show(x.body).slice(0, 300)}`);
  assert(LACKS.test(afterAddToConcept(x.body.error)), `the refusal says graph add-to-concept gives a node the section it lacks, a concept it is already in included, so neither operation points at the other for a missing section (review round 1, finding 1); got ${show(x.body.error)}`);
  const UN = require(path.join(ROOT, 'src/operations/catalog/graph/update-node.js'));
  const when = ((UN.refusals || []).find((d) => d.code === 'no-section') || {}).when;
  assert(LACKS.test(afterAddToConcept(when)), `no-section's published when says so too; got ${show(when)}`);
  const AD = require(path.join(ROOT, 'src/operations/catalog/graph/add-to-concept.js'));
  const description = String(AD.description || '');
  assert(/(lacks|lacking|missing|doesn't have|does not have|without)[^.]*section|section[^.]*(lacks|missing|doesn't have|does not have)/i.test(description),
    `add-to-concept's description says it gives a node already in the concept the section its JSON lacks, and answers already-element only when the section is held (Amendment 2, item 1); got ${show(description).slice(0, 600)}`);
});

test('MS20 [Amendment 2 item 7]: rulebook entry 7 says add-to-concept calls the check, as built; entry 8 says word reaches "through the other concepts\' supersets under its own"; and both elements say the same', () => {
  const doc = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_RULES.md'), 'utf8');
  const entry = (n, name) => {
    const at = doc.search(new RegExp(`^## ${n}\\. \`${name}\`$`, 'm'));
    assert(at >= 0, `docs/GRAPH_RULES.md has its entry ${n}, ${name}`);
    const next = doc.slice(at + 3).search(/^## /m);
    return next >= 0 ? doc.slice(at, at + 3 + next) : doc.slice(at);
  };
  const field = (text, label) => { const m = text.match(new RegExp(`^- \\*\\*${label}:\\*\\* ([^\\n]*)`, 'm')); return m ? m[1] : ''; };
  const element = (name) => JSON.parse(fs.readFileSync(path.join(ROOT, 'firmware/versions/v1.0.0/concepts/graph-rule/elements', `${name}.json`), 'utf8')).graphRule;
  /** Whether the first verb "call" after add-to-concept is in the present, not "will call". */
  const callsAsBuilt = (text) => { const rest = afterAddToConcept(text); const m = rest.match(/\b(will\s+)?calls?\b/); return Boolean(rest) && Boolean(m) && !m[1]; };
  const e7 = field(entry(7, 'element-fits-schema'), 'Enforced by');
  assert(callsAsBuilt(e7), `entry 7's Enforced by says graph add-to-concept calls the check, not "will call … when they are built" (review round 1, finding 7); got ${show(e7)}`);
  assert(callsAsBuilt(element('element-fits-schema').enforcedBy), `rule 7's element, regenerated, says the same; got ${show(element('element-fits-schema').enforcedBy)}`);
  const PHRASE = "through the other concepts' supersets under its own";
  const s8 = field(entry(8, 'node-has-a-concept'), 'Says');
  assert(s8.includes(PHRASE) && !/through its word block/.test(s8), `entry 8's Says says word's class thread reaches nearly every element ${PHRASE}, not through its word block: a class thread reaches through edges; got ${show(s8)}`);
  const says8 = element('node-has-a-concept').says;
  assert(says8.includes(PHRASE) && !/through its word block/.test(says8), `rule 8's element, regenerated, says the same; got ${show(says8)}`);
});

test('MS21 [Amendment 2 item 7]: each operation publishes no-superset and not-installed worded for itself, not create-element\'s, with the same codes and statuses', () => {
  const X = require(path.join(ROOT, 'src/operations/catalog/graph/_elements.js'));
  const of = (op) => require(path.join(ROOT, `src/operations/catalog/graph/${op}.js`)).refusals || [];
  for (const op of ['add-to-concept', 'remove-from-concept']) {
    for (const [code, theirs] of [['no-superset', X.NO_SUPERSET], ['not-installed', X.NOT_INSTALLED]]) {
      const r = of(op).find((d) => d.code === code);
      assert(r && r.status === 409 && typeof r.when === 'string' && r.when.trim(), `${op} declares ${code}, 409, saying when; got ${show(r)}`);
      assert(r.when !== theirs.when, `${op}'s ${code} publishes a when of its own (M's declaration), not create-element's "${theirs.when}"`);
    }
  }
  const rm = of('remove-from-concept');
  const noSuperset = rm.find((d) => d.code === 'no-superset').when;
  const notInstalled = rm.find((d) => d.code === 'not-installed').when;
  assert(!/put the element in/.test(noSuperset) && !/would-be author of every node a write makes/.test(notInstalled), `remove-from-concept's listing, /docs and help speak of a removal, not of putting an element in or of a would-be author; got ${show({ noSuperset, notInstalled })}`);
});

test('MS22 [Amendment 2 item 8]: ledger rows carry ADR 0022\'s follow-ups 1, 2, 3 and 5, and follow-up 1\'s states the other half of the missing provenance', () => {
  const dir = path.join(ROOT, 'ledger');
  const rows = fs.readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => ({ f, text: fs.readFileSync(path.join(dir, f), 'utf8') })).filter((r) => /graph-operations-first-slice\/0022/.test(r.text));
  const naming = (n) => rows.filter((r) => new RegExp(`follow-up #?${n}(?!\\d)`).test(r.text));
  for (const n of [1, 2, 3, 5]) {
    assert(naming(n).length >= 1, `a ledger row names ADR 0022's follow-up ${n}, so /whats-open finds it (review round 1, finding 8); the rows naming the ADR are ${show(rows.map((r) => r.f))}`);
  }
  assert(naming(1).some((r) => /owner'?s membership/i.test(r.text) && /counts as[^.]{0,80}author/i.test(r.text)),
    `follow-up 1's row also says that, from a point of view that counts a node's author, the owner's membership counts as that author's; got ${show(naming(1).map((r) => r.f))}`);
});

// ── review round 2 (ADR Amendment 3) ──
test('MS23 [Amendment 3 item 3]: letters\' description in _memberships.js says it finds the instance\'s own relationship events through the relationship concept, and that one signed since the last reinstall can be missing', () => {
  const p = path.join(ROOT, MEMBERSHIPS);
  if (!fs.existsSync(p)) throw new Error(`${MEMBERSHIPS} does not exist yet (${ADR} Decision 13)`);
  const text = String(((require(p).LETTERS) || {}).description || '');
  assert(text, `M.LETTERS, the answer's letters schema, has a description; got ${show(require(p).LETTERS)}`);
  const sentences = text.split(/(?<=[.!?])\s+/);
  const missing = /\b(missing|miss|misses|absent|left out|not (yet )?(listed|named|found|there))\b/i;
  assert(/relationship concept/i.test(text), `it says letters finds the instance's own relationship events through the relationship concept, as remove-from-concept's RM45 shows (Amendment 3, item 3); got ${show(text)}`);
  assert(sentences.some((s) => /\b(since|after)\b[^.]*\b(last|latest)\b[^.]*\breinstall/i.test(s) && missing.test(s)),
    `and that one signed since the last firmware reinstall, as one today's add-to-set has just signed, can be missing until a reinstall wires it; got ${show(text)}`);
});

// ── review round 5 (the review's R5-1): the way on through several concepts, which no seeded call reaches ──
test('MS24 [AC8, Amendment 5 items 1 and 2; the review\'s R5-1]: say.memberMisfit\'s way on through two or three concepts names each by its own label with its own key, in order, the last after "and", under one set, then update-node with the named concept\'s key', () => {
  const p = path.join(ROOT, MEMBERSHIPS);
  if (!fs.existsSync(p)) throw new Error(`${MEMBERSHIPS} does not exist yet (${ADR} Amendment 4, item 1)`);
  const M = require(p);
  const X = require(path.join(ROOT, 'src/operations/catalog/graph/_elements.js'));
  assert(M.say && typeof M.say.memberMisfit === 'function', `_memberships.js exports say.memberMisfit (Amendment 4, item 1); got ${show(Object.keys(M.say || {}))}`);
  // Header-shaped, as K.headersByKey gives the joined concepts: X.conceptLabel reads name, then uuid (else key).
  const header = (n, slug, name) => ({ key: `00000000-0000-4000-8000-00000000${n}`, uuid: `39998:${TA}:${slug}`, name });
  const dog = header('0d01', 'dog', 'dog');
  const joined = [header('0e01', 'golden-retriever', 'golden retriever'), header('0e02', 'irish-setter', 'irish setter'), header('0e03', 'show-dog', 'show dog')];
  const SET = '00000000-0000-4000-8000-000000000f01';
  const labels = joined.map((h) => X.conceptLabel(h));
  assert(joined.every((h, i) => labels[i].includes(`"${h.name}"`) && labels[i].includes(h.uuid)), `X.conceptLabel gives each header its name and address, so what follows is about memberMisfit's own words; got ${show(labels)}`);
  for (const n of [2, 3]) {
    const joining = joined.slice(0, n);
    const text = String(M.say.memberMisfit(dog, 'dog', joining, SET));
    const each = joining.map((h, i) => `${labels[i]} with concept ${h.key}`);
    const at = each.map((e) => text.indexOf(e));
    assert(at.every((i) => i >= 0),
      `${n} concepts: each is named by its own label with "with concept <its key>", since add-to-concept's concept takes a tapestryKey (Amendment 5, item 1; the review's R5-1); not found: ${show(each.filter((e, i) => at[i] < 0))}; the words: ${show(text)}`);
    assert(at.every((i, j) => j === 0 || i > at[j - 1]) && text.includes(`${each.slice(0, -1).join(', ')} and ${each[n - 1]}`),
      `${n} concepts: in the order given, the last after "and"; the words: ${show(text)}`);
    assert(text.split(SET).length === 2 && text.includes(`set ${SET}`),
      `${n} concepts: one "set ${SET}", the refused call's own, stands for all of them (Amendment 5, item 2); the words: ${show(text)}`);
    assert(new RegExp(`update-node[^.]*\\bconcept\\W{0,4}${dog.key}`).test(text),
      `${n} concepts: then update-node, naming the named concept's key, ${dog.key} (Amendment 5, item 2); the words: ${show(text)}`);
    assert(!text.includes('which the set joins'), `${n} concepts: the one-concept wording, "which the set joins", isn't used; the words: ${show(text)}`);
  }
});

test('MS25: the letters descriptions say what mends each kind of letter: export nostr for the node\'s own one the assistant signed, owner-signed for the owner\'s, export retract (to come) for a relationship event', () => {
  const texts = {
    [MEMBERSHIPS]: String(((require(path.join(ROOT, MEMBERSHIPS)).LETTERS) || {}).description || ''),
    'graph move-element': String(require(path.join(ROOT, 'src/operations/catalog/graph/move-element.js')).result.schema.properties.letters.description || ''),
  };
  for (const [where, text] of Object.entries(texts)) {
    assert(/export nostr/.test(text) && /owner-signed/.test(text), `${where}: letters' description says export nostr sends one that matches for the node's own letter the assistant signed, and answers owner-signed for the owner's; got ${show(text)}`);
    assert(/export retract \(to come\)/.test(text), `${where}: and that export retract (to come) takes a relationship event back; got ${show(text)}`);
  }
});

// ── story graph-operations-first-slice #49: a concept header as an element (ADR graph-operations-first-slice/0049) ──
const ADR49 = 'ADR graph-operations-first-slice/0049';

test('HA16 [story 49 AC1, ADR 0049 Decision 3]: M.keptIn keeps a firmware concept\'s header beside, as firmware\'s element files are; the instance\'s own other headers stay json-tag, and another author\'s are beside', () => {
  const v = value('keptInHeaders');
  const want = {
    beagle: 'json-tag', pet: 'json-tag',
    jsonDataType: 'beside', relationship: 'beside', dog: 'beside', word: 'beside', fwConceptHeader: 'beside', fwSet: 'beside',
    relay: 'beside', widget: 'beside',
  };
  for (const [n, kept] of Object.entries(want)) {
    assert(v[n] === kept, `${n}'s header: ${kept}${kept === 'beside' && !['relay', 'widget'].includes(n) ? ": a firmware concept's header, which a reinstall rebuilds from its definition, so add-to-concept never writes its JSON or tags (" + ADR49 + ' Decision 3)' : ''}; got ${show(v)}`);
  }
});

test('HA9b [story 49 AC4, ADR 0049 Decision 4; story 110 AC3]: M.firmwareMembership names a header membership the installed-firmware list holds, as the manifest\'s elements entries make them, from the parent concept\'s superset to the header', () => {
  const v = value('firmwareMembershipHeaders');
  const list = `the installed-firmware list (${v.list})`;
  assert(v.state === 'listed', `header-as-element's seed carries a list; got ${show(v.state)}`);
  assert(v.word === `${list}, which names the membership of ${v.at.word} in ${v.at.nodeTypeSuperset}`, `elements.node-types names word's header: the list holds it in node type's superset; got ${show(v.word)}`);
  assert(v.golden === `${list}, which names the membership of ${v.at.goldenRetriever} in ${v.at.dogBreedSuperset}`, `elements.dog-breeds names golden retriever's header: the list holds it in dog breed's superset; got ${show(v.golden)}`);
  assert(v.beagle === null, `beagle's header in pet, the owner's: null; got ${show(v.beagle)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
