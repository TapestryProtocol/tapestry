'use strict';
/**
 * rules check running rules 2, 3, 4 and 5 — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/54-check-runs-rules-2-to-5.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0054-check-runs-rules-2-to-5.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/54-check-runs-rules-2-to-5.test-plan.md
 *
 * Stack-free: the real catalog over test/helpers/rulesCheckGraph.js's graph, and the rules called directly in a child
 * over the same graph (graphFake's readerOver), with every read counted. The graph's header says what breaks each rule.
 *
 *   QR1  rule 2: an undeclared type in use gives one finding, with its count and two examples at most; a declared type
 *        gives none; a type named with `:`, `+`, a space or a backtick reads back from its id
 *   QR2  rule 2: each reserved type in use is counted in notJudged and named in no finding; the guard still refuses
 *        reserved-type; a node's and a concept's check give the graph's finding, with the graph's count
 *   QR3  rule 3: a mark whose node left its section, one whose field changed type, and one whose field left the schema
 *        are found; a good mark gives nothing; a concept's and a node's check list their marks
 *   QR4  rule 3: one node on two concepts' sections gives two findings with two ids; two nodes that yield one property
 *        name give property-taken each
 *   QR5  rule 4: two own concepts with one slug give a finding each, and two with one key; another author's concept
 *        with the same slug gives none; the other holders are named in concepts
 *   QR6  rule 5: a set under itself, a loop of two, a loop of three across concepts, a link held twice: each link on a
 *        loop once, and a link off every loop never; a concept's and a node's links
 *   QR7  rule 5: a link with an end that has no address is neither listed nor counted
 *   QR8  rules 4 and 5: one scan with no page for each call; their findings taken a page of one at a time equal one
 *        call's
 *   QR9  a whole scan that reads 20,001 items lists one, counted once in notJudged as too-many-to-compare, with no finding
 *   QR10 rule 5 over 1,000 links makes no more reads than over 100 of the same depth; rule 3 over many marks of one
 *        concept makes no more reads than over one
 *   QR11 rules repair with an id of each rule leaves the finding, with why and the way on, and writes nothing
 *   QR12 a check of the graph runs seven rules, notRun names 1, 7, 8, 9 and 10; the schema, the description and the
 *        catalog's row say details and the four rules
 *   QR13 rule 2: its findings over the graph taken a page of one at a time equal one call's (proven missing on a real
 *        Neo4j: its scan compared a type's name with the subject's text the walk pages by)
 *   QR14 rule 4 judges 20,000 own concepts in one pass, by slug and by key, well inside a second
 *   QR15 rule 2 with BACK`TICK beside BACK_TICK, whose order by name and by subject text differ: each scope lists its
 *        types by subject text and pages them from the subject the walk gives; the walk, whole and a page of one at a
 *        time, finds both (proven on a real Neo4j: the walk threw when the scan listed by name)
 *
 * From the review (engineering-team/reviews/graph-operations-first-slice/54-check-runs-rules-2-to-5.md):
 *   QR16 rule 5 over one node: a set under itself gives its link once, through a check and through a repair by rule
 *        and scope; a node on a loop of three gives its two links on it, which takes the walk above past one level
 *   QR17 the ceiling: rule 5's scan over a concept and over a node lists one item past 20,000 too, from reads of 20,001
 *        at most; exactly 20,000 items are all listed; rule 4's item past the ceiling is counted, and judged for
 *        nothing else, though the concepts it names clash
 *   QR18 rule 2: a type that reaches a node or a concept by an incoming link alone is listed; a type no link uses gives
 *        nothing
 *   QR19 rule 3: a marked node that isn't a property gives mark-without-field; a mark on a concept whose header has no
 *        key gets the guard's verdict
 *   QR20 rule 4 names the other holders by tapestryKey, whatever order it reads them in; a finding's details that
 *        aren't an object answer null
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const RG = require('../../helpers/rulesCheckGraph');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: rules check runs rules 2, 3, 4 and 5');

const R2 = 'relationship-type-allowed';
const R3 = 'field-mark-allowed';
const R4 = 'concept-slug-unique';
const R5 = 'class-thread-acyclic';
const CHECK = '/api/tapestry/rules/check';
const REPAIR = '/api/tapestry/rules/repair';
const KEY = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const FIRST_FORM = (rule) => new RegExp(`^${rule}:${KEY}:[0-9a-f]{12}$`);
const SECOND_FORM = (rule, kind) => new RegExp(`^${rule}:${kind}=[^:]+:[0-9a-f]{12}$`);
const X = () => require(path.join(ROOT, 'src/operations/catalog/rules/_rules.js'));
const INDEX = () => require(path.join(ROOT, 'src/operations/rules'));

const byKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const query = (params) => Object.entries(params).flatMap(([k, v]) => (Array.isArray(v) ? v : [v]).map((x) => `${k}=${encodeURIComponent(x)}`)).join('&');
const get = (id, params) => ({ id, method: 'GET', url: `${CHECK}?${query(params)}`, caller: 'owner' });
const post = (id, body) => ({ id, method: 'POST', url: REPAIR, caller: 'owner', body });
const runOn = (file, requests) => S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests }] }, { dir: path.dirname(file) }));
function ok(r, id) {
  const x = r.req(id);
  assert(x.status === 200 && x.body && x.body.success && x.body.data, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 900)}`);
  return x.body.data;
}
const ofRule = (d, rule) => d.violations.filter((v) => v.rule === rule);

let MAIN = null;
function mainRun() {
  if (MAIN) return MAIN;
  const g = RG.rulesCheckGraph();
  const file = g.file(tmp('check-2-to-5-'));
  const before = S.readState(file);
  const k = g.keys;
  const first = runOn(file, [
    get('graph', { scope: 'graph', limit: 200 }),
    get('r2', { scope: 'graph', rules: R2, limit: 200 }),
    get('r3', { scope: 'graph', rules: R3, limit: 200 }),
    get('r4', { scope: 'graph', rules: R4, limit: 200 }),
    get('r5', { scope: 'graph', rules: R5, limit: 200 }),
    get('r2-rover', { scope: k.rover, rules: R2 }),
    get('r2-dog', { scope: k.dog, rules: R2 }),
    get('r3-dog', { scope: k.dog, rules: R3 }),
    get('r3-color', { scope: k.weirdProp.color, rules: R3 }),
    get('r3-rover', { scope: k.rover, rules: R3 }),
    get('r4-lampTwo', { scope: k.lampTwo, rules: R4 }),
    get('r4-rover', { scope: k.rover, rules: R4 }),
    get('r5-ping', { scope: k.Ping, rules: R5 }),
    get('r5-widget', { scope: k.widget, rules: R5 }),
    get('r5-card', { scope: k.Card, rules: R5 }),
    get('r5-selfie', { scope: k.Selfie, rules: R5 }),
    get('r5-triA', { scope: k['Tri A'], rules: R5 }),
    get('page45', { scope: 'graph', rules: [R4, R5], limit: 1 }),
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'owner' },
  ]);
  const firstOf = (rule) => { const v = ok(first, `r${rule === R2 ? 2 : rule === R3 ? 3 : rule === R4 ? 4 : 5}`).violations[0]; return v ? v.id : `${rule}:none`; };
  const second = runOn(file, [
    post('fix2', { violation: firstOf(R2) }),
    post('fix3', { violation: firstOf(R3) }),
    post('fix4', { violation: firstOf(R4) }),
    post('fix5', { violation: firstOf(R5) }),
    get('next45', { scope: 'graph', rules: [R4, R5], limit: 1, cursor: ok(first, 'page45').cursor || 'none' }),
    post('fix5-selfie', { rule: R5, scope: k.Selfie }),
  ]);
  MAIN = { g, k, file, before, after: S.readState(file), r: first, second };
  return MAIN;
}

/** The rules called directly in a child over the graph, and over states made for QR9 and QR10. */
function direct() {
  const m = mainRun();
  const dir = tmp('check-2-to-5-direct-');
  const out = path.join(dir, 'out.json');
  const script = path.join(dir, 'child.js');
  fs.writeFileSync(script, `'use strict';
const ROOT = ${JSON.stringify(ROOT)};
(async () => {
  const out = {};
  try {
    const { readerOver, emptyState } = require(ROOT + '/test/helpers/graphFake.js');
    const FG = require(ROOT + '/test/helpers/fieldGraph.js');
    const I = require(ROOT + '/src/operations/rules');
    const X = require(ROOT + '/src/operations/catalog/rules/_rules.js');
    const rule = (n) => I.findRule(n);
    // The graph the catalog's run checked, so ids match theirs.
    const state = JSON.parse(require('fs').readFileSync(${JSON.stringify(m.file)}, 'utf8'));
    const k = ${JSON.stringify(m.k)};
    let reads = 0;
    const counted = (state) => { const over = readerOver(state); return async (c, p) => { reads++; return over(c, p); }; };
    const read = counted(state);
    const r2 = rule(${JSON.stringify(R2)});
    const r3 = rule(${JSON.stringify(R3)});
    const r4 = rule(${JSON.stringify(R4)});
    const r5 = rule(${JSON.stringify(R5)});
    out.shapes = [r2, r3, r4, r5].map((r) => ({ name: r.name, scan: typeof r.scan === 'function', subjectOf: typeof r.subjectOf === 'function', whole: r.whole === true }));

    // QR1, QR2: rule 2's scan, pages, and the guard.
    out.types = (await r2.scan(read, { kind: 'graph' })).map((i) => i.type);
    out.typesFirst = (await r2.scan(read, { kind: 'graph' }, { after: null, limit: 3, inclusive: false })).map((i) => i.type);
    // A page's after is a subject's text, as the walk gives it: type=<name>, the name through encodeURIComponent.
    out.typesPast = (await r2.scan(read, { kind: 'graph' }, { after: 'type=' + encodeURIComponent(out.typesFirst[2]), limit: 3, inclusive: false })).map((i) => i.type);
    const edge = { from: k.rover, to: k.fido };
    out.guardReserved = (await r2.violations([{ type: 'HAS_ELEMENT', ...edge }], read)).map((f) => ({ code: f.code, unjudged: f.unjudged === true }));
    out.guardUndeclared = (await r2.violations([{ type: 'MENTIONS', ...edge }], read)).map((f) => ({ code: f.code, unjudged: f.unjudged === true }));
    out.guardDeclared = (await r2.violations([{ type: 'CITES', ...edge }], read)).length;

    // QR8: rules 4 and 5, one walk against pages of one.
    const spied = (r) => { const calls = []; return { calls, rule: { ...r, scan: async (rd, scope, page) => { calls.push(page === undefined ? 'none' : page); return r.scan(rd, scope, page); } } }; };
    const s4 = spied(r4);
    const s5 = spied(r5);
    const one = await X.walk(read, { kind: 'graph' }, [s4.rule, s5.rule], { limit: 1000 });
    out.oneIds = one.page.map((f) => f.id);
    out.oneScans = [s4.calls.length, s5.calls.length, [...s4.calls, ...s5.calls].every((c) => c === 'none')];
    out.oneCounts = { judged: one.judged, found: one.found, notJudged: one.notJudged };
    const pagedIds = [];
    const perCall = [];
    let from = null;
    let calls = 0;
    do {
      const b4 = s4.calls.length;
      const b5 = s5.calls.length;
      const w = await X.walk(read, { kind: 'graph' }, [s4.rule, s5.rule], { limit: 1, from });
      perCall.push([s4.calls.length - b4, s5.calls.length - b5]);
      for (const f of w.page) pagedIds.push(f.id);
      from = w.next;
      calls++;
      out.lastCounts = { judged: w.judged, found: w.found, notJudged: w.notJudged };
    } while (from && calls < 50);
    out.pagedIds = pagedIds;
    out.perCall = perCall;

    // QR13: rule 2's findings over the graph, a page of one at a time, against one walk.
    const w2 = await X.walk(read, { kind: 'graph' }, [r2], { limit: 1000 });
    out.r2OneIds = w2.page.map((f) => f.id);
    out.r2PagedIds = [];
    let from2 = null;
    let calls2 = 0;
    do {
      const w = await X.walk(read, { kind: 'graph' }, [r2], { limit: 1, from: from2 });
      for (const f of w.page) out.r2PagedIds.push(f.id);
      from2 = w.next;
      calls2++;
    } while (from2 && calls2 < 50);

    // QR15: rule 2 with BACK\`TICK beside BACK_TICK: by name BACK_TICK comes first, by subject text (the backtick written
    // %60) BACK\`TICK does. Each scope's types, whole and a page of one at a time, and the walk, whole and paged.
    const flip = JSON.parse(JSON.stringify(state));
    const eidOf = (key) => flip.nodes.find((n) => n.props.tapestryKey === key).eid;
    flip.rels.push({ eid: flip.nextEid++, type: 'BACK_TICK', from: eidOf(k.fido), to: eidOf(k.rex), props: {} });
    const readFlip = counted(flip);
    const textOf = (t) => 'type=' + encodeURIComponent(t);
    out.flip = { scopes: {} };
    try {
      for (const [name, scope] of [['graph', { kind: 'graph' }], ['node', { kind: 'node', key: k.fido }], ['concept', { kind: 'concept', key: k.dog }]]) {
        const whole = (await r2.scan(readFlip, scope)).map((i) => i.type);
        const paged = [];
        let after = null;
        for (let n = 0; n < 100; n++) {
          const page = (await r2.scan(readFlip, scope, { after, limit: 1, inclusive: false })).map((i) => i.type);
          if (!page.length) break;
          paged.push(...page);
          after = textOf(page[page.length - 1]);
        }
        out.flip.scopes[name] = { whole, texts: whole.map(textOf), paged };
      }
      out.flip.oneIds = (await X.walk(readFlip, { kind: 'graph' }, [r2], { limit: 1000 })).page.map((f) => f.id);
      out.flip.pagedIds = [];
      let fromF = null;
      let callsF = 0;
      do {
        const w = await X.walk(readFlip, { kind: 'graph' }, [r2], { limit: 1, from: fromF });
        for (const f of w.page) out.flip.pagedIds.push(f.id);
        fromF = w.next;
        callsF++;
      } while (fromF && callsF < 50);
    } catch (e) { out.flip.error = String((e && e.message) || e); }

    // QR14: rule 4 over 20,000 own concepts, two sharing a slug and two a key, its one read answered directly.
    const ta = require(ROOT + '/src/operations/catalog/graph/_concepts.js').assistant();
    const pad = (i) => String(i).padStart(12, '0');
    const own = Array.from({ length: 20000 }, (_, i) => {
      const slug = i === 7 || i === 19000 ? 'clash' : 'c-' + i;
      const oKey = i === 8 || i === 19001 ? 'clashKey' : 'c' + i;
      const json = { conceptHeader: { oNames: { singular: 'c ' + i, plural: 'cs ' + i }, oSlugs: { singular: slug, plural: slug + 's' }, oKeys: { singular: oKey, plural: oKey + 's' } } };
      return { key: '00000000-0000-4000-8000-' + pad(i), uuid: '39998:' + ta + ':c-' + i, name: 'c ' + i, author: ta, hasLetter: false, type: 'json', value: JSON.stringify(json), value1: null };
    });
    let ownReads = 0;
    const ownRead = async (c) => { ownReads++; return /HAS_TAG/.test(c) && /h\\.pubkey = \\$ta/.test(c) ? own : []; };
    const t4 = Date.now();
    const f4 = await r4.violations(own.map((r) => ({ concept: r.key })), ownRead);
    out.wide4 = { ms: Date.now() - t4, reads: ownReads, codes: f4.map((f) => f.code + ':' + f.concepts.length).sort() };

    // QR17: the ceiling over a concept and a node, at exactly 20,000, and rule 4's item past it.
    const keyAt = (i, mid) => '00000000-0000-4000-' + mid + '-' + String(i).padStart(12, '0');
    const stub = (n, asked) => async (c) => {
      asked.push(c);
      if (/IS_A_SUPERSET_OF/.test(c) && /AS parentKey/.test(c)) return Array.from({ length: n }, (_, i) => ({ parentKey: keyAt(i, '8000'), setKey: keyAt(i, '9000') }));
      if (/h\\.pubkey = \\$ta/.test(c) && !/HAS_TAG/.test(c)) return Array.from({ length: n }, (_, i) => ({ key: keyAt(i, '8000') }));
      return [];
    };
    out.ceilingScopes = {};
    for (const [name, scope] of [['concept', { kind: 'concept', key: k.widget }], ['node', { kind: 'node', key: k.Ping }]]) {
      const asked = [];
      const items = await r5.scan(stub(20001, asked), scope);
      out.ceilingScopes[name] = { items: items.length, past: items.filter(I.isPastCeiling).length, reads: asked.length, limited: asked.length > 0 && asked.every((c) => /LIMIT 20001\\b/.test(c)) };
    }
    out.exact = {};
    for (const r of [r4, r5]) {
      const items = await r.scan(stub(20000, []), { kind: 'graph' });
      out.exact[r.name] = { items: items.length, past: items.filter(I.isPastCeiling).length };
    }
    const clash = (i) => ({ key: keyAt(i, '8000'), uuid: '39998:' + ta + ':clash-' + i, name: 'clash ' + i, author: ta, hasLetter: false, type: 'json', value: JSON.stringify({ conceptHeader: { oNames: { singular: 'clash ' + i, plural: 'clashes ' + i }, oSlugs: { singular: 'clash', plural: 'clashes' }, oKeys: { singular: 'clash' + i, plural: 'clashes' + i } } }), value1: null });
    const pastRead = async (c) => (/HAS_TAG/.test(c) && /h\\.pubkey = \\$ta/.test(c) ? [clash(0), clash(1)] : /h\\.pubkey = \\$ta/.test(c) ? Array.from({ length: 20001 }, (_, i) => ({ key: keyAt(i, '8000') })) : []);
    const pastItems = await r4.scan(pastRead, { kind: 'graph' });
    out.past4 = { items: pastItems.length, judged: (await r4.violations(pastItems, pastRead)).map((f) => ({ code: f.code, unjudged: f.unjudged === true })) };

    // QR18: rule 2, a type that reaches rover, and so dog, by an incoming link alone; a type no link uses.
    const inc = JSON.parse(JSON.stringify(state));
    const stranger = { eid: inc.nextEid++, labels: ['TapestryNode'], props: { tapestryKey: keyAt(170, 'a000'), uuid: '39999:' + ta + ':stranger', name: 'stranger' } };
    inc.nodes.push(stranger);
    inc.rels.push({ eid: inc.nextEid++, type: 'POINTS_AT', from: stranger.eid, to: inc.nodes.find((n) => n.props.tapestryKey === k.rover).eid, props: {} });
    const readInc = counted(inc);
    out.incoming = { node: (await r2.scan(readInc, { kind: 'node', key: k.rover })).map((i) => i.type), concept: (await r2.scan(readInc, { kind: 'concept', key: k.dog })).map((i) => i.type) };
    out.noLinks = (await r2.violations([{ type: 'GHOST' }], async (c) => (/count\\(r\\)/.test(c) ? [{ count: 0 }] : []))).map((f) => f.code);

    // QR19: rule 3, a marked node that isn't a property; a mark on a concept whose header has no key.
    const Fd = require(ROOT + '/src/operations/catalog/graph/_fields.js');
    const odd = JSON.parse(JSON.stringify(state));
    const firstSet = odd.nodes.find((n) => n.props.uuid === Fd.firstSetAddress());
    const plain = { eid: odd.nextEid++, labels: ['NostrEvent', 'ListItem', 'TapestryNode'], props: { tapestryKey: keyAt(171, 'a000'), uuid: '39999:' + ta + ':not-a-property', name: 'not a property' } };
    odd.nodes.push(plain);
    odd.rels.push({ eid: odd.nextEid++, type: Fd.types().TERM, from: firstSet.eid, to: plain.eid, props: {} });
    const readOdd = counted(odd);
    const oddItems = await r3.scan(readOdd, { kind: 'graph' });
    out.notProperty = { listed: oddItems.some((i) => i.mark === plain.props.tapestryKey), codes: (await r3.violations(oddItems, readOdd)).filter((f) => f.item.mark === plain.props.tapestryKey).map((f) => f.code) };
    const keyless = JSON.parse(JSON.stringify(state));
    const dogHeader = keyless.nodes.find((n) => n.props.tapestryKey === k.dog);
    const headerTag = keyless.rels.filter((r) => r.type === 'HAS_TAG' && r.from === dogHeader.eid).map((r) => keyless.nodes.find((n) => n.eid === r.to)).find((t) => t && t.props.type === 'json');
    const hj = JSON.parse(headerTag.props.value);
    delete hj.conceptHeader.oKeys;
    headerTag.props.value = JSON.stringify(hj);
    const readKeyless = counted(keyless);
    out.keyless = {
      check: (await r3.violations([{ mark: k.dogProp.breed }], readKeyless)).map((f) => f.code),
      guard: (await r3.violations([{ concept: k.dog, field: 'breed' }], readKeyless)).map((f) => f.code),
    };

    // QR20: rule 4's other holders, read in the order c, a, b.
    const three = ['c', 'a', 'b'].map((x) => ({ key: keyAt(160, 'b000').slice(0, -1) + x, uuid: '39998:' + ta + ':three-' + x, name: 'three ' + x, author: ta, hasLetter: false, type: 'json', value: JSON.stringify({ conceptHeader: { oNames: { singular: 'three ' + x, plural: 'threes ' + x }, oSlugs: { singular: 'three', plural: 'threes' }, oKeys: { singular: 'three' + x, plural: 'threes' + x } } }), value1: null }));
    const onA = (await r4.violations([{ concept: three[1].key }], async (c) => (/HAS_TAG/.test(c) && /h\\.pubkey = \\$ta/.test(c) ? three : []))).find((f) => f.code === 'slug-in-use');
    out.byKey4 = { keys: three.map((c) => c.key), concepts: onA ? onA.concepts.map((c) => c.tapestryKey) : null, message: onA ? onA.message : null };

    // QR9: the ceiling, over a read that answers 20,001 rows.
    const many = (n) => Array.from({ length: n }, (_, i) => String(i).padStart(12, '0'));
    const seen = [];
    const big = async (c, p) => {
      seen.push(c);
      if (/IS_A_SUPERSET_OF/.test(c) && /AS parent/.test(c)) return many(20001).map((x) => ({ parentKey: '00000000-0000-4000-8000-' + x, setKey: '00000000-0000-4000-9000-' + x }));
      if (/h\\.pubkey = \\$ta/.test(c) && /LIMIT 20001\\b/.test(c)) return many(20001).map((x) => ({ key: '00000000-0000-4000-8000-' + x }));
      return [];
    };
    for (const r of [r4, r5]) {
      seen.length = 0;
      const items = await r.scan(big, { kind: 'graph' });
      const judged = await r.violations(items, big);
      const walked = await X.walk(big, { kind: 'graph' }, [r], { limit: 50 });
      out['ceiling' + r.name] = { items: items.length, judged: judged.map((f) => ({ code: f.code, unjudged: f.unjudged === true })), walked: { found: walked.found, judged: walked.judged, notJudged: walked.notJudged, page: walked.page.length }, limited: seen.some((c) => /LIMIT 20001\\b/.test(c)) };
    }

    // QR10: rule 5 over 100 and 1,000 links of one depth; rule 3 over one mark and over many of one concept.
    const fan = (n) => {
      const st = emptyState();
      const add = (labels, props) => { const node = { eid: st.nextEid++, labels, props }; st.nodes.push(node); return node; };
      const top = add(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: '39999:t:top', name: 'top', tapestryKey: '00000000-0000-4000-8000-ffffffffffff' });
      for (let i = 0; i < n; i++) {
        const s = add(['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], { uuid: '39999:t:s' + i, name: 's' + i, tapestryKey: '00000000-0000-4000-8000-' + String(i).padStart(12, '0') });
        st.rels.push({ eid: st.nextEid++, type: 'IS_A_SUPERSET_OF', from: top.eid, to: s.eid, props: {} });
      }
      return st;
    };
    out.fanReads = [];
    for (const n of [100, 1000]) {
      const st = fan(n);
      const rd = counted(st);
      const items = await r5.scan(rd, { kind: 'graph' });
      reads = 0;
      const found = await r5.violations(items, rd);
      out.fanReads.push({ n, items: items.length, reads, found: found.length });
    }
    out.markReads = [];
    for (const marks of [[['dog', 'breed']], [['dog', 'breed'], ['dog', 'age'], ['dog', 'name'], ['dog', 'vaccinated'], ['dog', 'color'], ['dog', 'slug']]]) {
      const seed = FG.seedFields({ marks });
      const rd = counted(seed.state);
      const items = await r3.scan(rd, { kind: 'graph' });
      reads = 0;
      const found = await r3.violations(items, rd);
      out.markReads.push({ marks: marks.length, items: items.length, reads, found: found.length });
    }
  } catch (e) { out.error = String((e && e.stack) || e); }
  require('fs').writeFileSync(${JSON.stringify(out)}, JSON.stringify(out));
})();
`);
  const child = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 240000, maxBuffer: 64 * 1024 * 1024 });
  assert(fs.existsSync(out), `the child answered; got ${String(child.stderr).slice(-800)}`);
  const got = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert(!got.error, `the rules ran; got ${got.error}`);
  return got;
}
let DIRECT = null;
const directRun = () => { if (!DIRECT) DIRECT = direct(); return DIRECT; };

