/**
 * Neo4j event sync API endpoints.
 *
 * GET /api/neo4j/event-check?uuid=<uuid>
 *   Check if an event exists in Neo4j and compare with strfry.
 *
 * POST /api/neo4j/event-update
 *   Body: { uuid } — update/import an event in Neo4j from strfry
 *
 * Neo4j is reached through the Bolt driver (src/lib/neo4j-driver.js; ADR security-auth-exposure/0010). The request's
 * uuid is the query parameter $uuid, never part of a query's text.
 */
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const { classifyBValue } = require('../../lib/bValueForms');
const { keyNode } = require('../../lib/tapestry-key-cypher');
const { answerFailure, fixedFailure } = require('../../lib/answer-failure');
const { confPath, dataPath } = require('../../lib/instance-paths');
const firmware = require('../../lib/routeFirmware');
const firmwareLock = require('../../lib/routeFirmwareLock');

/**
 * Resolve the local Tapestry Assistant pubkey without triggering getConfigFromFile's bash fallback
 * when brainstorm.conf does not declare BRAINSTORM_RELAY_PUBKEY (preserves zero-extra-shell guarantee).
 * Stopgap: replaced when getConfigFromFile drops its bash fallback so firmware.getTAPubkey() never
 * spawns a shell. Callers must fail closed when this returns null.
 */
function readTAPubkeyQuiet() {
  if (process.env.TA_PUBKEY) return firmware.getTAPubkey();
  try {
    const conf = confPath();
    if (fs.existsSync(conf)) {
      const content = fs.readFileSync(conf, 'utf8');
      if (content.includes('BRAINSTORM_RELAY_PUBKEY') || /(?:^|\n)\s*(?:source|\.)\s/.test(content)) {
        return firmware.getTAPubkey();
      }
      const keysPath = path.join(dataPath('secure-keys'), 'tapestry-assistant.json');
      if (fs.existsSync(keysPath)) {
        const keys = JSON.parse(fs.readFileSync(keysPath, 'utf8'));
        if (keys && typeof keys.pubkey === 'string' && /^[0-9a-f]{64}$/.test(keys.pubkey)) return keys.pubkey;
      }
      return null;
    }
  } catch {
    // Fall through to standard lookup
  }
  return firmware.getTAPubkey();
}

// The driver helper, required when called and never when this file loads (ADR 0010 Decision 9).
const driver = () => require('../../lib/neo4j-driver');

// What a route answers when Neo4j or strfry fails: one fixed sentence (ADR security-auth-exposure/0008).
const CHECK_FAILED = 'Could not read the event from Neo4j.';
const UPDATE_FAILED = 'Could not update the event in Neo4j.';
const UUIDS_FAILED = 'Could not read event uuids from Neo4j.';

const EVENT_CHECK = 'MATCH (e:NostrEvent|TapestryNode {uuid: $uuid}) RETURN e.id AS id, e.created_at AS created_at, e.uuid AS uuid, e.name AS name LIMIT 1';
const EVENT_NODE = 'MATCH (e:NostrEvent|TapestryNode {uuid: $uuid}) RETURN e.id AS id, e.created_at AS created_at LIMIT 1';
const DELETE_TAGS = 'MATCH (e:NostrEvent|TapestryNode {uuid: $uuid})-[r:HAS_TAG]->(t:NostrEventTag) DETACH DELETE t';
const EVENT_UUIDS = 'MATCH (n:NostrEvent) RETURN n.uuid AS uuid';

const READ_TIMEOUT = { timeout: 15000 };
const IMPORT_TIMEOUT = { timeout: 30000 };

