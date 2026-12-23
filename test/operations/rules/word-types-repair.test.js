'use strict';
/**
 * rules repair gives the instance's own nodes the concept keys their wordTypes lack — its own suite, run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/54-repair-gives-nodes-their-word-types.md (AC1 to AC6)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0054-repair-gives-nodes-their-word-types.md
 *          (Decisions 1 to 6)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/54-repair-gives-nodes-their-word-types.test-plan.md
 *
 * Stack-free: the real catalog, over test/helpers/wordTypesGraph.js's seed (story 47's), with these nodes added in a
 * copy, each an element of hound lacking hound's key unless said:
 *   ownerMade     the owner's own key is its author                                    fixed (the instance's own)
 *   noAuthor      it records no author                                                 fixed (the instance's own)
 *   letterLacks   the assistant's, with a letter (an id)                               fixed; its letter now differs
 *   cachedLacks   the assistant's, with the derive step's cached copy                  fixed; its cache now differs
 *   otherLacks    another author's letter, no sections kept beside                     left: its author's
 *   person        a person node (NostrUser) carrying the owner's key                   left: a person node
 *   placeholder   a NostrEvent with no created_at                                      left: a placeholder
 *   nameless      the assistant's, no word block and no name                           left: no name for a word block
 *   fwSchema      at the address firmware's install target gives superset's JSON       left: firmware's own node
 *                 schema, an element of json schema, lacking validationTool
 * The seed's own findings: houndSchema (validationTool), halfChamp, walker (hound and pet), noWordBlock, noWordTypes,
 * strWordTypes and nonString are the instance's own, so fixed; cngHeader, core nodes graph's header, at a firmware
 * concept's address, lacks graphType, so left.
 *
 *   WR1  rules check plans each finding: a fix { kind: 'add-word-types', node, key } on the instance's own nodes, a
 *        choice on the rest (Decision 1)
 *   WR2  rules repair over the graph fixes every finding on the instance's own nodes and leaves the rest, in one answer
 *   WR3  each fixed node's wordTypes: the keys added at the end, sorted, every entry kept (AC1, Decision 2)
 *   WR4  a node with no list, an empty one or no word block gets its keys (AC2, Decision 2)
 *   WR5  what it leaves, with why and the way on, and leaves as it was (AC3)
 *   WR6  firmware's own nodes are left, and firmwareOverride is refused unknown-input (AC3; story #106 took the input
 *        out with rule 11's fix, ADR graph-operations-first-slice/0106 Decision 7)
 *   WR7  one violation adds its one key; the node's other finding stays, with its id (AC1, Decision 4)
 *   WR8  in the graph only, and recorded: one change entry, nothing signed or sent, the letter and the cache left and
 *        said to differ (AC4)
 *   WR9  the same call again fixes nothing and records nothing; over a scope with nothing left, nothing-to-repair (AC4)
 *   WR10 at most 100 fixes a call, with remaining (AC4): a scope repair counts every key of every node in it
 *   WR11 the owner's case: a tapestry made as the app makes one; update-node is refused, then repaired, then takes the
 *        same change (AC5)
 *   WR12 the words: the rule fixes, list-rules says so, repair's and the finding's declarations, the rulebook's entry
 *        12, firmware's graph rule item, and the catalog (AC6, Decision 6)
 *   WR13 nextWordTypes, Decision 2's table, stack-free and with no graph
 *   WR14 a firmware node with sections kept beside it is left as firmware's own, the way on a reinstall, with and
 *        and firmwareOverride is refused unknown-input (AC3, Decision 1; review round 1, blocking 1; story #106)
 *   WR15 a property tree graph and a property, two of the kinds AC1 names, get their keys (review round 1, item 6)
 *   WR16 another author's node is left, and firmwareOverride is refused unknown-input (AC3; review round 1, item 6;
 *        story #106)
 *   WR17 a scope repair locks each node it fixes, in tapestryKey order, before it judges again and before it writes
 *        (story #106's review, finding 2: the lock tests went with rule 11's fix)
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const S = require('../../helpers/graphOpsSuite');
const P = require('../../helpers/propertyGraph');
const W = require('../../helpers/wordTypesGraph');
const G = require('../../helpers/graphFake');

const { ROOT, TA, OWNER, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: rules repair gives the instance\'s own nodes their word types');

const RULE = W.RULE;
const OTHER = W.OTHER;
const CHECK = '/api/tapestry/rules/check';
const REPAIR = '/api/tapestry/rules/repair';
const UPDATE = '/api/tapestry/graph/update-node';
const WORD_TYPES_MODULE = path.join(ROOT, 'src/operations/catalog/rules/_wordTypes.js');
const RULE_FILE = path.join(ROOT, `src/operations/rules/${RULE}.js`);
const RULES_DOC = path.join(ROOT, 'docs/GRAPH_RULES.md');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const ELEMENT = path.join(ROOT, `firmware/active/concepts/graph-rule/elements/${RULE}.json`);
const ADR = 'ADR graph-operations-first-slice/0054';

const byKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const word = (wordTypes, sections = {}) => JSON.stringify({ word: { slug: 'x', name: 'x', ...(wordTypes === undefined ? {} : { wordTypes }) }, ...sections });
const q = (params) => Object.entries(params).flatMap(([k, v]) => (v === undefined ? [] : [`${k}=${encodeURIComponent(v)}`])).join('&');
const get = (id, params, caller = 'owner') => ({ id, method: 'GET', url: `${CHECK}?${q({ rules: RULE, limit: 200, ...params })}`, caller });
const post = (id, body, caller = 'owner') => ({ id, method: 'POST', url: REPAIR, caller, body });
const runOn = (file, requests, { spy = false } = {}) => S.answered(S.runHarness({ spy, scenarios: [{ graphFake: { stateFile: file }, requests, cli: [] }] }, { dir: path.dirname(file) }));
function ok(r, id) {
  const x = r.req(id);
  assert(x.status === 200 && x.body && x.body.success && x.body.data, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 900)}`);
  return x.body.data;
}

// ── the state ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** A node's JSON, parsed from its json tag, in a state; undefined when it has none. */
function jsonIn(s, key) {
  const b = P.over(s);
  const n = b.byKey(key);
  const t = n && b.tagsOf(n).find((x) => x.props.type === 'json');
  return t ? JSON.parse(t.props.value) : undefined;
}
const wordTypesIn = (s, key) => { const j = jsonIn(s, key); return j && j.word ? j.word.wordTypes : undefined; };

/** firmware's install target, under the assistant the child environment sets: a firmware core node's address. */
function firmwareSchemaAddress(concept) {
  const { buildTarget } = require(path.join(ROOT, 'src/firmware/target'));
  const firmware = require(path.join(ROOT, 'src/api/normalize/firmware'));
  const t = buildTarget({ dir: firmware.firmwareDir(), ta: TA });
  const n = t.nodes.find((x) => x.role === 'jsonSchema' && x.concept === concept);
  assert(n && typeof n.address === 'string', `firmware's install target holds ${concept}'s JSON schema node (src/firmware/target.js); got ${show(n && n.address)}`);
  return n.address;
}

