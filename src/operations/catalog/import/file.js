'use strict';
/**
 * import file — a tapestry file (docs/TAPESTRY_GRAPH_FILE.md), read into this instance under its own key, all or
 * nothing (story firmware-from-file #2; ADR firmware-from-file/0002). The other half of export file. A newer version of
 * a tapestry already here updates it (story firmware-from-file #3, whose Approach stands in for an ADR): the file's
 * version replaces this instance's own nodes and the relationships among the file's nodes, and nothing is deleted but
 * the tag nodes it replaces and those relationships.
 *
 * A write with a file body (Decision 1), so it runs with `run` and keeps its own transaction and change entry, as
 * lifecycle seed-firmware does. The order of work (Decision 2):
 *   1–6. read the body and parse it; validate it; this instance's pubkey for the placeholder; each derived d-tag
 *        recomputed from its dParent; every address rewritten; a key minted for each node (_file.js, pure);
 *   7.   one read of what the graph holds at the file's addresses and its left-out links' far ends: an own node there
 *        keeps its key and is changed to the file's version, or left unchanged when it is the file's already (story #3);
 *        another author's is reused (Decision 5). With it, the own nodes' records, the relationships among the file's
 *        nodes here, the left-out links here already, and the nodes the tapestry here brings that the file no longer
 *        holds (reported no-longer-in-file, and kept). A dry run answers the plan here;
 *   8.   in one transaction: the concept lock, the same read again (a node arrived at a file address since refuses the
 *        file, already-here), the relationships the file no longer has removed, the changed nodes rewritten, the new
 *        nodes and their tags, the relationships added or given the file's properties, the left-out links restored
 *        where their far end is here (Decision 7), and one change entry (Decision 9);
 *   9.   after the commit, the stored Tapestry JSON of each node made, changed, or at either end of a relationship added,
 *        removed or restored, rebuilt from the graph through refreshFromGraph, the guard an Explorer edit uses, which
 *        keeps an entry that may hold what the graph does not (story firmware-from-file #4; ADR firmware-from-file/0003
 *        Decisions 1–2); the answer says which were rebuilt and which were not; and what landed read back.
 * Nothing is signed or sent to any relay: the nodes have no letter (BIBLE §30). MAX_NODES is read through the
 * declaration at each call, so a suite can shrink it. It requires nothing at load that opens anything (ADR
 * graph-operations-foundation/0001 Decision 10).
 */

const { refusal } = require('../../refusal');

const MAX_NODES = 5000;
const MAX_BYTES = 64 * 1024 * 1024;
const BATCH = 500;
const NOTHING = 'Nothing was imported.';
const R = (code, status, when) => Object.freeze({ code, status, when });
const BAD_FILE = R('bad-file', 400, 'The body isn\'t UTF-8 JSON, or its format isn\'t tapestry-graph-file');
const UNKNOWN_VERSION = R('unknown-version', 400, 'Its formatVersion isn\'t 1');
const BAD_RECORD = R('bad-record', 400, 'The file contradicts itself or the format: a relationship to an address it doesn\'t hold, a label or property the format doesn\'t allow, a placeholder that doesn\'t resolve, and so on. The refusal names the first ten problems, each with its node or relationship');
const TOO_BIG = R('too-big', 413, `The file holds more than ${MAX_NODES} nodes`);
const NO_ASSISTANT_KEY = R('no-assistant-key', 409, 'This instance has no assistant pubkey to put in the placeholder\'s place');
const ALREADY_HERE = R('already-here', 409, 'A node arrived at an address of the file after the import read the graph and before it wrote, so the keys the file\'s links were given are stale; the refusal names each, up to fifty, with its key and name. Import the file again');
const HELD_BY_ANOTHER_TAPESTRY = R('held-by-another-tapestry', 409, 'An own node of the file would change an existing own node held by a different tapestry or belonging to no tapestry (other than a bare placeholder with no content or a seeded firmware address), remove or alter a relationship touching it, add a relationship whose two ends both already exist outside this tapestry, or create, fill or re-key an own concept whose key an existing own concept outside this tapestry already holds at another address; the refusal lists every clash with address, key, name, conceptKey (for concepts), reason ("address" or "concept-key"), incomingAddress (for concept-key clashes), existingTapestry (or null when the node belongs to no tapestry) and incomingTapestry. Unchanged nodes never clash. Nothing is imported');