function esc(str) {
  if (str === null || str === undefined) return '';
  return String(str).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

/**
 * Scan strfry for events.
 */
function strfryScan(filter) {
  return new Promise((resolve, reject) => {
    const safeFilter = JSON.stringify(filter).replace(/'/g, "'\\''");
    exec(`strfry scan '${safeFilter}'`, { maxBuffer: 10 * 1024 * 1024 }, (error, stdout) => {
      if (error) return reject(error);
      const events = [];
      for (const line of stdout.trim().split('\n')) {
        if (!line) continue;
        try { events.push(JSON.parse(line)); } catch {}
      }
      resolve(events);
    });
  });
}

/**
 * Look up an event in strfry by uuid.
 */
async function findInStrfry(uuid) {
  if (uuid.match(/^(9998|39998|9999|39999):/)) {
    const parts = uuid.split(':');
    const kind = parseInt(parts[0], 10);
    const pubkey = parts[1];
    const dTag = parts.slice(2).join(':');
    const events = await strfryScan({ kinds: [kind], authors: [pubkey], '#d': [dTag] });
    return events[0] || null;
  }
  // Non-replaceable: lookup by id
  const events = await strfryScan({ ids: [uuid] });
  return events[0] || null;
}

/**
 * GET /api/neo4j/event-check?uuid=<uuid>
 */
async function handleEventCheck(req, res) {
  try {
    const uuid = req.query.uuid;
    if (!uuid) return res.status(400).json({ success: false, error: 'Missing uuid parameter' });

    // Check Neo4j
    const rows = await driver().runCypher(EVENT_CHECK, { uuid }, READ_TIMEOUT);
    const neo4jNode = rows.length > 0 ? rows[0] : null;

    // Check strfry
    const strfryEvent = await findInStrfry(uuid);

    // Determine status
    let status, needsUpdate = false;

    if (!neo4jNode && !strfryEvent) {
      status = 'not_found';
    } else if (!neo4jNode && strfryEvent) {
      status = 'missing_from_neo4j';
    } else if (neo4jNode && !strfryEvent) {
      status = 'missing_from_strfry';
    } else {
      const neo4jCreatedAt = parseInt(neo4jNode.created_at, 10);
      const idsMatch = neo4jNode.id === strfryEvent.id;

      if (idsMatch) {
        status = 'in_sync';
      } else if (strfryEvent.created_at > neo4jCreatedAt) {
        status = 'neo4j_outdated';
        needsUpdate = true;
      } else {
        status = 'neo4j_newer_or_conflict';
      }
    }

    const strfryName = strfryEvent?.tags?.find(t => t[0] === 'names')?.[1]
      || strfryEvent?.tags?.find(t => t[0] === 'name')?.[1]
      || null;

    res.json({
      success: true,
      uuid,
      status,
      needsUpdate,
      neo4j: neo4jNode ? {
        id: neo4jNode.id,
        created_at: parseInt(neo4jNode.created_at, 10),
        name: neo4jNode.name,
      } : null,
      strfry: strfryEvent ? {
        id: strfryEvent.id,
        created_at: strfryEvent.created_at,
        name: strfryName,
      } : null,
    });
  } catch (error) {
    answerFailure(res, error, { label: 'event check', body: { success: false, error: CHECK_FAILED } });
  }
}

/**
 * Determine the Neo4j label for a given event kind.
 */
function kindToLabel(kind) {
  if (kind === 9998 || kind === 39998) return 'ListHeader';
  if (kind === 9999 || kind === 39999) return 'ListItem';
  if (kind === 7) return 'Reaction';
  return null; // No extra label for unknown kinds
}

/**
 * Import a single event into Neo4j.
 * Runs the same Cypher that batchTransfer + setup produces, but targeted.
 *
 * Supports kinds 9998/39998 (ListHeader), 9999/39999 (ListItem), and 7 (Reaction).
 * For kind 7 reactions:
 *   - Node gets :Reaction label
 *   - content field is stored as e.content
 *
 * For all events:
 *   - NostrEventTags with type "e" get a REFERENCES relationship to the referenced NostrEvent
 *     (created as a "naked" node if not already present, with id and uuid only)
 *   - NostrEventTags with type "a" get a REFERENCES relationship to the referenced NostrEvent
 *     (created as a "naked" node if not already present, with uuid, kind, and pubkey only)
 *
 * Every node a statement makes gets the label TapestryNode and a tapestryKey in that statement (keyNode, ADR
 * graph-operations-foundation/0003 Decision 8). An event with an address first adopts an event-less node there,
 * giving it NostrEvent back, so the event lands on it; and an a or b tag's target is found by NostrEvent|TapestryNode,
 * with a placeholder made only when no node holds the address (Decision 9).
 */
/**
 * The middle of a reference statement, after the clause that binds `from`: a placeholder NostrEvent at `address` only
 * when no node holds it (an event-less set has TapestryNode and no NostrEvent, and the placeholder must never be a
 * second node at its address, or give it NostrEvent back), then the target bound as `to` by NostrEvent|TapestryNode
 * (ADR graph-operations-foundation/0003 Decision 9). `onCreate` is the placeholder's own ON CREATE SET, if any.
 */
function placeholderUnlessHeld(from, to, address, onCreate = '') {
  const at = esc(address);
  return `OPTIONAL MATCH (held:NostrEvent|TapestryNode {uuid: '${at}'}) ` +
    `WITH ${from}, count(held) AS holders ` +
    `FOREACH (absent IN CASE WHEN holders = 0 THEN [1] ELSE [] END | ` +
    `MERGE (${to}:NostrEvent {uuid: '${at}'}) ${onCreate ? `${onCreate} ` : ''}${keyNode(to)}) ` +
    `WITH ${from} ` +
    `MATCH (${to}:NostrEvent|TapestryNode {uuid: '${at}'}) `;
}

/**
 * The uuid buildImportCypher gives an event's tag node at index `i`: the last 8 hex of the event's id, the index and the
 * tag's type. buildPruneCypher keeps the tag nodes it names, so the two builders share it (ADR community-reference/0035).
 */
function tagUuidOf(event, i, tag) {
  return `${event.id.slice(-8)}_${i}_${tag[0]}`;
}

function buildImportCypher(event) {
  const target = firmwareLock.importEventTarget(event);
  if (!target.valid) {
    throw new Error(target.error);
  }
  const statements = [];
  const { isReplaceable, uuid, aTag, id, pubkey, kind } = target;
  const createdAt = event.created_at === undefined ? 0 : Number(event.created_at);
  const extraLabel = kindToLabel(kind);

  // An event-less node at this address takes the event: it gets NostrEvent back, so the MERGE below lands on it.
  if (isReplaceable) {
    statements.push(`MATCH (x:TapestryNode {uuid: '${esc(uuid)}'}) WHERE NOT x:NostrEvent SET x:NostrEvent`);
  }

  // Create/update event node
  const parts = [];
  if (isReplaceable) {
    parts.push(`MERGE (e:NostrEvent {uuid: '${esc(uuid)}'})`);
    parts.push(`SET e.id = '${esc(id)}', e.pubkey = '${esc(pubkey)}', e.created_at = ${createdAt}, e.kind = ${kind}, e.aTag = '${esc(aTag)}'`);
  } else {
    parts.push(`MERGE (e:NostrEvent {id: '${esc(id)}'})`);
    parts.push(`SET e.pubkey = '${esc(pubkey)}', e.created_at = ${createdAt}, e.kind = ${kind}, e.uuid = '${esc(uuid)}'`);
  }
  if (extraLabel) parts.push(`SET e:${extraLabel}`);

  // Store content for reactions
  if (kind === 7 && event.content !== undefined) {
    parts.push(`SET e.content = '${esc(event.content)}'`);
  }

  const bestName = event.tags.find(t => t[0] === 'name' && typeof t[1] === 'string')?.[1]
    || event.tags.find(t => t[0] === 'names' && typeof t[1] === 'string')?.[1]
    || event.tags.find(t => t[0] === 'title' && typeof t[1] === 'string')?.[1];
  if (bestName) parts.push(`SET e.name = '${esc(bestName)}'`);

  parts.push(keyNode('e'));
  parts.push(`WITH e`);
  parts.push(`MERGE (u:NostrUser {pubkey: '${esc(pubkey)}'})`);
  parts.push(keyNode('u'));
  parts.push(`MERGE (u)-[:AUTHORS]->(e)`);
  statements.push(parts.join(' '));

  // Tags
  const tagParts = [];
  const refStatements = []; // REFERENCES relationships built separately

  for (let i = 0; i < event.tags.length; i++) {
    const tag = event.tags[i];
    if (!tag[0]) continue;

    // Include index in tagUuid to avoid collisions for multiple tags of the same type
    const tagUuid = tagUuidOf(event, i, tag);
    let setClause = `SET t${i}.type = '${esc(tag[0])}'`;
    for (let j = 0; j < Math.min(tag.length - 1, 5); j++) {
      const suffix = j === 0 ? '' : String(j);
      setClause += `, t${i}.value${suffix} = '${esc(tag[j + 1])}'`;
    }
    if (tagParts.length === 0) {
      tagParts.push(`MATCH (e:NostrEvent {id: '${esc(id)}'})`);
    }
    tagParts.push(`MERGE (t${i}:NostrEventTag {uuid: '${esc(tagUuid)}'})`);
    tagParts.push(setClause);
    tagParts.push(keyNode(`t${i}`));
    tagParts.push(`MERGE (e)-[:HAS_TAG]->(t${i})`);

    // Build REFERENCES relationships for "e" and "a" tags
    if (tag[0] === 'e' && tag[1]) {
      // "e" tag references an event by id
      const refId = tag[1];
      refStatements.push(
        `MATCH (t:NostrEventTag {uuid: '${esc(tagUuid)}'}) ` +
        `MERGE (ref:NostrEvent {id: '${esc(refId)}'}) ` +
        `ON CREATE SET ref.uuid = '${esc(refId)}' ` +
        `${keyNode('ref')} ` +
        `MERGE (t)-[:REFERENCES]->(ref)`
      );
    } else if (tag[0] === 'a' && tag[1]) {
      // "a" tag references a replaceable event by kind:pubkey:d-tag
      const aVal = tag[1];
      const aParts = aVal.split(':');
      if (aParts.length >= 3) {
        const refKind = parseInt(aParts[0], 10);
        const refPubkey = aParts[1];
        // d-tag may contain colons
        const refDTag = aParts.slice(2).join(':');
        const refUuid = aVal;
        refStatements.push(
          `MATCH (t:NostrEventTag {uuid: '${esc(tagUuid)}'}) ` +
          placeholderUnlessHeld('t', 'ref', refUuid, `ON CREATE SET ref.kind = ${refKind}, ref.pubkey = '${esc(refPubkey)}'`) +
          `MERGE (t)-[:REFERENCES]->(ref)`
        );
      }
    } else if (tag[0] === 'b' && tag[1]
        && ['a-tag', 'event-id'].includes(classifyBValue(tag[1]))) {
      // "b" tag — the shared affiliation primitive (ADR 0034, epic community-reference).
      // CRITICAL: this edge is HEADER-LEVEL — `child` is the event's OWN node (its uuid),
      // NOT the t${i} tag node (the e/a branches above build tag-level edges; do NOT copy
      // that shape). Type-gate on the EXPLICIT 'inherit' string only; absent/'pointer'/
      // anything-else → REFERENCES{source:'b-tag'} (wire spec :41, ADR 0029 §2).
      // Value-form guard (ADR shared-concepts-adoption/0001): only the two locatable
      // forms derive an edge. The reserved sentinel `b-tag-deferred` and any malformed
      // value keep their plain tag node above but MERGE no target — a sentinel-keyed
      // phantom NostrEvent was the hazard this closes.
      const targetUuid = tag[1];
      const isInherit = tag[2] === 'inherit';
      if (isInherit) {
        refStatements.push(
          `MATCH (child:NostrEvent|TapestryNode {uuid: '${esc(uuid)}'}) ` +
          placeholderUnlessHeld('child', 'parent', targetUuid) +
          `MERGE (child)-[:INHERITS_FROM]->(parent)`
        );
      } else {
        refStatements.push(
          `MATCH (child:NostrEvent|TapestryNode {uuid: '${esc(uuid)}'}) ` +
          placeholderUnlessHeld('child', 'target', targetUuid) +
          `MERGE (child)-[r:REFERENCES]->(target) SET r.source = 'b-tag'`
        );
      }
    }
  }
  if (tagParts.length > 0) statements.push(tagParts.join(' '));

  // Add REFERENCES statements after tags are created
  statements.push(...refStatements);

  return statements;
}

/**
 * The statements that make an event's node hold only what buildImportCypher(event) makes, run once that import has
 * resolved (ADR community-reference/0035 Decision 1). buildImportCypher MERGEs a tag node per tag and deletes none, so a
 * node imported at a second letter, or at a curator's newer version, keeps the earlier letter's tag nodes beside the
 * new ones. This prunes them:
 *   - each tag node the node holds whose uuid isn't one buildImportCypher gives this event loses its HAS_TAG from the
 *     node, and is deleted only when no other node holds it (two letters whose ids end alike share tag nodes);
 *   - with `derivedEdges`, for a community copy, whose letter is its only source: each REFERENCES {source:'b-tag'} and
 *     INHERITS_FROM from the node to a target this event's b tags don't name. An instance's own header leaves it off:
 *     a relationship from a b its owner authored stays (Decision 4).
 * Nothing else on the node is touched, nor any node at the end of a relationship.
 */
function buildPruneCypher(event, { derivedEdges = false } = {}) {
  const target = firmwareLock.importEventTarget(event);
  if (!target.valid) {
    throw new Error(target.error);
  }
  const { uuid } = target;
  const node = `MATCH (n:NostrEvent|TapestryNode {uuid: '${esc(uuid)}'})`;
  const list = (values) => `[${values.map(v => `'${esc(v)}'`).join(', ')}]`;

  const keep = [];
  event.tags.forEach((tag, i) => { if (tag[0]) keep.push(tagUuidOf(event, i, tag)); });
  const statements = [
    `${node}-[h:HAS_TAG]->(t:NostrEventTag) WHERE NOT t.uuid IN ${list(keep)} ` +
    'WITH n, h, t, COUNT { MATCH (o)-[:HAS_TAG]->(t) WHERE o <> n } AS others ' +
    'DELETE h ' +
    'WITH DISTINCT t, others WHERE others = 0 ' +
    'DETACH DELETE t',
  ];

  if (derivedEdges) {
    // The b tags buildImportCypher's b branch derives a relationship from, read as it reads them.
    const derived = event.tags.filter(t => t[0] === 'b' && t[1] && ['a-tag', 'event-id'].includes(classifyBValue(t[1])));
    const pointers = derived.filter(t => t[2] !== 'inherit').map(t => t[1]);
    const parents = derived.filter(t => t[2] === 'inherit').map(t => t[1]);
    statements.push(`${node}-[r:REFERENCES]->(x) WHERE r.source = 'b-tag' AND NOT x.uuid IN ${list(pointers)} DELETE r`);
    statements.push(`${node}-[r:INHERITS_FROM]->(x) WHERE NOT x.uuid IN ${list(parents)} DELETE r`);
  }
  return statements;
}

/** Statement strings as writeStatements takes them, each trimmed of trailing semicolons. */
function asStatements(statements) {
  return statements.map((s) => ({ cypher: s.trim().replace(/;*$/, '') }));
}

/**
 * Run statement strings in one write transaction, with a 30-second timeout (ADR security-auth-exposure/0010 Decision
 * 1): all of them land or none. Resolves with no value once it commits. Rejects with a FixedFailure whose message is
 * `event import failed: <reason>` and holds nothing of the driver's error, since the callers print or answer it.
 */
async function executeCypher(statements) {
  try {
    await driver().writeStatements(asStatements(statements), IMPORT_TIMEOUT);
  } catch (err) {
    throw fixedFailure('event import', err);
  }
}

/**
 * POST /api/neo4j/event-update
 * Body: { uuid }
 */
async function handleEventUpdate(req, res) {
  try {
    const { uuid } = req.body;
    if (!uuid) return res.status(400).json({ success: false, error: 'Missing uuid' });

    // Find the event in strfry
    const strfryEvent = await findInStrfry(uuid);
    if (!strfryEvent) {
      return res.json({ success: false, error: 'Event not found in strfry' });
    }

    const target = firmwareLock.importEventTarget(strfryEvent);
    if (!target.valid) {
      return res.status(400).json({ success: false, error: target.error });
    }

    if (!firmwareLock.isInstallRequest(req)) {
      const taPub = readTAPubkeyQuiet();
      if (!taPub) {
        return res.status(409).json({
          success: false,
          code: 'firmware-check-unavailable',
          error: 'Could not read the Tapestry Assistant pubkey to verify firmware safety. Nothing changed.',
        });
      }
      const landing = firmwareLock.eventLandingAddress(strfryEvent, target.pubkey);
      const underTa = (typeof uuid === 'string' && uuid.includes(`:${taPub}:`))
        || (target.uuid && target.uuid.includes(`:${taPub}:`))
        || (landing && landing.includes(`:${taPub}:`));
      if (underTa || !target.isReplaceable) {
        await firmware.load();
        if (firmwareLock.refuseLockedWrite(res, target.uuid, strfryEvent, { req, pubkey: target.pubkey })) return;
        if (uuid !== target.uuid && firmwareLock.refuseLockedNode(res, uuid, { req })) return;
        const matchingRows = await driver().runCypher(
          'MATCH (n:NostrEvent|TapestryNode) WHERE n.id = $eventId OR n.uuid = $eventId RETURN DISTINCT n.uuid AS uuid',
          { eventId: target.id },
          READ_TIMEOUT,
        );
        const matchedUuids = (matchingRows || []).map((r) => r.uuid).filter(Boolean);
        if (matchedUuids.length && firmwareLock.refuseLockedAddresses(res, matchedUuids, { req })) return;
      }
    }

    // A letter one of the instance's own nodes already holds, one older than it, or one its sentIds lists as export
    // nostr's, even a newer one, never comes back over the node (ADR graph-operations-first-slice/0034 Decision 10,
    // Amendment 3 item 2; src/operations/catalog/export/_own.js): checked before any tag is deleted.
    const { holdsLetterOrNewer, TURNED_AWAY } = require('../../operations/catalog/export/_own');
    const graph = require('../../operations/graph');
    if (await holdsLetterOrNewer((cypher, params) => graph.read(cypher, params), strfryEvent)) {
      return res.json({ success: true, unchanged: true, uuid, eventId: strfryEvent.id, reason: TURNED_AWAY });
    }

    // Check current Neo4j state
    const rows = await driver().runCypher(EVENT_NODE, { uuid }, READ_TIMEOUT);
    const neo4jNode = rows.length > 0 ? rows[0] : null;

    // Import (or re-import) the event. When the node exists, the delete of its old tags comes first, in the same
    // transaction, so a failed import leaves the node as it was (ADR 0010 Decision 2).
    const statements = asStatements(buildImportCypher(strfryEvent));
    if (neo4jNode) {
      console.log(`Deleting old tags for ${uuid}`);
      statements.unshift({ cypher: DELETE_TAGS, params: { uuid } });
    }
    await driver().writeStatements(statements, IMPORT_TIMEOUT);

    const action = neo4jNode ? 'updated' : 'imported';
    console.log(`Event ${action} in Neo4j: ${uuid}`);

    res.json({
      success: true,
      action,
      uuid,
      eventId: strfryEvent.id,
    });
  } catch (error) {
    answerFailure(res, error, { label: 'event update', body: { success: false, error: UPDATE_FAILED } });
  }
}

/**
 * GET /api/neo4j/event-uuids
 * Returns all NostrEvent uuids currently in Neo4j.
 * Response: { success: true, uuids: ["uuid1", "uuid2", ...] }
 */
async function handleEventUuids(req, res) {
  try {
    const rows = await driver().runCypher(EVENT_UUIDS, {}, READ_TIMEOUT);
    const uuids = rows.map(r => r.uuid).filter(Boolean);
    res.json({ success: true, uuids });
  } catch (error) {
    answerFailure(res, error, { label: 'event uuids', body: { success: false, error: UUIDS_FAILED } });
  }
}

module.exports = { handleEventCheck, handleEventUpdate, handleEventUuids, buildImportCypher, buildPruneCypher, executeCypher };