/** Add one element to a state: hound's unless said, the assistant's unless said, named by its id unless named: false. */
function addNode(b, ctx, k, { id, json, parent = 'houndSuperset', author = TA, labels = ['ListItem'], props = {}, named = true, createdAt = true, uuid = null }) {
  const n = b.add([...labels, 'TapestryNode'], {
    uuid: uuid || `39999:${author || TA}:${id.toLowerCase()}-wr`,
    kind: 39999,
    ...(author ? { pubkey: author } : {}),
    ...(createdAt ? { created_at: 1763000000 } : {}),
    ...(named ? { name: id, tapestryValue: id } : {}),
    tapestryKey: crypto.randomUUID(),
    ...props,
  });
  b.tag(n, ['d', id.toLowerCase()], 0);
  if (json !== null) b.tag(n, ['json', json], 1);
  b.link(b.byKey(ctx.k[parent]), 'HAS_ELEMENT', n);
  k[id] = n.props.tapestryKey;
  return n;
}

let seeded = null;
async function seed() {
  if (!seeded) seeded = await W.seedWordTypes('wt-repair');
  return seeded;
}
/** A copy of the seed's state, with the nodes this suite adds, then `mutate`'s, in a directory of its own. */
async function copy(mutate = null) {
  const ctx = await seed();
  const s = S.readState(ctx.file);
  const b = P.over(s);
  const k = { ...ctx.k };
  // The seed names core nodes graph's header twice, coreNodesGraph and cngHeader; this suite calls it cngHeader.
  delete k.coreNodesGraph;
  const hound = { hound: {} };
  addNode(b, ctx, k, { id: 'ownerMade', author: OWNER, json: word(['word'], hound) });
  addNode(b, ctx, k, { id: 'noAuthor', author: null, json: word(['word'], hound) });
  addNode(b, ctx, k, { id: 'letterLacks', json: word(['word'], hound), props: { id: crypto.createHash('sha256').update('letterLacks').digest('hex') } });
  addNode(b, ctx, k, { id: 'cachedLacks', json: word(['word'], hound), props: { tapestryJson: '{"cached":true}', tapestryJsonUpdatedAt: 1763000001 } });
  addNode(b, ctx, k, { id: 'otherLacks', author: OTHER, json: word(['word'], hound), props: { id: crypto.createHash('sha256').update('otherLacks').digest('hex') } });
  addNode(b, ctx, k, { id: 'person', author: OWNER, labels: ['NostrUser'], json: word(['word'], hound) });
  addNode(b, ctx, k, { id: 'placeholder', labels: ['NostrEvent', 'ListItem'], createdAt: false, json: word(['word'], hound) });
  addNode(b, ctx, k, { id: 'nameless', named: false, json: JSON.stringify(hound) });
  const fw = addNode(b, ctx, k, { id: 'fwSchema', parent: 'jsonSchemaSuperset', labels: ['ListItem', 'JSONSchema'], uuid: firmwareSchemaAddress('superset'), json: word(['word', 'jsonSchema'], { jsonSchema: { type: 'object' } }) });
  b.link(fw, 'IS_THE_JSON_SCHEMA_FOR', b.byKey(ctx.k.superset));
  if (mutate) mutate(s, b, k, ctx);
  const file = path.join(tmp('wt-repair-'), 'graph.json');
  G.writeState(file, s);
  // Story graph-operations-first-slice #110: what firmware made is read from the installed-firmware list, so the copy
  // holds one, as a harness adds it (the kernel's headers and their supersets, core nodes graph's among them), naming
  // fwSchema too. It is in the copy before any snapshot, so the harness adds none and a before-and-after compares alike.
  require('../../helpers/installedFirmwareGraph').addDefaultList(G, file, { ta: TA, given: { nodes: [fw.props.uuid] } });
  return { ctx, k, file };
}

/** The findings the repair fixes and those it leaves, by node name and key (the seed's, then this suite's). */
const FIXED = [['houndSchema', 'validationTool'], ['halfChamp', 'hound'], ['walker', 'hound'], ['walker', 'pet'], ['noWordBlock', 'hound'], ['noWordTypes', 'hound'], ['strWordTypes', 'hound'], ['nonString', 'hound'], ['ownerMade', 'hound'], ['noAuthor', 'hound'], ['letterLacks', 'hound'], ['cachedLacks', 'hound']];
const LEFT = [['cngHeader', 'graphType'], ['fwSchema', 'validationTool'], ['otherLacks', 'hound'], ['person', 'hound'], ['placeholder', 'hound'], ['nameless', 'hound']];
const pairs = (k, list) => list.map(([n, key]) => `${n}:${key}`).sort();
const nameOf = (k, key) => (Object.entries(k).find(([, v]) => v === key) || [key])[0];
const pairOf = (k, f) => `${nameOf(k, f.node.tapestryKey)}:${f.key}`;

let main = null;
/** One run over a copy: check the graph, repair it, check it again, repair it again, with the spy on. */
async function mainRun() {
  if (main) return main;
  const { ctx, k, file } = await copy();
  const before = S.readState(file);
  const r = runOn(file, [
    get('before', { scope: 'graph' }),
    post('repair', { rule: RULE, scope: 'graph' }),
    get('after', { scope: 'graph' }),
    post('again', { rule: RULE, scope: 'graph' }),
    post('hound-again', { rule: RULE, scope: ctx.k.hound }),
    post('show-hound-again', { rule: RULE, scope: ctx.k.showHound }),
  ], { spy: true });
  const after = S.readState(file);
  main = { ctx, k, file, r, before, after };
  return main;
}

// ── the tests ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** Story graph-operations-first-slice #106 (ADR 0106 Decision 7): firmwareOverride is refused unknown-input. */
function unknownOverride(r, id) {
  const x = r.req(id);
  assert(x.status === 400 && x.body && x.body.code === 'unknown-input' && x.body.input === 'firmwareOverride', `${id}: firmwareOverride is refused unknown-input; got ${x.status} ${show(x.body).slice(0, 400)}`);
}

