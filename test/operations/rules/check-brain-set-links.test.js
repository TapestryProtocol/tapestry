'use strict';
/**
 * rules check-brain on a fresh install, and the nodes for firmware's set links — its own suite, run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/118-brain-rules-and-firmware-set-links.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/118-brain-rules-and-firmware-set-links.test-plan.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0095-firmware-set-links-are-firmwares.md (Consequences,
 *          open question 2)
 *
 * Seven readers under src/operations/brain-rules/ choose a finding's way on with K.isFirmwareNode(address): r1.js,
 * r3.js, r5.js, r6.js, _sorts.js (R4, R7, R9), enumerated-value-allowed.js and tapestry-link-names-a-node.js. That mark
 * doesn't see the nodes the install leaves for firmware's set links, which K.isFirmwareOwn does (ADR 0095). This suite
 * holds that no finding of rules check-brain names one of those nodes on a fresh install, so none of the seven chooses a
 * way on for one, and BS5 holds that the suite would see it if one did.
 *
 * Stack-free. INSTALLED is the graph a first lifecycle seed-firmware run leaves over a copy of firmware/active, in the
 * suites' harness (seedFirmwareFixtures' runSeed), as firmware-set-links.test.js's FL17 builds it. Each check runs in a
 * child that holds the install's environment (its assistant key and firmware folder), with src/operations/graph.js's
 * read replaced by test/helpers/cypherEngine.js over the graph, SHOW CONSTRAINTS answering the key rule lifecycle
 * migrate makes, and K.isFirmwareNode wrapped so the child records every address a reader asks it about.
 *
 *   BS1  INSTALLED holds one set-link node for each of firmware's set files; K.isFirmwareNode and K.isFirmwareOwn
 *        mark each, since seed-firmware's installed-firmware list names it, and K.isFirmwareSetLink none (story
 *        graph-operations-first-slice #110, ADR 0110 Decision 2 and its Amendment, closes the gap this story is about)
 *   BS2  rules check-brain over the whole graph, every page: no finding names a set-link node, and no reader asks
 *        K.isFirmwareNode about one; each reader whose rule found something asks, from its own file, about one of
 *        its findings' nodes (review 118, finding 2)
 *   BS3  each rule that runs, alone: which list the set-link nodes among their items (R1, tapestry-link-names-a-node,
 *        enumerated-value-allowed, word-types-hold-concept-keys), what each answers for them (no finding), and that the
 *        others list none. enumerated-value-allowed lists them since it reads firmware's enumerations, relationship's
 *        among them (story graph-operations-first-slice #123), and counts each no-json
 *   BS4  a page of five at a time gives the same findings and the same asks as BS2
 *   BS5  the suite sees a reached node: one set-link node taken out of its set, R1 names it, the wrapped mark is asked
 *        about its address, and its way on is firmware's own node's (guard; story 110)
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const F = require('../../helpers/seedFirmwareFixtures');
const G = require('../../helpers/graphFake');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: rules check-brain on a fresh install, and the nodes for firmware\'s set links');

/** The tags the install target gives a set's relationship letter, beside d, name and z (_concepts.js LETTER_TAGS). */
const LETTER = ['nodeFrom', 'nodeTo', 'relationshipType'];
/** The rules that run on a fresh install, in the list's order. */
const RAN = ['r0', 'r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8', 'r9', 'tapestry-link-names-a-node', 'enumerated-value-allowed', 'word-types-hold-concept-keys'];
/**
 * The rules whose items, on a fresh install, take in every set-link node: R1, tapestry-link-names-a-node and
 * word-types-hold-concept-keys every node with a key; enumerated-value-allowed relationship's elements, which the
 * set-link nodes are, since relationship.relationshipType is enumerated (story graph-operations-first-slice #123).
 */
