'use strict';
/**
 * import file — a tapestry file (docs/TAPESTRY_GRAPH_FILE.md), read into this instance under its own key, all or
 * nothing (story firmware-from-file #2; ADR firmware-from-file/0002). The other half of export file.
 *
 * A write with a file body (Decision 1), so it runs with `run` and keeps its own transaction and change entry, as
 * lifecycle seed-firmware does. The order of work (Decision 2):
 *   1–6. read the body and parse it; validate it; this instance's pubkey for the placeholder; each derived d-tag
 *        recomputed from its dParent; every address rewritten; a key minted for each node (_file.js, pure);
 *   7.   one read of what the graph holds at the file's addresses and its left-out links' far ends: an own node there
 *        refuses the file (already-here), another author's is reused (Decision 5). A dry run answers the plan here;
 *   8.   in one transaction: the concept lock, the same read again, the nodes and their tags, the relationships, the
 *        left-out links restored where their far end is here (Decision 7), and one change entry (Decision 9);
 *   9.   after the commit, each new node's value-store copy derived, as a best effort, and what landed read back.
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
const ALREADY_HERE = R('already-here', 409, 'One or more of this instance\'s own nodes is already at an address of the file, once its key is put in and derived addresses recomputed; the refusal names each, up to fifty, with its key and name');

module.exports = {
  group: 'import',
  name: 'file',
  kind: 'write',
  access: 'owner-and-admins',
  summary: 'Import a tapestry file (what export file writes) into this instance, under its own key',
  description: [
    'The body is a tapestry file, format tapestry-graph-file version 1 (docs/TAPESTRY_GRAPH_FILE.md), sent as application/octet-stream. Its nodes and relationships are made here, all or nothing, in one transaction: {{ASSISTANT_PUBKEY}} becomes this instance\'s assistant pubkey, each element\'s, set\'s and property\'s address is recomputed over its parent\'s address here (dParent), and each tapestry:{{KEY:<address>}} names the new node\'s key. A link the file left out is restored where this instance holds its other end.',
    'Nothing that is already here: a file with any node at an address of this instance\'s own nodes is refused (already-here), naming them. Another author\'s node already here is the same signed node, so the import links to it and reports it (already-here-reused). The imported nodes have no letter: nothing is signed or sent to any relay. With dryRun, it answers what it would do and changes nothing.',
    'From a shell inside the instance: `tapestry import file --dryRun < tapestry.json` previews, and `tapestry import file < tapestry.json` imports.',
  ].join('\n\n'),
  inputs: {
    // The query string's checker coerces "true" and "false" (src/operations/inputs.js, coerceTypes), so a boolean.
    dryRun: { schema: { type: 'boolean' }, required: false, description: 'Answer what the import would do — its counts and reports — and change nothing' },
  },
  body: { file: { contentTypes: ['application/octet-stream'], maxBytes: MAX_BYTES } },
  result: {
    description: 'What was imported, or would be: { dryRun, root: { address, key, name }, counts: { nodes, relationships, nodesByLabel, relationshipsByType, linksRestored, reused }, reports, change, landed, cacheOutOfDate }; a dry run has no change, landed or cacheOutOfDate',
    schema: { type: 'object' },
  },
  refusals: [BAD_FILE, UNKNOWN_VERSION, BAD_RECORD, TOO_BIG, NO_ASSISTANT_KEY, ALREADY_HERE],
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

    // 7. What is here already.
    const lookups = addressesToRead(doc);
    const existing = await heldAt((q, p) => graph.read(q, p), lookups);
    let p = F.plan(doc, { ta, existing, fileAddressOf });
    if (p.overlap.length) throw F.alreadyHere(p.overlap);
    const keyOf = keysOf(minted, p);
    if (inputs.dryRun === true) return F.answerOf(F.substituteKeys(doc, keyOf), p, { dryRun: true, keyOf });

    // 8. One transaction.
    const final = F.substituteKeys(doc, keyOf);
    const at = new Date().toISOString();
    const createdAt = Math.floor(Date.now() / 1000);
    const caller = context && context.caller;
    const { change, made } = await graph.writeTransaction(async (tx) => {
      // The lock every concept write takes first (Decision 2, step 8.1), as lifecycle seed-firmware takes it.
      await tx.run('MATCH (n:NostrEvent|TapestryNode {uuid: $uuid}) SET n.tapestryLock = true REMOVE n.tapestryLock', { uuid: `39998:${ta}:concept-header` });
      const now = await heldAt((q, params) => tx.read(q, params), lookups);
      const again = F.plan(final, { ta, existing: now, fileAddressOf });
      if (again.overlap.length) throw F.alreadyHere(again.overlap, { meanwhile: true });
      const arrived = again.reused.filter((x) => !p.reused.some((y) => y.node.address === x.node.address));
      if (arrived.length) throw F.alreadyHere(arrived.map((x) => ({ address: x.node.address, key: x.key, name: x.name })), { meanwhile: true });
      p = again;
      const keys = await writeNodes(tx, F.nodeGroups(p.toCreate, keyOf, createdAt));
      await writeRels(tx, F.relGroups(p.rels, keyOf), 'CREATE');
      await writeRels(tx, restoreGroups(p.restores, keyOf), 'MERGE');
      const changes = [{ change: 'nodes-added', count: keys.length, nodes: keys }, { change: 'relationships-added', count: p.rels.length }];
      if (p.restores.length) changes.push({ change: 'links-restored', count: p.restores.length });
      if (p.reused.length) changes.push({ change: 'nodes-reused', count: p.reused.length, nodes: p.reused.map((x) => x.key) });
      const { recordChange } = require('../../changes');
      return { change: await recordChange(tx, { at, caller, operation: 'import file', changes }), made: keys };
    });

    // 9. After the commit.
    const cacheOutOfDate = await deriveCopies(made);
    const landed = await landedOf((q, params) => graph.read(q, params), made, p.reused.map((x) => x.key));
    return F.answerOf(final, p, { dryRun: false, keyOf, change, landed, cacheOutOfDate });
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

const HELD = `UNWIND $addresses AS a
  MATCH (n:NostrEvent|TapestryNode {uuid: a})
  RETURN a AS address, n.tapestryKey AS key, coalesce(n.tapestryValue, n.name) AS name`;

/** Map(address → { key, name }) for each address a node of the graph holds. */
async function heldAt(read, addresses) {
  const out = new Map();
  for (const part of chunks(addresses, BATCH)) {
    for (const r of await read(HELD, { addresses: part })) if (!out.has(r.address)) out.set(r.address, { key: r.key, name: r.name || null });
  }
  return out;
}