test('WR1 [AC1, AC3, Decision 1]: rules check plans each finding: a fix on the instance\'s own nodes, a choice on the rest', async () => {
  const { k, r } = await mainRun();
  const d = ok(r, 'before');
  const got = d.violations.map((v) => pairOf(k, v)).sort();
  assert(show(got) === show([...pairs(k, FIXED), ...pairs(k, LEFT)].sort()), `the check names the eighteen findings; got ${show(got)}`);
  for (const v of d.violations) {
    const p = pairOf(k, v);
    if (pairs(k, FIXED).includes(p)) {
      assert(v.fix && v.fix.kind === 'add-word-types' && v.fix.node === v.node.tapestryKey && v.fix.key === v.key && v.choice === null,
        `${p} is one of the instance's own nodes: its finding plans { kind: 'add-word-types', node, key } and no choice (Decision 1); got ${show({ fix: v.fix, choice: v.choice })}`);
    } else {
      assert(v.fix === null && v.choice && typeof v.choice.why === 'string' && v.choice.why && typeof v.choice.wayOn === 'string' && v.choice.wayOn,
        `${p} isn't the repair's to change: no fix, and a choice saying why and the way on (Decision 1); got ${show({ fix: v.fix, choice: v.choice })}`);
    }
  }
});

test('WR2 [AC1, AC3, Decision 3]: rules repair over the graph fixes every finding on the instance\'s own nodes and leaves the rest, in one answer', async () => {
  const { k, r } = await mainRun();
  const ids = Object.fromEntries(ok(r, 'before').violations.map((v) => [pairOf(k, v), v.id]));
  const d = ok(r, 'repair');
  assert(d.outcome === 'repaired', `outcome repaired; got ${show(d.outcome)} ${show(d).slice(0, 600)}`);
  assert(show(d.fixed.map((x) => x.id).sort()) === show(pairs(k, FIXED).map((p) => ids[p]).sort()), `fixed holds the twelve findings on the instance's own nodes, by the ids check gave; got ${show(d.fixed.map((x) => pairOf(k, x)))}`);
  assert(show(d.left.map((x) => x.id).sort()) === show(pairs(k, LEFT).map((p) => ids[p]).sort()), `left holds the six others, by their ids; got ${show(d.left.map((x) => nameOf(k, x.node.tapestryKey)))}`);
  assert(d.remaining === 0, `nothing remains past the cap; got ${show(d.remaining)}`);
  for (const x of d.fixed) {
    const p = pairOf(k, x);
    assert(x.node && typeof x.node.tapestryKey === 'string' && typeof x.key === 'string' && typeof x.concept === 'string', `${p}'s fix names its node, the concept and the key added (Decision 3); got ${show(x)}`);
    assert(x.wordTypes && 'was' in x.wordTypes && Array.isArray(x.wordTypes.now) && x.wordTypes.now.includes(x.key), `${p}'s fix gives wordTypes { was, now }, now holding the key; got ${show(x.wordTypes)}`);
    assert(typeof x.letterOutOfDate === 'boolean' && typeof x.cacheOutOfDate === 'boolean', `${p}'s fix says whether its letter and its cached copy now differ; got ${show(x)}`);
  }
  const after = ok(r, 'after');
  assert(show(after.violations.map((v) => pairOf(k, v)).sort()) === show(pairs(k, LEFT)), `a check afterwards names only the six left; got ${show(after.violations.map((v) => pairOf(k, v)))}`);
});

test('WR3 [AC1, Decision 2]: each fixed node\'s wordTypes: the keys added at the end, sorted, every entry kept', async () => {
  const { k, after, before } = await mainRun();
  const want = {
    houndSchema: ['word', 'jsonSchema', 'validationTool'],
    halfChamp: ['word', 'showHound', 'hound'],
    walker: ['word', 'hound', 'pet'],
    nonString: ['word', 7, null, 'hound'],
    ownerMade: ['word', 'hound'],
    noAuthor: ['word', 'hound'],
    letterLacks: ['word', 'hound'],
    cachedLacks: ['word', 'hound'],
  };
  for (const [n, wt] of Object.entries(want)) {
    assert(show(wordTypesIn(after, k[n])) === show(wt), `${n}'s wordTypes after the repair are ${show(wt)}; got ${show(wordTypesIn(after, k[n]))}`);
    const was = jsonIn(before, k[n]);
    const now = jsonIn(after, k[n]);
    const { word: w0, ...rest0 } = was;
    const { word: w1, ...rest1 } = now;
    const { wordTypes: t0, ...wordRest0 } = w0;
    const { wordTypes: t1, ...wordRest1 } = w1;
    void t0; void t1;
    assert(show(rest0) === show(rest1) && show(wordRest0) === show(wordRest1), `${n}'s other sections and its word block's other fields are as they were; got ${show({ was, now })}`);
  }
});

test('WR4 [AC2, Decision 2]: a node with no wordTypes list, a list that is not one, or no word block, gets its keys', async () => {
  const { k, before, after } = await mainRun();
  const dtag = require(path.join(ROOT, 'src/lib/dtag'));
  const noTypes = jsonIn(after, k.noWordTypes);
  assert(show(noTypes.word.wordTypes) === show(['word', 'hound']) && noTypes.word.slug === jsonIn(before, k.noWordTypes).word.slug, `a word block with no wordTypes gets ['word', 'hound'], and keeps its slug; got ${show(noTypes.word)}`);
  const str = jsonIn(after, k.strWordTypes);
  assert(show(str.word.wordTypes) === show(['word', 'hound']), `wordTypes "hound", a string, not a list, becomes ['word', 'hound']; got ${show(str.word)}`);
  const nwb = jsonIn(after, k.noWordBlock);
  assert(nwb.word && show(nwb.word) === show({ slug: dtag.slug('noWordBlock'), name: 'noWordBlock', wordTypes: ['word', 'hound'] }), `a node with no word block gets one made from its name: { slug, name, wordTypes: ['word', 'hound'] }; got ${show(nwb.word)}`);
  assert(Object.keys(nwb)[0] === 'word' && show(nwb.hound) === show(jsonIn(before, k.noWordBlock).hound), `the word block comes first in its JSON, and its hound section is as it was; got ${show(Object.keys(nwb))}`);
  const { r } = await mainRun();
  const after2 = ok(r, 'after').violations.map((v) => nameOf(k, v.node.tapestryKey));
  for (const n of ['noWordTypes', 'strWordTypes', 'noWordBlock']) assert(!after2.includes(n), `a check afterwards names ${n} no more; got ${show(after2)}`);
});

test('WR5 [AC3]: what it leaves: firmware\'s own nodes, another author\'s, a person node, a placeholder and a node with no name, each with why and the way on, as it was', async () => {
  const { k, r, before, after } = await mainRun();
  const left = Object.fromEntries(ok(r, 'repair').left.map((x) => [nameOf(k, x.node.tapestryKey), x]));
  const says = (n, re, what) => {
    const x = left[n];
    assert(x && typeof x.why === 'string' && x.why && typeof x.wayOn === 'string' && x.wayOn, `${n} is left, with why and the way on; got ${show(x)}`);
    assert(re.test(`${x.why} ${x.wayOn}`), `${n}'s why and way on say ${what}; got ${show(x)}`);
  };
  says('cngHeader', /reinstall/i, 'a firmware reinstall');
  says('fwSchema', /reinstall/i, 'a firmware reinstall: a firmware concept\'s core node is firmware\'s own (Decision 5)');
  says('otherLacks', /author/i, 'that its JSON is its author\'s');
  says('person', /author|person/i, 'that it is not the instance\'s own');
  says('placeholder', /author|placeholder|import/i, 'that it is not the instance\'s own');
  says('nameless', /name/i, 'that it has no name to make a word block from');
  for (const n of Object.keys(left)) assert(show(jsonIn(after, k[n])) === show(jsonIn(before, k[n])), `${n}'s JSON is as it was; got ${show(jsonIn(after, k[n]))}`);
});