module.exports = {
  group: 'import',
  name: 'file',
  kind: 'write',
  access: 'owner-only',
  summary: 'Import a tapestry file (what export file writes) into this instance, under its own key',
  description: [
    'The body is a tapestry file, format tapestry-graph-file version 1 (docs/TAPESTRY_GRAPH_FILE.md), sent as application/octet-stream. Its nodes and relationships are made here, all or nothing, in one transaction: the assistant-pubkey placeholder in the file becomes this instance\'s assistant pubkey, each element\'s, set\'s and property\'s address is recomputed over its parent\'s address here (dParent), and each tapestry: link the file wrote as a key placeholder for one of its addresses names the new node\'s key. A link the file left out is restored where this instance holds its other end.',
    'A newer version of a tapestry already here updates it: each of this instance\'s own nodes at an address of the file keeps its key and takes the file\'s labels, kept properties and tags (and receives created_at when a bare placeholder is filled), and between two of the file\'s nodes here, one of them this instance\'s own, the relationships become the file\'s. A node the tapestry here brings that the file no longer holds is kept, and reported no-longer-in-file. An own node whose content would not change is never a clash, so a layered tapestry carrying its base unchanged imports cleanly in either order. When an own node of the file would change an existing own node belonging to a different tapestry or belonging to no tapestry (other than a bare placeholder with no content or a seeded firmware address), remove or alter a relationship touching it, add a relationship between two existing nodes outside this tapestry, or create, fill or re-key an own concept whose key an existing own concept outside this tapestry already holds at another address, the whole file is refused (held-by-another-tapestry), every clash is listed (with reason, incomingAddress when reason is concept-key, existingTapestry or null, and incomingTapestry), and nothing is written; dryRun gives the same refusal. Another author\'s node already here is the same signed node, so the import links to it, never changes it, and reports it (already-here-reused). The imported nodes have no letter: nothing is signed or sent to any relay. With dryRun, it answers what it would do — what it would make, change and leave unchanged, and the relationships it would add and remove — and changes nothing.',
    'From a shell inside the instance: `tapestry import file --dryRun < tapestry.json` previews, and `tapestry import file < tapestry.json` imports.',
  ].join('\n\n'),
  inputs: {
    // The query string's checker coerces "true" and "false" (src/operations/inputs.js, coerceTypes), so a boolean.
    dryRun: { schema: { type: 'boolean' }, required: false, description: 'Answer what the import would do — its counts and reports — and change nothing' },
  },
  body: { file: { contentTypes: ['application/octet-stream'], maxBytes: MAX_BYTES } },
  result: {
    description: 'What was imported, or would be: { dryRun, root: { address, key, name }, counts: { nodes, changed, unchanged, relationships, relationshipsRemoved, relationshipsChanged, nodesByLabel, relationshipsByType, linksRestored, reused }, changed, reports, change, landed, cacheOutOfDate, cacheRebuilt, cacheNotRebuilt }; counts.nodes and relationships are what is made, nodesByLabel and relationshipsByType count those; a dry run has no change, landed, cacheOutOfDate, cacheRebuilt or cacheNotRebuilt; each item of `changed` is one node here that the file changes, with its address, key, name and what. After the commit the import rebuilds the stored Tapestry JSON of each node made, changed, or at either end of a relationship added, removed or restored (ADR firmware-from-file/0003): cacheRebuilt lists each node rebuilt from the graph, by key and name; cacheNotRebuilt each it could not bring in line, by key, name, outcome and why, outcome being kept (the stored entry may hold what the graph does not, so it was left exactly as it was) or failed (the rebuild failed; the old entry stays); cacheOutOfDate counts cacheNotRebuilt',
    schema: {
      type: 'object',
      properties: {
        dryRun: { type: 'boolean' },
        root: { type: 'object', properties: { address: { type: 'string' }, key: { type: ['string', 'null'] }, name: { type: ['string', 'null'] } } },
        counts: {
          type: 'object',
          properties: {
            nodes: { type: 'integer' }, changed: { type: 'integer' }, unchanged: { type: 'integer' }, relationships: { type: 'integer' }, relationshipsRemoved: { type: 'integer' }, relationshipsChanged: { type: 'integer' },
            nodesByLabel: { type: 'object' }, relationshipsByType: { type: 'object' }, linksRestored: { type: 'integer' }, reused: { type: 'integer' },
          },
        },
        changed: { type: 'array', items: { type: 'object', properties: { address: { type: 'string' }, key: { type: ['string', 'null'] }, name: { type: ['string', 'null'] }, what: {} } } },
        reports: { type: 'array', items: { type: 'object' } },
        change: { type: ['object', 'null'] },
        landed: { type: 'object' },
        cacheOutOfDate: {},
        cacheRebuilt: { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, name: { type: ['string', 'null'] } } } },
        cacheNotRebuilt: { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, name: { type: ['string', 'null'] }, outcome: { type: 'string', enum: ['kept', 'failed'] }, why: { type: ['string', 'null'] } } } },
      },
    },
  },
  refusals: [BAD_FILE, UNKNOWN_VERSION, BAD_RECORD, TOO_BIG, NO_ASSISTANT_KEY, ALREADY_HERE, HELD_BY_ANOTHER_TAPESTRY],
  // The most nodes one file may hold, read through the declaration at each call, so a suite can shrink it.
  MAX_NODES,

  async run(inputs, context) {
    const D = module.exports;
    const F = require('./_file');
    const graph = require('../../graph');

    // 1–2. The body, parsed and checked.
    const buffer = await readBody(context && context.body);
    const parsed = F.parseFile(buffer);
    if (Array.isArray(parsed.nodes) && parsed.nodes.length > D.MAX_NODES) {
      throw refusal(TOO_BIG.code, `This file holds ${parsed.nodes.length} nodes, more than the ${D.MAX_NODES} one import takes. ${NOTHING}`);
    }
    const problems = F.validate(parsed);
    if (problems.length) throw F.badRecord(problems);
    const ta = assistantPubkey();
    if (!ta) throw refusal(NO_ASSISTANT_KEY.code, `This instance has no assistant pubkey, so there is no key to put in the file's {{ASSISTANT_PUBKEY}}'s place. The assistant's key is made at the container's first start (setup/create_nostr_identity.sh). ${NOTHING}`);

    // 3–6. This instance's key, the recomputed addresses, and a key for each node.
    const substituted = F.substitutePubkey(parsed, ta);
    const moved = F.recomputeAddresses(substituted);
    const doc = F.rewriteAddresses(substituted, moved);
    const fileAddressOf = new Map(doc.nodes.map((n, i) => [n.address, parsed.nodes[i].address]));
    const minted = F.mintKeys(doc);

    // 7. What is here already: the nodes at the file's addresses, the own ones' records, the relationships among them,
    //    the left-out links here already, and the plan of what would change. An own node that would not change is never
    //    a clash; one that would change an own node belonging to another tapestry or to no tapestry (other than a bare
    //    placeholder or seeded firmware), or a concept whose key is already held outside this tapestry at another
    //    address, refuses the file (held-by-another-tapestry). Each node held here keeps its key.
    const lookups = addressesToRead(doc);
    const readG = (q, params) => graph.read(q, params);
    const existing = await heldAt(readG, lookups);
    const keyOf = keysOf(minted, doc, existing);
    const final = F.substituteKeys(doc, keyOf);
    const stateHere = await look(readG, final, existing, ta);
    const prePlan = F.plan(final, { ta, fileAddressOf, dropped: [], ...stateHere });
    const { selfScopeResult, clashes } = await checkClashes(readG, final, existing, prePlan, ta);
    if (clashes.length) throw F.heldByAnotherTapestry(clashes);
    const dropped = await droppedOf(readG, final, existing, selfScopeResult);
    let p = dropped.length ? F.plan(final, { ta, fileAddressOf, dropped, ...stateHere }) : prePlan;
    if (inputs.dryRun === true) return F.answerOf(final, p, { dryRun: true, keyOf });

    // 8. One transaction.
    const at = new Date().toISOString();
    const createdAt = Math.floor(Date.now() / 1000);
    const caller = context && context.caller;
    const { change, made, changed } = await graph.writeTransaction(async (tx) => {
      // The lock every concept write takes first (Decision 2, step 8.1), as lifecycle seed-firmware takes it.
      await tx.run('MATCH (n:NostrEvent|TapestryNode {uuid: $uuid}) SET n.tapestryLock = true REMOVE n.tapestryLock', { uuid: require('../../../lib/installedFirmware').conceptAddress('concept-header') });
      const readT = (q, params) => tx.read(q, params);
      const now = await heldAt(readT, lookups);
      // A node that arrived at a file address since the read: its key isn't the one the links were given.
      const arrived = final.nodes.filter((n) => now.has(n.address) && !existing.has(n.address))
        .map((n) => ({ address: n.address, key: now.get(n.address).key, name: now.get(n.address).name }));
      if (arrived.length) throw F.alreadyHere(arrived);
      const txLook = await look(readT, final, now, ta);
      const txPrePlan = F.plan(final, { ta, fileAddressOf, dropped: [], ...txLook });
      const txCheck = await checkClashes(readT, final, now, txPrePlan, ta);
      if (txCheck.clashes.length) throw F.heldByAnotherTapestry(txCheck.clashes);
      const txDropped = await droppedOf(readT, final, now, txCheck.selfScopeResult);
      p = txDropped.length ? F.plan(final, { ta, fileAddressOf, dropped: txDropped, ...txLook }) : txPrePlan;
      await removeRels(tx, p.relsRemoved);
      const changedKeys = await updateNodes(tx, F.updateGroups(p.toChange, keyOf, createdAt));
      const keys = await writeNodes(tx, F.nodeGroups(p.toCreate, keyOf, createdAt));
      await writeRels(tx, F.relGroups(p.rels, keyOf), 'CREATE');
      await writeRels(tx, F.relGroups(p.relsChanged, keyOf), 'SET');
      await writeRels(tx, restoreGroups(p.restores, keyOf), 'MERGE');
      const changes = [
        { change: 'nodes-added', count: keys.length, nodes: keys },
        { change: 'nodes-changed', count: changedKeys.length, nodes: changedKeys },
        { change: 'relationships-added', count: p.rels.length },
        { change: 'relationships-removed', count: p.relsRemoved.length },
      ];
      if (p.relsChanged.length) changes.push({ change: 'relationships-changed', count: p.relsChanged.length });
      if (p.restores.length) changes.push({ change: 'links-restored', count: p.restores.length });
      if (p.reused.length) changes.push({ change: 'nodes-reused', count: p.reused.length, nodes: p.reused.map((x) => x.key) });
      const { recordChange } = require('../../changes');
      return { change: await recordChange(tx, { at, caller, operation: 'import file', changes }), made: keys, changed: changedKeys };
    });

    // 9. After the commit: the stored Tapestry JSON of each node made, changed, or at an end of a relationship added,
    //    removed or restored, rebuilt from the graph through the guard an Explorer edit uses (story firmware-from-file #4;
    //    ADR firmware-from-file/0003 Decisions 1, 2 and 4). p is the plan computed inside the transaction, the one
    //    written. Then what landed.
    const list = F.rebuildList(p, keyOf, { made, changed });
    const { rebuilt, notRebuilt } = await refreshCopies(list);
    const landed = await landedOf(readG, made, p.reused.map((x) => x.key));
    return F.answerOf(final, p, { dryRun: false, keyOf, change, landed, cacheOutOfDate: notRebuilt.length, cacheRebuilt: rebuilt, cacheNotRebuilt: notRebuilt });
  },
};

