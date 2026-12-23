'use strict';
/**
 * The Explorer's Recent page: its pure rules. Stack-free: it requires modules under src/lib and nothing else.
 *
 *   RG   src/lib/explorerRecent.js groups change entries: who, how close, what stands alone, and the edges of a page
 *   RE   what an activity did, and its words
 *   RP   src/lib/explorerRecentPicture.js: nothing overlaps, no line crosses a card, and one picture for one activity
 *   RA   the page's address
 */

const R = require('../src/lib/explorerRecent');
const P = require('../src/lib/explorerRecentPicture');
const A = require('../src/lib/explorerAddress');

const NL = '\n';
const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const show = (v) => JSON.stringify(v);
function same(got, want, what) { if (show(got) !== show(want)) throw new Error(`${what}: want ${show(want)}, got ${show(got)}`); }

const T0 = Date.parse('2026-12-01T12:00:00.000Z');
const MIN = 60000;
const ANN = { role: 'admin', pubkey: 'a'.repeat(64) };
const BOB = { role: 'admin', pubkey: 'b'.repeat(64) };
const LOCAL = { role: 'local', pubkey: null };
let next = 0;
/** An entry `minutes` after noon. */
const entry = (minutes, by, changes = [{ change: 'node-renamed', node: 'local#1', was: 'a', now: 'b' }], more = {}) => ({
  id: `change#${++next}`, at: new Date(T0 + minutes * MIN).toISOString(), by, operation: 'graph update-node', changes, ...more,
});
const newestFirst = (list) => [...list].sort((a, b) => (a.at === b.at ? (a.id < b.id ? 1 : -1) : a.at < b.at ? 1 : -1));
const ids = (activities) => activities.map((a) => a.entries.map((e) => e.id));
/** The history read over a list: pages, and its filters. */
function history(entries, { size = Infinity } = {}) {
  const all = newestFirst(entries);
  const read = async (q) => {
    read.count += 1;
    const kept = all.filter((e) => (!q.entry || e.id === q.entry)
      && (!q.by || (q.by === 'local' ? e.by.role === 'local' : e.by.pubkey === q.by))
      && (!q.since || e.at >= q.since) && (!q.before || e.at < q.before));
    const from = Number(q.cursor || 0);
    const to = from + Math.min(q.limit, size);
    return { entries: kept.slice(from, to), cursor: to < kept.length ? String(to) : null };
  };
  read.count = 0;
  return read;
}

test('RG1: changes of one actor less than ten minutes apart stand together, each measured from its neighbour; ten minutes exactly parts them', () => {
  const [a, b, c, d] = [entry(0, ANN), entry(9, ANN), entry(18, ANN), entry(28, ANN)];
  same(ids(R.groupEntries([d, c, b, a])), [[d.id], [c.id, b.id, a.id]], 'groups');
});

test('RG2: another actor in between splits nothing, and the same key in another role is another actor', () => {
  const [a, b, c] = [entry(0, ANN), entry(2, BOB), entry(4, ANN)];
  same(ids(R.groupEntries([c, b, a])), [[c.id, a.id], [b.id]], 'two admins');
  const o = entry(1, { role: 'owner', pubkey: ANN.pubkey });
  same(R.groupEntries([o, a]).length, 2, 'owner and admin with one key');
});

test('RG3: each weft load, warp seed and imported file stands alone, and the entries of one batch stand together and apart from the rest', () => {
  const load = (m) => entry(m, LOCAL, [{ change: 'weft-loaded', was: null, now: 'dogs 1', count: 11 }], { operation: 'lifecycle install-setup' });
  same(R.groupEntries([load(3), load(2), entry(1, LOCAL)]).map((a) => a.kind), ['install', 'install', 'edit'], 'loads');
  const file = (m) => entry(m, ANN, [{ change: 'nodes-added', count: 2, nodes: ['local#1', 'local#2'] }], { operation: 'import file' });
  same(R.groupEntries([file(2), file(1)]).length, 2, 'files');
  const step = (m, id) => entry(m, ANN, undefined, { batch: { id } });
  const [x, y, z, plain] = [step(3, 'one'), step(2, 'one'), step(1, 'two'), entry(0, ANN)];
  same(ids(R.groupEntries([x, y, z, plain])), [[x.id, y.id], [z.id], [plain.id]], 'batches');
});

