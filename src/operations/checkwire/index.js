'use strict';
/**
 * The check wire on the write path (ADR check-wire/0001): the firmware rules R1 to R11, as rules.dl states them, judged over
 * the graph before and after a write, inside its transaction. In enforce, a write may not add a broken end; in
 * report, the default, one it adds is logged. The ones already there are logged and let be.
 *
 *   begin(read)                    the state before the write: a watch, or null when CHECK_WIRE is off or a name the rules
 *                                  use has no node (logged: the write then goes unchecked)
 *   finish(watch, read, operation) judges the state after it. In enforce, throws the refusal broken-end when a finding is
 *                                  there that wasn't before; in report, logs it. → { added, existing } or null
 *   mode()                         'off' | 'report' | 'enforce': CHECK_WIRE in the environment, else in brainstorm.conf,
 *                                  else report. Anything else is logged and read as report
 *   plan(firmware), bind(rows, plan), snapshot(read, plan), diff(before, after), judge(snap)   its parts, for the suites
 *
 * checkwire.mjs and rules.dl are vendored and never edited here (README.md). The rules name nodes by #const; plan and bind
 * give each name this instance's own key, found from the installed firmware.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { refusal } = require('../refusal');

const RULES_FILE = path.join(__dirname, 'rules.dl');
const MODES = Object.freeze(['off', 'report', 'enforce']);
/** Report until the app runs firmware v2: the owner's decision of 2026-12-18 (ADR check-wire/0001 Decision 6). */
const DEFAULT_MODE = 'report';
const NAMED_IN_MESSAGE = 10;

/** The refusal, as the built-in refusals list it (declaration.js). */
const BROKEN_END = Object.freeze({
  code: 'broken-end',
  status: 409,
  when: "The write would break one of the firmware's rules R1 to R11 somewhere the graph doesn't break it yet; brokenEnds lists each rule and node",
});

/** Each #const of rules.dl that is a concept: the slug of firmware's concept. */
const CONCEPTS = Object.freeze({
  concept: 'concept-header',
  relationship_type: 'relationship-type',
  intension: 'validation-tool',
  set_concept: 'set',
  word: 'word',
  property: 'property',
  json_schema: 'json-schema',
});
/** Each that is a relationship type: firmware's slug for it. */
const TYPES = Object.freeze({
  HAS_ELEMENT: 'CLASS_THREAD_TERMINATION',
  IS_THE_CONCEPT_FOR: 'CLASS_THREAD_INITIATION',
  IS_THE_JSON_SCHEMA_FOR: 'CORE_NODE_JSON_SCHEMA',
  IS_A_SUPERSET_OF: 'CLASS_THREAD_PROPAGATION',
  ENUMERATES: 'PROPERTY_ENUMERATION',
});

// ── the setting ──