// ── the body ──
async function readBody(body) {
  if (!body) return Buffer.alloc(0);
  const chunks = [];
  for await (const chunk of body) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks);
}

/** The assistant's pubkey, 64 lowercase hex characters, or null (never a literal: resolved at each call). */
function assistantPubkey() {
  let k = null;
  try { k = require('../../../utils/assistantKeys').getOwnerAssistantPubkey(); } catch { k = null; }
  const lower = typeof k === 'string' ? k.trim().toLowerCase() : '';
  return /^[0-9a-f]{64}$/.test(lower) ? lower : null;
}

// ── what is here (Decision 5) ──
const chunks = (list, n) => { const out = []; for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n)); return out; };

/** The file's addresses, and the far ends of its left-out links that are addresses. */
function addressesToRead(doc) {
  const { ADDRESS } = require('./_file');
  const out = new Set(doc.nodes.map((n) => n.address));
  for (const r of Array.isArray(doc.reports) ? doc.reports : []) {
    if (r && r.report === 'left-out-link' && typeof r.other === 'string' && ADDRESS.test(r.other)) out.add(r.other);
  }
  return [...out];
}

/**
 * A bare placeholder: a NostrEvent with no created_at and no real content (no content labels, no name/tapestryValue,
 * no content, no tags). Shared with export/_scope.js so filled placeholders stay protected and exportable.
 */
