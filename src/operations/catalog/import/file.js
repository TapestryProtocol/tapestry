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
const NOT_A_TAPESTRY = R('not-a-tapestry', 409, "The file's root address already holds a node on this instance that isn't a tapestry (and isn't a bare placeholder); nothing is imported");
const FIRMWARE_RECORD = R('firmware-record', 409, "The file holds a node at the address of this instance's installed-firmware record, which import file never writes; export the tapestry again with a current version of export file");
const FIRMWARE_LIST_UNAVAILABLE = R('firmware-list-unavailable', 409, "The instance's installed-firmware list is missing or could not be read, so import file can't tell which existing own nodes are part of the installed firmware and refuses to change existing nodes or relationships on a guess");
const HELD_BY_ANOTHER_TAPESTRY = R('held-by-another-tapestry', 409, 'An own node of the file would change an existing own node held by a different tapestry, part of the installed firmware, or belonging to no tapestry (other than a bare placeholder with no content), claim a node already held by another tapestry (even unchanged), leave a node with two holders at once, add, change or remove a relationship with neither end among the file\'s own nodes, or create, fill or re-key an own concept whose key an existing own concept outside this tapestry already holds at another address; the refusal lists every clash with address, key, name, conceptKey (for concepts), reason ("address" or "concept-key"), incomingAddress (for concept-key clashes), existingTapestry (or null when the node belongs to no tapestry or is part of the installed firmware), firmware (when part of the installed firmware), claim (when claiming a node another tapestry holds), why (of a claim: held, shared or base-first), and incomingTapestry. Nothing is imported');