/** Each node's key: the one minted, or for a reused node the key of the node already here. */
function keysOf(minted, p) {
  const out = new Map(minted);
  for (const x of p.reused) out.set(x.node.address, x.key);
  return out;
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
      const tagged = rows.filter((r) => r.tags.length).map((r) => ({ key: r.key, tags: r.tags }));
      const want = tagged.reduce((n, r) => n + r.tags.length, 0);
      if (!want) continue;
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
  }
  return keys;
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

/** Relationships by type: CREATE for the file's, MERGE for restored links, so an existing one isn't doubled. */
async function writeRels(tx, groups, verb) {
  for (const [type, all] of groups) {
    for (const rows of chunks(all, BATCH)) {
      // The type matched ^[A-Z][A-Z0-9_]*$ (validated), so only a plain name reaches Cypher's text.
      const { rows: out } = await tx.run(
        `UNWIND $rows AS x
         MATCH (a:TapestryNode {tapestryKey: x.from})
         MATCH (b:TapestryNode {tapestryKey: x.to})
         ${verb} (a)-[r:\`${type}\`]->(b)
         ${verb === 'CREATE' ? 'SET r = x.props' : ''}
         RETURN count(r) AS made`,
        { rows },
      );
      const made = out.length ? Number(out[0].made) : 0;
      if (made !== rows.length) throw new Error(`the ${type} relationships were not all written: ${made} of ${rows.length}`);
    }
  }
}

// ── after the commit ──
/** Each new node's value-store copy, derived as a best effort (as lifecycle seed-firmware's refreshCache) → failures. */
async function deriveCopies(keys) {
  let failed = 0;
  let derive;
  try {
    derive = require('../../../lib/tapestry-derive');
    if (!derive.registeredLabels().length) require('../../../lib/derivers').registerAll();
  } catch {
    return keys.length;
  }
  for (const key of keys) {
    try { if (!(await derive.deriveByKey(key))) failed++; } catch { failed++; }
  }
  return failed;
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