/** The relationship types in the graph's state, each once. */
const typesIn = (s) => [...new Set(s.rels.map((r) => r.type))].sort(byKey);
const ADDED = ['CITES', 'MENTIONS', ...RG.ODD_TYPES];

test('QR1 [AC1, Decision 5]: rule 2: an undeclared type in use is found once, with its count and two examples; a declared type isn\'t', () => {
  const m = mainRun();
  const d = ok(m.r, 'r2');
  const types = d.violations.map((v) => decodeURIComponent(v.subject.key)).sort(byKey);
  assert(show(types) === show(['MENTIONS', ...RG.ODD_TYPES].sort(byKey)), `MENTIONS and the four odd names, and not CITES, which is declared; got ${show(types)}`);
  const mentions = d.violations.find((v) => v.subject.key === 'MENTIONS');
  const ring = [m.k.rover, m.k.fido, m.k.rex];
  assert(mentions.code === 'undeclared-type' && mentions.subject.kind === 'type' && SECOND_FORM(R2, 'type').test(mentions.id) && mentions.node === null, `the finding is about the type, with an id of the second form; got ${show(mentions)}`);
  assert(mentions.details && mentions.details.count === 3 && Array.isArray(mentions.details.examples) && mentions.details.examples.length === 2, `its details: the three links, and two of them; got ${show(mentions.details)}`);
  for (const e of mentions.details.examples) assert(ring.includes(e.from) && ring.includes(e.to) && e.from !== e.to, `an example is one of the ring's links, by tapestryKey; got ${show(e)}`);
  assert(mentions.fix === null && mentions.choice && /declare/i.test(mentions.choice.wayOn) && /remove-relationship/.test(mentions.choice.wayOn) && mentions.choice.why, `no fix, and the way on; got ${show(mentions.choice)}`);
  const { parseId } = X();
  const { subjectParts } = INDEX();
  for (const t of RG.ODD_TYPES) {
    const v = d.violations.find((x) => decodeURIComponent(x.subject.key) === t);
    assert(v && v.details.count === 1 && show(v.details.examples) === show([{ from: m.k.fido, to: m.k.rex }]), `${t}: one link, fido to rex; got ${show(v && v.details)}`);
    const back = parseId(v.id);
    assert(back.rule === R2 && back.subject.kind === 'type' && show(subjectParts(back.subject)) === show([t]), `${t} reads back from its id ${v.id}; got ${show(back)}`);
  }
  assert(d.judged === 6 && d.found === 5, `six types judged (CITES, MENTIONS and the four), five found; got ${show([d.judged, d.found])}`);
});