const isPlaceholderRow = (r) => require('../export/_scope').isBarePlaceholder(r);

const HELD = `UNWIND $addresses AS a
  MATCH (n:NostrEvent|TapestryNode {uuid: a})
  OPTIONAL MATCH (n)-[:HAS_TAG]->(t:NostrEventTag)
  RETURN a AS address, n.tapestryKey AS key, coalesce(n.tapestryValue, n.name) AS name,
         n.tapestryValue AS tapestryValue, n.content AS content,
         labels(n) AS labels, n.created_at AS createdAt, count(t) AS tagCount`;

/** Map(address → { key, name, placeholder }) for each address a node of the graph holds. */
async function heldAt(read, addresses) {
  const out = new Map();
  for (const part of chunks(addresses, BATCH)) {
    for (const r of await read(HELD, { addresses: part })) {
      if (!out.has(r.address)) out.set(r.address, { key: r.key, name: r.name || null, placeholder: isPlaceholderRow(r) });
    }
  }
  return out;
}

/** Each node's key: the key of the node already here at its address (story #3, AC2), or the one minted. */
function keysOf(minted, doc, existing) {
  const out = new Map(minted);
  for (const n of doc.nodes) {
    const held = existing.get(n.address);
    if (held && typeof held.key === 'string' && held.key) out.set(n.address, held.key);
  }
  return out;
}

const OWN_NODES = `UNWIND $addresses AS a
  MATCH (n:NostrEvent|TapestryNode {uuid: a})
  RETURN a AS address, n.kind AS kind, labels(n) AS labels, [p IN keys(n) | {k: p, v: n[p], int: valueType(n[p]) STARTS WITH 'INTEGER'}] AS props`;
const OWN_TAGS = `UNWIND $addresses AS a
  MATCH (n:NostrEvent|TapestryNode {uuid: a})-[:HAS_TAG]->(t)
  RETURN a AS address, t.type AS type, t.value AS value, t.value1 AS value1, t.value2 AS value2, t.value3 AS value3, t.value4 AS value4`;
const RELS_AMONG = `UNWIND $addresses AS a
  MATCH (n:NostrEvent|TapestryNode {uuid: a})-[r]->(m)
  WHERE type(r) <> 'HAS_TAG' AND m.uuid IN $all
  RETURN a AS from, type(r) AS type, m.uuid AS to, [p IN keys(r) | {k: p, v: r[p], int: valueType(r[p]) STARTS WITH 'INTEGER'}] AS props`;
const LINKS_HERE = `UNWIND $rows AS x
  MATCH (a:NostrEvent|TapestryNode {uuid: x.from})-[r]->(b:NostrEvent|TapestryNode {uuid: x.to})
  WHERE type(r) = x.type
  RETURN DISTINCT x.from AS from, x.type AS type, x.to AS to`;

/**
 * What the plan needs of the graph beyond the addresses held (story #3): each own node's record, the relationships among
 * the file's nodes held here, and the file's left-out links here already → { existing, records, rels, present }.
 */
async function look(read, doc, existing, ta) {
  const F = require('./_file');
  const X = require('../export/_file');
  const heldAddrs = doc.nodes.map((n) => n.address).filter((a) => existing.has(a));
  const own = heldAddrs.filter((a) => a.split(':')[1] === ta);
  const rows = new Map();
  for (const part of chunks(own, BATCH)) {
    for (const r of await read(OWN_NODES, { addresses: part })) if (!rows.has(r.address)) rows.set(r.address, { ...r, tags: [] });
    for (const t of await read(OWN_TAGS, { addresses: part })) if (rows.has(t.address)) rows.get(t.address).tags.push(t);
  }
  const records = new Map([...rows].map(([a, r]) => [a, F.recordHere(r)]));
  const rels = [];
  for (const part of chunks(heldAddrs, BATCH)) {
    for (const r of await read(RELS_AMONG, { addresses: part, all: heldAddrs })) {
      const { record } = X.relRecord({ type: r.type, from: r.from, to: r.to, props: r.props || [] });
      rels.push(record);
    }
  }
  const candidates = [];
  for (const r of Array.isArray(doc.reports) ? doc.reports : []) {
    if (!r || r.report !== 'left-out-link' || typeof r.other !== 'string' || !existing.has(r.node) || !existing.has(r.other)) continue;
    const [from, to] = r.direction === 'in' ? [r.other, r.node] : [r.node, r.other];
    candidates.push({ from, type: r.type, to });
  }
  const present = new Set();
  for (const part of chunks(candidates, BATCH)) for (const r of await read(LINKS_HERE, { rows: part })) present.add(F.relId(r.from, r.type, r.to));
  return { existing, records, rels, present };
}

/**
 * The scope export file would take of a tapestry rooted at `rootKey` on this instance: what its graph lists and
 * imports, their concepts' nodes and property trees → { all, facts, addresses }.
 */
async function tapestryScope(read, rootKey, own) {
  const Sc = require('../export/_scope');
  const found = await Sc.scopeOf(read, { form: 'graph', key: rootKey, own });
  const trees = await Sc.propertyTreesOf(read, found.keys);
  const treeFacts = await Sc.factsOf(read, trees);
  const all = [...new Set([...found.keys, ...trees.filter((k) => Sc.isOwn(treeFacts.get(k), own))])];
  const facts = await Sc.factsOf(read, all);
  const addresses = new Set();
  for (const k of all) {
    const f = facts.get(k);
    if (Sc.canBeLetter(f) && f.uuid) addresses.add(f.uuid);
  }
  return { all, facts, addresses };
}

/**
 * Every own tapestry currently in the graph (ADR firmware-from-file/0002 Amendment 2): own live TapestryNodes reached
 * by the firmware tapestry concept's class thread, carrying a z tag naming that concept, or holding both tapestry and
 * graph objects in their json tag (export/file.js's isTapestry rule). → [{ key, address, name }].
 */