test('RG4: an export between two edits neither splits them nor joins them', () => {
  const [a, sent, b] = [entry(0, ANN), entry(1, ANN, [{ change: 'letter-sent', node: 'local#1' }], { operation: 'export nostr' }), entry(2, ANN)];
  const got = R.groupEntries([b, sent, a]);
  same([ids(got), got.map((g) => g.kind)], [[[b.id, a.id], [sent.id]], ['edit', 'record']], 'groups');
});

test('RG5: a run that reaches the end of a page is read to its end before it is shown', async () => {
  const run = Array.from({ length: 7 }, (_, i) => entry(100 + i, ANN));
  const old = entry(0, BOB);
  const read = history([...run, old], { size: 3 });
  const one = await R.readActivities(read, null, 1);
  same(one.activities.map((a) => a.entries.length), [7], 'the first activity, whole');
  const two = await R.readActivities(read, one, 1);
  same([two.activities.map((a) => a.entries.length), two.end], [[7, 1], true], 'the next');
});

test('RG6: a run with no end in reach is shown as far as it was read, and says so', async () => {
  const read = history(Array.from({ length: R.READ_CAP + 5 }, (_, i) => entry(i, ANN)), { size: 1 });
  const got = await R.readActivities(read, null, 1);
  same([got.activities.length, got.activities[0].open, read.count], [1, true, R.READ_CAP], 'activity, open, pages');
});

test('RG7: findActivity gives the same activity from any change in it, whatever stands between, and null for no such change', async () => {
  const mine = Array.from({ length: 25 }, (_, i) => entry(i * 9, ANN));
  const others = Array.from({ length: 25 }, (_, i) => entry(i * 9 + 1, BOB));
  const read = history([...mine, ...others, entry(-10, ANN), entry(24 * 9 + 10, ANN)], { size: 4 });
  for (const at of [0, 12, 24]) {
    const got = await R.findActivity(read, mine[at].id);
    same([got.entries.map((e) => e.id), got.open], [newestFirst(mine).map((e) => e.id), false], `from change ${at}`);
  }
  same(await R.findActivity(read, 'change#99999'), null, 'an unknown id');
  read.count = 0;
  same([await R.findActivity(read, '<b>x'), read.count], [null, 0], 'no id at all, and nothing read');
});

const activity = (...lists) => R.groupEntries(newestFirst(lists.map((changes, i) => entry(i, ANN, changes))))[0];
const concept = (key, name) => ({ change: 'concept-created', concept: key, nodes: [key, `${key}1`], name });
const element = (key, name, of) => ({ change: 'element-created', node: key, concept: of, name });
const linked = (from, to, was = 'added') => ({ change: `relationship-${was}`, type: 'IS_BREWED_IN', from, to });
const words = (a) => { const e = R.effectsOf(a); return R.titleOf(R.titleParts(a, e, null), e, () => null); };

test('RE1: a title names new concepts first, else new elements, else what changed, and caps a long list', () => {
  same(words(activity([concept('local#10', 'tea')], [element('local#20', 'Sencha', 'local#10')])), 'New in your graph: tea', 'concept');
  same(words(activity([element('local#20', 'Sencha', 'local#10')], [element('local#21', 'Gyokuro', 'local#10')])), 'New in your graph: Sencha and Gyokuro', 'elements');
  same(words(activity([{ change: 'node-renamed', node: 'local#5', was: 'Fido', now: 'Rex' }])), 'Changed: Rex', 'changed');
  same(words(activity(...['tea', 'teapot', 'clay', 'cup', 'kettle', 'tray'].map((n, i) => [concept(`local#${i + 1}0`, n)]))), 'New in your graph: tea, teapot and 4 more', 'long');
});

test('RE2: what was made and undone in one activity is left out', () => {
  const e = R.effectsOf(activity([linked('local#1', 'local#2')], [linked('local#1', 'local#2', 'removed')]));
  same([e.links, e.changed.size], [[], 0], 'a link');
  const a = activity([element('local#20', 'Sencha', 'local#10')], [{ change: 'node-deleted', node: 'local#20', was: {} }]);
  same([R.effectsOf(a).made.size, R.effectsOf(a).deleted.size, words(a)], [0, 0, 'No lasting change'], 'a node');
});

