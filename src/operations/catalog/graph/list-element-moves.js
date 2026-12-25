'use strict';
/**
 * graph list-element-moves: for each set of each concept that holds a node directly, whether graph move-element takes
 * the node out of it, and the sets of that concept it can go into (catalog §1; story tapestry-explorer-change #10; ADR
 * tapestry-explorer-change/0010 Decision 1). The Explorer's word page reads it to know which "Move…" controls to draw
 * and what each one's set chooser offers. A read: it opens no write transaction and writes nothing.
 *
 * Every check is move-element's own, in its order, with its own helpers, so the read and the write can't drift:
 *   - the node: not-installed (K.assistant), tag-node, made-elsewhere (M.lookedAfterElsewhere); then wordOf's concepts
 *     and the sets of each that hold the node directly, the same walk graph list-node-concepts answers;
 *   - each such set as `from`: not-a-set (S.kindOf), properties-set (K.isPropertiesSet), then firmware-membership and
 *     author-claim (M.firmwareMembership, M.authorClaim, through _locks.js's claimRefusal, which graph list-elements'
 *     reasons share: ADR concept-sets-workspace/0002 Decision 7) over its own links (M.waysIn) with nothing left, which
 *     is what move-element weighs for any `to` that keeps the node's concepts;
 *   - each `to`, of the concept's class thread (setsWalk), `from` aside: a set or superset, no Properties Set, sharing a
 *     concept with `from` that isn't reserved (X.conceptsReaching, different-concepts), and leaving no concept and
 *     joining none (F.conceptsOfNodes without from's links, leaves-concept and joins-concept). word's and
 *     graphContext's concepts never count (X.RESERVED_KEYS), and such a concept gets no row.
 * No point of view: these are facts of structure. No paging.
 */

const graph = require('../../graph');
const { refusal } = require('../../refusal');
const N = require('./_nodes');
const K = require('./_concepts');
const F = require('./_fields');
const S = require('./_sets');
const X = require('./_elements');
const M = require('./_memberships');
const FS = require('./_firmwareSafety');
// The firmware and author check graph list-elements' reasons end with too (ADR concept-sets-workspace/0002 Decision 7).
const L = require('./_locks');
const { types } = require('./_walk');
const { setsWalk, nameOrder } = require('./_conceptParts');
const { wordOf, UNKNOWN_NODE } = require('./_word');

const KEY = new RegExp(N.KEY_PATTERN);
const keyed = (k) => typeof k === 'string' && KEY.test(k);
const text = (x) => (typeof x === 'string' && x ? x : null);

/** The sets of a concept's class thread, its superset among them, each keyed node once. Its parameter is $key. */
const setsOf = (T) => `${setsWalk(T)}
     WITH DISTINCT h, s
     WHERE s.tapestryKey IS NOT NULL AND s.tapestryKey <> '{}'
     RETURN s.tapestryKey AS tapestryKey, coalesce(s.tapestryValue, s.name) AS name`;

const NODE_REFUSALS = ['not-installed', 'tag-node', 'made-elsewhere'];
const FROM_REFUSALS = ['not-a-set', 'properties-set', 'firmware-membership', 'firmware-record', 'author-claim'];

const TO_ROW = {
  type: 'object',
  required: ['tapestryKey', 'name', 'superset'],
  properties: {
    tapestryKey: { type: 'string', description: "The set's tapestryKey: pass it to graph move-element as to" },
    name: { type: 'string', nullable: true, description: 'Its name: its tapestryValue, else its name property; null when it has neither' },
    superset: { type: 'boolean', description: "Whether it is the concept's own superset" },
  },
};
const MOVE_ROW = {
  type: 'object',
  required: ['from', 'refused', 'author', 'to'],
  properties: {
    from: { type: 'string', description: 'The tapestryKey of a set or superset of the concept that holds the node directly' },
    refused: { type: 'string', nullable: true, enum: [...FROM_REFUSALS, null], description: 'What graph move-element refuses a move out of it with, to any set of the concept it would otherwise take: not-a-set, properties-set, firmware-membership, firmware-record or author-claim; null when it takes one' },
    author: { type: 'string', nullable: true, description: "The node's author, whose letter claims the link, when refused is author-claim; null otherwise" },
    to: { type: 'array', items: TO_ROW, description: 'Each set of the concept that graph move-element moves the node into from here: the superset first, then by name; empty when refused' },
  },
};