async function existingTapestries(read, ta, own) {
  const Sc = require('../export/_scope');
  const W = require('../graph/_walk');
  const R = require('../../reads');
  const header = require('../../../lib/installedFirmware').conceptAddress('tapestry');
  const candidates = new Set();
  if (header) {
    const hRows = await read(
      `MATCH (h:TapestryNode {uuid: $header})
       WHERE (h:ConceptHeader OR h:ListHeader) AND h.tapestryKey IS NOT NULL AND h.tapestryKey <> '{}'
       RETURN h.tapestryKey AS key
       ORDER BY key
       LIMIT 1`,
      { header },
    );
    if (hRows.length) {
      const T = W.types();
      const params = { key: hRows[0].key, ...R.trustParams({ name: 'everyone', observer: null, cutoff: null, scored: false, own }) };
      for (let after = null; ;) {
        const rows = await read(W.pageOf(T, { fromConcept: true, direct: false }, BATCH), { ...params, after });
        for (const r of rows) if (typeof r.tapestryKey === 'string') candidates.add(r.tapestryKey);
        if (rows.length < BATCH) break;
        after = rows[rows.length - 1].tapestryKey;
      }
    }
    const viaZ = await read(
      `MATCH (t:TapestryNode)-[:HAS_TAG]->(z:NostrEventTag {type: 'z', value: $header})
       WHERE t.uuid IS NOT NULL AND t.tapestryKey IS NOT NULL
       RETURN DISTINCT t.tapestryKey AS key`,
      { header },
    );
    for (const r of viaZ) if (typeof r.key === 'string') candidates.add(r.key);
  }
  const viaJson = await read(
    `MATCH (t:TapestryNode)-[:HAS_TAG]->(j:NostrEventTag {type: 'json'})
     WHERE t.uuid IS NOT NULL AND t.tapestryKey IS NOT NULL
       AND j.value IS NOT NULL AND j.value CONTAINS '"tapestry"' AND j.value CONTAINS '"graph"'
     RETURN DISTINCT t.tapestryKey AS key, j.value AS raw`,
  );
  for (const r of viaJson) {
    if (typeof r.key !== 'string' || candidates.has(r.key)) continue;
    const j = Sc.storedJson(r.raw);
    if (j && j.tapestry && typeof j.tapestry === 'object' && !Array.isArray(j.tapestry)
      && j.graph && typeof j.graph === 'object' && !Array.isArray(j.graph)) {
      candidates.add(r.key);
    }
  }
  if (!candidates.size) return [];
  const facts = await Sc.factsOf(read, [...candidates]);
  const out = [];
  for (const k of candidates) {
    const f = facts.get(k);
    if (Sc.isOwn(f, own) && f.uuid) out.push({ key: f.key, address: f.uuid, name: f.name || null });
  }
  return out.sort((a, b) => (a.address < b.address ? -1 : a.address > b.address ? 1 : 0));
}

/** Own live concept headers in the graph (under `ta`, excluding bare placeholders), with derived concept key (`oKey`). */
async function ownConceptHeaders(read, ta) {
  const { derivedOf } = require('../graph/_concepts');
  const { KERNEL } = require('../../../lib/installedFirmware');
  const rows = await read(
    `MATCH (h)
     WHERE (h:ConceptHeader OR h:ListHeader) AND (h.pubkey = $ta OR h.uuid STARTS WITH $prefix)
     OPTIONAL MATCH (h)-[:HAS_TAG]->(t:NostrEventTag)
     WHERE t.type IN ['slug', 'names', 'json']
     RETURN h.tapestryKey AS key, h.uuid AS uuid, coalesce(h.tapestryValue, h.name) AS name,
            labels(h) AS labels, h.created_at AS createdAt,
            t.type AS type, t.value AS value, t.value1 AS value1`,
    { ta, prefix: `${KERNEL.headerKind}:${ta}:` },
  );
  const byId = new Map();
  for (const r of rows) {
    const id = r.key || r.uuid;
    if (!id) continue;
    if (!byId.has(id)) byId.set(id, []);
    byId.get(id).push(r);
  }
  const Sc = require('../export/_scope');
  const out = [];
  for (const group of byId.values()) {
    const r0 = group[0];
    if (isPlaceholderRow(r0)) continue;
    const tag = (type) => group.find((x) => x.type === type) || null;
    const json = Sc.storedJson(tag('json') && tag('json').value);
    const ch = json && json.conceptHeader && typeof json.conceptHeader === 'object' ? json.conceptHeader : {};
    const namesTag = tag('names');
    const singular = (namesTag && namesTag.value) || (ch.oNames && ch.oNames.singular) || r0.name || '';
    const plural = (namesTag && namesTag.value1) || (ch.oNames && ch.oNames.plural) || '';
    const slugTag = tag('slug');
    const { oKey } = derivedOf(json, singular, slugTag && slugTag.value);
    out.push({ key: r0.key || null, uuid: r0.uuid || null, name: r0.name || null, names: { singular, plural }, oKey });
  }
  return out;
}

/**
 * The addresses installed by `lifecycle seed-firmware` on this instance, read from the marked installed-firmware graph
 * (`39999:<ta>:installed-firmware`, using the same mark check as lifecycle/_seed.js's installedGraphOf and
 * lib/installedFirmware.js's listOf: its `installed` property parses as a JSON object and its `json` tag — resolved
 * through LMDB when offloaded — parses as a JSON object carrying `installedFirmware`). Empty Set when none exists.
 */