test('RE3: two edits of one field are one, from the first value to the last', () => {
  const edit = (was, now) => ({ change: 'field-changed', node: 'local#5', concept: 'local#1', field: 'description', was, now });
  same(R.effectsOf(activity([edit('a', 'b')], [edit('b', 'c')])).changed.get('local#5').edits, [{ field: 'description', was: 'a', now: 'c' }], 'edits');
});

test('RE4: a weft is titled by its name, and an export says it is one', () => {
  const install = R.groupEntries([entry(0, LOCAL, [{ change: 'weft-loaded', was: null, now: 'dogs 1', count: 11 }])])[0];
  same(words(install), 'Installed: Dogs', 'weft');
  const sent = R.groupEntries([entry(0, ANN, [{ change: 'letter-sent', node: 'local#1' }], { operation: 'export nostr' })])[0];
  const parts = R.titleParts(sent, R.effectsOf(sent), null);
  same([parts.form, R.drawable(parts)], ['sent', false], 'export');
});

test('RE5: whose it is comes from the role, the key and a published name, and never says "agent"', () => {
  same(R.whoOf(ANN, { me: ANN.pubkey }), 'By you', 'me');
  same(R.whoOf(LOCAL, { me: ANN.pubkey }), 'From this machine', 'local');
  same(R.whoOf(BOB, { me: ANN.pubkey, nameOf: () => 'Bob' }), 'By Bob', 'a name');
  same(R.whoOf(BOB, { me: ANN.pubkey, owner: ANN.pubkey }), 'By an admin (bbbbbbbb…)', 'seen by the owner');
  same(R.whoOf(BOB, { me: ANN.pubkey }), 'By another admin (bbbbbbbb…)', 'seen by an admin');
});

test('RE6: the time reads in the reader\'s own clock, with one "pm" for both ends', () => {
  const at = (h, m, day = 1) => new Date(2026, 11, day, h, m).toISOString();
  const now = new Date(2026, 11, 1, 20, 0);
  same(R.whenOf({ from: at(14, 6), to: at(14, 14) }, now), 'Today, 2:06 to 2:14 pm', 'a span');
  same(R.whenOf({ from: at(11, 55), to: at(12, 3) }, now), 'Today, 11:55 am to 12:03 pm', 'over noon');
  same(R.whenOf({ from: at(9, 0), to: at(9, 0) }, new Date(2026, 11, 2, 1)), 'Yesterday, 9:00 am', 'one instant');
});

test('RE7: chains follow the lines\' direction, the longest first, no line twice, no node twice in one', () => {
  const l = (from, to) => ({ from, type: 'T', to });
  const got = R.chainsOf([l('g', 'k'), l('s', 'k'), l('k', 'c'), l('c', 's')]).map((c) => [c[0].from, ...c.map((x) => x.to)].join('>'));
  same(got, ['g>k>c>s', 's>k'], 'chains');
});

test('RE8: a relationship type reads from its start to its end: the app\'s own by the fixed words, a declared one by its stored name, a noun or no name by the type itself', () => {
  const names = new Map([['IS_BREWED_IN', 'is brewed in'], ['SUBSUMES', 'subsumption'], ['PROPAGATES_TO', 'propagation'], ['GROWS_IN', 'grows wild in'], ['IS_A_SUPERSET_OF', 'propagation']]);
  const said = ['IS_BREWED_IN', 'SUBSUMES', 'PROPAGATES_TO', 'GROWS_IN', 'IS_A_SUPERSET_OF', 'COMES_FROM', 'constructor'].map((t) => R.typeWords(t, names));
  same(said, ['is brewed in', 'includes everything in', 'propagates to', 'grows wild in', 'contains the set', 'comes from', 'constructor'], 'words');
  same(R.typeWords('COMES_FROM'), 'comes from', 'with no names at all');
  const name = (k) => ({ a: 'Sencha', b: 'Kyusu', t: 'tea' })[k];
  same(R.sayLine({ from: 'a', type: 'IS_BREWED_IN', to: 'b', status: 'added' }, name, names), 'Sencha is brewed in Kyusu', 'a sentence');
  same(R.sayLine({ from: 't', type: 'SUBSUMES', to: 'a', status: 'added' }, name, names), 'tea includes everything in Sencha', 'the wider one first');
  same(R.sayLine({ from: 't', to: 'a', member: true, status: 'removed' }, name, names), 'Sencha is no longer an element of tea', 'an element taken out');
  same(R.lineLabel({ from: 'a', type: 'IS_BREWED_IN', to: 'b', status: 'removed' }, names), 'Removed: is brewed in', 'a removed line says so');
});