test('QR2 [AC1, AC8]: rule 2: reserved types are counted, not found; the guard still refuses one; a node and a concept give the graph\'s finding', () => {
  const m = mainRun();
  const d = ok(m.r, 'r2');
  const reserved = typesIn(m.before).filter((t) => !ADDED.includes(t));
  assert(reserved.length >= 5 && show(d.notJudged) === show([{ rule: R2, why: 'reserved-type', count: reserved.length }]), `each reserved type in use, ${show(reserved)}, counted once; got ${show(d.notJudged)}`);
  assert(!d.violations.some((v) => reserved.includes(decodeURIComponent(v.subject.key))), 'and named in no finding');
  const x = directRun();
  assert(show(x.guardReserved) === show([{ code: 'reserved-type', unjudged: false }]), `the guard refuses a reserved type, as before; got ${show(x.guardReserved)}`);
  assert(show(x.guardUndeclared) === show([{ code: 'undeclared-type', unjudged: false }]) && x.guardDeclared === 0, `and an undeclared one, and lets a declared one by; got ${show([x.guardUndeclared, x.guardDeclared])}`);
  assert(show(x.types) === show(typesIn(m.before)), `the scan lists each type in use, once, in order; got ${show(x.types)}`);
  assert(show(x.typesFirst) === show(x.types.slice(0, 3)) && show(x.typesPast) === show(x.types.slice(3, 6)), `and pages them; got ${show([x.typesFirst, x.typesPast])}`);
  const graphId = d.violations.find((v) => v.subject.key === 'MENTIONS').id;
  const rover = ok(m.r, 'r2-rover');
  const rm = rover.violations.find((v) => v.subject.key === 'MENTIONS');
  assert(rover.scope.kind === 'node' && rm && rm.id === graphId && rm.details.count === 3, `rover's links: the same finding, with the graph's count; got ${show(rover.violations)}`);
  assert(!rover.violations.some((v) => RG.ODD_TYPES.includes(decodeURIComponent(v.subject.key))), 'and none of fido\'s and rex\'s other types');
  const dog = ok(m.r, 'r2-dog');
  const all = new Set(d.violations.map((v) => v.id));
  assert(dog.scope.kind === 'concept' && dog.violations.some((v) => v.id === graphId) && dog.violations.every((v) => all.has(v.id)), `dog's nodes' links: the graph's findings; got ${show(dog.violations.map((v) => v.subject.key))}`);
});