test('WR6 [AC3]: firmware\'s own nodes are left, and firmwareOverride is refused unknown-input; nothing changes', async () => {
  const { k, file } = await copy();
  const before = S.readState(file);
  // Story graph-operations-first-slice #106 (ADR 0106 Decision 7): firmwareOverride went with rule 11's fix.
  const r = runOn(file, [post('header', { rule: RULE, scope: k.cngHeader }), post('schema', { rule: RULE, scope: k.fwSchema }), post('override', { rule: RULE, scope: k.cngHeader, firmwareOverride: true })]);
  const after = S.readState(file);
  for (const id of ['header', 'schema']) {
    const d = ok(r, id);
    assert(d.outcome === 'left' && show(d.fixed) === show([]) && d.left.length === 1 && /reinstall/i.test(d.left[0].wayOn) && d.change === null,
      `${id === 'header' ? 'core nodes graph\'s header' : 'superset\'s JSON schema'} is left, the way on a reinstall, nothing recorded; got ${show(d).slice(0, 600)}`);
  }
  unknownOverride(r, 'override');
  assert(P.same(P.graphOf(before), P.graphOf(after)), 'the graph is as it was');
});

test('WR7 [AC1, Decision 4]: one violation adds its one key; the node\'s other finding stays, with its id; then that one too', async () => {
  const { k, file } = await copy();
  const r1 = runOn(file, [get('walker', { scope: k.walker })]);
  const ids = Object.fromEntries(ok(r1, 'walker').violations.map((v) => [v.key, v.id]));
  assert(ids.hound && ids.pet, `walker has two findings, hound and pet; got ${show(ids)}`);
  const r2 = runOn(file, [post('one', { violation: ids.hound }, 'admin'), get('now', { scope: k.walker })]);
  const d = ok(r2, 'one');
  assert(d.outcome === 'repaired' && d.fixed.length === 1 && d.fixed[0].id === ids.hound && d.fixed[0].key === 'hound', `an admin's repair of walker's hound finding fixes that one; got ${show(d).slice(0, 600)}`);
  assert(show(wordTypesIn(S.readState(file), k.walker)) === show(['word', 'hound']), `walker gains hound alone; got ${show(wordTypesIn(S.readState(file), k.walker))}`);
  assert(show(ok(r2, 'now').violations.map((v) => v.id)) === show([ids.pet]), `walker's pet finding stays, with the id it had; got ${show(ok(r2, 'now').violations.map((v) => [v.key, v.id]))}`);
  const r3 = runOn(file, [post('two', { violation: ids.pet })]);
  assert(ok(r3, 'two').outcome === 'repaired' && show(wordTypesIn(S.readState(file), k.walker)) === show(['word', 'hound', 'pet']), `then its pet finding: walker holds both; got ${show(wordTypesIn(S.readState(file), k.walker))}`);
});

test('WR8 [AC4]: in the graph only, and recorded: one change entry, nothing signed or sent, the letter and the cache left and said to differ', async () => {
  const { k, r, before, after } = await mainRun();
  const d = ok(r, 'repair');
  assert(Array.isArray(r.spy) && r.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(r.spy).slice(0, 400)}`);
  const entries = (s) => S.entriesOf(s);
  assert(entries(after).length === entries(before).length + 1, `the repair records one change entry, and the checks and the repeats none; got ${entries(after).length - entries(before).length}`);
  const e = entries(after)[entries(after).length - 1];
  assert(d.change && d.change.by && d.change.by.role === 'owner', `the answer carries the entry, the owner's; got ${show(d.change && d.change.by)}`);
  const fixedNodes = [...new Set(d.fixed.map((x) => x.node.tapestryKey))].sort();
  const changed = e.changes.filter((c) => c.change === 'field-changed');
  assert(show(changed.map((c) => c.node).sort()) === show(fixedNodes), `one field-changed for each node fixed; got ${show(changed.map((c) => nameOf(k, c.node)))}`);
  for (const c of changed) {
    const n = nameOf(k, c.node);
    const field = n === 'noWordBlock' ? 'word' : 'word.wordTypes';
    assert(c.field === field && c.rule === RULE && 'was' in c && 'now' in c, `${n}'s change: field ${field}, the rule, was and now (Decision 3); got ${show(c)}`);
    const now = field === 'word' ? jsonIn(after, c.node).word : wordTypesIn(after, c.node);
    assert(show(c.now) === show(now), `${n}'s change's now is what the node now holds; got ${show(c.now)}`);
  }
  assert(e.changes.length === changed.length, `nothing else is recorded; got ${show(e.changes.map((c) => c.change))}`);
  // Only the fixed nodes' json tags changed: every other node and tag, every relationship, and the letter and cached copy.
  const fixedJsonTags = new Set();
  for (const key of fixedNodes) {
    const b = P.over(after);
    for (const t of b.tagsOf(b.byKey(key))) if (t.props.type === 'json') fixedJsonTags.add(t.eid);
  }
  // The lock a write takes on a node (tapestryLock, set then cleared) is no change to it.
  const strip = (s) => {
    const entry = new Set(s.nodes.filter((n) => n.labels.includes('GraphChange')).map((n) => n.eid));
    const nodes = s.nodes.filter((n) => !entry.has(n.eid) && !fixedJsonTags.has(n.eid)).map((n) => {
      const { tapestryLock, ...props } = n.props;
      void tapestryLock;
      return { ...n, props };
    });
    return { nodes, rels: s.rels.filter((x) => !entry.has(x.from) && !entry.has(x.to)) };
  };
  assert(P.same(strip(before), strip(after)), 'apart from the fixed nodes\' json tags and the entry, the graph is as it was: no tag added, no letter, no cached copy changed');
  const byName = Object.fromEntries(d.fixed.map((x) => [nameOf(k, x.node.tapestryKey), x]));
  assert(byName.letterLacks.letterOutOfDate === true && byName.letterLacks.cacheOutOfDate === false, `letterLacks has a letter: it now differs from it; got ${show(byName.letterLacks)}`);
  assert(byName.cachedLacks.cacheOutOfDate === true && byName.cachedLacks.letterOutOfDate === false, `cachedLacks has a cached copy: it now differs from it; got ${show(byName.cachedLacks)}`);
  assert(byName.ownerMade.letterOutOfDate === false && byName.ownerMade.cacheOutOfDate === false, `ownerMade has neither; got ${show(byName.ownerMade)}`);
  const cached = P.over(after).byKey(k.cachedLacks);
  assert(cached.props.tapestryJson === '{"cached":true}', `the cached copy itself is left as it was; got ${show(cached.props.tapestryJson)}`);
  assert(typeof d.note === 'string' && /nothing was signed/i.test(d.note), `the answer's note says nothing was signed or sent; got ${show(d.note)}`);
});