module.exports = {
  group: 'graph',
  name: 'list-element-moves',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'For each set that holds a node directly, whether graph move-element takes it out, and where it can go',
  description: [
    "`concepts` lists each concept of a node (`node`, its tapestryKey) as `graph list-node-concepts` lists them, by name, as { concept, superset, moves }: the concept header's tapestryKey and its superset's. word's and graphContext's concepts are left out, as `graph move-element` never counts them. `moves` holds a row for each set of the concept that holds the node directly, in list-node-concepts' order: { from, refused, author, to }. `refused` is what move-element refuses a move out of `from` with, to any set of the concept it would otherwise take: `not-a-set`, `properties-set`, `firmware-membership` or `author-claim` (then `author` is the node's author, whose letter claims the link); null when it takes one. move-element checks `to` before `from`, so a `to` that is no set, is a Properties Set or shares no concept with `from` answers that, not the row's code. `to` lists each set or superset of the concept that move-element moves the node into from `from`, as { tapestryKey, name, superset }, the superset first, then by name: one that is a set or superset, isn't a Properties Set, shares a concept with `from`, and takes the node out of no concept and into none.",
    "`refused` at the top is what move-element refuses the node itself with, whatever the sets, in its order: `not-installed` when the instance has no assistant key (before the node is looked up, so for an unknown key too), then `tag-node` or `made-elsewhere`; then `concepts` is empty. null otherwise. A key no node has is refused `unknown-node`. Each check is one of move-element's own, run by the same code, so a move this read offers is one move-element makes, and a row or a set it leaves out is one move-element refuses, unless the graph changes in between. No point of view: these are facts of structure. No paging. Changes nothing.",
  ].join('\n\n'),
  inputs: {
    node: { schema: { type: 'string', pattern: N.KEY_PATTERN }, required: true, description: "A node's tapestryKey: list where graph move-element can move it" },
  },
  result: {
    description: 'The node, what move-element refuses it with whatever the sets, and for each of its concepts the sets that hold it directly, each with what refuses a move out of it and where it can go',
    schema: {
      type: 'object',
      required: ['node', 'refused', 'concepts'],
      properties: {
        node: { type: 'string', description: 'The tapestryKey asked' },
        refused: { type: 'string', nullable: true, enum: [...NODE_REFUSALS, null], description: 'What graph move-element refuses the node with, whatever the sets: not-installed, tag-node or made-elsewhere; null when it weighs its sets' },
        concepts: {
          type: 'array',
          description: "Each concept of the node but word's and graphContext's, by name, then tapestryKey; empty when refused",
          items: {
            type: 'object',
            required: ['concept', 'superset', 'moves'],
            properties: {
              concept: { type: 'string', description: "The concept header's tapestryKey" },
              superset: { type: 'string', nullable: true, description: "Its superset's tapestryKey; null when it has none" },
              moves: { type: 'array', items: MOVE_ROW, description: 'A row for each set of the concept that holds the node directly: its own superset first, then by name' },
            },
          },
        },
      },
    },
  },
  refusals: [UNKNOWN_NODE],

  async run(inputs) {
    const key = inputs.node;
    const read = (cypher, params) => graph.read(cypher, params);
    const none = (refused) => ({ node: key, refused, concepts: [] });
    // move-element refuses not-installed before it looks the node up, so an unknown key with no assistant key is
    // not-installed here too.
    if (!K.assistant()) return none('not-installed');
    const word = await wordOf(read, key, { keys: true });
    const facts = await N.whoseNode(read, key);
    if (!facts) throw refusal(UNKNOWN_NODE.code, `No node of this graph has the tapestryKey ${key}, which node names.`, { input: 'node' });
    // move-element's firmware lock follows the owner's firmware safety switch (ADR firmware-safety-switch/0002 § 4).
    const firmwareLocked = FS.firmwareLocked();
    const recCode = FS.installedRecordCode(facts.uuid, M.FIRMWARE_MEMBERSHIP.code, { locked: firmwareLocked });
    const isRecord = Boolean(recCode);
    if (!isRecord && facts.labels.includes('NostrEventTag')) return none('tag-node');
    const { hit, conceptKeys: before } = await M.lookedAfterElsewhere(read, facts);
    if (!isRecord && hit) return none('made-elsewhere');

    // What each lookup gives, read once: a node, whether it is a Properties Set, the concepts reaching it, a header.
    const memo = (fn) => { const m = new Map(); return (k) => { if (!m.has(k)) m.set(k, fn(k)); return m.get(k); }; };
    const nodeOf = memo((k) => S.nodeOf(read, k));
    const propertiesSet = memo((k) => K.isPropertiesSet(read, k));
    const reaching = memo(async (k) => (await X.conceptsReaching(read, k)).map((c) => c.concept));
    const headers = new Map();
    const reserved = async (list) => {
      const missing = [...new Set(list.filter((c) => !headers.has(c)))];
      if (missing.length) {
        for (const c of missing) headers.set(c, null);
        for (const h of await K.headersByKey(read, missing)) headers.set(h.key, h);
      }
      return (c) => { const h = headers.get(c); return X.uncounted(h); };
    };
    const tags = await M.tagsOf(read, key);
    const T = types();

    const concepts = [];
    for (const c of word.concepts) {
      if (X.uncounted({ oKey: c.key, uuid: c.uuid })) continue;
      const superset = await S.supersetOf(read, c.tapestryKey);
      const walked = (await read(setsOf(T), { key: c.tapestryKey })).filter((r) => keyed(r.tapestryKey));
      const moves = [];
      for (const set of c.sets) {
        const from = set.tapestryKey;
        if (!keyed(from)) continue;
        const fromNode = await nodeOf(from);
        if (!fromNode) continue;
        const row = (refused, author = null) => moves.push({ from, refused, author, to: [] });
        if (recCode) { row(recCode); continue; }
        if (S.kindOf(fromNode) === 'other') { row('not-a-set'); continue; }
        if (await propertiesSet(from)) { row('properties-set'); continue; }
        const ways = (await M.waysIn(read, { anchor: from, node: key })).filter((w) => w.from === from);
        if (!ways.length) continue;
        const claim = await L.claimRefusal({ facts, tags, ways, left: [], locked: firmwareLocked });
        if (claim) { row(claim.code, claim.author); continue; }

        const fromIn = await reaching(from);
        const others = M.keysOf(await F.conceptsOfNodes(read, [key], { without: ways.map((w) => w.rel) }));
        const to = [];
        for (const t of walked) {
          if (t.tapestryKey === from) continue;
          const toNode = await nodeOf(t.tapestryKey);
          if (!toNode || S.kindOf(toNode) === 'other' || (await propertiesSet(t.tapestryKey))) continue;
          const toIn = await reaching(t.tapestryKey);
          const isReserved = await reserved([...fromIn, ...toIn, ...before, ...others]);
          if (!fromIn.some((x) => !isReserved(x) && toIn.includes(x))) continue;
          const after = new Set([...others, ...toIn]);
          const left = before.filter((x) => !after.has(x) && !isReserved(x));
          const joined = [...after].filter((x) => !before.includes(x) && !isReserved(x));
          if (left.length || joined.length) continue;
          to.push({ tapestryKey: t.tapestryKey, name: text(t.name), superset: t.tapestryKey === superset });
        }
        to.sort((a, b) => (b.superset - a.superset) || nameOrder(a, b));
        moves.push({ from, refused: null, author: null, to });
      }
      concepts.push({ concept: c.tapestryKey, superset, moves });
    }
    return { node: key, refused: null, concepts };
  },
};