test('QR3 [AC2, Decision 6]: rule 3: a mark that went bad is found, each by what broke; a good mark isn\'t', () => {
  const m = mainRun();
  const d = ok(m.r, 'r3');
  const by = (node) => d.violations.filter((v) => v.subject.key === node).map((v) => v.code).sort(byKey);
  const P = m.k.dogProp;
  assert(show(by(P.age)) === show(['mark-without-field']), `age's node hangs on no section; got ${show(by(P.age))}`);
  assert(show(by(P.weight)) === show(['not-plain']), `weight's field now holds an object; got ${show(by(P.weight))}`);
  assert(show(by(P.retired)) === show(['unknown-field']), `retired has left the schema; got ${show(by(P.retired))}`);
  assert(show(by(P.breed)) === '[]', 'breed\'s mark is good');
  assert(d.judged === 7 && d.found === 7 && show(d.notJudged) === '[]', `seven marks judged, seven findings; got ${show([d.judged, d.found, d.notJudged])}`);
  for (const v of d.violations) {
    assert(FIRST_FORM(R3).test(v.id) && v.subject.kind === 'node' && v.node && v.node.tapestryKey === v.subject.key, `a finding about the marked node, with its node; got ${show(v).slice(0, 300)}`);
    assert(v.fix === null && v.choice && /unmark-field/.test(v.choice.wayOn) && /map-fields/.test(v.choice.wayOn), `no fix, and the way on; got ${show(v.choice)}`);
  }
  const weight = d.violations.find((v) => v.subject.key === P.weight);
  assert(weight.key === 'dog_weight' && weight.concepts.length === 1 && weight.concepts[0].tapestryKey === m.k.dog, `it names the property and its concept; got ${show([weight.key, weight.concepts])}`);
  const dog = ok(m.r, 'r3-dog');
  assert(show(dog.violations.map((v) => v.code).sort(byKey)) === show(['not-plain', 'property-taken', 'unknown-field']) && dog.judged === 4, `dog's tree holds four marks, age's node aside; got ${show([dog.judged, dog.violations.map((v) => v.code)])}`);
  const rover = ok(m.r, 'r3-rover');
  assert(rover.judged === 0 && rover.found === 0, `an element is no mark; got ${show([rover.judged, rover.found])}`);
});

