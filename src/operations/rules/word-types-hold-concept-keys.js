'use strict';
/**
 * word-types-hold-concept-keys: a node's wordTypes hold the key of each concept whose class thread reaches it, word and
 * graphContext aside (design D10: "edges are the authority on which concepts a node belongs to; the JSON's wordTypes
 * and coreMemberOf are computed from them"; story graph-operations-first-slice #47, ADR graph-operations-first-slice/0047
 * Decisions 1 to 4). Its entry in the rules document is docs/GRAPH_RULES.md, entry 12.
 *
 * It only reports: no write is refused for it. rules repair fixes its findings on the instance's own nodes (story
 * graph-operations-first-slice #54, ADR graph-operations-first-slice/0054 Decision 1). Its items are { node }, a tapestryKey. scan(read, scope) lists the items a check over a scope judges
 * (Decision 3); it never judges. violations(items, read) judges each node's JSON as the writes keep it: its json tag,
 * with the owner's sections kept beside it laid over, as the writes and the derive step read a node (Decision 2).
 *
 * It gives, for each node, one finding for each key the node lacks (Decision 4):
 *   { item, code: 'missing-concept-key', message, node, concepts: [the one concept], key, fix, choice }
 * where, for a node rules repair may change (the instance's own, not a person node or a placeholder, with no sections
 * kept beside it, not one of firmware's own, and with a word block or a name), fix is { kind: 'add-word-types', node,
 * key } and choice null; for any other, fix is null and choice says why and how to go on (ADR 0054 Decision 1).
 * and, for a node some concept other than word reaches whose JSON it can't read, one entry that isn't a finding:
 *   { item, unjudged: true, code: 'no-json' | 'unreadable-json', message }
 * which rules check counts in its answer's notJudged and doesn't name (Decision 5).
 *
 * Its reads go through `read` and nothing else, and it requires what it reads with only when violations() or scan() runs.
 */

const L = require('../../lib/primaryPropertyLink');
const NAME = 'word-types-hold-concept-keys';

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const text = (x) => (typeof x === 'string' && x.length > 0 ? x : null);
const byKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** The nodes, each a node a rule judges: labelled TapestryNode, not a change entry, not a tag. */
const JUDGEABLE = (v) => `${v}:TapestryNode AND NOT ${v}:GraphChange AND NOT ${v}:NostrEventTag`;

// ── scan (Decision 3; its page, ADR graph-operations-first-slice/0053 Decision 3) ──
async function scan(read, scope, page) {
  const K = require('../catalog/graph/_concepts');
  const { pagedKeys, pageClauses } = require('./index');
  const { INIT, PROP, TERM, SCHEMA, PRIMARY, PROPERTIES, TREE, CORE, GRAPH } = K.rel();
  const keysOf = (rows) => rows.map((r) => r.key).filter((k) => typeof k === 'string' && k);
  let keys = [];
  if (!isObject(scope) || scope.kind === 'graph') {
    // The whole graph is read a page at a time, in key order; a concept's or a node's items are few, and cut below.
    const { where, tail, params } = pageClauses('e.tapestryKey', page);
    keys = keysOf(await read(
      `MATCH (h)-[:${INIT}]->(:Superset)-[:${PROP}*0..]->()-[:${TERM}]->(e)
       WHERE (h:ConceptHeader OR h:ListHeader) AND ${JUDGEABLE('e')} AND ${where}
       RETURN DISTINCT e.tapestryKey AS key${tail}`,
      params,
    ));
  } else if (scope.kind === 'concept') {
    const params = { key: scope.key };
    keys = [
      // The header itself, an element of the concept of concept headers.
      ...keysOf(await read(`MATCH (h:TapestryNode {tapestryKey: $key}) WHERE ${JUDGEABLE('h')} RETURN h.tapestryKey AS key`, params)),
      // Its superset and the sets of its class thread.
      ...keysOf(await read(
        `MATCH (h:TapestryNode {tapestryKey: $key})-[:${INIT}]->(:Superset)-[:${PROP}*0..]->(s)
         WHERE ${JUDGEABLE('s')}
         RETURN DISTINCT s.tapestryKey AS key`,
        params,
      )),
      // The nodes its class thread reaches.
      ...keysOf(await read(
        `MATCH (h:TapestryNode {tapestryKey: $key})-[:${INIT}]->(:Superset)-[:${PROP}*0..]->()-[:${TERM}]->(e)
         WHERE ${JUDGEABLE('e')}
         RETURN DISTINCT e.tapestryKey AS key`,
        params,
      )),
      // Its other core nodes, each wired to the header.
      ...keysOf(await read(
        `MATCH ${L.coreUp([SCHEMA, PRIMARY, PROPERTIES, TREE, CORE, GRAPH], { c: 'n', h: 'h:TapestryNode {tapestryKey: $key}' })}
         WHERE ${L.isCore()} AND ${JUDGEABLE('n')}
         RETURN DISTINCT n.tapestryKey AS key`,
        params,
      )),
    ];
  } else if (scope.kind === 'node' && typeof scope.key === 'string' && scope.key) {
    keys = [scope.key];
  }
  return pagedKeys(keys, page).map((node) => ({ node }));
}