async function seededFirmwareAddresses(read, ta) {
  const { installedGraphAddress } = require('../lifecycle/_seed');
  const igAddress = installedGraphAddress(ta);
  const rows = await read(
    `MATCH (n:NostrEvent|TapestryNode {uuid: $uuid})
     OPTIONAL MATCH (n)-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
     RETURN n.installed AS installed, t.value AS json
     LIMIT 1`,
    { uuid: igAddress },
  );
  if (!rows.length) return new Set();
  const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
  const parseObj = (x) => { if (isObj(x)) return x; if (typeof x !== 'string') return null; try { const v = JSON.parse(x); return isObj(v) ? v : null; } catch { return null; } };
  if (!parseObj(rows[0].installed)) return new Set();
  let j = null;
  const rawJson = rows[0].json;
  if (typeof rawJson === 'string' && rawJson.startsWith('lmdb:')) {
    try {
      const resolved = require('../../../lib/tapestry-resolve').resolveValue(rawJson);
      j = isObj(resolved) ? resolved : parseObj(resolved);
    } catch { j = null; }
  } else {
    j = parseObj(rawJson);
  }
  if (!j || !isObj(j.installedFirmware)) return new Set();
  const refs = new Set(Array.isArray(j.installedFirmware.references) ? j.installedFirmware.references : []);
  const g = isObj(j.graph) ? j.graph : null;
  const out = new Set([igAddress]);
  if (g && Array.isArray(g.nodes)) {
    for (const x of g.nodes) {
      if (isObj(x) && typeof x.slug === 'string' && !refs.has(x.slug)) out.add(x.slug);
    }
  }
  return out;
}

/**
 * Check whether any own node of `doc` clashes with a node belonging to another tapestry or to no tapestry already in
 * the graph (ADR firmware-from-file/0002 Amendment 2). Only nodes that would actually change (or concepts introducing
 * a duplicate concept key at another address) can clash. Returns `{ selfScopeResult, clashes }`.
 */
async function checkClashes(read, doc, existing, prePlan, ta) {
  const F = require('./_file');
  const wouldChange = new Set(prePlan.toChange.map((x) => x.node.address));
  for (const r of [...prePlan.relsRemoved, ...prePlan.relsChanged]) {
    if (r.from.split(':')[1] === ta) wouldChange.add(r.from);
    if (r.to.split(':')[1] === ta) wouldChange.add(r.to);
  }
  const addedBetweenExisting = prePlan.rels.filter((r) => {
    const a = existing.get(r.from);
    const b = existing.get(r.to);
    return !!(a && !a.placeholder && b && !b.placeholder
      && (r.from.split(':')[1] === ta || r.to.split(':')[1] === ta));
  });
  const incomingConceptNodes = [];
  for (const n of doc.nodes) {
    if (n.address.split(':')[1] !== ta) continue;
    const ck = F.conceptKeyOfNode(n);
    if (ck) incomingConceptNodes.push({ node: n, ck });
  }
  if (!wouldChange.size && !addedBetweenExisting.length && !incomingConceptNodes.length) {
    return { selfScopeResult: null, clashes: [] };
  }

  const existingConcepts = incomingConceptNodes.length ? await ownConceptHeaders(read, ta) : [];
  const conceptByAddr = new Map();
  for (const c of existingConcepts) if (c.uuid && !conceptByAddr.has(c.uuid)) conceptByAddr.set(c.uuid, c);
  const incomingConceptByKey = new Map();
  for (const { node: n, ck } of incomingConceptNodes) {
    if (!F.shouldCheckConceptKey(n, existing, conceptByAddr, ck)) continue;
    if (!incomingConceptByKey.has(ck)) incomingConceptByKey.set(ck, new Set());
    incomingConceptByKey.get(ck).add(n.address);
  }
  const hasDifferentAddrKeyOverlap = existingConcepts.some((c) => {
    const addrs = c.oKey && incomingConceptByKey.get(c.oKey);
    return !!(addrs && [...addrs].some((a) => c.uuid && c.uuid !== a));
  });
  if (!wouldChange.size && !addedBetweenExisting.length && !hasDifferentAddrKeyOverlap) {
    return { selfScopeResult: null, clashes: [] };
  }

  const own = require('../../reads').ownKeys();
  const root = existing.get(doc.root);
  const selfScopeResult = root && typeof root.key === 'string' ? await tapestryScope(read, root.key, own) : null;
  const selfScope = selfScopeResult ? selfScopeResult.addresses : new Set();

  for (const r of addedBetweenExisting) {
    if (selfScope.has(r.from) || selfScope.has(r.to)) continue;
    if (r.from.split(':')[1] === ta) wouldChange.add(r.from);
    if (r.to.split(':')[1] === ta) wouldChange.add(r.to);
  }

  const needsAddressCheck = [...wouldChange].some((a) => !selfScope.has(a) && !(existing.get(a) && existing.get(a).placeholder));
  const needsKeyCheck = existingConcepts.some((c) => {
    const addrs = c.oKey && incomingConceptByKey.get(c.oKey);
    return !!(addrs && c.uuid && !selfScope.has(c.uuid) && [...addrs].some((a) => c.uuid !== a));
  });
  if (!needsAddressCheck && !needsKeyCheck) return { selfScopeResult, clashes: [] };

  const seededFirmware = needsAddressCheck ? await seededFirmwareAddresses(read, ta) : new Set();
  const allTapestries = await existingTapestries(read, ta, own);
  const otherTapestries = allTapestries.filter((t) => t.address !== doc.root && !selfScope.has(t.address));

  const scopeByTapestry = new Map();
  for (const t of otherTapestries) {
    scopeByTapestry.set(t.address, (await tapestryScope(read, t.key, own)).addresses);
  }
  const clashes = F.findClashes(doc, {
    ta, existing, wouldChange, selfScope, seededFirmware, otherTapestries, scopeByTapestry, existingConcepts,
  });
  return { selfScopeResult, clashes };
}