test('QR4 [AC2]: rule 3: one node on two concepts\' sections gives two findings with two ids; two nodes with one property name, two', () => {
  const m = mainRun();
  const d = ok(m.r, 'r3');
  const color = m.k.weirdProp.color;
  const two = d.violations.filter((v) => v.subject.key === color);
  assert(two.length === 2 && two.every((v) => v.code === 'unusable-name' && v.key === 'weird-thing_color') && two[0].id !== two[1].id, `weird's color, on weird's and otherWeird's sections: two findings, two ids; got ${show(two.map((v) => [v.code, v.key, v.id]))}`);
  assert(show(two.map((v) => v.concepts[0].tapestryKey).sort(byKey)) === show([m.k.weird, m.k.otherWeird].sort(byKey)), `told apart by their concepts; got ${show(two.map((v) => v.concepts))}`);
  const node = ok(m.r, 'r3-color');
  assert(node.scope.kind === 'node' && show(node.violations.map((v) => v.id).sort(byKey)) === show(two.map((v) => v.id).sort(byKey)), `a check of the node gives the same two; got ${show(node.violations.map((v) => v.id))}`);
  const taken = d.violations.filter((v) => v.code === 'property-taken');
  assert(show(taken.map((v) => v.subject.key).sort(byKey)) === show([m.k.dogProp.name, m.k.otherDogProp.name].sort(byKey)) && taken.every((v) => v.key === 'dog_name'), `dog's and otherDog's name both yield dog_name; got ${show(taken.map((v) => [v.subject.key, v.key]))}`);
});

