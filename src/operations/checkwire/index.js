'use strict';
/**
 * The check wire on the write path (ADR check-wire/0001): the firmware rules R1 to R11, as rules.dl states them, judged over
 * the graph before and after a write, inside its transaction. In enforce, a write may not add a broken end; in
 * report, one it adds is logged. The ones already there are logged and let be.
 *
 *   begin(read, { as })            the state before the write: a watch, or null when CHECK_WIRE is off or a name the rules
 *                                  use has no node (logged: the write then goes unchecked). `as` stands in for the setting
 *   foresee(watch, { nodes, triples, without })  what those would leave, added to the watched graph: nodes [{ key, name }],
 *                                  triples [[a, b, c]] by key, and without, those taken out of it → { nodes, triples, brokenEnds: the new ones, existing: how many more }
 *   finish(watch, read, operation) judges the state after it. In enforce, throws the refusal broken-end when a finding is
 *                                  there that wasn't before; in report, logs it. → { added, existing } or null
 *   mode()                         'off' | 'report' | 'enforce': CHECK_WIRE in the environment, else in brainstorm.conf,
 *                                  else defaultMode(). Anything else is logged and read as that
 *   defaultMode()                  enforce on firmware v2, off on v1, whose graphs can hold millions of nodes and every write
 *                                  would read them all twice
 *   quietly(work)                  what work answers, or null when it fails, which is logged: in report the check is never
 *                                  why a write fails
 *   survey(read)                   the whole graph's broken ends now, for rules check-wire
 *   requireTight(read)             refuses broken-end when the graph has any (lifecycle seed-warp)
 *   plan(firmware), bind(rows, plan), snapshot(read, plan), diff(before, after), judge(snap)   its parts, for the suites
 *
 * checkwire.mjs and rules.dl are fibercode's, vendored in src/firmware/v2/fibercode/ and never edited there. The rules
 * name nodes by #const; plan and bind
 * give each name this instance's own key, found from the installed firmware.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { refusal } = require('../refusal');

const RULES_FILE = path.join(require('../../firmware/v2/fibercode').DIR, 'checkwire/rules.dl');
const MODES = Object.freeze(['off', 'report', 'enforce']);
/** Enforced on firmware v2; off on v1 unless asked for (ADR check-wire/0001 Amendment 1; ADR fibercode-v2/0001). */
const defaultMode = () => (require('../../lib/installedFirmware').isV2() ? 'enforce' : 'off');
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