/**
 * The nodes the tapestry here brings that the file no longer holds (story #3, AC4): when its root is here already, the
 * scope export file would take of it on this instance — what its graph lists and imports, their concepts' nodes and
 * property trees — less the file's addresses → [{ address, key, name }]. They are kept, and reported.
 */
async function droppedOf(read, doc, existing, precomputed = null) {
  const root = existing.get(doc.root);
  if (!root || typeof root.key !== 'string') return [];
  const Sc = require('../export/_scope');
  const own = require('../../reads').ownKeys();
  const { all, facts } = precomputed || await tapestryScope(read, root.key, own);
  const inFile = new Set(doc.nodes.map((n) => n.address));
  return all.map((k) => facts.get(k)).filter((f) => Sc.canBeLetter(f) && f.uuid && !inFile.has(f.uuid))
    .map((f) => ({ address: f.uuid, key: f.key, name: f.name || null }))
    .sort((a, b) => (a.address < b.address ? -1 : 1));
}

// ── the writes (Decisions 6 and 7) ──
async function writeNodes(tx, groups) {
  const { keyNode } = require('../../../lib/tapestry-key-cypher');
  const keys = [];
  for (const [labels, all] of groups) {
    for (const rows of chunks(all, BATCH)) {
      // Each label is one of _eventless.js's LABELS (validated), so only a plain name reaches Cypher's text.
      const { rows: out } = await tx.run(
        `UNWIND $rows AS x
         CREATE (n:${labels})
         SET n = x.props, n.uuid = x.uuid, n.kind = x.kind, n.tapestryKey = x.key, n.created_at = x.createdAt
         ${keyNode('n')}
         RETURN count(n) AS made`,
        { rows: rows.map(({ tags, ...r }) => r) },
      );
      const made = out.length ? Number(out[0].made) : 0;
      if (made !== rows.length) throw new Error(`the nodes labelled ${labels} were not all written: ${made} of ${rows.length}`);
      keys.push(...rows.map((r) => r.key));
      await writeTags(tx, rows, labels);
    }
  }
  return keys;
}

/** Each row's tags, as new tag nodes of the node at its key; a shortfall throws, which rolls back. */
async function writeTags(tx, rows, labels) {
  const { keyNode } = require('../../../lib/tapestry-key-cypher');
  const tagged = rows.filter((r) => r.tags.length).map((r) => ({ key: r.key, tags: r.tags }));
  const want = tagged.reduce((n, r) => n + r.tags.length, 0);
  if (!want) return;
  const { rows: t } = await tx.run(
    `UNWIND $rows AS x
     MATCH (n:TapestryNode {tapestryKey: x.key})
     UNWIND x.tags AS t
     CREATE (n)-[:HAS_TAG]->(tn:NostrEventTag {uuid: t.uuid, type: t.type, value: t.value})
     SET tn.value1 = t.value1, tn.value2 = t.value2, tn.value3 = t.value3, tn.value4 = t.value4
     ${keyNode('tn')}
     RETURN count(tn) AS made`,
    { rows: tagged },
  );
  const tags = t.length ? Number(t[0].made) : 0;
  if (tags !== want) throw new Error(`the tags of the nodes labelled ${labels} were not all written: ${tags} of ${want}`);
}

/**
 * The own nodes already here that the file changes (story #3's Approach), by label group: each kept property set to
 * the file's (one the file doesn't list removed, as a null removes it), the file's labels set and the other portable
 * labels removed, its key kept; then its tag nodes deleted and the file's written, as seed-firmware rewrites a node. Its
 * created_at, its other properties and its relationships stay. → the keys changed.
 */
async function updateNodes(tx, groups) {
  const { KEEP_PROPERTIES } = require('../export/_file');
  // An update never touches pubkey: an own node's is this instance's, and a file that leaves it out mustn't clear it.
  const UPDATE_PROPERTIES = KEEP_PROPERTIES.filter((k) => k !== 'pubkey');
  const { LABELS } = require('../graph/_eventless');
  const keys = [];
  for (const [labels, all] of groups) {
    const others = LABELS.filter((l) => !labels.split(':').includes(l));
    for (const rows of chunks(all, BATCH)) {
      // The labels are LABELS (validated) and the property names KEEP_PROPERTIES: only plain names reach Cypher's text.
      const { rows: out } = await tx.run(
        `UNWIND $rows AS x
         MATCH (n:NostrEvent|TapestryNode {uuid: x.uuid})
         SET ${UPDATE_PROPERTIES.map((k) => `n.${k} = x.${k}`).join(', ')}, n.tapestryKey = x.key, n.created_at = coalesce(n.created_at, x.createdAt), n:TapestryNode:${labels}
         ${others.length ? `REMOVE ${others.map((l) => `n:${l}`).join(', ')}` : ''}
         RETURN count(n) AS made`,
        // Every kept property named in the row (none is uuid or key), null where the file has none, so the SET removes it.
        { rows: rows.map((r) => ({ ...Object.fromEntries(UPDATE_PROPERTIES.map((k) => [k, r.props[k] === undefined ? null : r.props[k]])), uuid: r.uuid, key: r.key, createdAt: r.createdAt === undefined ? null : r.createdAt })) },
      );
      const made = out.length ? Number(out[0].made) : 0;
      if (made !== rows.length) throw new Error(`the nodes labelled ${labels} were not all changed: ${made} of ${rows.length}`);
      await tx.run(
        `UNWIND $keys AS k
         MATCH (:TapestryNode {tapestryKey: k})-[:HAS_TAG]->(t:NostrEventTag)
         DETACH DELETE t`,
        { keys: rows.map((r) => r.key) },
      );
      await writeTags(tx, rows, labels);
      keys.push(...rows.map((r) => r.key));
    }
  }
  return keys;
}