test('QR5 [AC3, Decision 7]: rule 4: own concepts that share a slug or a key are each found; another author\'s isn\'t', () => {
  const m = mainRun();
  const d = ok(m.r, 'r4');
  const k = m.k;
  const got = d.violations.map((v) => `${m.g.names[v.subject.key]}:${v.code}`).sort(byKey);
  assert(show(got) === show(['lamp:slug-in-use', 'lampTwo:key-in-use', 'lampTwo:slug-in-use', 'torch:key-in-use']), `lamp and lamp two share lamp, lamp two and torch share lantern; got ${show(got)}`);
  const own = m.before.nodes.filter((n) => (n.labels.includes('ConceptHeader') || n.labels.includes('ListHeader')) && n.props.pubkey === RG.TA);
  assert(d.judged === own.length && d.found === 4 && show(d.notJudged) === '[]', `each own concept judged, ${own.length}; got ${show([d.judged, d.found])}`);
  const holders = (name, code) => d.violations.find((v) => v.subject.key === k[name] && v.code === code).concepts.map((c) => c.tapestryKey);
  assert(show(holders('lamp', 'slug-in-use')) === show([k.lampTwo]) && show(holders('torch', 'key-in-use')) === show([k.lampTwo]), `each names the other holder; got ${show([holders('lamp', 'slug-in-use'), holders('torch', 'key-in-use')])}`);
  assert(!d.violations.some((v) => v.subject.key === k.otherLamp) && !d.violations.some((v) => v.concepts.some((c) => c.tapestryKey === k.otherLamp)), 'another author\'s lamp is no one\'s clash');
  for (const v of d.violations) {
    assert(FIRST_FORM(R4).test(v.id) && v.node && v.node.tapestryKey === v.subject.key && v.fix === null && v.choice && v.choice.why && v.choice.wayOn, `about the header, with no fix and a way on; got ${show(v).slice(0, 300)}`);
  }
  assert(/update-concept/.test(d.violations.find((v) => v.code === 'slug-in-use').choice.wayOn), 'a slug\'s way on is graph update-concept');
  const two = ok(m.r, 'r4-lampTwo');
  assert(two.judged === 1 && show(two.violations.map((v) => v.code).sort(byKey)) === show(['key-in-use', 'slug-in-use']), `a check of lamp two: its two; got ${show(two.violations.map((v) => v.code))}`);
  const rover = ok(m.r, 'r4-rover');
  assert(rover.judged === 0, `an element is no concept; got ${rover.judged}`);
});

/** The class-thread links the graph holds between two nodes of `kinds` that each have an address, once each. */
function linksIn(s) {
  const node = (eid) => s.nodes.find((n) => n.eid === eid);
  const fits = (n) => n.labels.includes('TapestryNode') && (n.labels.includes('Set') || n.labels.includes('Superset')) && typeof n.props.uuid === 'string' && n.props.uuid;
  return [...new Set(s.rels.filter((r) => r.type === 'IS_A_SUPERSET_OF' && fits(node(r.from)) && fits(node(r.to))).map((r) => `${node(r.from).props.tapestryKey}+${node(r.to).props.tapestryKey}`))];
}

test('QR6 [AC4, Decision 8]: rule 5: each link on a loop once, and a link off every loop never', () => {
  const m = mainRun();
  const d = ok(m.r, 'r5');
  const n = m.g.names;
  const got = d.violations.map((v) => `${n[v.details.from]}>${n[v.details.to]}`).sort(byKey);
  assert(show(got) === show(['Ping>Pong', 'Pong>Ping', 'Selfie>Selfie', 'Tri A>Tri B', 'Tri B>Tri C', 'Tri C>Tri A']), `the self loop, the loop of two (its link held twice found once) and the loop of three; got ${show(got)}`);
  assert(d.judged === linksIn(m.before).length && d.found === 6 && show(d.notJudged) === '[]', `every link between two sets or supersets that have an address, ${linksIn(m.before).length}; got ${show([d.judged, d.found])}`);
  for (const v of d.violations) {
    assert(v.code === 'cycle' && v.subject.kind === 'link' && SECOND_FORM(R5, 'link').test(v.id) && v.node === null, `about the link, with an id of the second form; got ${show(v).slice(0, 300)}`);
    assert(v.subject.key === `${v.details.from}+IS_A_SUPERSET_OF+${v.details.to}` && v.details.type === 'IS_A_SUPERSET_OF', `its subject is parent, type and set; got ${show([v.subject, v.details])}`);
    assert(v.fix === null && v.choice && /unlink-set/.test(v.choice.wayOn), `no fix, and the way on; got ${show(v.choice)}`);
  }
  const tri = d.violations.find((v) => n[v.details.from] === 'Tri A');
  assert(/Tri B/.test(tri.message) && /Tri C/.test(tri.message), `the message names the chain; got ${show(tri.message)}`);
  const ping = ok(m.r, 'r5-ping');
  assert(ping.judged === 3 && show(ping.violations.map((v) => `${n[v.details.from]}>${n[v.details.to]}`).sort(byKey)) === show(['Ping>Pong', 'Pong>Ping']), `Ping's links: into it from widget's superset and Pong, out of it to Pong; got ${show([ping.judged, ping.violations.length])}`);
  const widget = ok(m.r, 'r5-widget');
  assert(widget.scope.kind === 'concept' && widget.judged === 3 && widget.found === 2, `widget's links under its superset; got ${show([widget.judged, widget.found])}`);
  const ids = new Set(d.violations.map((v) => v.id));
  assert([...ping.violations, ...widget.violations].every((v) => ids.has(v.id)), 'with the graph\'s ids');
});

test('QR7 [AC4]: rule 5: a link with an end that has no address is neither listed nor counted', () => {
  const m = mainRun();
  const d = ok(m.r, 'r5');
  assert(!d.violations.some((v) => v.subject.key.includes(m.k.Card)), 'no finding names Card\'s links, though Ping and Card make a loop');
  assert(!linksIn(m.before).some((l) => l.includes(m.k.Card)), 'and the judged count leaves them out (QR6)');
  const card = ok(m.r, 'r5-card');
  assert(card.judged === 0 && card.found === 0 && show(card.notJudged) === '[]', `a check of Card judges nothing and counts nothing; got ${show([card.judged, card.notJudged])}`);
});