test('RE9: the kinds of connection are counted, the most first, and past four the rest are summed', () => {
  const l = (type, n, status = 'added') => Array.from({ length: n }, (_, i) => ({ from: `a${i}`, type, to: 'b', status }));
  same(R.kindsOf([...l('IS_SERVED_WITH', 2), ...l('IS_BREWED_IN', 4), ...l('COMES_FROM', 1, 'removed')], 'added'), 'The new connections: “is brewed in” (4) and “is served with” (2).', 'two kinds');
  same(R.kindsOf(l('COMES_FROM', 1, 'removed'), 'removed'), 'The removed connection: “comes from”.', 'one');
  same(R.kindsOf([...l('A', 1), ...l('B', 1)], 'added'), 'The new connections: “a” and “b”.', 'one of each');
  same(R.kindsOf([], 'added'), null, 'none');
  same(R.kindsOf([...l('A', 6), ...l('B', 5), ...l('C', 4), ...l('D', 3), ...l('E', 2)], 'added'), 'The new connections: “a” (6), “b” (5), “c” (4) and 2 more kinds.', 'five kinds');
});

test('RE10: a set put under another, and allowed values, are connections; a node\'s mark on itself is none', () => {
  const of = (c) => R.effectsOf(activity([c]));
  same(of({ change: 'set-linked', type: 'IS_A_SUPERSET_OF', from: 'local#1', to: 'local#2' }).links, [{ from: 'local#1', type: 'IS_A_SUPERSET_OF', to: 'local#2', status: 'added' }], 'set-linked');
  same(of({ change: 'enumeration-removed', type: 'ENUMERATES', from: 'local#1', to: 'local#2' }).links.map((l) => l.status), ['removed'], 'enumeration-removed');
  const own = of({ change: 'relationship-added', type: 'REFERENCES', from: 'local#1', to: 'local#1' });
  same([own.links, [...own.changed.keys()]], [[], ['local#1']], 'its own');
});

test('RE11: a superset stands for its concept, a set is never called an element, and one under a set is joined by a line', () => {
  const a = activity([{ change: 'set-created', node: 'local#20', from: 'local#2', name: 'Green teas' }], [{ change: 'set-created', node: 'local#21', from: 'local#20', name: 'Shaded' }], [{ change: 'enumeration-added', type: 'ENUMERATES', from: 'local#31', to: 'local#40', concept: 'local#30' }], [{ change: 'property-added', concept: 'local#1', node: 'local#40', path: ['origin'] }]);
  same(R.setEndsOf(a).sort(), ['local#2', 'local#20'], 'ends');
  const e = R.effectsOf(a, new Map([['local#2', 'local#1']]));
  same(e.links.map((l) => [l.from, l.to]), [['local#30', 'local#40']], 'the source concept');
  const { nodes, links } = P.partsOf(e, { nameOf: (k) => k, isConcept: (k) => ['local#1', 'local#30'].includes(k), typeConcept: null, around: new Map(), held: null });
  same(links.map((l) => [l.from, l.to, l.member]).sort(), [['local#1', 'local#20', true], ['local#20', 'local#21', false], ['local#30', 'local#40', false]], 'lines');
  same(nodes.find((n) => n.key === 'local#40').look, 'new', 'its property');
  same(R.sayLine(links.find((l) => l.member), (k) => k), 'local#1 contains the set local#20', 'a sentence');
  same(R.summaryOf(a, e, null).heading, '2 new sets', 'heading');
});