// ── the nodes' JSON (Decision 2) ──
const NODES = (columns) => `UNWIND $keys AS key
  MATCH (n:TapestryNode {tapestryKey: key})
  WHERE NOT n:GraphChange AND NOT n:NostrEventTag
  OPTIONAL MATCH (n)-[:HAS_TAG]->(t:NostrEventTag)
  WHERE t.type = 'json'
  RETURN key, ${columns}, n.tapestryOwnSections AS own, labels(n) AS labels, n.created_at AS createdAt, collect(DISTINCT t.value) AS json`;

/** A node's view (Decision 2) → { view } or { why: 'no-json' | 'unreadable-json', problem }. */
function viewOf(F, row) {
  const values = (Array.isArray(row.json) ? row.json : []).filter((v) => v !== null && v !== undefined);
  const hasOwn = row.own !== null && row.own !== undefined;
  if (!values.length && !hasOwn) return { why: 'no-json', problem: 'it has no json tag, and no sections kept beside it' };
  if (values.length > 1) return { why: 'unreadable-json', problem: `it has ${values.length} json tags that differ, and which one counts isn't guessed` };
  let base = {};
  if (values.length) {
    const got = F.readJson(values[0]);
    if (got.problem) return { why: 'unreadable-json', problem: got.problem };
    if (!isObject(got.json)) return { why: 'unreadable-json', problem: "its JSON isn't an object" };
    base = got.json;
  }
  if (!hasOwn) return { view: base };
  const own = F.ownSectionsOf(row.own);
  if (own.problem) return { why: 'unreadable-json', problem: own.problem };
  return { view: own.sections ? F.overlaySections(base, own.sections) : base };
}

/** The string entries of the view's word.wordTypes when it is a list, else none. */
function wordTypesOf(view) {
  const w = isObject(view) && isObject(view.word) ? view.word : null;
  return w && Array.isArray(w.wordTypes) ? w.wordTypes.filter((x) => typeof x === 'string') : [];
}

// ── what rules repair may do with a node (ADR graph-operations-first-slice/0054 Decision 1) ──
/** A node rules repair leaves → { why, wayOn }; null for one it may give its keys. */
function choiceFor(K, row, node, view, label) {
  const labels = Array.isArray(row.labels) ? row.labels : [];
  const firmware = K.firmwareNodeAddresses();
  if (!K.assistant()) {
    return { why: "This instance has no assistant key, so it can't tell its own nodes from another author's, or firmware's own", wayOn: 'Install the firmware, then repair again.' };
  }
  if (firmware.problems.length) {
    return { why: firmware.problems[0].replace(/\.$/, ''), wayOn: 'Repair again once the problem is mended.' };
  }
  // Firmware's own first: a firmware concept's header or element can carry the owner's sections kept beside it, as graph
  // add-to-concept leaves one, and is still firmware's, whose keys a reinstall gives (Decision 1's table order).
  if (K.isFirmwareNode(node.address)) {
    return { why: `${label} is one of firmware's own nodes: a firmware install writes it from its definition, and a reinstall writes it again`, wayOn: "A firmware reinstall gives firmware's own nodes their keys." };
  }
  if (K.isInstalledRecord(node.address)) {
    return { why: `${label} is the record of the firmware installed here: it changes only when firmware is installed`, wayOn: 'A firmware install writes the record.' };
  }
  const person = labels.includes('NostrUser');
  const placeholder = labels.includes('NostrEvent') && (row.createdAt === null || row.createdAt === undefined);
  const beside = row.own !== null && row.own !== undefined;
  if (!node.own || person || placeholder || beside) {
    return { why: `${label}'s JSON is its author's: their letter, or the import's, which no operation changes (design D4)`, wayOn: 'Its author gives it the key, in a new letter of their own.' };
  }
  if (!(isObject(view) && isObject(view.word)) && !text(node.name)) {
    return { why: `${label} has no word block, and no name to give one its slug`, wayOn: 'Give it a name with graph update-node, then repair again.' };
  }
  return null;
}