test('WR9 [AC4]: the same call again fixes nothing and records nothing; over a scope with nothing left, nothing-to-repair', async () => {
  const { k, r } = await mainRun();
  const again = ok(r, 'again');
  assert(show(again.fixed) === show([]) && again.change === null && again.remaining === 0, `again over the graph: nothing fixed, nothing recorded; got ${show({ fixed: again.fixed, change: again.change })}`);
  assert(again.outcome === 'left' && show(again.left.map((x) => `${nameOf(k, x.node.tapestryKey)}`).sort()) === show(LEFT.map(([n]) => n).sort()), `what is left is left again; got ${show(again.left.map((x) => nameOf(k, x.node.tapestryKey)))}`);
  // Hound's scope holds this suite's left nodes too (they are elements of hound), so a repeat there leaves them again.
  const hound = ok(r, 'hound-again');
  assert(hound.outcome === 'left' && show(hound.fixed) === show([]) && hound.change === null
    && show(hound.left.map((x) => nameOf(k, x.node.tapestryKey)).sort()) === show(['nameless', 'otherLacks', 'person', 'placeholder']),
  `again over hound: nothing fixed, nothing recorded, and the four left nodes under hound left again; got ${show(hound).slice(0, 500)}`);
  // Show hound's findings were all on the instance's own nodes, so a repeat there finds nothing.
  const show2 = ok(r, 'show-hound-again');
  assert(show2.outcome === 'nothing-to-repair' && show2.change === null, `again over show hound, whose findings were all fixed: nothing-to-repair; got ${show(show2).slice(0, 400)}`);
});

test('WR10 [AC4]: at most 100 fixes a call; remaining says how many more, and the next call fixes them', async () => {
  const { k, file } = await copy((s, b, kk, ctx) => {
    for (let i = 0; i < 101; i++) addNode(b, ctx, kk, { id: `pup${String(i).padStart(3, '0')}`, parent: 'petSuperset', json: word(['word'], { pet: {} }) });
  });
  // pet's scope: the 101 pups, and walker, which lacks both hound and pet: 103 findings on the instance's own nodes.
  const r = runOn(file, [post('first', { rule: RULE, scope: k.pet }), post('second', { rule: RULE, scope: k.pet }), post('third', { rule: RULE, scope: k.pet })]);
  const [a, b2, c] = ['first', 'second', 'third'].map((id) => ok(r, id));
  assert(a.outcome === 'repaired' && a.fixed.length === 100 && a.remaining === 3, `the first call fixes 100 and says 3 remain; got ${show({ fixed: a.fixed.length, remaining: a.remaining })}`);
  assert(b2.outcome === 'repaired' && b2.fixed.length === 3 && b2.remaining === 0, `the second fixes the 3; got ${show({ fixed: b2.fixed.length, remaining: b2.remaining })}`);
  assert(c.outcome === 'nothing-to-repair' && c.change === null, `the third finds nothing; got ${show(c).slice(0, 300)}`);
  const entries = S.entriesOf(S.readState(file));
  assert(entries.length === S.entriesOf(S.readState((await seed()).file)).length + 2, `two entries, one for each call that fixed; got ${entries.length}`);
});

// ── the owner's case (AC5) ──
/** The graph concept's schema as an install leaves it: firmware's, with the wordType conditionals for graph.graphType's
 * value "tapestry" (src/api/normalize/index.js, the Forward and Reverse entries it adds). */
function installedGraphSchema() {
  const base = JSON.parse(fs.readFileSync(path.join(ROOT, 'firmware/active/concepts/graph/json-schema.json'), 'utf8')).jsonSchema;
  const forwardIf = { properties: { graph: { properties: { graphType: { const: 'tapestry' } }, required: ['graphType'] } } };
  const hasType = { properties: { word: { properties: { wordTypes: { contains: { const: 'tapestry' } } } } } };
  return { ...base, allOf: [...(base.allOf || []), { if: forwardIf, then: hasType }, { if: hasType, then: forwardIf }] };
}
function addConcept(b, singular, plural, schema, key = singular) {
  const slug = singular.replace(/\s+/g, '-');
  const header = b.add(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: `39998:${TA}:${slug}`, kind: 39998, pubkey: TA, name: singular, tapestryValue: singular, created_at: 1763000000, tapestryKey: crypto.randomUUID() });
  b.tag(header, ['d', slug], 0);
  b.tag(header, ['names', singular, plural], 1);
  b.tag(header, ['json', JSON.stringify({ word: { slug: `concept-header-for-the-concept-of-${plural}`, name: `concept header for the concept of ${plural}`, wordTypes: ['word', 'conceptHeader'] }, conceptHeader: { oNames: { singular, plural }, oSlugs: { singular: slug, plural }, oKeys: { singular: key, plural } } })], 2);
  const superset = b.add(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: `39999:${TA}:${slug}-superset`, kind: 39999, pubkey: TA, name: `superset for the concept of ${plural}`, created_at: 1763000000, tapestryKey: crypto.randomUUID() });
  b.tag(superset, ['json', JSON.stringify({ word: { slug: `${slug}-superset`, name: `superset for the concept of ${plural}`, wordTypes: ['word', 'set', 'superset'] }, superset: { slug: plural, name: plural } })], 0);
  b.link(header, 'IS_THE_CONCEPT_FOR', superset);
  const js = b.add(['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'], { uuid: `39999:${TA}:${slug}-schema`, kind: 39999, pubkey: TA, name: `JSON schema for the concept of ${plural}`, created_at: 1763000000, tapestryKey: crypto.randomUUID() });
  b.tag(js, ['json', JSON.stringify({ word: { slug: `${slug}-schema`, name: `JSON schema for the concept of ${plural}`, wordTypes: ['word', 'validationTool', 'jsonSchema'] }, jsonSchema: schema })], 0);
  b.link(js, 'IS_THE_JSON_SCHEMA_FOR', header);
  return { header, superset };
}