test('RE12: a concept\'s properties are told by name, and none the server caught up by itself', () => {
  const p = (change, name, more) => ({ change: `property-${change}`, concept: 'local#1', node: `local#${name}`, field: name, path: [name], ...more });
  const of = (...lists) => R.effectsOf(activity(...lists));
  const e = of([p('added', 'name', { catchUp: true }), p('added', 'origin')], [p('added', 'colour'), p('removed', 'colour')], [p('removed', 'age')], [p('changed', 'size')]);
  same(R.sayProperties(e.changed.get('local#1').props), ['New property: origin', 'Changed property: size', 'Removed property: age'], 'lines');
  same(R.summaryOf(activity([]), e, null).sentence, 'Added: 1 property. Edited: 1 property. Removed: 1 property.', 'the sentence');
  same(of([p('added', 'name', { catchUp: true })]).changed.size, 0, 'only caught up');
  same(of([p('added', 'a')], [p('removed', 'a')]).changed.size, 0, 'added and taken out');
});

/** Every point along a path, its curves walked in small steps. */
function pointsOf(d) {
  const nums = (s) => s.trim().split(/[\s,]+/).map(Number);
  const out = [];
  let at = null;
  for (const [, op, rest] of d.matchAll(/([MLQC])([^MLQC]*)/g)) {
    const n = nums(rest);
    if (op === 'M') { at = n; out.push(at); continue; }
    const ctrl = [at];
    for (let i = 0; i < n.length; i += 2) ctrl.push([n[i], n[i + 1]]);
    for (let s = 1; s <= 50; s += 1) {
      let p = ctrl;
      while (p.length > 1) p = p.slice(1).map((q, i) => [p[i][0] + (q[0] - p[i][0]) * (s / 50), p[i][1] + (q[1] - p[i][1]) * (s / 50)]);
      out.push(p[0]);
    }
    at = ctrl[ctrl.length - 1];
  }
  return out;
}
/** `concepts` concepts of `each` elements, and `count` links among the elements, spread by fixed steps. */
function sample(concepts, each, count) {
  const nodes = [];
  const links = [];
  for (let c = 0; c < concepts; c += 1) {
    nodes.push({ key: `c${c}`, name: `c${c}`, concept: true, look: 'new', in: [] });
    for (let e = 0; e < each; e += 1) {
      nodes.push({ key: `c${c}e${e}`, name: 'x', concept: false, look: 'new', in: [`c${c}`] });
      links.push({ from: `c${c}`, to: `c${c}e${e}`, type: '', member: true, status: 'added' });
    }
  }
  for (let i = 0; i < 3; i += 1) nodes.push({ key: `o${i}`, name: 'x', concept: false, look: 'there', in: [] });
  const ends = nodes.filter((n) => !n.concept);
  for (let i = 0; i < count; i += 1) {
    const [from, to] = [ends[(i * 7) % ends.length].key, ends[(i * 11 + 3) % ends.length].key];
    if (from !== to) links.push({ from, to, type: `T${i}`, member: false, status: i % 5 ? 'added' : 'removed' });
  }
  return { nodes, links };
}

test('RP1: no two cards overlap, no line crosses a card it doesn\'t join, and all of it is inside the picture', () => {
  for (const [c, e, l, say, snug] of [[1, 2, 1], [3, 3, 8], [4, 5, 14], [2, 12, 10], [8, 2, 16]].flatMap((s) => [[...s, null], [...s, () => 'is brewed in']]).flatMap((s) => [[...s, false], [...s, true]])) {
    const pic = P.layout(sample(c, e, l), { cap: 100, say, snug });
    const what = `${c} concepts of ${e}, ${l} links${say ? ', with words' : ''}${snug ? ', snug' : ''}`;
    pic.nodes.forEach((a, i) => pic.nodes.slice(i + 1).forEach((b) => {
      if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) throw new Error(`${what}: ${a.key} and ${b.key} overlap`);
    }));
    for (const line of pic.lines) {
      for (const [x, y] of pointsOf(line.d)) {
        if (!(x >= 0 && y >= 0 && x <= pic.width && y <= pic.height)) throw new Error(`${what}: ${line.from} to ${line.to} leaves the picture at ${x},${y}`);
        const hit = pic.nodes.find((n) => x > n.x + 0.5 && x < n.x + n.w - 0.5 && y > n.y + 0.5 && y < n.y + n.h - 0.5);
        if (hit) throw new Error(`${what}: ${line.from} to ${line.to} crosses ${hit.key} at ${x},${y}`);
      }
    }
  }
});