module.exports = {
  group: 'import',
  name: 'file',
  kind: 'write',
  access: 'owner-only',
  summary: 'Import a tapestry file (what export file writes) into this instance, under its own key',
  description: [
    'The body is a tapestry file, format tapestry-graph-file version 1 (docs/TAPESTRY_GRAPH_FILE.md), sent as application/octet-stream. Its nodes and relationships are made here, all or nothing, in one transaction: the assistant-pubkey placeholder in the file becomes this instance\'s assistant pubkey, each element\'s, set\'s and property\'s address is recomputed over its parent\'s address here (dParent), and each tapestry: link the file wrote as a key placeholder for one of its addresses names the new node\'s key. A left-out link with at least one end among the file\'s own nodes is restored where this instance holds its other end; one with neither end among the file\'s own nodes is never made and is reported link-not-restored.',
    'A newer version of a tapestry already here updates it when its root names a tapestry here (a root that isn\'t here yet, or is only a bare placeholder, is new and allowed; a root naming any other existing node is refused not-a-tapestry). Each of this instance\'s own nodes owned by that tapestry keeps its key and takes the file\'s labels, kept properties and tags (and receives created_at when a bare placeholder is filled), and a relationship with at least one end among the file\'s own nodes becomes the file\'s (added, changed, or removed). A node the tapestry here brings that the file no longer holds is kept, and reported no-longer-in-file.',
    'Seeded firmware nodes are never a file\'s own (unchanged listings pass for live nodes; creating or filling a missing or bare-placeholder node at a seeded firmware address in state listed, or changing any firmware node or link between two firmware nodes, is refused as part of the installed firmware), and a file holding the installed-firmware record address is refused (firmware-record). A node already held by another tapestry on this instance never changes owner through a file: any tapestry in the file or already here gaining a direct hold on it (whether listed in graph.nodes, reached through a plain graph in graph.imports, or wired into its concept structure), or changing which tapestry holds it, is refused outright (changed or unchanged), while importing a base tapestry in graph.imports and carrying its nodes unchanged passes cleanly. A node that would get two holders at once, or go to a layer whose base arrives in the same file, is refused too, saying what to import first or name in graph.imports. A layer\'s own set under its base\'s concept, or its concept below the base\'s, is taken: those nodes become the base\'s, so a later version of the layer can\'t change them, and `handedOver` names each (dry run and real run). It also names each node of an arriving base that another tapestry already holds here. An element or a set the file adds under firmware\'s concept, or under one of a base already here, without its tapestry listing it in graph.nodes is taken and named in `notListed`: the tapestry can\'t change it later. When it belongs to no tapestry, import a version that lists it and leaves it unchanged, then the version that changes it. A file holding two concept headers by the same author with the same concept key is refused (bad-record); two by different authors are accepted. A hand-made concept belonging to no tapestry that a tapestry comes to hold unchanged, whole or in part, is named in `takenOverConcepts` (dry run and real run), and `tapestries` (`added` and `updated`) names every tapestry the file adds or updates. Another author\'s node already here is reused untouched (already-here-reused). The imported nodes have no letter: nothing is signed or sent to any relay. With dryRun, it answers what it would do and changes nothing.',
    'From a shell inside the instance: `tapestry import file --dryRun < tapestry.json` previews, and `tapestry import file < tapestry.json` imports.',
  ].join('\n\n'),
  inputs: {
    // The query string's checker coerces "true" and "false" (src/operations/inputs.js, coerceTypes), so a boolean.
    dryRun: { schema: { type: 'boolean' }, required: false, description: 'Answer what the import would do — its counts and reports — and change nothing' },
  },
  body: { file: { contentTypes: ['application/octet-stream'], maxBytes: MAX_BYTES } },
  result: {
    description: 'What was imported, or would be: { dryRun, root: { address, key, name }, tapestries: { added, updated }, takenOverConcepts, handedOver, notListed, counts: { nodes, changed, unchanged, relationships, relationshipsRemoved, relationshipsChanged, nodesByLabel, relationshipsByType, linksRestored, reused }, changed, reports, change, landed, cacheOutOfDate, cacheRebuilt, cacheNotRebuilt }; tapestries.added and tapestries.updated name in plain words every tapestry the file adds or updates (unchanged carried bases are neither); takenOverConcepts names each hand-made concept belonging to no tapestry that a tapestry comes to hold through the file, with `parts` when it comes to hold only some of its nodes; handedOver names each node a tapestry of the file holds that belongs to another tapestry from this import on, from and to, and only the other\'s file can change it later (named when it comes to be so, and on every import while the other is neither in the file nor imported by the file\'s tapestry); notListed names each node of the file that its tapestry doesn\'t list in graph.nodes and so can\'t change later: one that belongs to no tapestry after the import (holder null; named on every import while it is so) or one made here under a concept of a tapestry already here (holder), with what to do in words; counts.nodes and relationships are what is made, nodesByLabel and relationshipsByType count those; a dry run has no change, landed, cacheOutOfDate, cacheRebuilt or cacheNotRebuilt; each item of `changed` is one node here that the file changes, with its address, key, name and what. After the commit the import rebuilds the stored Tapestry JSON of each node made, changed, or at either end of a relationship added, removed or restored (ADR firmware-from-file/0003): cacheRebuilt lists each node rebuilt from the graph, by key and name; cacheNotRebuilt each it could not bring in line, by key, name, outcome and why, outcome being kept (the stored entry may hold what the graph does not, so it was left exactly as it was) or failed (the rebuild failed; the old entry stays); cacheOutOfDate counts cacheNotRebuilt',
    schema: {
      type: 'object',
      properties: {
        dryRun: { type: 'boolean' },
        root: { type: 'object', properties: { address: { type: 'string' }, key: { type: ['string', 'null'] }, name: { type: ['string', 'null'] } } },
        tapestries: {
          type: 'object',
          properties: {
            added: { type: 'array', items: { type: 'object', properties: { address: { type: 'string' }, key: { type: ['string', 'null'] }, name: { type: ['string', 'null'] }, words: { type: 'string' } } } },
            updated: { type: 'array', items: { type: 'object', properties: { address: { type: 'string' }, key: { type: ['string', 'null'] }, name: { type: ['string', 'null'] }, words: { type: 'string' } } } },
          },
        },
        takenOverConcepts: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              address: { type: 'string' },
              key: { type: ['string', 'null'] },
              name: { type: ['string', 'null'] },
              conceptKey: { type: ['string', 'null'] },
              tapestry: { type: 'object', properties: { address: { type: 'string' }, name: { type: ['string', 'null'] } } },
              parts: { type: 'array', items: { type: 'object', properties: { address: { type: 'string' }, key: { type: ['string', 'null'] }, name: { type: ['string', 'null'] }, part: { type: 'string', enum: ['core node', 'superset', 'set', 'property'] } } } },
              words: { type: 'string' },
            },
          },
        },
        handedOver: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              address: { type: 'string' },
              key: { type: ['string', 'null'] },
              name: { type: ['string', 'null'] },
              from: { type: 'object', properties: { address: { type: 'string' }, name: { type: ['string', 'null'] } } },
              to: { type: 'object', properties: { address: { type: 'string' }, name: { type: ['string', 'null'] } } },
              words: { type: 'string' },
            },
          },
        },
        notListed: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              address: { type: 'string' },
              key: { type: ['string', 'null'] },
              name: { type: ['string', 'null'] },
              holder: { type: ['object', 'null'], properties: { address: { type: 'string' }, name: { type: ['string', 'null'] } } },
              words: { type: 'string' },
            },
          },
        },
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
  refusals: [BAD_FILE, UNKNOWN_VERSION, BAD_RECORD, TOO_BIG, NO_ASSISTANT_KEY, ALREADY_HERE, NOT_A_TAPESTRY, FIRMWARE_RECORD, FIRMWARE_LIST_UNAVAILABLE, HELD_BY_ANOTHER_TAPESTRY],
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
    const dupAfterRewrite = F.duplicateConceptKeyProblems(doc);
    if (dupAfterRewrite.length) throw F.badRecord(dupAfterRewrite);
    const fwReader = require('../../../lib/installedFirmware');
    if (doc.nodes.some((n) => fwReader.isInstalledRecordAddress(n.address))) {
      const recordAddr = fwReader.listAddress();
      throw refusal(
        FIRMWARE_RECORD.code,
        `This file holds a node at the address of this instance's installed-firmware record (${recordAddr}), which import file never writes. Export the tapestry again with a current version of export file, which leaves the installed-firmware record out. ${NOTHING}`,
      );
    }
    const fileAddressOf = new Map(doc.nodes.map((n, i) => [n.address, parsed.nodes[i].address]));
    const minted = await mintKeys(doc, inputs.dryRun === true);

    // 7. What is here already: root validation, ownership, firmware lock, claims, clashes, left-out link ownership,
    //    and the plan of what would change. Each node held here keeps its key.
    const lookups = addressesToRead(doc);
    const readG = (q, params) => graph.read(q, params);
    const existing = await heldAt(readG, lookups);
    const keyOf = keysOf(minted, doc, existing);
    const final = F.substituteKeys(doc, keyOf);
    const stateHere = await look(readG, final, existing, ta);
    const prePlan = F.plan(final, { ta, fileAddressOf, dropped: [], ...stateHere });
    const checked = await checkClashes(readG, final, existing, prePlan, ta);
    if (checked.clashes.length) throw F.heldByAnotherTapestry(checked.clashes);
    const dropped = await droppedOf(readG, final, existing, checked.selfScopeResult);
    let p = F.plan(final, { ta, fileAddressOf, dropped, fileOwnNodes: checked.fileOwnNodes, ...stateHere });
    let tapestries = tapestrySummaryOf(final, existing, keyOf, checked, p);
    let { takenOverConcepts, handedOver, notListed } = checked;
    if (inputs.dryRun === true) return F.answerOf(final, p, { dryRun: true, keyOf, tapestries, takenOverConcepts, handedOver, notListed });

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
      p = F.plan(final, { ta, fileAddressOf, dropped: txDropped, fileOwnNodes: txCheck.fileOwnNodes, ...txLook });
      tapestries = tapestrySummaryOf(final, now, keyOf, txCheck, p);
      ({ takenOverConcepts, handedOver, notListed } = txCheck);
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
    const { rebuilt, notRebuilt } = await require('../graph/_refresh').refreshCopies(list);
    const landed = await landedOf(readG, made, p.reused.map((x) => x.key));
    return F.answerOf(final, p, { dryRun: false, keyOf, tapestries, takenOverConcepts, handedOver, notListed, change, landed, cacheOutOfDate: notRebuilt.length, cacheRebuilt: rebuilt, cacheNotRebuilt: notRebuilt });
  },
};