const READS_THEM = ['r1', 'tapestry-link-names-a-node', 'enumerated-value-allowed', 'word-types-hold-concept-keys'];
/** The seven readers that choose a way on with K.isFirmwareNode: the file each rule's way on asks from. */
const READER_OF = Object.freeze({
  r1: 'brain-rules/r1.js',
  r3: 'brain-rules/r3.js',
  r4: 'brain-rules/_sorts.js',
  r5: 'brain-rules/r5.js',
  r6: 'brain-rules/r6.js',
  r7: 'brain-rules/_sorts.js',
  r9: 'brain-rules/_sorts.js',
  'enumerated-value-allowed': 'brain-rules/enumerated-value-allowed.js',
  'tapestry-link-names-a-node': 'brain-rules/tapestry-link-names-a-node.js',
});
const READERS = Object.keys(READER_OF);

/** INSTALLED: a first lifecycle seed-firmware run over a copy of firmware/active, its graph's file, and its set-link nodes. */
let INSTALLED = null;
function installedRun() {
  if (INSTALLED) return INSTALLED;
  INSTALLED = (async () => {
    F.needDecl();
    const fa = F.copyFirmware({}, { label: 'bs-fa-' });
    const a = F.runSeed({ firmwareDir: fa, label: 'bs-installed-', requests: [F.seed('a1', 'owner')] });
    const r = a.req('a1');
    assert(r.status === 200 && r.body && r.body.success === true, `setup: seed-firmware installs; got ${r.status} ${show(r.body).slice(0, 400)}`);
    const s = a.state();
    const links = F.live(s).filter((n) => !n.labels.includes('Set') && LETTER.every((t) => F.tagsOf(s, n).some((x) => x[0] === t)));
    return { fa, env: a.env, file: a.file, s, sets: F.census(fa).sets, links: links.map((n) => ({ key: n.props.tapestryKey, address: n.props.uuid, author: n.props.pubkey, cameFrom: n.props.cameFrom, installed: n.props.installed, name: n.props.name })) };
  })();
  return INSTALLED;
}

/**
 * `body` run in a child over the graph in `file`, with the install's environment: graph.read through the cypher engine,
 * SHOW CONSTRAINTS answering the key rule, and K.isFirmwareNode wrapped, every address it is asked about in `asked`.
 * → out
 */