/** The relationships between two of the file's nodes here that the file no longer has, by type, by address. */
async function removeRels(tx, rels) {
  const byType = new Map();
  for (const r of rels) { if (!byType.has(r.type)) byType.set(r.type, []); byType.get(r.type).push({ from: r.from, to: r.to }); }
  for (const [type, all] of byType) {
    for (const rows of chunks(all, BATCH)) {
      // The type is one the graph holds, checked as the file's are before it reaches Cypher's text.
      if (!/^[A-Z][A-Z0-9_]*$/.test(type)) throw new Error(`a relationship type that isn't a plain name: ${JSON.stringify(type)}`);
      const { rows: out } = await tx.run(
        `UNWIND $rows AS x
         MATCH (a:NostrEvent|TapestryNode {uuid: x.from})-[r:\`${type}\`]->(b:NostrEvent|TapestryNode {uuid: x.to})
         DELETE r
         RETURN count(r) AS gone`,
        { rows },
      );
      const gone = out.length ? Number(out[0].gone) : 0;
      if (gone < rows.length) throw new Error(`the ${type} relationships were not all removed: ${gone} of ${rows.length}`);
    }
  }
}

/** The left-out links to restore, grouped by type, from and to by key, in their direction. */
function restoreGroups(restores, keyOf) {
  const out = new Map();
  for (const r of restores) {
    const node = keyOf.get(r.node);
    const [from, to] = r.direction === 'in' ? [r.otherKey, node] : [node, r.otherKey];
    if (!out.has(r.type)) out.set(r.type, []);
    out.get(r.type).push({ from, to, props: {} });
  }
  return out;
}

/**
 * Relationships by type: CREATE for the file's new ones, MERGE for restored links, so an existing one isn't doubled, and
 * SET for one here already whose properties the file changes.
 */
async function writeRels(tx, groups, verb) {
  for (const [type, all] of groups) {
    for (const rows of chunks(all, BATCH)) {
      // The type matched ^[A-Z][A-Z0-9_]*$ (validated), so only a plain name reaches Cypher's text.
      const write = verb === 'SET'
        ? `MATCH (a)-[r:\`${type}\`]->(b) SET r = x.props`
        : `${verb} (a)-[r:\`${type}\`]->(b) ${verb === 'CREATE' ? 'SET r = x.props' : ''}`;
      const { rows: out } = await tx.run(
        `UNWIND $rows AS x
         MATCH (a:TapestryNode {tapestryKey: x.from})
         MATCH (b:TapestryNode {tapestryKey: x.to})
         ${write}
         RETURN count(r) AS made`,
        { rows },
      );
      const made = out.length ? Number(out[0].made) : 0;
      if (made < rows.length) throw new Error(`the ${type} relationships were not all written: ${made} of ${rows.length}`);
    }
  }
}

// ── after the commit ──
/**
 * Each listed node's stored Tapestry JSON brought in line with the graph by refreshFromGraph, one at a time, in order
 * (ADR firmware-from-file/0003 Decision 2) → { rebuilt: [{ key, name }], notRebuilt: [{ key, name, outcome, why }] }.
 * refreshed goes in rebuilt; kept or failed in notRebuilt; none (no deriver takes the node, so it owes the cache no
 * JSON) in neither. It never throws: the import has committed, so a derive step that won't load, or a refresh that
 * throws after all, is the node's failed outcome, never an error answer for a write that landed.
 */
async function refreshCopies(list) {
  const rebuilt = [];
  const notRebuilt = [];
  let refreshFromGraph;
  try {
    ({ refreshFromGraph } = require('../../../lib/tapestry-derive'));
  } catch (e) {
    const why = String((e && e.message) || e);
    return { rebuilt, notRebuilt: list.map(({ key, name }) => ({ key, name, outcome: 'failed', why })) };
  }
  for (const { key, name } of list) {
    let r;
    try { r = (await refreshFromGraph(key)) || {}; } catch (e) { r = { outcome: 'failed', why: String((e && e.message) || e) }; }
    if (r.outcome === 'refreshed') rebuilt.push({ key, name });
    else if (r.outcome !== 'none') notRebuilt.push({ key, name, outcome: r.outcome === 'kept' ? 'kept' : 'failed', why: r.why || (r.outcome === 'kept' ? null : 'the derive step answered no outcome') });
  }
  return { rebuilt, notRebuilt };
}

/** What landed, read back from the graph: the new nodes by label, and the relationships among them and the reused. */
async function landedOf(read, made, reused) {
  const F = require('./_file');
  const labels = [];
  const types = [];
  const ends = [...made, ...reused];
  for (const keys of chunks(made, BATCH)) {
    for (const r of await read('UNWIND $keys AS k MATCH (n:TapestryNode {tapestryKey: k}) RETURN labels(n) AS labels', { keys })) {
      labels.push(...(r.labels || []).filter((l) => l !== 'TapestryNode' && l !== 'NostrEvent'));
    }
    for (const r of await read(
      `UNWIND $keys AS k
       MATCH (:TapestryNode {tapestryKey: k})-[r]->(b:TapestryNode)
       WHERE type(r) <> 'HAS_TAG' AND b.tapestryKey IN $ends
       RETURN type(r) AS type`,
      { keys, ends },
    )) types.push(r.type);
  }
  for (const keys of chunks(reused, BATCH)) {
    for (const r of await read(
      `UNWIND $keys AS k
       MATCH (:TapestryNode {tapestryKey: k})-[r]->(b:TapestryNode)
       WHERE type(r) <> 'HAS_TAG' AND b.tapestryKey IN $made
       RETURN type(r) AS type`,
      { keys, made },
    )) types.push(r.type);
  }
  return { nodes: made.length, relationships: types.length, nodesByLabel: F.tally(labels), relationshipsByType: F.tally(types) };
}