test('WR11 [AC5]: the owner\'s case: a tapestry made as the app makes one; update-node is refused, then repaired, then takes the same change', async () => {
  const { buildTapestryDraft } = await import(path.join(ROOT, 'ui/src/pages/tapestries/tapestryDraft.mjs'));
  const draft = buildTapestryDraft({
    title: 'firmware',
    description: 'The firmware for the Tapestry protocol.',
    members: [{ handle: `39998:${TA}:hound`, shortSlug: 'hound', conceptGraphSlug: 'hound', descriptiveSlug: 'concept-header-for-the-concept-of-hounds', name: 'hound' }],
    taPubkey: TA,
    tapestryConcept: `39998:${TA}:tapestry`,
    dTagSuffix: 'wr000054',
  });
  const json = JSON.parse(draft.unsignedEvent.tags.find((t) => t[0] === 'json')[1]);
  assert(show(json.word.wordTypes) === show(['word']), `the app writes wordTypes ['word'] (ui/src/pages/tapestries/tapestryDraft.mjs), the case this story mends; got ${show(json.word.wordTypes)}`);
  const made = {};
  const { k, file } = await copy((s, b, kk) => {
    const graph = addConcept(b, 'graph', 'graphs', installedGraphSchema());
    const tapestry = addConcept(b, 'tapestry', 'tapestries', JSON.parse(fs.readFileSync(path.join(ROOT, 'firmware/active/concepts/tapestry/json-schema.json'), 'utf8')).jsonSchema);
    b.link(graph.superset, 'IS_A_SUPERSET_OF', tapestry.superset);
    const el = b.lettered({ uuid: draft.uuid, labels: ['ListItem'], name: 'firmware', tags: draft.unsignedEvent.tags });
    b.link(tapestry.superset, 'HAS_ELEMENT', el);
    kk.firmwareTapestry = el.props.tapestryKey;
    made.graph = graph.header.props.tapestryKey;
  });
  const node = k.firmwareTapestry;
  const change = { node, concept: made.graph, fields: { nodes: [...json.graph.nodes, { slug: 'concept-header-for-the-concept-of-pets', uuid: `39998:${TA}:pet`, name: 'pet' }] } };
  const before = runOn(file, [{ id: 'update', method: 'POST', url: UPDATE, caller: 'owner', body: change }]);
  const refused = before.req('update');
  assert(refused.status === 400 && refused.body.code === 'invalid-fields' && /wordTypes/.test(show(refused.body)), `before the repair, update-node refuses the change to its graph section, naming wordTypes; got ${refused.status} ${show(refused.body).slice(0, 600)}`);
  const r = runOn(file, [post('repair', { rule: RULE, scope: node }), { id: 'update', method: 'POST', url: UPDATE, caller: 'owner', body: change }]);
  const d = ok(r, 'repair');
  assert(d.outcome === 'repaired' && show(d.fixed.map((x) => x.key).sort()) === show(['graph', 'tapestry']), `the repair adds graph and tapestry; got ${show(d).slice(0, 600)}`);
  const wt = wordTypesIn(S.readState(file), node);
  assert(show([...wt].sort()) === show(['graph', 'tapestry', 'word']), `its wordTypes hold word, tapestry and graph; got ${show(wt)}`);
  const u = ok(r, 'update');
  const g = (u.concepts || []).find((c) => c.concept === made.graph);
  assert(u.outcome === 'updated' && g && g.fits === true, `after the repair the same update-node call changes its graph section, and the graph concept judges it as fitting; got ${show({ outcome: u.outcome, graph: g })}`);
  assert(jsonIn(S.readState(file), node).graph.nodes.length === 2, 'its member list now holds two');
});