/**
 * A key for each node of the file. On firmware v2 they are the next numbers of `local`, taken in a transaction of their
 * own, since links are given them before the import writes: what an import then doesn't use is never given again. A dry
 * run takes none, and shows those it would get.
 */
async function mintKeys(doc, dryRun) {
  const F = require('./_file');
  if (!require('../../../lib/installedFirmware').isV2()) return F.mintKeys(doc);
  const L = require('../lifecycle/_local');
  const graph = require('../../graph');
  const n = doc.nodes.length;
  let keys;
  if (dryRun) {
    const now = await L.counter((q, params) => graph.read(q, params));
    const next = now ? now.next : require('../../../lib/tapestry-key-cypher').LOCAL_FIRST;
    keys = doc.nodes.map((_, i) => `${L.LOCAL}#${next + i}`);
  } else keys = n ? await graph.writeTransaction((tx) => L.reserve(tx, n)) : [];
  return new Map(doc.nodes.map((x, i) => [x.address, keys[i]]));
}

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
 * A bare placeholder: a NostrEvent with no created_at, no name/tapestryValue, no content, and no HAS_TAG tags.
 * Shared with export/_scope.js so filled placeholders stay protected and exportable.
 */
const isPlaceholderRow = (r) => require('../export/_scope').isBarePlaceholder(r);