test('QR8 [AC3, AC4, Decision 3 of ADR 0053]: rules 4 and 5: one scan with no page a call; pages of one equal one call', () => {
  const x = directRun();
  assert(show(x.shapes.map((r) => [r.name, r.scan, r.whole])) === show([[R2, true, false], [R3, true, false], [R4, true, true], [R5, true, true]]), `rules 2 to 5 have a scan, and 4 and 5 are whole; got ${show(x.shapes)}`);
  assert(show(x.oneScans) === show([1, 1, true]), `one walk: one scan of each, with no page; got ${show(x.oneScans)}`);
  assert(x.oneIds.length === 10, `the ten findings of rules 4 and 5; got ${x.oneIds.length}`);
  assert(show(x.pagedIds) === show(x.oneIds), `pages of one give one walk's findings, in order; got ${show(x.pagedIds.length)}`);
  assert(x.perCall.every(([a, b]) => a <= 1 && b <= 1), `each call scans each rule once at most; got ${show(x.perCall)}`);
  assert(show(x.lastCounts) === show(x.oneCounts), `and the last page has one walk's counts; got ${show([x.lastCounts, x.oneCounts])}`);
  const m = mainRun();
  const page = ok(m.r, 'page45');
  const next = ok(m.second, 'next45');
  assert(page.violations.length === 1 && page.cursor && page.stopped === 'page-full' && next.violations.length === 1 && next.violations[0].id === x.oneIds[1] && page.violations[0].id === x.oneIds[0], `through the catalog too; got ${show([page.violations.map((v) => v.id), next.violations.map((v) => v.id)])}`);
});

test('QR9 [AC5, Decision 9]: a whole scan that reads 20,001 items lists one, counted once as too-many-to-compare', () => {
  const x = directRun();
  for (const name of [R4, R5]) {
    const c = x[`ceiling${name}`];
    assert(c.items === 1, `${name}: one item past the ceiling; got ${c.items}`);
    assert(show(c.judged) === show([{ code: 'too-many-to-compare', unjudged: true }]), `${name}: that item is not judged; got ${show(c.judged)}`);
    assert(c.walked.found === 0 && c.walked.page === 0 && c.walked.judged === 0 && show(c.walked.notJudged) === show([{ rule: name, why: 'too-many-to-compare', count: 1 }]), `${name}: a check counts it once and finds nothing; got ${show(c.walked)}`);
  }
  assert(x[`ceiling${R5}`].limited, 'rule 5\'s read asks for 20,001 at most');
  assert(INDEX().WHOLE_LIMIT === 20000, `the ceiling is 20,000; got ${INDEX().WHOLE_LIMIT}`);
});

test('QR10 [AC2, Decision 6, Decision 8]: reads grow with the depth and the marked concepts, not with links or marks', () => {
  const x = directRun();
  const [small, large] = x.fanReads;
  assert(small.items === 100 && large.items === 1000 && small.found === 0 && large.found === 0, `100 and 1,000 links under one superset, none on a loop; got ${show(x.fanReads)}`);
  assert(large.reads <= small.reads && small.reads <= 4, `1,000 links take no more reads than 100: the ends, and a level at a time; got ${show(x.fanReads)}`);
  const [one, six] = x.markReads;
  assert(one.items === 1 && six.items === 6, `one mark, then six of dog's; got ${show(x.markReads)}`);
  assert(six.reads === one.reads && one.reads <= 3, `six marks of one concept take the reads one does; got ${show(x.markReads)}`);
});

test('QR13 [AC1, Decision 5, Decision 3 of ADR 0053]: rule 2: its findings a page of one at a time equal one call\'s', () => {
  const x = directRun();
  assert(x.r2OneIds.length === 5, `MENTIONS and the four odd names; got ${show(x.r2OneIds)}`);
  assert(show(x.r2PagedIds) === show(x.r2OneIds), `pages of one give one walk's findings, in order; got ${show(x.r2PagedIds)}`);
});

test('QR14 [AC3, Decision 7]: rule 4 judges 20,000 own concepts in one pass, by slug and by key', () => {
  const x = directRun();
  assert(show(x.wide4.codes) === show(['key-in-use:1', 'key-in-use:1', 'slug-in-use:1', 'slug-in-use:1']) && x.wide4.reads === 1, `two share a slug and two a key, each naming the other, from one read; got ${show(x.wide4)}`);
  // Two maps, by slug and by key: no comparison of every concept with every other (about 4 seconds at 20,000 on a laptop).
  assert(x.wide4.ms < 1500, `in one pass, well inside a second and a half; got ${x.wide4.ms} ms`);
});

test('QR15 [AC1, Amendment 1]: rule 2 lists types by subject text, so BACK`TICK beside BACK_TICK pages and walks', () => {
  const x = directRun();
  const f = x.flip;
  assert(!f.error, `rule 2 ran over the graph with both names; got ${f.error}`);
  const BT = 'BACK`TICK';
  for (const name of ['graph', 'node', 'concept']) {
    const sc = f.scopes[name];
    assert(show(sc.texts) === show([...sc.texts].sort(byKey)), `${name}: its types in the order of their subjects' text; got ${show(sc.whole)}`);
    assert(show(sc.paged) === show(sc.whole), `${name}: a page of one at a time, from the subject the walk gives, lists them all once; got ${show(sc.paged)}`);
  }
  for (const name of ['graph', 'node']) {
    const w = f.scopes[name].whole;
    assert(w.indexOf(BT) >= 0 && w.indexOf(BT) + 1 === w.indexOf('BACK_TICK'), `${name}: ${BT} just before BACK_TICK, a page boundary between them; got ${show(w)}`);
  }
  const found = f.oneIds.map((id) => decodeURIComponent(id.split(':')[1].replace(/^type=/, ''))).sort(byKey);
  assert(found.includes(BT) && found.includes('BACK_TICK') && f.oneIds.length === 6, `one walk finds both, beside MENTIONS and the other three; got ${show(found)}`);
  assert(show(f.pagedIds) === show(f.oneIds), `pages of one give one walk's findings, in order; got ${show(f.pagedIds)}`);
});

test('QR11 [AC7]: rules repair leaves a finding of each rule, with why and the way on, and writes nothing', () => {
  const m = mainRun();
  const ways = { 2: /remove-relationship/, 3: /unmark-field/, 4: /update-concept|key/, 5: /unlink-set/ };
  for (const n of [2, 3, 4, 5]) {
    const want = ok(m.r, `r${n}`).violations[0];
    const d = ok(m.second, `fix${n}`);
    assert(d.outcome === 'left' && d.fixed.length === 0 && d.left.length === 1 && d.left[0].id === want.id && ways[n].test(d.left[0].wayOn) && d.left[0].why && d.change === null, `rule ${n}: ${want.id} is left, with the way on; got ${show(d).slice(0, 500)}`);
  }
  assert(JSON.stringify(m.after.nodes) === JSON.stringify(m.before.nodes) && JSON.stringify(m.after.rels) === JSON.stringify(m.before.rels), 'nothing changed, and nothing was recorded');
});