/** CHECK_WIRE's line in brainstorm.conf, or null. Read here: getConfigFromFile starts a shell for a key that is absent. */
function fromConf() {
  const { confPath } = require('../../lib/instance-paths');
  let text;
  try { text = fs.readFileSync(confPath(), 'utf8'); } catch { return null; }
  const found = [...text.matchAll(/^[ \t]*(?:export[ \t]+)?CHECK_WIRE=["']?([A-Za-z]*)/gm)].pop();
  return found ? found[1] : null;
}

function mode() {
  const said = process.env.CHECK_WIRE || fromConf() || DEFAULT_MODE;
  if (MODES.includes(said)) return said;
  console.warn(`[check wire] CHECK_WIRE is ${JSON.stringify(said)}, not off, report or enforce; read as ${DEFAULT_MODE}`);
  return DEFAULT_MODE;
}

// ── the bindings ──

/** Where each name the rules use is on this instance: addresses only, from the installed-firmware reader, no statement. */
function plan(firmware = require('../../lib/installedFirmware')) {
  const names = {};
  for (const [name, slug] of Object.entries(CONCEPTS)) names[name] = firmware.conceptAddress(slug);
  for (const [name, slug] of Object.entries(TYPES)) names[name] = firmware.typeAddress(slug);
  // Every firmware relationship type with a node of its own: its Neo4j name, and that node's address.
  const types = [];
  for (const [slug, data] of Object.entries(firmware.relationshipTypes())) {
    const address = firmware.typeAddress(slug);
    if (address) types.push({ name: data.relationshipType.alias, address });
  }
  return { names, types, missing: Object.keys(names).filter((n) => !names[n]) };
}

/** The plan's addresses as keys, from the snapshot's node rows → { consts, middle: Map type → key, missing }. */
function bind(rows, { names, types }) {
  const keyAt = new Map();
  const twice = new Set();
  for (const r of rows) {
    if (typeof r.address !== 'string') continue;
    if (keyAt.has(r.address)) twice.add(r.address);
    keyAt.set(r.address, r.key);
  }
  const at = (address) => (address && !twice.has(address) && keyAt.get(address)) || null;
  const consts = {};
  const missing = [];
  for (const [name, address] of Object.entries(names)) {
    const key = at(address);
    if (key) consts[name] = key; else missing.push(name);
  }
  const middle = new Map();
  for (const t of types) if (at(t.address)) middle.set(t.name, at(t.address));
  return { consts, middle, missing };
}

// ── the snapshot ──

/**
 * The nodes are those R1 of rules check-brain judges: not tags or change entries (every write adds one), people,
 * placeholders or the trust pipeline's cards.
 */
const nodesRead = () => `MATCH (n:TapestryNode)
     WHERE ${require('../brain-rules/r1').JUDGED}
     RETURN n.tapestryKey AS key, n.uuid AS address, n.name AS name`;
/** A tag's HAS_TAG links are left out with it: no rule reads them, and there are thousands. */
const TRIPLES = `MATCH (a:TapestryNode)-[r]->(b:TapestryNode)
     WHERE type(r) IN $types AND NOT a:NostrEventTag AND NOT b:NostrEventTag AND NOT a:GraphChange AND NOT b:GraphChange
       AND a.tapestryKey IS NOT NULL AND b.tapestryKey IS NOT NULL
     RETURN a.tapestryKey AS a, type(r) AS type, b.tapestryKey AS b`;

/** The graph as the rules read it, through the write's own transaction: two reads. → { missing } when it can't be bound. */
async function snapshot(read, planned) {
  const rows = await read(nodesRead(), {});
  const { consts, middle, missing } = bind(rows, planned);
  if (missing.length) return { missing };
  const links = await read(TRIPLES, { types: [...middle.keys()] });
  const nodes = [...new Set(rows.map((r) => r.key))].sort();
  const triples = [...new Set(links.map((l) => JSON.stringify([l.a, middle.get(l.type), l.b])))].sort();
  const id = crypto.createHash('sha256').update(JSON.stringify([consts, nodes, triples])).digest('hex');
  return { id, consts, nodes, triples, names: new Map(rows.map((r) => [r.key, typeof r.name === 'string' ? r.name : null])) };
}

// ── the verdict ──

let loaded = null;
/** The evaluator, the rules' text, and each rule's sentence from its heading in rules.dl. */
async function rulebook() {
  if (!loaded) {
    const { check } = await import('./checkwire.mjs');
    const source = fs.readFileSync(RULES_FILE, 'utf8');
    const says = new Map([...source.matchAll(/^\/\/ -+ (R\d+): (.+?)(?: -+)?$/gm)].map((m) => [m[1].toLowerCase(), m[2]]));
    loaded = { check, source, says };
  }
  return loaded;
}

/**
 * The last few graphs' findings, by the graph's hash. The graph a write leaves is the one the next write starts from, so
 * most writes run the evaluator once, not twice. A finding depends on nothing but the hashed graph and the rules.
 */
const KEPT = 4;
const verdicts = new Map();

/** A snapshot's broken ends: [[rule, node key], …], sorted. */
async function judge(snap) {
  if (verdicts.has(snap.id)) return verdicts.get(snap.id);
  const { check, source } = await rulebook();
  const found = check(snap.nodes, snap.triples.map((t) => JSON.parse(t)), source, { consts: snap.consts });
  verdicts.set(snap.id, found);
  if (verdicts.size > KEPT) verdicts.delete(verdicts.keys().next().value);
  return found;
}

/** What `after` holds that `before` doesn't, and what both do. */
function diff(before, after) {
  const had = new Set(before.map((f) => JSON.stringify(f)));
  const added = [];
  const existing = [];
  for (const f of after) (had.has(JSON.stringify(f)) ? existing : added).push(f);
  return { added, existing };
}

const line = (b) => `${b.rule.toUpperCase()} ${b.tapestryKey}${b.name ? ` "${b.name}"` : ''}`;
const unbound = (names, when) => console.warn(`[check wire] ${when}: no single node in the graph for ${names.join(', ')}; the write is not checked. Is the firmware installed?`);

/** The existing broken ends are listed in full when they change, and counted otherwise. */
let lastListed = null;
function logExisting(operation, ends) {
  if (!ends.length) return;
  const all = ends.map(line).join('; ');
  console.log(`[check wire] ${operation}: ${ends.length} broken end${ends.length === 1 ? '' : 's'} there before this write${all === lastListed ? '' : `: ${all}`}`);
  lastListed = all;
}

async function begin(read) {
  const now = mode();
  if (now === 'off') return null;
  const planned = plan();
  if (planned.missing.length) { unbound(planned.missing, 'before the write'); return null; }
  const before = await snapshot(read, planned);
  if (before.missing) { unbound(before.missing, 'before the write'); return null; }
  return { mode: now, planned, before };
}

async function finish(watch, read, operation) {
  if (!watch) return null;
  const after = await snapshot(read, watch.planned);
  if (after.missing) { unbound(after.missing, `after ${operation}`); return null; }
  if (after.id === watch.before.id) return { added: [], existing: [] };
  const found = await judge(after);
  // With nothing broken after, nothing can be new.
  const { added, existing } = found.length ? diff(await judge(watch.before), found) : { added: [], existing: [] };
  const ends = (list) => list.map(([rule, key]) => ({ rule, tapestryKey: key, name: after.names.get(key) || watch.before.names.get(key) || null }));
  const answer = { added: ends(added), existing: ends(existing) };
  logExisting(operation, answer.existing);
  if (!answer.added.length) return answer;
  if (watch.mode === 'report') {
    console.warn(`[check wire] ${operation}: ${answer.added.length} new broken end${answer.added.length === 1 ? '' : 's'}, kept (CHECK_WIRE=report): ${answer.added.map(line).join('; ')}`);
    return answer;
  }
  const { says } = await rulebook();
  const shown = answer.added.slice(0, NAMED_IN_MESSAGE).map((b) => `${line(b)} (${says.get(b.rule) || 'no sentence'})`).join('; ');
  const more = answer.added.length - NAMED_IN_MESSAGE;
  throw refusal(BROKEN_END.code,
    `The write would leave ${answer.added.length} new broken end${answer.added.length === 1 ? '' : 's'} in the graph: ${shown}${more > 0 ? `; and ${more} more` : ''}. Nothing changed.`,
    { brokenEnds: answer.added });
}

module.exports = { BROKEN_END, CONCEPTS, TYPES, RULES_FILE, mode, plan, bind, snapshot, judge, diff, begin, finish };