/** What each rule asks, in plain words, for the answers and the screens. */
const SAYS = Object.freeze({
  r1: 'Every node is an instance of some concept.',
  r2: 'Every link type is a declared relationship type.',
  r3: 'Anything with instances is a concept.',
  r4: 'No node is of two sorts.',
  r5: 'Every concept has exactly one superset.',
  r6: 'Only sets have elements or subsets.',
  r7: 'Every concept has exactly one intension.',
  r8: 'IS_A_SUPERSET_OF is a relationship type.',
  r9: 'Every set is an element of the set concept.',
  r10: 'A node is a word exactly when every other concept it belongs to has a JSON schema.',
  r11: 'Every enumeration runs from a set to a property.',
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
  const said = process.env.CHECK_WIRE || fromConf() || defaultMode();
  if (MODES.includes(said)) return said;
  console.warn(`[check wire] CHECK_WIRE is ${JSON.stringify(said)}, not off, report or enforce; read as ${defaultMode()}`);
  return defaultMode();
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

/** What stands for a link type no element declares: not a key, so an answer gives it as a name with no key. */
const UNDECLARED = 'type:';

/**
 * The nodes are those R1 of rules check-brain judges: not tags or change entries (every write adds one), people,
 * placeholders or the trust pipeline's cards.
 */
const nodesRead = () => `MATCH (n:TapestryNode)
     WHERE ${require('../brain-rules/r1').JUDGED}
     RETURN n.tapestryKey AS key, n.uuid AS address, n.name AS name`;
/**
 * A tag's HAS_TAG links are left out with it: no rule reads them, and there are thousands. So are the trust pipeline's
 * links between people, for the same reason.
 */
const PEOPLE_LINKS = Object.freeze(['FOLLOWS', 'MUTES', 'REPORTS']);
const TRIPLES = `MATCH (a:TapestryNode)-[r]->(b:TapestryNode)
     WHERE NOT type(r) IN $without AND NOT a:NostrEventTag AND NOT b:NostrEventTag AND NOT a:GraphChange AND NOT b:GraphChange
       AND a.tapestryKey IS NOT NULL AND b.tapestryKey IS NOT NULL
     RETURN a.tapestryKey AS a, type(r) AS type, b.tapestryKey AS b`;

/** The graph as the rules read it, through the write's own transaction: three reads, or four when a link has a type firmware doesn't declare. → { missing } when it can't be bound. */
async function snapshot(read, planned) {
  const rows = await read(nodesRead(), {});
  const { consts, middle, missing } = bind(rows, planned);
  if (missing.length) return { missing };
  const links = await read(TRIPLES, { without: PEOPLE_LINKS });
  const nodes = [...new Set(rows.map((r) => r.key))].sort();
  // A type firmware doesn't declare: the key of the element that does, else a name of its own, which R2 finds.
  const others = [...new Set(links.map((l) => l.type))].filter((t) => !middle.has(t));
  const names = new Map(rows.map((r) => [r.key, typeof r.name === 'string' ? r.name : null]));
  if (others.length) {
    const T = require('../rules/relationship-type-allowed');
    const { elements } = await T.declarations(read, T.conceptHandle());
    const declared = elements.filter((e) => typeof e.key === 'string').sort((a, b) => (a.key < b.key ? -1 : 1));
    for (const t of others) {
      const e = declared.find((x) => x.alias === t);
      middle.set(t, e ? e.key : `${UNDECLARED}${t}`);
      if (!e) names.set(`${UNDECLARED}${t}`, t);
    }
  }
  const triples = [...new Set(links.map((l) => JSON.stringify([l.a, middle.get(l.type), l.b])))].sort();
  return snapOf({ consts, nodes, triples, names });
}
/** A snapshot with its hash; nodes and triples are sorted. */
const snapOf = ({ consts, nodes, triples, names }) => ({ id: crypto.createHash('sha256').update(JSON.stringify([consts, nodes, triples])).digest('hex'), consts, nodes, triples, names });

// ── the verdict ──

let loaded = null;
/** The evaluator and the rules' text. */
async function rulebook() {
  if (!loaded) {
    const { check } = await import('../../firmware/v2/fibercode/js/checkwire.mjs');
    const source = fs.readFileSync(RULES_FILE, 'utf8');
    loaded = { check, source };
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
  const found = await require('../timing').span('check-judge', () => check(snap.nodes, snap.triples.map((t) => JSON.parse(t)), source, { consts: snap.consts }));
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

/** A finding as answered. `held` is the keys of the nodes the graph keeps: not one a refused write would have made. */
const endOf = (names, held) => ([rule, key]) => ({ rule, says: SAYS[rule] || null, tapestryKey: key.startsWith(UNDECLARED) ? null : key, name: names.get(key) || null, inGraph: held.has(key) });
const line = (b) => `${b.rule.toUpperCase()} ${b.tapestryKey || 'link type'}${b.name ? ` "${b.name}"` : ''}`;
const unbound = (names, when) => console.warn(`[check wire] ${when}: no single node in the graph for ${names.join(', ')}; the write is not checked. Is the firmware installed?`);

/** The existing broken ends are listed in full when they change, and counted otherwise. */
let lastListed = null;
function logExisting(operation, ends) {
  if (!ends.length) return;
  const all = ends.map(line).join('; ');
  console.log(`[check wire] ${operation}: ${ends.length} broken end${ends.length === 1 ? '' : 's'} there before this write${all === lastListed ? '' : `: ${all}`}`);
  lastListed = all;
}

async function begin(read, { as = null } = {}) {
  const now = as || mode();
  if (now === 'off') return null;
  const planned = plan();
  if (planned.missing.length) { unbound(planned.missing, 'before the write'); return null; }
  const before = await snapshot(read, planned);
  if (before.missing) { unbound(before.missing, 'before the write'); return null; }
  return { mode: now, planned, before };
}

async function quietly(work) {
  try { return await work(); } catch (e) {
    console.warn(`[check wire] the check failed, and the write goes on without it: ${(e && e.message) || e}`);
    return null;
  }
}

async function finish(watch, read, operation) {
  if (!watch) return null;
  const after = await snapshot(read, watch.planned);
  if (after.missing) {
    // The write took away a node the rules name, so nothing after it could be checked.
    if (watch.mode === 'enforce') throw refusal(BROKEN_END.code, `The write would leave no single node in the graph for ${after.missing.join(', ')}, which the firmware's rules name. Nothing changed.`, { brokenEnds: [] });
    unbound(after.missing, `after ${operation}`);
    return null;
  }
  if (after.id === watch.before.id) return { added: [], existing: [] };
  const found = await judge(after);
  // With nothing broken after, nothing can be new.
  const { added, existing } = found.length ? diff(await judge(watch.before), found) : { added: [], existing: [] };
  const ends = (list) => list.map(endOf(new Map([...watch.before.names, ...after.names]), new Set(watch.before.nodes)));
  const answer = { added: ends(added), existing: ends(existing) };
  logExisting(operation, answer.existing);
  if (!answer.added.length) return answer;
  if (watch.mode === 'report') {
    console.warn(`[check wire] ${operation}: ${answer.added.length} new broken end${answer.added.length === 1 ? '' : 's'}, kept (CHECK_WIRE=report): ${answer.added.map(line).join('; ')}`);
    return answer;
  }
  throw refused(answer.added);
}

/** What nodes and triples not written yet would leave (lifecycle load-weft's preview). It reads nothing. */
async function foresee({ before }, { nodes, triples, without = [] }) {
  const out = new Set(without.map((t) => JSON.stringify(t)));
  const after = snapOf({
    consts: before.consts,
    nodes: [...new Set([...before.nodes, ...nodes.map((n) => n.key)])].sort(),
    triples: [...new Set([...before.triples.filter((t) => !out.has(t)), ...triples.map((t) => JSON.stringify(t))])].sort(),
    names: new Map([...before.names, ...nodes.map((n) => [n.key, n.name])]),
  });
  const found = await judge(after);
  const { added, existing } = found.length ? diff(await judge(before), found) : { added: [], existing: [] };
  return { nodes: after.nodes.length, triples: after.triples.length, brokenEnds: added.map(endOf(after.names, new Set(before.nodes))), existing: existing.length };
}

function refused(added) {
  const shown = added.slice(0, NAMED_IN_MESSAGE).map((b) => `${line(b)} (${b.says})`).join('; ');
  const more = added.length - NAMED_IN_MESSAGE;
  return refusal(BROKEN_END.code,
    `The write would leave ${added.length} new broken end${added.length === 1 ? '' : 's'} in the graph: ${shown}${more > 0 ? `; and ${more} more` : ''}. Nothing changed.`,
    { brokenEnds: added });
}

/** The graph as it is → { missing: [], nodes, triples, brokenEnds }; with a name the rules use unbound, missing alone. */
async function survey(read) {
  const planned = plan();
  const snap = planned.missing.length ? { missing: planned.missing } : await snapshot(read, planned);
  if (snap.missing) return { missing: snap.missing, nodes: 0, triples: 0, brokenEnds: [] };
  return { missing: [], nodes: snap.nodes.length, triples: snap.triples.length, brokenEnds: (await judge(snap)).map(endOf(snap.names, new Set(snap.nodes))) };
}

async function requireTight(read) {
  const s = await survey(read);
  if (s.missing.length) throw new Error(`the rules name ${s.missing.join(', ')}, and the graph has no single node for each`);
  if (s.brokenEnds.length) throw refused(s.brokenEnds);
}

module.exports = { BROKEN_END, CONCEPTS, TYPES, SAYS, RULES_FILE, survey, requireTight, mode, plan, bind, snapshot, judge, diff, begin, foresee, finish, quietly, refused };