test('QR12 [AC6, AC10]: a check of the graph runs seven rules and names the five it didn\'t; the declaration says details', () => {
  const m = mainRun();
  const d = ok(m.r, 'graph');
  assert(show(d.rules) === show([R5, R4, R3, 'property-has-one-parent', R2, 'set-has-a-parent', 'word-types-hold-concept-keys']), `seven rules, by name; got ${show(d.rules)}`);
  assert(show(d.notRun.map((x) => [x.number, x.why])) === show([[1, 'no-code'], [7, 'no-scan'], [8, 'no-scan'], [9, 'no-code'], [10, 'no-scan']]), `notRun names 1, 7, 8, 9 and 10; got ${show(d.notRun)}`);
  assert(d.complete === false && d.cursor === null, `it isn't complete; got ${show([d.complete, d.cursor])}`);
  assert(d.violations.every((v) => 'details' in v && (v.details === null || typeof v.details === 'object')), 'each finding has details, an object or null');
  for (const [rule, found] of [[R2, 5], [R3, 7], [R4, 4], [R5, 6]]) assert(ofRule(d, rule).length === found, `${rule}: ${found} findings beside the other rules; got ${ofRule(d, rule).length}`);
  const e = ok(m.r, 'list').operations.find((o) => o.group === 'rules' && o.name === 'check');
  const finding = e.result.schema.properties.violations.items;
  assert(finding.properties.details && finding.properties.details.nullable === true && (finding.required || []).includes('details'), `the schema says details; got ${show(finding.properties.details)}`);
  for (const word of ['details', R2, R3, R4, R5, 'reserved-type', 'too-many-to-compare', 'mark-without-field']) assert(e.description.includes(word), `the description says ${word}`);
  const catalog = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8');
  const row = catalog.split('\n').find((l) => /^\|\s*`?rules check`?/.test(l) || /\|\s*`check`\s*\|/.test(l)) || '';
  for (const word of ['details', R2, R3, R4, R5]) assert(row.includes(word), `the catalog's row for rules check says ${word}; got ${show(row.slice(0, 300))}`);
});

test('QR16 [AC4, Decision 8; review finding 1]: rule 5 over one node: a set under itself once; a node on a loop of three', () => {
  const m = mainRun();
  const n = m.g.names;
  const graphIds = new Set(ok(m.r, 'r5').violations.map((v) => v.id));
  const selfie = ok(m.r, 'r5-selfie');
  assert(selfie.scope.kind === 'node' && selfie.found === 1 && selfie.violations.length === 1 && `${n[selfie.violations[0].details.from]}>${n[selfie.violations[0].details.to]}` === 'Selfie>Selfie' && graphIds.has(selfie.violations[0].id), `Selfie's link to itself, once, with the graph's id; got ${show(selfie).slice(0, 400)}`);
  assert(selfie.judged === 2, `Selfie's two links: from dog's superset, and to itself; got ${selfie.judged}`);
  const fix = ok(m.second, 'fix5-selfie');
  assert(fix.outcome === 'left' && fix.fixed.length === 0 && fix.left.length === 1 && fix.left[0].id === selfie.violations[0].id, `a repair by rule and scope leaves it once; got ${show(fix).slice(0, 500)}`);
  const tri = ok(m.r, 'r5-triA');
  const got = tri.violations.map((v) => `${n[v.details.from]}>${n[v.details.to]}`).sort(byKey);
  assert(tri.judged === 3 && show(got) === show(['Tri A>Tri B', 'Tri C>Tri A']) && tri.violations.every((v) => graphIds.has(v.id)), `Tri A's links: from pet's superset, from Tri C and to Tri B, the last two on the loop of three; got ${show([tri.judged, got])}`);
});

test('QR17 [AC5, Decision 9; review finding 2]: the ceiling holds over a concept and a node, and at 20,000 exactly', () => {
  const x = directRun();
  for (const name of ['concept', 'node']) {
    const c = x.ceilingScopes[name];
    assert(c.items === 1 && c.past === 1 && c.limited, `rule 5 over a ${name}: reads of 20,001 at most, and one item past the ceiling; got ${show(c)}`);
  }
  for (const name of [R4, R5]) assert(show(x.exact[name]) === show({ items: 20000, past: 0 }), `${name}: 20,000 items are all listed; got ${show(x.exact[name])}`);
  assert(x.past4.items === 1 && show(x.past4.judged) === show([{ code: 'too-many-to-compare', unjudged: true }]), `rule 4's item past the ceiling is counted, and gives no finding though the concepts it names clash; got ${show(x.past4)}`);
});

test('QR18 [AC1, Decision 5; review finding 6]: rule 2 lists a type that reaches its scope by an incoming link alone', () => {
  const x = directRun();
  assert(x.incoming.node.includes('POINTS_AT') && x.incoming.concept.includes('POINTS_AT'), `POINTS_AT, from a node outside dog to rover, is on rover's links and on dog's nodes' links; got ${show(x.incoming)}`);
  assert(show(x.noLinks) === '[]', `a type no link uses gives nothing; got ${show(x.noLinks)}`);
});

test('QR19 [AC2, Decision 6; review findings 5 and 6]: rule 3: a mark that isn\'t a property; a mark on a keyless concept', () => {
  const x = directRun();
  assert(x.notProperty.listed && show(x.notProperty.codes) === show(['mark-without-field']), `a marked node that isn't a property is listed, and hangs on no section; got ${show(x.notProperty)}`);
  assert(show(x.keyless.check) === show(x.keyless.guard) && show(x.keyless.guard) === show(['unknown-field']), `breed, marked on dog whose header names no key: the check's verdict is the guard's; got ${show(x.keyless)}`);
});

test('QR20 [AC3, AC6, Decision 7; review findings 3 and 6]: rule 4 names the other holders by key; details that aren\'t an object are null', () => {
  const x = directRun();
  const [c, a, b] = x.byKey4.keys;
  assert(show(x.byKey4.concepts) === show([b, c]), `read c, a, b, the finding on a names b, then c; got ${show(x.byKey4.concepts)}`);
  assert(x.byKey4.message && x.byKey4.message.indexOf('three b') >= 0 && x.byKey4.message.indexOf('three b') < x.byKey4.message.indexOf('three c'), `and its message too; got ${show(x.byKey4.message)}`);
  const m = mainRun();
  const { answerOf } = X();
  const rule = INDEX().findRule(R4);
  const f = (details) => ({ item: { concept: m.k.lamp }, code: 'slug-in-use', message: 'a test finding', details });
  for (const [d, want] of [[[1, 2], null], ['text', null], [3, null], [null, null], [{ count: 1 }, { count: 1 }]]) {
    assert(show(answerOf(rule, f(d)).details) === show(want), `details ${show(d)} answers ${show(want)}; got ${show(answerOf(rule, f(d)).details)}`);
  }
});

module.exports = { run };
if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