test('WR12 [AC6, Decision 6]: the words: the rule fixes, list-rules says so, the declarations, the rulebook\'s entry 12, firmware\'s item and the catalog', async () => {
  const { k, file } = await copy();
  const r = runOn(file, [{ id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'owner' }, { id: 'rules', method: 'GET', url: '/api/tapestry/rules/list-rules', caller: 'owner' }]);
  void k;
  const rule = require(RULE_FILE);
  assert(rule.fixes === true, `the rule declares fixes: true (Decision 1); got ${show(rule.fixes)}`);
  const row = (ok(r, 'rules').rules || []).find((x) => x.name === RULE);
  assert(row && row.repaired === true, `rules list-rules answers repaired: true for it; got ${show(row && row.repaired)}`);
  const ops = ok(r, 'list').operations || [];
  const repair = ops.find((o) => o.group === 'rules' && o.name === 'repair');
  const check = ops.find((o) => o.group === 'rules' && o.name === 'check');
  const desc = (repair && repair.description) || '';
  const para = desc.split('\n\n')[0];
  assert(para.includes(RULE) && /word ?types/i.test(para) && !new RegExp(`${RULE}[^.]*carry no fix`).test(para), `repair's description says it gives the instance's own nodes the keys their wordTypes lack, not that this rule's findings carry no fix; got ${show(para)}`);
  const fix = check && check.result.schema.properties.violations.items.properties.fix;
  assert(fix && /add-word-types/.test(fix.description || ''), `a finding's fix declares both shapes, add-word-types among them; got ${show(fix)}`);
  const doc = fs.readFileSync(RULES_DOC, 'utf8');
  const m = doc.match(new RegExp(`^## 12\\. \`${RULE}\`\\n([\\s\\S]*?)(?=^## |$(?![\\s\\S]))`, 'm'));
  assert(m, 'docs/GRAPH_RULES.md has entry 12');
  const field = (label) => (m[1].split(`- **${label}:**`)[1] || '').split('\n- **')[0];
  const repairLine = field('Repair');
  assert(!/still to come/.test(repairLine) && !/^\s*none\b/i.test(repairLine) && /rules repair/.test(repairLine) && /reinstall/i.test(repairLine) && /author/i.test(repairLine),
    `entry 12's Repair line says what rules repair adds, and leaves firmware's own nodes to a reinstall and another author's to them; got ${show(repairLine.slice(0, 500))}`);
  assert(field('Source').includes(ADR), `its Source names ${ADR}; got ${show(field('Source'))}`);
  const item = JSON.parse(fs.readFileSync(ELEMENT, 'utf8'));
  const itemText = show(item);
  assert(!/still to come/.test(itemText) && /rules repair/.test(itemText), `firmware's graph rule item for it is made again from the entry (node src/firmware/graph-rules.js): no "still to come"; got ${itemText.slice(0, 400)}`);
  const catalog = fs.readFileSync(CATALOG, 'utf8').split('\n').find((l) => l.startsWith('| `repair` |'));
  assert(catalog && catalog.includes(RULE) && !/`word-types-hold-concept-keys`'s findings it leaves/.test(catalog), `the catalog's repair row names rule 12's fix; got ${show(catalog && catalog.slice(0, 600))}`);
});

test('WR13 [Decision 2]: nextWordTypes gives the next JSON for each kind of word block, or why it can\'t', () => {
  assert(fs.existsSync(WORD_TYPES_MODULE), `${path.relative(ROOT, WORD_TYPES_MODULE)} does not exist yet (${ADR} Implementation notes)`);
  const { nextWordTypes } = require(WORD_TYPES_MODULE);
  assert(typeof nextWordTypes === 'function', 'it exports nextWordTypes');
  const dtag = require(path.join(ROOT, 'src/lib/dtag'));
  const list = nextWordTypes({ json: { word: { slug: 'a', name: 'A', wordTypes: ['word', 'x'] }, a: { n: 1 } }, keys: ['zed', 'bee'], name: 'A' });
  assert(show(list) === show({ json: { word: { slug: 'a', name: 'A', wordTypes: ['word', 'x', 'bee', 'zed'] }, a: { n: 1 } }, field: 'word.wordTypes', was: ['word', 'x'], now: ['word', 'x', 'bee', 'zed'] }),
    `a list: the keys added at its end, sorted; got ${show(list)}`);
  const empty = nextWordTypes({ json: { word: { slug: 'a', wordTypes: [] } }, keys: ['bee'], name: 'A' });
  assert(show(empty.json.word.wordTypes) === show(['word', 'bee']) && empty.field === 'word.wordTypes' && show(empty.was) === '[]', `an empty list: ['word', ...keys]; got ${show(empty)}`);
  const missing = nextWordTypes({ json: { word: { slug: 'a' } }, keys: ['bee'], name: 'A' });
  assert(show(missing.json.word) === show({ slug: 'a', wordTypes: ['word', 'bee'] }) && missing.was === null, `no list: ['word', ...keys], was null; got ${show(missing)}`);
  const str = nextWordTypes({ json: { word: { slug: 'a', wordTypes: 'bee' } }, keys: ['bee'], name: 'A' });
  assert(show(str.json.word.wordTypes) === show(['word', 'bee']) && str.was === 'bee', `not a list: ['word', ...keys], was the old value; got ${show(str)}`);
  const none = nextWordTypes({ json: { a: {} }, keys: ['bee', 'ant'], name: 'My Node' });
  assert(show(none.json) === show({ word: { slug: dtag.slug('My Node'), name: 'My Node', wordTypes: ['word', 'ant', 'bee'] }, a: {} }) && none.field === 'word' && none.was === null && Object.keys(none.json)[0] === 'word',
    `no word block: one first, made from the name; got ${show(none)}`);
  const notObject = nextWordTypes({ json: { word: 5, a: {} }, keys: ['bee'], name: 'B' });
  assert(notObject.field === 'word' && notObject.was === 5 && show(notObject.json.word.wordTypes) === show(['word', 'bee']), `a word that isn't an object is made anew; got ${show(notObject)}`);
  const nameless = nextWordTypes({ json: { a: {} }, keys: ['bee'], name: null });
  assert(nameless && typeof nameless.why === 'string' && /name/.test(nameless.why) && !nameless.json, `no word block and no name: why, and no JSON; got ${show(nameless)}`);
  const { MAX_JSON } = require(path.join(ROOT, 'src/operations/catalog/graph/_elements'));
  const big = { word: { slug: 'a', wordTypes: ['word'] }, a: 'x'.repeat(MAX_JSON - 60) };
  const tooLong = nextWordTypes({ json: big, keys: ['a'.repeat(80)], name: 'A' });
  assert(tooLong && typeof tooLong.why === 'string' && !tooLong.json, `JSON that would pass the limit: why, and no JSON; got ${show(tooLong && tooLong.why)}`);
});

test('WR14 [AC3, Decision 1; review round 1, blocking 1]: a firmware node with sections kept beside it is left as firmware\'s own, the way on a reinstall', async () => {
  // As graph add-to-concept leaves a firmware concept's header: this instance's section for another concept kept beside
  // it (tapestryOwnSections), which the view lays over. Its graphType finding stays; who it belongs to doesn't change.
  const { k, file } = await copy((s, b, kk, ctx) => {
    b.byKey(ctx.k.cngHeader).props.tapestryOwnSections = JSON.stringify({ pet: { name: 'core nodes graph', slug: 'core-nodes-graph' } });
  });
  const before = S.readState(file);
  const r = runOn(file, [
    get('check', { scope: k.cngHeader }),
    post('repair', { rule: RULE, scope: k.cngHeader }),
    post('override', { rule: RULE, scope: k.cngHeader, firmwareOverride: true }),
  ]);
  const v = ok(r, 'check').violations;
  assert(v.length === 1 && v[0].key === 'graphType', `core nodes graph's header, with a section kept beside it, still lacks graphType; got ${show(v.map((x) => x.key))}`);
  assert(v[0].fix === null && v[0].choice && /firmware/i.test(v[0].choice.why) && /reinstall/i.test(v[0].choice.wayOn) && !/new letter/i.test(v[0].choice.wayOn),
    `rules check gives it firmware's choice: why it is firmware's own, the way on a reinstall, not an author's letter; got ${show(v[0].choice)}`);
  const d = ok(r, 'repair');
  assert(d.outcome === 'left' && show(d.fixed) === show([]) && d.change === null && d.left.length === 1 && /firmware/i.test(d.left[0].why) && /reinstall/i.test(d.left[0].wayOn),
    `rules repair leaves it as firmware's own, the way on a reinstall; got ${show(d).slice(0, 600)}`);
  // Story #106 (ADR 0106 Decision 7): firmwareOverride is no input of rules repair.
  unknownOverride(r, 'override');
  assert(P.same(P.graphOf(before), P.graphOf(S.readState(file))), 'the graph is as it was');
});

test('WR15 [AC1; review round 1, item 6]: a property tree graph and a property, two of the kinds AC1 names, get their keys', async () => {
  const { k, file } = await copy((s, b, kk) => {
    const ptg = addConcept(b, 'property tree graph', 'property tree graphs', { type: 'object' }, 'propertyTreeGraph');
    const prop = addConcept(b, 'property', 'properties', { type: 'object' });
    kk.ptgSuperset = ptg.superset.props.tapestryKey;
    kk.propSuperset = prop.superset.props.tapestryKey;
    addNode(b, { k: kk }, kk, { id: 'deploymentsTree', parent: 'ptgSuperset', labels: ['ListItem', 'PropertyTreeGraph'], json: word([], { graph: { graphType: 'propertyTreeGraph' } }) });
    addNode(b, { k: kk }, kk, { id: 'definition', parent: 'propSuperset', labels: ['ListItem', 'Property'], json: word(['word'], { property: { name: 'definition' } }) });
  });
  const r = runOn(file, [post('ptg', { rule: RULE, scope: k.deploymentsTree }), post('prop', { rule: RULE, scope: k.definition })]);
  const s = S.readState(file);
  assert(ok(r, 'ptg').outcome === 'repaired' && show(wordTypesIn(s, k.deploymentsTree)) === show(['word', 'propertyTreeGraph']), `a property tree graph with an empty list gets ['word', 'propertyTreeGraph']; got ${show(wordTypesIn(s, k.deploymentsTree))}`);
  assert(ok(r, 'prop').outcome === 'repaired' && show(wordTypesIn(s, k.definition)) === show(['word', 'property']), `a property gets its key; got ${show(wordTypesIn(s, k.definition))}`);
});

test('WR16 [AC3; review round 1, item 6]: another author\'s node is left, firmwareOverride is refused unknown-input, and nothing changes', async () => {
  const { k, file } = await copy();
  const before = S.readState(file);
  const r = runOn(file, [post('plain', { rule: RULE, scope: k.otherLacks }), post('override', { rule: RULE, scope: k.otherLacks, firmwareOverride: true })]);
  const d = ok(r, 'plain');
  assert(d.outcome === 'left' && show(d.fixed) === show([]) && d.change === null && d.left.length === 1 && /author/i.test(`${d.left[0].why} ${d.left[0].wayOn}`),
    `another author's node is left, as its author's; got ${show(d).slice(0, 600)}`);
  // Story #106 (ADR 0106 Decision 7): firmwareOverride is no input of rules repair.
  unknownOverride(r, 'override');
  assert(P.same(P.graphOf(before), P.graphOf(S.readState(file))), 'the graph is as it was');
});

test('WR17 [story #106 review, finding 2]: a scope repair locks each node it fixes, in tapestryKey order, before it judges again and before it writes', async () => {
  const { ctx, file } = await copy();
  const before = S.readState(file);
  const d = ok(runOn(file, [post('hound', { rule: RULE, scope: ctx.k.hound })]), 'hound');
  const fixed = [...new Set(d.fixed.map((x) => x.node.tapestryKey))].sort(byKey);
  assert(fixed.length > 1, `the scope has more than one node to fix, so an order can be seen; got ${show(fixed)}`);
  const txns = P.transactions(S.readState(file).log, before.log.length).filter((t) => t.end === 'commit');
  assert(txns.length === 1, `one committed write; got ${txns.length}`);
  const steps = txns[0].steps;
  const runs = steps.map((st, i) => [st, i]).filter(([st]) => st.call === 'tx.run');
  // lockNode sets and clears a property on the node, two statements of the copies shape, each naming the node alone.
  const want = fixed.flatMap((key) => [[key], [key]]);
  const locks = runs.slice(0, want.length);
  assert(show(locks.map(([st]) => [st.kind, st.keys])) === show(want.map((keys) => ['copies', keys])), `the write's first statements set and clear the lock on each node it fixes, in tapestryKey order; got ${show(runs.slice(0, want.length + 2).map(([st]) => [st.kind, st.keys]))}`);
  const lastLock = locks[locks.length - 1][1];
  const firstWrite = runs[want.length] ? runs[want.length][1] : -1;
  assert(firstWrite > lastLock, `a write comes after the locks; got ${show(runs.map(([st]) => st.kind))}`);
  // The second judging reads what the first did: the last read before the first lock is read again after the last.
  const firstLock = locks[0][1];
  const judged = steps.slice(0, firstLock).filter((st) => st.call === 'tx.read').pop();
  assert(judged, 'the findings were read before the locks');
  const again = steps.slice(lastLock + 1, firstWrite).filter((st) => st.call === 'tx.read' && st.query === judged.query);
  assert(again.length > 0, `the findings are read again after the last lock and before the first write; got ${show(steps.slice(lastLock + 1, firstWrite).map((st) => st.query.slice(0, 60)))}`);
});

test('WR18: rules repair leaves the installed-firmware record untouched and says why, with safety on and with safety off', async () => {
  const { ctx, file } = await copy();
  const s = S.readState(file);
  const b = P.over(s);
  const rec = s.nodes.find((n) => n.props && n.props.uuid === `39999:${TA}:installed-firmware` && !n.labels.includes('NostrEventTag'));
  assert(rec && rec.props.tapestryKey, 'setup: graph holds the installed-firmware record');
  // Shape the record as lifecycle seed-firmware writes it (eventless ListItem, keyed json tag) so it is not treated as a placeholder.
  rec.labels = rec.labels.filter((l) => l !== 'NostrEvent');
  const recTag = b.tagsOf(rec).find((t) => t.props.type === 'json');
  if (recTag && !recTag.props.tapestryKey) recTag.props.tapestryKey = crypto.randomUUID();
  const recKey = rec.props.tapestryKey;
  // Make the record an element of hound so word-types-hold-concept-keys reports a missing 'hound' key on it.
  b.link(b.byKey(ctx.k.houndSuperset), 'HAS_ELEMENT', rec);
  G.writeState(file, s);
  const beforeJson = show(jsonIn(s, recKey));

  for (const mode of ['on', 'off']) {
    const dir = tmp(`wt-repair-record-${mode}-`);
    const copyFile = path.join(dir, 'graph.json');
    fs.copyFileSync(file, copyFile);
    const settings = path.join(dir, `wr18-safety-${mode}.json`);
    fs.writeFileSync(settings, JSON.stringify({ adminPubkeys: [S.ADMIN], firmwareSafety: { on: mode === 'on' } }, null, 2) + '\n');
    const env = { ...S.childEnv(dir), TAPESTRY_SETTINGS_PATH: settings };
    assert(JSON.parse(fs.readFileSync(settings, 'utf8')).firmwareSafety.on === (mode === 'on'),
      `WR18 (${mode}): settings file must keep firmwareSafety.on=${mode === 'on'} after childEnv`);
    const r = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: copyFile }, requests: [
      { id: 'probe', method: 'GET', url: `/api/tapestry/graph/describe-section?node=${recKey}&concept=${ctx.k.hound}`, caller: 'owner' },
      get('check', { scope: recKey }),
      post('repair', { rule: RULE, scope: recKey }),
    ], cli: [] }] }, { dir, env }));
    const probe = r.req('probe');
    const wantProbe = mode === 'on' ? 'firmware-node' : 'firmware-record';
    assert(probe.status === 200 && probe.body && probe.body.data && probe.body.data.fields === wantProbe,
      `WR18 (${mode}): switch probe inside harness must confirm safety ${mode} (describe-section fields=${wantProbe}); got ${probe.status} ${show(probe.body).slice(0, 300)}`);
    const vs = ok(r, 'check').violations;
    const finding = vs.find((v) => v.node && v.node.tapestryKey === recKey && v.key === 'hound');
    assert(finding && finding.fix === null && finding.choice && /record of the firmware installed/i.test(finding.choice.why),
      `WR18 (${mode}): rules check gives the record no fix and a choice explaining it is the installed-firmware record; got ${show(finding && { fix: finding.fix, choice: finding.choice })}`);
    const d = ok(r, 'repair');
    assert(d.outcome === 'left' && show(d.fixed) === show([]) && d.change === null && d.left.length === 1 && /record of the firmware installed/i.test(d.left[0].why),
      `WR18 (${mode}): rules repair leaves the record and says why; got ${show(d).slice(0, 600)}`);
    assert(show(jsonIn(S.readState(copyFile), recKey)) === beforeJson,
      `WR18 (${mode}): the installed-firmware record's JSON is unchanged after repair`);
  }
});

module.exports = { run };
if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