function childRun(file, env, body) {
  const dir = tmp('bs-child-');
  const outFile = path.join(dir, 'out.json');
  const script = path.join(dir, 'child.js');
  fs.writeFileSync(script, `'use strict';
const ROOT = ${JSON.stringify(ROOT)};
const out = {};
(async () => {
  try {
    const E = require(ROOT + '/test/helpers/cypherEngine.js');
    const G = require(ROOT + '/test/helpers/graphFake.js');
    const state = G.readState(${JSON.stringify(file)});
    const KEY_RULE = { name: 'tapestry_key', type: 'UNIQUENESS', entityType: 'NODE', labelsOrTypes: ['TapestryNode'], properties: ['tapestryKey'] };
    const read = async (q, p) => (/^\\s*SHOW\\s+CONSTRAINTS\\b/i.test(q) ? [{ ...KEY_RULE }] : E.run(state, q, p || {}, { write: false }).rows);
    Object.assign(require(ROOT + '/src/operations/graph.js'), { read });
    const K = require(ROOT + '/src/operations/catalog/graph/_concepts.js');
    const asked = [];
    const isFirmwareNode = K.isFirmwareNode;
    const askers = [];
    const OPS = ROOT + '/src/operations/';
    // The file under src/operations/ that asked: the first frame past _concepts.js and this child.
    const asker = () => {
      for (const line of String(new Error().stack).split('\\n').slice(2)) {
        const m = line.match(/\\(?(\\/[^():]+\\.js):\\d+:\\d+\\)?\\s*$/);
        if (m && m[1].startsWith(OPS) && !m[1].endsWith('/catalog/graph/_concepts.js')) return m[1].slice(OPS.length);
      }
      return null;
    };
    K.isFirmwareNode = (address) => { asked.push(address); askers.push([asker(), address]); return isFirmwareNode(address); };
    const I = require(ROOT + '/src/operations/index.js');
    const B = require(ROOT + '/src/operations/brain-rules');
    const checkBrain = async (limit) => {
      const op = I.findOperation('rules', 'check-brain');
      const violations = [];
      const calls = [];
      let cursor;
      let last = null;
      do {
        const r = await I.callOperation(op, cursor ? { scope: 'graph', limit, cursor } : { scope: 'graph', limit }, { via: 'cli', caller: { role: 'owner', pubkey: ${JSON.stringify(S.OWNER)} } }, { source: 'body' });
        if (r.status !== 200) throw new Error('rules check-brain answered ' + r.status + ' ' + JSON.stringify(r.body).slice(0, 400));
        last = r.body.data;
        calls.push(last.stopped);
        violations.push(...last.violations);
        cursor = last.cursor;
      } while (cursor && calls.length < 500);
      return { violations, calls, rules: last.rules, judged: last.judged, found: last.found, notJudged: last.notJudged, notRun: last.notRun, cursor };
    };
    await (async () => {
    ${body}
    })();
  } catch (e) { out.error = String(e && e.stack || e); }
  require('fs').writeFileSync(${JSON.stringify(outFile)}, JSON.stringify(out));
  process.exit(0);
})();
`);
  const child = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8', env, timeout: 600000, maxBuffer: 256 * 1024 * 1024 });
  let out = null;
  try { out = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { /* reported below */ }
  assert(out, `the child wrote no answer: ${(child.stderr || '').slice(-600)}`);
  assert(!out.error, `the child failed: ${String(out.error).slice(0, 800)}`);
  return out;
}

/** The whole check over INSTALLED at `limit`, run once a limit. */
const CHECKS = new Map();
function checkRun(limit) {
  if (CHECKS.has(limit)) return CHECKS.get(limit);
  const p = (async () => {
    const I = await installedRun();
    return childRun(I.file, I.env, `out.check = await checkBrain(${limit}); out.asked = asked; out.askers = askers;`);
  })();
  CHECKS.set(limit, p);
  return p;
}

const keysOf = (links) => new Set(links.map((l) => l.key));
const addressesOf = (links) => new Set(links.map((l) => l.address));
/** The findings that name a node, as { rule, code, key, address }. */
const onNodes = (violations) => violations.filter((v) => v.node).map((v) => ({ rule: v.rule, code: v.code, key: v.node.tapestryKey, address: v.node.address }));

test('BS1 [AC3; story 110]: INSTALLED holds one set-link node for each set file; K.isFirmwareNode and K.isFirmwareOwn mark each, K.isFirmwareSetLink none', async () => {
  const I = await installedRun();
  assert(I.sets > 0 && I.links.length === I.sets, `one set-link node for each of firmware's ${I.sets} set files; got ${I.links.length}`);
  assert(I.links.every((l) => typeof l.key === 'string' && l.key && typeof l.address === 'string' && l.address), `each has a key and an address; got ${show(I.links.slice(0, 2))}`);
  assert(I.links.every((l) => / IS_A_SUPERSET_OF /.test(String(l.name))), `each is named for its link; got ${show(I.links.map((l) => l.name).slice(0, 3))}`);
  const out = childRun(I.file, I.env, `
    out.marks = ${JSON.stringify(I.links)}.map((l) => ({
      setLink: K.isFirmwareSetLink({ author: l.author, cameFrom: l.cameFrom, installed: l.installed, relationshipLetter: true }),
      own: K.isFirmwareOwn({ address: l.address, author: l.author, cameFrom: l.cameFrom, installed: l.installed, relationshipLetter: true }),
      node: isFirmwareNode(l.address),
    }));`);
  assert(out.marks.length === I.links.length, `a mark for each; got ${show(out.marks.length)}`);
  // Story graph-operations-first-slice #110 (ADR 0110 Decision 2): the installed-firmware list names each set-link
  // node, so the readers' mark sees it, and the shape mark answers false.
  assert(out.marks.every((m) => m.node === true && m.own === true), `K.isFirmwareNode, the readers' mark, and K.isFirmwareOwn mark each; got ${show(out.marks.filter((m) => !m.node || !m.own).length)} unmarked`);
  assert(out.marks.every((m) => m.setLink === false), `K.isFirmwareSetLink marks none; got ${show(out.marks.filter((m) => m.setLink).length)} marked`);
});

test('BS2 [AC2, AC3]: rules check-brain over the whole graph: no finding names a set-link node, and no reader asks K.isFirmwareNode about one', async () => {
  const I = await installedRun();
  const { check, asked } = await checkRun(200);
  assert(show(check.rules) === show(RAN), `the thirteen built rules ran; got ${show(check.rules)}`);
  assert(check.cursor === null || check.cursor === undefined, `the check came to its last page; got ${show(check.calls)}`);
  assert(check.found === check.violations.length, `the pages hold every finding; got ${check.violations.length} of ${check.found}`);
  const keys = keysOf(I.links);
  const addresses = addressesOf(I.links);
  const found = onNodes(check.violations);
  const onLinks = found.filter((f) => keys.has(f.key));
  assert(onLinks.length === 0, `no finding names a set-link node; got ${show(onLinks)}`);
  const askedOfLinks = asked.filter((a) => addresses.has(a));
  assert(askedOfLinks.length === 0, `no reader asked K.isFirmwareNode about a set-link node's address; got ${show(askedOfLinks)}`);
  // The wrap is live and sees the readers: for each reader whose rule found something, its own file asked about one of
  // its findings' nodes (review 118, finding 2). A finding may have no ask by design (R1's structural nodes, a value kept
  // beside a node), so it is one ask a rule, not one a finding.
  const byReader = found.filter((f) => READERS.includes(f.rule));
  assert(byReader.length > 0, `a fresh install has findings a reader gives a way on for, so the wrap is exercised; got ${show(check.violations.map((v) => [v.rule, v.code]))}`);
  const { askers } = await checkRun(200);
  for (const rule of [...new Set(byReader.map((f) => f.rule))]) {
    const mine = new Set(byReader.filter((f) => f.rule === rule).map((f) => f.address));
    const fromIt = askers.filter(([file, address]) => file === READER_OF[rule] && mine.has(address));
    assert(fromIt.length > 0, `${rule}'s way on, in ${READER_OF[rule]}, asked K.isFirmwareNode about one of its findings' nodes; asks from that file: ${show(askers.filter(([file]) => file === READER_OF[rule]).length)}, files that asked: ${show([...new Set(askers.map(([file]) => file))])}`);
  }
  const fromReaders = askers.filter(([file]) => Object.values(READER_OF).includes(file));
  assert(!fromReaders.some(([, a]) => addresses.has(a)), 'no reader file asked about a set-link node');
});

test('BS3 [AC4; story 123, AC8]: each rule alone: R1, tapestry-link-names-a-node, enumerated-value-allowed and word-types-hold-concept-keys list the set-link nodes and find nothing on them; the others list none', async () => {
  const I = await installedRun();
  const out = childRun(I.file, I.env, `
    const keys = new Set(${JSON.stringify(I.links.map((l) => l.key))});
    out.rules = {};
    for (const entry of B.RULES) {
      if (!entry.rule) continue;
      const why = await entry.canRun(read, { kind: 'graph' });
      if (why) { out.rules[entry.name] = { why }; continue; }
      const items = await entry.rule.scan(read, { kind: 'graph' }, null);
      const theirs = items.filter((i) => i && typeof i.node === 'string' && keys.has(i.node));
      const answers = theirs.length ? await entry.rule.violations(theirs, read) : [];
      out.rules[entry.name] = { items: items.length, theirs: theirs.length, found: answers.filter((a) => !a.unjudged).map((a) => [a.code, a.item && a.item.node]), unjudged: answers.filter((a) => a.unjudged).map((a) => a.code) };
    }
    out.asked = asked;`);
  assert(show(Object.keys(out.rules)) === show(RAN), `each built rule was tried; got ${show(Object.keys(out.rules))}`);
  for (const name of RAN) {
    const r = out.rules[name];
    assert(!r.why, `${name} runs on a fresh install; got ${show(r.why)}`);
    assert(r.found.length === 0, `${name} finds nothing on a set-link node; got ${show(r.found)}`);
    if (READS_THEM.includes(name)) {
      assert(r.theirs === I.links.length, `${name} lists every set-link node among its ${r.items} items; got ${r.theirs} of ${I.links.length}`);
    } else {
      assert(r.theirs === 0, `${name} lists no set-link node among its ${r.items} items; got ${r.theirs}`);
    }
  }
  // word-types-hold-concept-keys can't read a node with no JSON: each set-link node is no-json there, and no finding.
  assert(show(out.rules['word-types-hold-concept-keys'].unjudged) === show(I.links.map(() => 'no-json')), `word-types-hold-concept-keys counts each set-link node no-json; got ${show(out.rules['word-types-hold-concept-keys'].unjudged)}`);
  // Story graph-operations-first-slice #123 (AC8): enumerated-value-allowed can't read a node with no JSON either.
  assert(show(out.rules['enumerated-value-allowed'].unjudged) === show(I.links.map(() => 'no-json')), `enumerated-value-allowed counts each set-link node no-json; got ${show(out.rules['enumerated-value-allowed'].unjudged)}`);
  assert(out.rules.r1.unjudged.length === 0 && out.rules['tapestry-link-names-a-node'].unjudged.length === 0, `R1 and tapestry-link-names-a-node judge each set-link node, and it holds; got ${show([out.rules.r1.unjudged, out.rules['tapestry-link-names-a-node'].unjudged])}`);
  const addresses = addressesOf(I.links);
  assert(!out.asked.some((a) => addresses.has(a)), `judging the set-link nodes alone asks K.isFirmwareNode about none of them; got ${show(out.asked.filter((a) => addresses.has(a)))}`);
});

test('BS4 [AC3]: a page of five at a time gives the same findings and the same asks', async () => {
  const whole = await checkRun(200);
  const paged = await checkRun(5);
  assert(paged.check.calls.length > 1, `five to a page takes more than one call; got ${show(paged.check.calls)}`);
  const ids = (c) => c.violations.map((v) => v.id);
  assert(show(ids(paged.check)) === show(ids(whole.check)), `the same findings in the same order; got ${show(ids(paged.check)).slice(0, 300)} and ${show(ids(whole.check)).slice(0, 300)}`);
  assert(show([...new Set(paged.asked)].sort()) === show([...new Set(whole.asked)].sort()), 'the same addresses asked about');
  const I = await installedRun();
  const addresses = addressesOf(I.links);
  assert(!paged.asked.some((a) => addresses.has(a)), 'paged, no reader asks about a set-link node');
});

test('BS5 (guard): one set-link node taken out of its set: R1 names it, and the wrapped mark is asked about its address', async () => {
  const I = await installedRun();
  const s = JSON.parse(JSON.stringify(I.s));
  const victim = I.links[0];
  const node = s.nodes.find((n) => n.props.tapestryKey === victim.key);
  const before = s.rels.length;
  s.rels = s.rels.filter((r) => !(r.type === 'HAS_ELEMENT' && r.to === node.eid));
  assert(s.rels.length < before, `setup: the set-link node had a HAS_ELEMENT link to take out; got ${before} links before and ${s.rels.length} after`);
  const file = path.join(tmp('bs-damaged-'), 'graph.json');
  G.writeState(file, s);
  const out = childRun(file, I.env, 'out.check = await checkBrain(200); out.asked = asked; out.askers = askers;');
  const named = onNodes(out.check.violations).filter((f) => f.key === victim.key);
  assert(named.length === 1 && named[0].rule === 'r1' && named[0].code === 'no-concept', `R1 names it, no-concept; got ${show(named)}`);
  assert(out.asked.includes(victim.address), `R1's way on asked K.isFirmwareNode about its address, so BS2 would see a reached node; got ${show(out.asked.length)} asks`);
  assert(out.askers.some(([f, a]) => f === READER_OF.r1 && a === victim.address), `the ask came from R1's reader, ${READER_OF.r1}; got ${show(out.askers.filter(([, a]) => a === victim.address))}`);
  const finding = out.check.violations.find((v) => v.node && v.node.tapestryKey === victim.key);
  // On a graph damaged first, the way on is firmware's own node's, which names lifecycle seed-firmware: the
  // installed-firmware list names the node (story graph-operations-first-slice #110, ADR 0110 Amendment), where ADR
  // 0095's Consequences read the instance's own node's text from the code before.
  assert(!/^Add it to a concept \(graph add-to-concept\)/.test(finding.choice.wayOn) && /lifecycle seed-firmware/.test(finding.choice.wayOn), `R1 gives it the way on of firmware's own node; got ${show(finding.choice.wayOn)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
