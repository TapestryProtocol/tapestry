'use strict';
/**
 * What today's create-concept route makes, for story graph-operations-first-slice #16's AC2 ("the names, slugs, key,
 * description and word-wrapper JSON that today's create-concept gives the same name and plural").
 *
 * It runs the route's own code, not a copy of it: handleCreateConcept and the name functions before it are read from
 * src/api/normalize/index.js and run in a sandbox (node:vm), where signing, the relay and Neo4j are replaced by
 * recorders. So the oracle can't drift from the route: when the route changes, this changes with it, and when the route
 * moves, this fails, saying where it looked.
 *
 *   todaysConcept({ name, plural?, description?, ta, dTag?, overwrite?, conceptHeaderOverrides?, supersetOf? })
 *     → { answer, events: [{ uuid, kind, tags }], labels: { [uuid]: [label…] }, wiring: [{ from, to, type }],
 *         memberships: [{ superset, node }], names }
 *   dTag, overwrite and conceptHeaderOverrides are passed in the body as the firmware install passes them
 *   (src/firmware/install.js, pass 1a; story graph-operations-first-slice #37, ADR 0037 Implementation notes).
 *   supersetOf(fwConceptUuid) answers the route's read of a firmware concept's superset (its address, or null when
 *   the graph holds none yet); left out, every firmware concept has one at 39999:<ta>:<slug>-superset.
 *   events are the last version of each node the route signs (the core nodes graph and the concept graph are signed
 *   twice); labels are the role labels its SETs add, beside NostrEvent and the import's ListHeader or ListItem;
 *   wiring is each MERGE between two nodes by address; memberships each HAS_ELEMENT from a firmware concept's superset,
 *   which the sandbox gives the address 39999:<ta>:<slug>-superset.
 *   names(singular, plural) runs the route's own deriveAllNames.
 *
 * Nothing here opens Neo4j, a relay, a key or the network.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..', '..');
const INDEX = path.join(ROOT, 'src/api/normalize/index.js');
const REL_NAMES = ['CLASS_THREAD_INITIATION', 'CLASS_THREAD_PROPAGATION', 'CLASS_THREAD_TERMINATION', 'CORE_NODE_JSON_SCHEMA', 'CORE_NODE_PRIMARY_PROPERTY',
  'CORE_NODE_PROPERTIES', 'CORE_NODE_PROPERTY_TREE_GRAPH', 'CORE_NODE_CORE_GRAPH', 'CORE_NODE_CONCEPT_GRAPH', 'PROPERTY_MEMBERSHIP', 'PROPERTY_ENUMERATION'];

let SOURCE = null;
/** The route's code: the name functions and handleCreateConcept, as the file has them. */
function source() {
  if (SOURCE) return SOURCE;
  const src = fs.readFileSync(INDEX, 'utf8');
  const slice = (from, to, what) => {
    const at = src.search(from);
    if (at < 0) throw new Error(`test/helpers/todaysCreateConcept.js can't find ${what} in src/api/normalize/index.js (looked for ${from}); the route moved, so move this oracle with it`);
    const rest = src.slice(at);
    const end = rest.search(to);
    if (end < 0) throw new Error(`test/helpers/todaysCreateConcept.js can't find the end of ${what} in src/api/normalize/index.js (looked for ${to})`);
    return rest.slice(0, end);
  };
  SOURCE = {
    names: slice(/^function toSlugName\(/m, /^async function handleCreateConcept\(/m, 'the name functions'),
    handler: slice(/^async function handleCreateConcept\(/m, /^\/\/ ═+\n\/\/ POST \/api\/normalize\/create-element/m, 'handleCreateConcept'),
  };
  return SOURCE;
}

function rel() {
  const firmware = require(path.join(ROOT, 'src/api/normalize/firmware.js'));
  return Object.fromEntries(REL_NAMES.map((k) => [k, firmware.relAlias(k)]));
}

/**
 * A JSON schema's word types (ADR graph-operations-first-slice/0047 Decision 8), from their home,
 * src/lib/jsonSchemaWordTypes.js (ADR graph-operations-first-slice/0112 Decision 11 and 0120 Decision 3).
 */
function jsonSchemaWordTypes() {
  return require(path.join(ROOT, 'src/lib/jsonSchemaWordTypes.js')).JSON_SCHEMA_WORD_TYPES;
}

/** A sandbox with the route's code loaded and recorders in place of what it signs, stores and writes. */
function sandbox(ta, supersetOf = null) {
  const rec = { imports: new Map(), order: [], writes: [] };
  const superset = (fw) => {
    if (typeof supersetOf === 'function') { const s = supersetOf(fw); return s ? [{ supersetUuid: s }] : []; }
    return [{ supersetUuid: `39999:${ta}:${fw.split(':')[2]}-superset` }];
  };
  const ctx = {
    console: { log() {}, warn() {}, error() {} },
    JSON, Object, Set, Map, Math, Date, Array, String, Number, Promise,
    getPrivkey: () => new Uint8Array(32),
    nt: () => ({ getPublicKey: () => ta }),
    runCypher: async (q, p) => (/IS_THE_CONCEPT_FOR\]->\(sup:Superset\)/.test(q) && p && p.fwConceptUuid ? superset(p.fwConceptUuid) : []),
    writeCypher: async (q, p) => { rec.writes.push({ q: String(q).replace(/\s+/g, ' ').trim(), p: p || {} }); return []; },
    randomDTag: () => 'random',
    dtag: require(path.join(ROOT, 'src/lib/dtag.js')),
    signAndFinalize: (t) => ({ ...t, id: null, pubkey: ta, sig: null, created_at: 0 }),
    publishToStrfry: async () => {},
    importEventDirect: async (event, uuid) => { if (!rec.imports.has(uuid)) rec.order.push(uuid); rec.imports.set(uuid, event); },
    // A JSON schema's word types (ADR graph-operations-first-slice/0047 Decision 8), from src/lib/jsonSchemaWordTypes.js:
    // the route reaches them through `firmware`, or by the bare name.
    firmware: { conceptUuid: (slug) => `39998:${ta}:${slug}`, JSON_SCHEMA_WORD_TYPES: jsonSchemaWordTypes() },
    firmwareLock: { isInstallRequest: () => true, refuseLockedAddresses: () => false, refuseLockedWrite: () => false, refuseLockedNode: () => false, refuseLockedLink: () => false },
    JSON_SCHEMA_WORD_TYPES: jsonSchemaWordTypes(),
    REL: rel(),
  };
  vm.createContext(ctx);
  const { names, handler } = source();
  vm.runInContext(`${names}\n${handler}\nthis.handleCreateConcept = handleCreateConcept; this.deriveAllNames = deriveAllNames;`, ctx, { filename: 'src/api/normalize/index.js (handleCreateConcept, sandboxed)' });
  return { ctx, rec };
}

/** What today's route makes for one name; see the file's header. */
async function todaysConcept({ name, plural, description, ta, dTag, overwrite, conceptHeaderOverrides, supersetOf }) {
  if (typeof ta !== 'string' || !/^[0-9a-f]{64}$/.test(ta)) throw new Error('todaysConcept needs the assistant pubkey, ta');
  const body = { name };
  if (plural !== undefined) body.plural = plural;
  if (description !== undefined) body.description = description;
  // Story graph-operations-first-slice #37: what the firmware install passes (src/firmware/install.js, pass 1a).
  if (dTag !== undefined) body.dTag = dTag;
  if (overwrite !== undefined) body.overwrite = overwrite;
  if (conceptHeaderOverrides !== undefined) body.conceptHeaderOverrides = JSON.parse(JSON.stringify(conceptHeaderOverrides));
  const out = await runCreateConcept({ body, ta, supersetOf });
  if (!out.answer || out.answer.success !== true) throw new Error(`today's create-concept didn't create ${JSON.stringify(name)} in the sandbox: ${JSON.stringify(out.answer)}`);
  const { answer, events, labels, wiring, memberships } = out;
  return { answer, events, labels, wiring, memberships };
}

/**
 * The route run once with `body` as given (story graph-operations-first-slice #47: its wordTypes and overwrite; story
 * #37: the firmware install's dTag and conceptHeaderOverrides, and supersetOf, the sandbox's answer for a firmware
 * concept's superset) → { status, answer, events, labels, wiring, memberships }, whether or not it made the concept.
 * status is what the route set with res.status(), or 200.
 */
async function runCreateConcept({ body, ta, supersetOf = null }) {
  if (typeof ta !== 'string' || !/^[0-9a-f]{64}$/.test(ta)) throw new Error('runCreateConcept needs the assistant pubkey, ta');
  const { ctx, rec } = sandbox(ta, supersetOf);
  let answer = null;
  let status = 200;
  const res = { json(x) { answer = x; return res; }, status(code) { status = code; return res; } };
  await ctx.handleCreateConcept({ body: { ...body } }, res);
  const events = rec.order.map((uuid) => ({ uuid, kind: rec.imports.get(uuid).kind, tags: rec.imports.get(uuid).tags.map((t) => [...t]) }));
  const labels = {};
  const wiring = [];
  const memberships = [];
  for (const w of rec.writes) {
    let m;
    if ((m = w.q.match(/^MATCH \((\w+):NostrEvent\|TapestryNode \{uuid: \$uuid\}\) SET ((?:\w+:\w+(?:, )?)+)$/))) {
      const added = m[2].split(',').map((x) => x.trim().split(':')[1]);
      labels[w.p.uuid] = [...new Set([...(labels[w.p.uuid] || []), ...added])];
      continue;
    }
    if ((m = w.q.match(/MERGE \(a\)-\[:(\w+)\]->\(b\)/))) { wiring.push({ from: w.p.from, to: w.p.to, type: m[1] }); continue; }
    if (/MERGE \(sup\)-\[:\w+\]->\(node\)/.test(w.q)) { memberships.push({ superset: w.p.supersetUuid, node: w.p.nodeUuid }); continue; }
    throw new Error(`test/helpers/todaysCreateConcept.js doesn't know a write today's route made: ${w.q}`);
  }
  return { status, answer, events, labels, wiring, memberships };
}

/** Today's route's own deriveAllNames(singular, plural). */
function names(singular, plural) {
  const { ctx } = sandbox('00'.repeat(32));
  return JSON.parse(JSON.stringify(ctx.deriveAllNames(singular, plural)));
}

module.exports = { todaysConcept, runCreateConcept, names, source };