const HELD = `UNWIND $addresses AS a
  MATCH (n:NostrEvent|TapestryNode {uuid: a})
  OPTIONAL MATCH (n)-[:HAS_TAG]->(t:NostrEventTag)
  RETURN a AS address, n.tapestryKey AS key, coalesce(n.tapestryValue, n.name) AS name,
         n.name AS rawName, n.tapestryValue AS tapestryValue, n.content AS content,
         labels(n) AS labels, n.created_at AS createdAt, count(t) AS tagCount`;

/** Map(address → { key, name, placeholder }) for each address a node of the graph holds. */
async function heldAt(read, addresses) {
  const out = new Map();
  for (const part of chunks(addresses, BATCH)) {
    for (const r of await read(HELD, { addresses: part })) {
      if (!out.has(r.address)) {
        const placeholder = isPlaceholderRow({
          labels: r.labels,
          created_at: r.createdAt,
          name: r.rawName,
          tapestryValue: r.tapestryValue,
          content: r.content,
          tagCount: r.tagCount,
        });
        out.set(r.address, { key: r.key, name: r.name || null, placeholder });
      }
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
 * A tapestry's own scope rooted at `rootKey` on this instance, by how it holds each node (import/_ownership.js says
 * what counts above what): `direct` is what it lists or its own concepts are made of, `structural` the part of `direct`
 * that is the tapestry node itself or its concepts' headers, core nodes, supersets, sets and property trees, and
 * `inSets` every element of its concepts' sets, which it may also list. It leaves out any separate tapestry in
 * `graph.imports` and any seeded firmware node, and never walks through a firmware concept.
 * → { all, facts, addresses, direct, structural, inSets, listedNodes, importedTapestries, notFoundAddresses, factByAddress }.
 */
async function tapestryScope(read, rootKey, own, { firmwareNodes = new Set(), firmwareConcepts = new Set() } = {}) {
  const Sc = require('../export/_scope');
  const found = await Sc.scopeOf(read, {
    form: 'graph',
    key: rootKey,
    own,
    excludeImportedTapestries: true,
    excludeFirmware: firmwareNodes,
    excludeFirmwareConcepts: firmwareConcepts,
    trackDetails: true,
  });
  const facts = new Map(found.facts);
  const directKeys = new Set(found.directKeys);
  const structuralKeys = new Set(found.structuralKeys);
  const gatheredKeys = new Set(found.gatheredKeys);
  const allSet = new Set(found.keys);
  // Only ConceptHeaders have property trees, and a tree is held the way its header is.
  const directHeaderKeys = found.keys.filter((k) => {
    const f = facts.get(k);
    return directKeys.has(k) && f && Array.isArray(f.labels) && f.labels.includes('ConceptHeader');
  });
  const gatheredHeaderKeys = found.keys.filter((k) => {
    const f = facts.get(k);
    return gatheredKeys.has(k) && f && Array.isArray(f.labels) && f.labels.includes('ConceptHeader');
  });
  const structuralHeaderKeys = directHeaderKeys.filter((k) => structuralKeys.has(k));
  const directTrees = directHeaderKeys.length ? await Sc.propertyTreesOf(read, directHeaderKeys) : [];
  const structuralTrees = new Set(structuralHeaderKeys.length === directHeaderKeys.length
    ? directTrees
    : (structuralHeaderKeys.length ? await Sc.propertyTreesOf(read, structuralHeaderKeys) : []));
  const gatheredTrees = gatheredHeaderKeys.length ? await Sc.propertyTreesOf(read, gatheredHeaderKeys) : [];
  const missingTrees = [...new Set([...directTrees, ...gatheredTrees])].filter((k) => !facts.has(k));
  if (missingTrees.length) {
    for (const [k, f] of await Sc.factsOf(read, missingTrees)) facts.set(k, f);
  }
  for (const k of directTrees) {
    const f = facts.get(k);
    if (Sc.isOwn(f, own) && !(f.uuid && firmwareNodes.has(f.uuid))) {
      allSet.add(k);
      directKeys.add(k);
      if (structuralTrees.has(k)) structuralKeys.add(k);
    }
  }
  for (const k of gatheredTrees) {
    const f = facts.get(k);
    if (Sc.isOwn(f, own) && !(f.uuid && firmwareNodes.has(f.uuid))) {
      allSet.add(k);
      gatheredKeys.add(k);
    }
  }
  const all = [...allSet];
  const addresses = new Set();
  const direct = new Set();
  const structural = new Set();
  const inSets = new Set();
  const listedNodes = new Set();
  const factByAddress = new Map();
  for (const k of all) {
    const f = facts.get(k);
    if (!Sc.canBeLetter(f) || !f.uuid || firmwareNodes.has(f.uuid)) continue;
    addresses.add(f.uuid);
    if (!factByAddress.has(f.uuid)) factByAddress.set(f.uuid, f);
    if (structuralKeys.has(k)) structural.add(f.uuid);
    if (gatheredKeys.has(k)) inSets.add(f.uuid);
    if (directKeys.has(k)) direct.add(f.uuid);
  }
  for (const k of found.listedNodeKeys || []) {
    const f = facts.get(k);
    if (Sc.canBeLetter(f) && f.uuid && !firmwareNodes.has(f.uuid)) listedNodes.add(f.uuid);
  }
  const importedTapestries = new Set();
  for (const k of found.importedTapestryKeys) {
    const f = facts.get(k);
    if (f && f.uuid) importedTapestries.add(f.uuid);
  }
  return { all, facts, addresses, direct, structural, inSets, listedNodes, importedTapestries, notFoundAddresses: found.notFoundAddresses || new Set(), factByAddress };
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
     RETURN h.tapestryKey AS key, h.uuid AS uuid, h.name AS rawName, h.tapestryValue AS tapestryValue,
            coalesce(h.tapestryValue, h.name) AS name, h.content AS content,
            labels(h) AS labels, h.created_at AS createdAt,
            COUNT { MATCH (h)-[:HAS_TAG]->(:NostrEventTag) } AS tagCount,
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
    if (isPlaceholderRow({
      labels: r0.labels,
      created_at: r0.createdAt,
      name: r0.rawName,
      tapestryValue: r0.tapestryValue,
      content: r0.content,
      tagCount: r0.tagCount,
    })) continue;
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

/** Existing tapestry-concept sets (superset + child sets) for recognizing thread membership across left-out links. */
async function existingTapestrySetAddresses(read, ta) {
  const fwReader = require('../../../lib/installedFirmware');
  const tapHeader = fwReader.conceptAddress('tapestry');
  const R = fwReader.rel();
  const out = new Set();
  if (!tapHeader) return out;
  const initRows = await read(
    `MATCH (:TapestryNode {uuid: $tapHeader})-[:\`${R.INIT}\`]->(s:TapestryNode)
     WHERE s.uuid IS NOT NULL
     RETURN DISTINCT s.uuid AS uuid`,
    { tapHeader },
  );
  let frontier = [];
  for (const r of initRows) {
    if (r.uuid && !out.has(r.uuid)) {
      out.add(r.uuid);
      frontier.push(r.uuid);
    }
  }
  const supAddr = `39999:${ta}:tapestry-superset`;
  if (!out.has(supAddr)) {
    out.add(supAddr);
    frontier.push(supAddr);
  }
  for (let depth = 0; depth < 6 && frontier.length; depth += 1) {
    const next = [];
    for (const part of chunks(frontier, BATCH)) {
      const rows = await read(
        `UNWIND $uuids AS u
         MATCH (:TapestryNode {uuid: u})-[:\`${R.PROP}\`]->(s:TapestryNode)
         WHERE s.uuid IS NOT NULL
         RETURN DISTINCT s.uuid AS uuid`,
        { uuids: part },
      );
      for (const r of rows) {
        if (r.uuid && !out.has(r.uuid)) {
          out.add(r.uuid);
          next.push(r.uuid);
        }
      }
    }
    frontier = next;
  }
  return out;
}

/**
 * Full ownership, root, firmware, claim, clash, and takeover analysis (step 7 and again inside step 8's transaction).
 * Returns `{ selfScopeResult, clashes, fileOwnNodes, fileTapestries, scopeByAddr, rootExists, takenOverConcepts,
 * handedOver, notListed }`.
 */
async function checkClashes(read, doc, existing, prePlan, ta) {
  const F = require('./_file');
  const O = require('./_ownership');
  const Sc = require('../export/_scope');
  const fwReader = require('../../../lib/installedFirmware');
  const own = require('../../reads').ownKeys();
  const R = fwReader.rel();

  // 1. Root validation: if doc.root already exists here and is not a bare placeholder, it MUST be a tapestry.
  const rootHeld = existing.get(doc.root);
  const rootExists = !!(rootHeld && !rootHeld.placeholder);
  if (rootExists) {
    const okTapestry = typeof rootHeld.key === 'string' && (await Sc.isTapestry(read, rootHeld.key));
    if (!okTapestry) {
      const label = rootHeld.name ? `"${rootHeld.name}" (${doc.root})` : doc.root;
      throw refusal(
        NOT_A_TAPESTRY.code,
        `This file's root (${label}) already exists on this instance and is not a tapestry. Only a tapestry root can be updated by import file. ${NOTHING}`,
      );
    }
  }

  // 2. Seeded firmware state & addresses. Never let a change through on a guess when unlisted or unread.
  const fwState = fwReader.firmwareState();
  const isUnlisted = fwState === 'unlisted' || fwState === 'unread';
  const firmwareNodes = fwState === 'listed' ? fwReader.installed().nodes : new Set();
  const firmwareConcepts = fwState === 'listed'
    ? new Set(fwReader.concepts().map((c) => c.address).filter(Boolean))
    : new Set();

  const addedBetweenExisting = prePlan.rels.filter((r) => {
    const a = existing.get(r.from);
    const b = existing.get(r.to);
    return !!(a && !a.placeholder && b && !b.placeholder
      && (r.from.split(':')[1] === ta || r.to.split(':')[1] === ta));
  });
  const changesNonPlaceholder = prePlan.toChange.some((x) => {
    const h = existing.get(x.node.address);
    return !!(h && !h.placeholder);
  });
  if (isUnlisted && (changesNonPlaceholder || prePlan.relsRemoved.length || prePlan.relsChanged.length || addedBetweenExisting.length)) {
    const u = fwReader.unlisted();
    const msg = fwState === 'unread'
      ? "The installed firmware hasn't been read in this process, so this instance's own nodes can't be told from firmware's. Check that Neo4j is reachable and run `tapestry import file` again (or run `tapestry lifecycle migrate --migration installed-firmware-list` if the installed-firmware list is missing)."
      : ((u && u.message) || "This instance's installed-firmware list is unavailable, so existing nodes cannot be changed safely.");
    throw refusal(FIRMWARE_LIST_UNAVAILABLE.code, `${msg} ${NOTHING}`);
  }

  // 3. Load existing own tapestries and identify tapestries in the arriving file.
  const allTapestries = await Sc.existingTapestries(read, own);
  const existingTapestryAddrs = new Set(allTapestries.map((t) => t.address));
  const hasThreadLeftOut = (Array.isArray(doc.reports) ? doc.reports : []).some(
    (r) => r && r.report === 'left-out-link' && (r.type === R.INIT || r.type === R.PROP || r.type === R.TERM),
  );
  const hasThreadRel = hasThreadLeftOut || doc.relationships.some((r) => r.type === R.PROP || r.type === R.TERM);
  const existingTapestrySets = hasThreadRel ? await existingTapestrySetAddresses(read, ta) : new Set();
  const initialFileTapestries = O.tapestriesInFile(doc, ta, { existingTapestryAddrs, existingTapestrySets });
  const hasNonTapGraph = doc.nodes.some((n) => {
    if (n.address.split(':')[1] !== ta) return false;
    const jTag = (n.tags || []).find((t) => t[0] === 'json');
    const j = jTag ? Sc.inlineJson(jTag[1]) : null;
    const g = j && j.graph && typeof j.graph === 'object' && !Array.isArray(j.graph) ? j.graph : null;
    return !!(g && (Sc.listed(g.nodes).length || Sc.listed(g.imports).length));
  });
  const hasExistingOwnNode = doc.nodes.some((n) => {
    const h = existing.get(n.address);
    return n.address.split(':')[1] === ta && h && !h.placeholder;
  });
  const hasLeftOutExisting = (Array.isArray(doc.reports) ? doc.reports : []).some(
    (r) => r && r.report === 'left-out-link' && (existing.has(r.node) || existing.has(r.other)),
  );
  const incomingConceptNodes = [];
  for (const n of doc.nodes) {
    if (n.address.split(':')[1] !== ta) continue;
    const ck = F.conceptKeyOfNode(n);
    if (ck) incomingConceptNodes.push({ node: n, ck });
  }
  const existingConcepts = incomingConceptNodes.length ? await ownConceptHeaders(read, ta) : [];
  const conceptByAddr = new Map();
  for (const c of existingConcepts) if (c.uuid && !conceptByAddr.has(c.uuid)) conceptByAddr.set(c.uuid, c);
  const hasKeyOverlap = existingConcepts.some((c) => incomingConceptNodes.some(
    ({ node: n, ck }) => c.oKey === ck && c.uuid && c.uuid !== n.address && F.shouldCheckConceptKey(n, existing, conceptByAddr, ck),
  ));

  const scopeByAddr = new Map();
  const needScopes = rootExists || hasExistingOwnNode || hasKeyOverlap || hasLeftOutExisting || hasNonTapGraph
    || initialFileTapestries.some((ft) => ft.listedNodes.length || ft.listedImports.length);
  if (needScopes && allTapestries.length) {
    for (const t of allTapestries) {
      scopeByAddr.set(t.address, await tapestryScope(read, t.key, own, { firmwareNodes, firmwareConcepts }));
    }
  }
  const selfScopeResult = rootExists ? (scopeByAddr.get(doc.root) || null) : null;

  // 4. Tie-breaker stopgap over what the instance holds (src/operations/catalog/import/_ownership.js).
  const before = O.createTieBreaker({ tapestries: allTapestries, scopeByAddr });

  const ownedByRoot = new Set();
  if (rootExists && selfScopeResult) {
    for (const addr of selfScopeResult.addresses) {
      if (firmwareNodes.has(addr)) continue;
      const { winners } = before.resolveHolders(addr);
      if (winners.length === 1 && winners[0].address === doc.root) ownedByRoot.add(addr);
    }
  }

  // 5. The file's own nodes (instance-owned by root, plus new or bare-placeholder own-author nodes made by this file,
  //    never firmware nodes).
  const fileOwnNodes = new Set(ownedByRoot);
  for (const n of doc.nodes) {
    if (n.address.split(':')[1] !== ta || firmwareNodes.has(n.address)) continue;
    const h = existing.get(n.address);
    if (!h || h.placeholder) fileOwnNodes.add(n.address);
  }

  // Compute the exact left-out links this import will restore (respecting fileOwnNodes), then discover file tapestries
  // including any node wired into the tapestry class thread by a restored left-out link.
  const restoredLinks = prePlan.restores.filter((r) => fileOwnNodes.has(r.node) || fileOwnNodes.has(r.other));
  const fileTapestries = restoredLinks.length
    ? O.tapestriesInFile(doc, ta, { existingTapestryAddrs, existingTapestrySets, restoredLinks })
    : initialFileTapestries;

  // 6. Link changes: any link with >= 1 end in fileOwnNodes is the file's own (add, change, remove allowed);
  //    a link with neither end in fileOwnNodes is refused.
  //    A node that isn't the file's own and differs only in the tags naming its sets stays as it is here.
  const wouldChange = new Set(prePlan.toChange.filter((x) => !x.setTagsOnly || fileOwnNodes.has(x.node.address)).map((x) => x.node.address));
  for (const r of [...prePlan.relsRemoved, ...prePlan.relsChanged, ...addedBetweenExisting]) {
    if (fileOwnNodes.has(r.from) || fileOwnNodes.has(r.to)) continue;
    if (r.from.split(':')[1] === ta) wouldChange.add(r.from);
    if (r.to.split(':')[1] === ta) wouldChange.add(r.to);
  }

  // 7. Ownership preservation over the virtual post-import graph (standalone rule in _ownership.js).
  const nodeByAddr = new Map(doc.nodes.map((n) => [n.address, n]));
  const hasSimWork = allTapestries.length > 0 || fileTapestries.length > 0;
  const sim = hasSimWork
    ? await O.simulateAfterScopes(read, {
      doc, ta, existing, prePlan, restoredLinks, allTapestries, fileTapestries, scopeByAddr, firmwareNodes, firmwareConcepts,
    })
    : { afterTapestries: [], afterScopeByAddr: new Map(), affectedAddrs: new Set() };
  const after = O.createTieBreaker({ tapestries: sim.afterTapestries, scopeByAddr: sim.afterScopeByAddr });
  const claims = allTapestries.length || fileTapestries.length > 1
    ? O.findOwnershipTransfers({
      doc, ta, rootExists, existing, nodeByAddr, conceptByAddr, firmwareNodes, allTapestries, fileTapestries,
      scopeByAddr, before, afterTapestries: sim.afterTapestries, afterScopeByAddr: sim.afterScopeByAddr, after,
      affectedAddrs: sim.affectedAddrs,
    })
    : [];

  const rivalHoldersOf = (addr) => before.resolveHolders(addr).winners.filter((h) => h.address !== doc.root);
  const clashes = F.findClashes(doc, {
    ta, existing, wouldChange, ownedByRoot, firmwareNodes, rivalHoldersOf, claims, existingConcepts,
  });

  // 8. What an accepted file moves between holders, for the answer (import/_takeovers.js).
  let takenOverConcepts = [];
  let handedOver = [];
  let notListed = [];
  if (!clashes.length && sim.afterTapestries.length) {
    const T = require('./_takeovers');
    const conceptKeyAt = (u) => (conceptByAddr.get(u) && conceptByAddr.get(u).oKey)
      || (nodeByAddr.get(u) ? F.conceptKeyOfNode(nodeByAddr.get(u)) : null) || null;
    takenOverConcepts = await T.takenOverConceptsOf(read, { ta, firmwareNodes, before, after, sim, conceptKeyAt });
    handedOver = T.handedOverOf({ ta, firmwareNodes, existing, nodeByAddr, before, after, sim, fileTapestries });
    notListed = T.notListedOf({
      doc, ta, firmwareNodes, firmwareKnown: !isUnlisted, existing, after, hereBefore: new Set(allTapestries.map((t) => t.address)), fileTapestries,
    });
  }

  return { selfScopeResult, clashes, fileOwnNodes, fileTapestries, scopeByAddr, rootExists, takenOverConcepts, handedOver, notListed };
}

/** Tapestries the file adds or updates (plain words for dry run and real run; unchanged carried bases are neither). */
function tapestrySummaryOf(doc, existing, keyOf, checked, p) {
  const added = [];
  const updated = [];
  const anyFileChange = p.toCreate.length > 0 || p.toChange.length > 0
    || p.rels.length > 0 || p.relsRemoved.length > 0 || p.relsChanged.length > 0 || p.restores.length > 0;
  const touched = new Set([
    ...p.toCreate.map((n) => n.address),
    ...p.toChange.map((x) => x.node.address),
    ...p.rels.flatMap((r) => [r.from, r.to]),
    ...p.relsRemoved.flatMap((r) => [r.from, r.to]),
    ...p.relsChanged.flatMap((r) => [r.from, r.to]),
    ...p.restores.flatMap((r) => [r.node, r.other]),
  ]);
  const rootDirect = checked.rootExists ? (checked.scopeByAddr.get(doc.root)?.direct || new Set()) : new Set();

  for (const ft of checked.fileTapestries) {
    const h = existing.get(ft.address);
    const label = ft.name ? `"${ft.name}" (${ft.address})` : ft.address;
    if (!h || h.placeholder) {
      added.push({
        address: ft.address,
        key: keyOf.get(ft.address) || null,
        name: ft.name || null,
        words: `Adds the tapestry ${label}.`,
      });
    } else if (ft.address === doc.root) {
      if (anyFileChange) {
        updated.push({
          address: ft.address,
          key: keyOf.get(ft.address) || h.key || null,
          name: ft.name || h.name || null,
          words: `Updates the tapestry ${label} already on this instance.`,
        });
      }
    } else if (rootDirect.has(ft.address)) {
      const sc = checked.scopeByAddr.get(ft.address);
      const subChanged = sc && ([...sc.addresses].some((a) => touched.has(a))
        || ft.listedNodes.some((a) => touched.has(a))
        || ft.listedImports.some((a) => touched.has(a)));
      if (subChanged) {
        updated.push({
          address: ft.address,
          key: keyOf.get(ft.address) || h.key || null,
          name: ft.name || h.name || null,
          words: `Updates the tapestry ${label} already on this instance.`,
        });
      }
    }
  }
  return { added, updated };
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

module.exports._readers = { heldAt, ownConceptHeaders };