module.exports = {
  name: NAME,
  summary: "A node's wordTypes hold the key of each concept whose class thread reaches it (design D10), word and graphContext aside. It only reports; rules repair gives the instance's own nodes the keys they lack.",
  refuses: false,
  refusals: [],
  fixes: true,
  scan,

  async violations(items, read) {
    const list = Array.isArray(items) ? items.filter((i) => isObject(i) && typeof i.node === 'string' && i.node) : [];
    const keys = [...new Set(list.map((i) => i.node))].sort(byKey);
    if (!keys.length) return [];
    // Required here, not at load: the rules' loader opens nothing.
    const F = require('../catalog/graph/_fields');
    const K = require('../catalog/graph/_concepts');
    const R = require('../reads');
    const { uncounted } = require('../catalog/graph/_elements');

    // 1. The concepts whose class thread reaches each node.
    const reaching = new Map();
    for (const r of await F.conceptsOfNodes(read, keys)) {
      if (!reaching.has(r.key)) reaching.set(r.key, []);
      if (!reaching.get(r.key).includes(r.concept)) reaching.get(r.key).push(r.concept);
    }
    const conceptKeys = [...new Set([...reaching.values()].flat())];
    if (!conceptKeys.length) return [];
    // 2. Their headers: each one's key (oKeys.singular), name and address. A reserved key, or one that can't be read, is
    // expected of no node.
    const headers = new Map((await K.headersByKey(read, conceptKeys)).map((h) => [h.key, h]));
    const expectedOf = (key) => (reaching.get(key) || [])
      .map((c) => headers.get(c))
      .filter((h) => h && typeof h.oKey === 'string' && h.oKey && !uncounted(h))
      .sort((a, b) => byKey(a.key, b.key));
    const judged = keys.filter((k) => expectedOf(k).length);
    if (!judged.length) return [];
    // 3. Each node's JSON, all in one read.
    const rows = new Map((await read(NODES(R.nodeColumns('n')), { keys: judged })).filter((r) => typeof r.key === 'string').map((r) => [r.key, r]));
    const own = R.ownKeys();
    const ta = K.assistant();
    const conceptOf = (h) => ({ tapestryKey: h.key, name: text(h.name), address: text(h.uuid), own: !!ta && text(h.author) === ta, firmware: K.isFirmware(h.uuid) });
    const conceptName = (h) => (text(h.name) ? `"${h.name}"` : h.key);

    // 4. Judged.
    const out = [];
    for (const key of judged) {
      const row = rows.get(key);
      if (!row) continue;
      const item = list.find((i) => i.node === key);
      const node = R.nodeOf(row, own);
      const label = node.name ? `"${node.name}" (${key})` : key;
      const v = viewOf(F, row);
      if (v.why) {
        out.push({ item, unjudged: true, code: v.why, message: `${label} can't be judged: ${v.problem}` });
        continue;
      }
      const wt = wordTypesOf(v.view);
      const choice = choiceFor(K, row, node, v.view, label);
      for (const h of expectedOf(key)) {
        if (wt.includes(h.oKey)) continue;
        out.push({
          item,
          code: 'missing-concept-key',
          // No closing full stop, as rule 11's: rules repair goes on after a finding's message.
          message: `${label} is an element of ${conceptName(h)}, whose key ${h.oKey} its wordTypes, ${JSON.stringify(wt)}, lack: a node's wordTypes hold the key of each concept whose class thread reaches it (design D10)`,
          node,
          concepts: [conceptOf(h)],
          key: h.oKey,
          fix: choice ? null : { kind: 'add-word-types', node: key, key: h.oKey },
          choice,
        });
      }
    }
    return out;
  },
};