test('RP2: a picture holds 30 nodes at most, new concepts before the rest, says how many are left out, and is the same each time', () => {
  const parts = sample(5, 9, 12);
  const pic = P.layout(parts);
  same([pic.nodes.length, pic.hidden, pic.nodes.filter((n) => n.concept).length], [30, parts.nodes.length - 30, 5], 'shown, hidden, concepts');
  same(P.layout(sample(5, 9, 12)), pic, 'the second time');
  if (!(P.layout(parts, { snug: true }).width < pic.width)) throw new Error('snug is no narrower');
  const many = sample(1, 40, 0);
  many.links.push(...[3, 17, 38].map((e) => ({ from: `c0e${e}`, to: 'o1', type: 'T', member: false, status: 'added' })));
  same(P.layout(many).lines.filter((l) => !l.member).length, 3, 'a node with many lines, and what it joins, are kept');
  same(P.layout({ nodes: [], links: [] }).nodes, [], 'nothing to draw');
});

test('RP3: no words cover a card, other words or a line of another kind; a picked node\'s lines all have theirs, or share one', () => {
  const apart = (a, b) => a.x >= b.x + b.w || b.x >= a.x + a.w || a.y >= b.y + b.h || b.y >= a.y + a.h;
  for (const [c, e, l, snug] of [[1, 2, 1], [3, 3, 8], [4, 5, 14], [2, 12, 10], [8, 2, 16], [1, 2, 1, true], [2, 3, 4, true], [3, 3, 5, true]]) {
    const pic = P.layout(sample(c, e, l), { cap: 100, snug, say: (x) => (x.status === 'removed' ? 'Removed: is brewed in' : `is made ${x.type}`) });
    const what = `${c} concepts of ${e}, ${l} links`;
    for (const picked of [null, ...pic.nodes.map((n) => n.key)]) {
      const { labels, unnamed } = P.labelsOf(pic, picked);
      labels.forEach((a, i) => {
        const over = [...pic.nodes, ...labels.slice(i + 1)].find((b) => !apart(a, b));
        if (over) throw new Error(`${what}, ${picked}: "${a.text}" covers ${over.key || over.text}`);
        if (picked) return;
        const cut = pic.lines.find((o) => o.text !== a.text && pointsOf(o.d).some(([x, y]) => x > a.x && x < a.x + a.w && y > a.y && y < a.y + a.h));
        if (cut) throw new Error(`${what}: "${a.text}" covers the line ${cut.from} to ${cut.to}`);
      });
      if (picked && unnamed) throw new Error(`${what}: ${unnamed} line(s) of ${picked} have no words`);
    }
  }
});

test('RP4: three lines of one kind into one node share their words, and two each have their own', () => {
  const fan = (n) => {
    const parts = sample(1, n, 0);
    parts.nodes.filter((x) => x.in.length).forEach((x) => parts.links.push({ from: x.key, to: 'o1', type: 'T', member: false, status: 'added' }));
    return P.labelsOf(P.layout(parts, { say: () => 'comes from' })).labels.length;
  };
  same([fan(2), fan(3), fan(6)], [2, 1, 1], 'labels');
});

test('RA1: a change\'s id goes into the address encoded, and the page reads back as its own kind', () => {
  same([A.RECENT_PATH, A.recentPath(), A.recentPath('change#9')], ['/explorer/recent', '/explorer/recent', '/explorer/recent?change=change%239'], 'paths');
  same(A.pageOf('/explorer/recent', '?change=change%239').kind, 'recent', 'kind');
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}the Explorer's Recent page: pure modules under src/lib${NL}`);
  for (const t of tests) {
    try {
      await t.fn();
      pass++;
      console.log(`  PASS  ${t.name}`);
    } catch (err) {
      fail++;
      failures.push({ name: t.name, message: err.message });
      console.log(`  FAIL  ${t.name}${NL}        ${err.message}`);
    }
  }
  console.log(`${NL}  ${pass} passed, ${fail} failed${NL}`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
