/**
 * The Recent page's rules: change entries as activities, and what each one did, from recorded facts alone.
 *
 * Nothing is grouped where a change is written. The page reads the change entries (GET /api/tapestry/graph/history,
 * newest first) and groups them here.
 *
 *   GAP_MS                    how close two changes of the same actor are to stand together: less than ten minutes
 *   groupEntries(entries, { more })   entries newest first → activities, newest first by their newest entry:
 *                             { id, kind, by, entries, from, to, open }. id is the newest entry's, kind one of KINDS, and
 *                             open says that an entry not read yet could still join it (`more`: a further page exists)
 *   readActivities(readPage, state, want)   reads on until `want` more activities are whole, or READ_CAP pages →
 *                             { entries, cursor, activities, end }. readPage(query) answers { entries, cursor }
 *   findActivity(readPage, id)   the whole activity that holds one change entry, or null when there is no such entry
 *   effectsOf(activity)       what is left of it when it is over, see there
 *   titleParts(...), titleOf(...), summaryOf(...)   its words
 *   chainsOf(links, cap)      up to three short runs of linked nodes
 *   whenOf(activity, now)     "Today, 2:06 to 2:14 pm", in the reader's own time
 *   whoOf(by, who)            whose it is, by what the app knows
 *
 * What stands together: the same actor (role and pubkey), the same kind of work, and less than GAP_MS between one change
 * and the next. Another actor's changes in between split nothing. The kinds of work are
 *   edit      every other change
 *   install   the firmware or a weft: each load alone
 *   import    a file: each alone; events from relays, one entry an event: a run of them, never with edits
 *   batch     the entries of one graph batch, by its id: alone
 *   record    changes to the records, not to what the graph says: sent to nostr, exported, repaired. A run of its own,
 *             so an export in the middle of some work neither splits the work nor counts in it
 *
 * Pure CJS. Imported by the browser through the `@tapestry/explorerRecent` alias in ui/vite.config.js.
 */

'use strict';

const { RECENT, SETUP, MONTHS, fill } = require('./explorerWords');

const GAP_MS = 10 * 60 * 1000;
const PAGE = 100;
const READ_CAP = 20; // pages in one go: 2,000 changes
const KINDS = ['edit', 'install', 'import', 'batch', 'record'];
const NAMES_SHOWN = 3;
const KINDS_SHOWN = 4;
// A change entry's id, as the history takes it (src/operations/keys.js); anything else in an address is no change's.
const CHANGE_ID = /^(?:[0-9A-Fa-f]{8}(?:-[0-9A-Fa-f]{4}){3}-[0-9A-Fa-f]{12}|(?:[a-z][a-z0-9-]{0,62}#)?[1-9][0-9]{0,15})$/;

const isText = (x) => typeof x === 'string' && x !== '';
const changesOf = (e) => (Array.isArray(e.changes) ? e.changes.filter((c) => c && typeof c === 'object') : []);
const ms = (e) => Date.parse(e.at);

// ── grouping ──

const INSTALLS = ['weft-loaded', 'warp-seeded'];
const RECORDS = ['letter-sent', 'weft-exported'];

function kindOf(entry) {
  if (entry.batch && entry.batch.id) return 'batch';
  const op = String(entry.operation || '');
  const changes = changesOf(entry);
  if (changes.some((c) => INSTALLS.includes(c.change)) || op === 'lifecycle seed-firmware') return 'install';
  if (op.startsWith('import ')) return 'import';
  if (op.startsWith('export ') || op.startsWith('rules ') || op.startsWith('lifecycle ')) return 'record';
  return changes.length && changes.every((c) => RECORDS.includes(c.change)) ? 'record' : 'edit';
}

const actorOf = (by) => `${(by && by.role) || ''} ${(by && by.pubkey) || ''}`;

/** The run an entry can join: null for one that stands alone, whatever is near it. */
function runOf(entry) {
  const kind = kindOf(entry);
  if (kind === 'batch') return `batch ${entry.batch.id}`;
  if (kind === 'install' || entry.operation === 'import file') return null;
  return `${kind} ${actorOf(entry.by)}`;
}

function groupEntries(entries, { more = false } = {}) {
  const runs = new Map();
  const activities = [];
  for (const entry of entries) {
    const run = runOf(entry);
    const at = run === null ? undefined : runs.get(run);
    const near = at && (kindOf(entry) === 'batch' || ms(at.entries[at.entries.length - 1]) - ms(entry) < GAP_MS);
    if (near) { at.entries.push(entry); continue; }
    const made = { id: entry.id, kind: kindOf(entry), by: entry.by, entries: [entry] };
    activities.push(made);
    if (run !== null) runs.set(run, made);
  }
  const last = entries.length ? ms(entries[entries.length - 1]) : 0;
  return activities.map((a) => {
    const from = a.entries[a.entries.length - 1].at;
    return { ...a, from, to: a.entries[0].at, open: more && runOf(a.entries[0]) !== null && Date.parse(from) - last < GAP_MS };
  });
}

/** `state` is an earlier answer, or null to begin. Only whole activities are answered, but for one longer than the cap. */
async function readActivities(readPage, state, want) {
  let entries = state ? state.entries : [];
  let cursor = state ? state.cursor : null;
  const had = state ? state.activities.length : 0;
  let started = !!state;
  for (let page = 0; page < READ_CAP && (!started || cursor); page += 1) {
    const got = await readPage(cursor ? { limit: PAGE, cursor } : { limit: PAGE });
    started = true;
    entries = entries.concat(got.entries);
    cursor = got.cursor || null;
    if (wholeOf(entries, cursor).length >= had + want) break;
  }
  const activities = wholeOf(entries, cursor);
  // Past the cap one activity can still be open: it is shown as far as it was read, and says so by `open`.
  const shown = activities.length > had ? activities : groupEntries(entries, { more: !!cursor }).slice(0, had + 1);
  return { entries, cursor, activities: shown.slice(0, had + want), end: !cursor && shown.length <= had + want };
}

/** The activities before the first one still open: a list with a hole in it would say what happened in the wrong order. */
function wholeOf(entries, cursor) {
  const all = groupEntries(entries, { more: !!cursor });
  const open = all.findIndex((a) => a.open);
  return open < 0 ? all : all.slice(0, open);
}

async function everyPage(readPage, query, enough) {
  const out = [];
  let cursor = null;
  for (let page = 0; page < READ_CAP; page += 1) {
    const got = await readPage(cursor ? { ...query, limit: PAGE, cursor } : { ...query, limit: PAGE });
    out.push(...got.entries);
    cursor = got.cursor || null;
    if (!cursor || (enough && enough(out))) return { entries: out, cut: false };
  }
  return { entries: out, cut: true };
}

/** Reads the actor's changes outwards from the one asked for, both ways, until a gap ends each side. */
async function findActivity(readPage, id) {
  if (!CHANGE_ID.test(id)) return null;
  const [entry] = (await readPage({ entry: id, limit: 1 })).entries;
  if (!entry) return null;
  if (runOf(entry) === null) return groupEntries([entry])[0];
  const by = entry.by.role === 'local' ? 'local' : entry.by.pubkey;
  const run = runOf(entry);
  const mine = (list) => list.filter((e) => runOf(e) === run);
  let newer = [entry];
  let cut = false;
  // Forward a stretch at a time, each twice as long as the last, until the run ends short of the stretch's own end.
  for (let turn = 0, reach = GAP_MS; ; turn += 1, reach *= 2) {
    if (turn >= READ_CAP) { cut = true; break; }
    const since = newer[0].at;
    const end = Date.parse(since) + reach;
    const next = await everyPage(readPage, { by, since, before: new Date(end).toISOString() });
    if (next.cut) cut = true;
    const seen = new Set(newer.map((e) => e.id));
    const all = groupEntries(order([...newer, ...mine(next.entries).filter((e) => !seen.has(e.id))]));
    newer = all.find((a) => a.entries.some((e) => e.id === id)).entries;
    if (next.cut || end - ms(newer[0]) >= GAP_MS) break;
  }
  const held = new Set(newer.map((e) => e.id));
  // Up to and with the instant of the newest: two entries can share one.
  const before = new Date(ms(newer[newer.length - 1]) + 1).toISOString();
  const older = await everyPage(readPage, { by, before }, (list) => {
    const all = groupEntries(order([...newer, ...list.filter((e) => !held.has(e.id))]), { more: true });
    return !all.find((a) => a.entries.some((e) => e.id === id)).open;
  });
  const all = groupEntries(order([...newer, ...older.entries.filter((e) => !held.has(e.id))]));
  return { ...all.find((a) => a.entries.some((e) => e.id === id)), open: cut || older.cut };
}

/** As the history answers them: newest first, then the later id first. */
const order = (entries) => [...entries].sort((a, b) => (a.at === b.at ? (a.id < b.id ? 1 : -1) : a.at < b.at ? 1 : -1));

// ── what an activity did ──

// Kept in step by the server with what it was asked for; no change of their own to show.
const FOLLOWS = ['copies-set', 'copies-removed', 'core-nodes-renamed', 'properties-set-aligned', 'misfit-tolerated', 'placeholder-merged'];
const QUIET_FIELDS = ['word.wordTypes', 'word', 'n', 'b', 'z', 's'];
const plainOf = (x) => (Array.isArray(x) ? x.join('.') : isText(x) ? x : null);

/**
 * What is left of an activity once it is over: a node made and deleted in it, or a link added and taken out again, is in
 * none of these.
 *
 *   made      Map(key → { key, what: 'concept' | 'element' | 'set', name, concept }), in the order made. concept is the
 *             header's key it was made in, or null; for a set, `parent` is the key it was made under
 *   changed   Map(key → { key, name, edits: [{ field, was, now }], props: [{ name, status }] }), nodes there before;
 *             props are a concept's properties 'added', 'changed' or 'removed', without those the server caught up by itself
 *   deleted   Map(key → { key, what, name })
 *   members   [{ concept, node, status: 'added' | 'removed' }], a node put into a concept or taken out
 *   links     [{ from, type, to, status }], every other relationship
 *   installs  [{ name, version, was, nodes }], name null for the firmware's warp
 *   bulk      { added, changed: [key], nodes, links } for an import or a firmware 1 install, else null
 *   records   { sent: [key], exported: [name], repaired: [key] }
 *   fresh     Set(key) of the property nodes made in it, which its concept's edits tell of
 *   changes   how many entries
 *
 * `homes` is Map(superset's key → its concept's key) for the supersets setEndsOf names: a superset stands for its concept.
 */
function effectsOf(activity, homes) {
  const made = new Map();
  const changed = new Map();
  const deleted = new Map();
  const members = new Map();
  const links = new Map();
  const cores = new Map(homes);
  const fresh = new Set();
  const installs = [];
  const bulk = { added: [], changed: [], nodes: 0, links: 0 };
  let isBulk = false;
  const sent = new Set();
  const exported = new Set();
  const repaired = new Set();
  const gone = new Set();

  const real = (key) => cores.get(key) || key;
  const touch = (key, name) => {
    if (!isText(key) || made.has(key)) return made.get(key);
    if (!changed.has(key)) changed.set(key, { key, name: null, edits: [], props: [] });
    const at = changed.get(key);
    if (name) at.name = name;
    return at;
  };
  const edit = (key, field, was, now) => {
    const at = touch(key);
    if (!at || !at.edits) return;
    const before = at.edits.find((e) => e.field === field);
    if (before) before.now = now; else at.edits.push({ field, was, now });
  };
  const property = (c, status) => {
    // Made by the server in passing, to bring the concept's property nodes in line with its schema: nobody asked for it.
    if (c.catchUp) return;
    const at = touch(c.concept);
    if (!at || !at.props) return;
    const name = plainOf(c.path) || plainOf(c.field) || RECENT.noName;
    const before = at.props.find((p) => p.name === name);
    if (!before) at.props.push({ name, status });
    else if (before.status === 'added' && status === 'removed') before.status = null;
    else if (before.status === 'removed' && status === 'added') before.status = 'changed';
    else if (before.status !== 'added') before.status = status;
  };
  const flip = (map, id, value, status) => {
    const before = map.get(id);
    if (before && before.status !== status) map.delete(id); else map.set(id, { ...value, status });
  };
  const member = (concept, node, status) => { if (isText(concept) && isText(node)) flip(members, `${concept} ${node}`, { concept, node }, status); };
  const link = (c, status) => {
    const [from, to] = [real(c.from), real(c.to)];
    // A node's link to itself is the app's own mark on it (graph declare-shared): the node changed, with nothing to draw.
    if (from === to) touch(from);
    else if (isText(from) && isText(to) && isText(c.type)) flip(links, `${from} ${c.type} ${to}`, { from, type: c.type, to }, status);
  };

  for (const entry of [...activity.entries].reverse()) {
    const changes = changesOf(entry);
    const whole = changes.find((c) => c.change === 'concept-deleted');
    const parts = new Set(whole ? whole.nodes || [] : []);
    for (const c of changes) {
      switch (c.change) {
        case 'concept-created':
          made.set(c.concept, { key: c.concept, what: 'concept', name: c.name || null, concept: null });
          for (const k of c.nodes || []) if (k !== c.concept) cores.set(k, c.concept);
          break;
        case 'element-created':
          made.set(c.node, { key: c.node, what: 'element', name: c.name || null, concept: c.concept || null });
          member(c.concept, c.node, 'added');
          break;
        case 'set-created':
          made.set(c.node, { key: c.node, what: 'set', name: c.name || null, concept: cores.get(c.from) || null, parent: real(c.from) || null });
          break;
        case 'node-renamed': {
          const at = made.get(c.node) || touch(c.node, c.now);
          if (at) at.name = c.now;
          edit(c.node, 'name', c.was, c.now);
          break;
        }
        case 'concept-updated': {
          const at = made.get(c.concept) || touch(c.concept);
          if (at && c.field === 'name' && isText(c.now)) at.name = c.now;
          edit(c.concept, c.field, c.was, c.now);
          break;
        }
        case 'field-changed':
          if (isText(c.rule)) repaired.add(c.node);
          else if (!QUIET_FIELDS.includes(c.field)) edit(c.node, plainOf(c.field) || 'field', c.was, c.now);
          break;
        case 'membership-added': touch(c.node); member(c.concept, c.node, 'added'); break;
        case 'membership-removed': touch(c.node); member(c.concept, c.node, 'removed'); break;
        case 'enumeration-added': case 'enumeration-removed':
          // From the source's superset; the entry names the source.
          if (isText(c.concept)) cores.set(c.from, c.concept);
          link(c, c.change === 'enumeration-added' ? 'added' : 'removed');
          break;
        case 'relationship-added': case 'set-linked': link(c, 'added'); break;
        case 'relationship-removed': case 'set-unlinked': link(c, 'removed'); break;
        case 'property-added': if (isText(c.node)) fresh.add(c.node); property(c, 'added'); break;
        case 'property-changed': property(c, 'changed'); break;
        case 'property-removed': property(c, 'removed'); break;
        case 'concept-deleted':
          gone.add(c.node);
          deleted.set(c.node, { key: c.node, what: 'concept', name: c.name || (made.get(c.node) || {}).name || null });
          break;
        case 'node-deleted': {
          gone.add(c.node);
          if (parts.has(c.node)) break;
          const p = (c.was && c.was.properties) || {};
          deleted.set(c.node, { key: c.node, what: 'node', name: [p.name, p.tapestryValue].find(isText) || null });
          break;
        }
        case 'weft-loaded': case 'warp-seeded': {
          const said = c.change === 'warp-seeded' ? [null, null] : /^(.*) (\S+)$/.exec(String(c.now || '')) || [null, String(c.now || ''), null];
          installs.push({ name: said[1] || null, version: said[2] || null, was: isText(c.was) ? c.was.split(' ').pop() : null, nodes: Number(c.count) || 0 });
          break;
        }
        case 'nodes-added': case 'event-recorded': case 'placeholder-filled': {
          isBulk = true;
          const keys = c.change === 'nodes-added' ? c.nodes || [] : [c.node];
          bulk.added.push(...keys);
          bulk.nodes += c.change === 'nodes-added' ? Number(c.count) || keys.length : 1;
          break;
        }
        case 'nodes-changed': case 'event-updated':
          isBulk = true;
          bulk.changed.push(...(c.change === 'nodes-changed' ? c.nodes || [] : [c.node]));
          break;
        case 'relationships-added': isBulk = true; bulk.links += Number(c.count) || 0; break;
        case 'letter-sent': sent.add(c.node); break;
        case 'weft-exported': exported.add(String(c.now || '').replace(/ \S+$/, '')); break;
        default:
          if (!FOLLOWS.includes(c.change)) touch(real(isText(c.concept) ? c.concept : c.node));
      }
    }
  }

  // Made and deleted within it: nothing is left to show, and no link to a node that is gone.
  for (const key of gone) { if (made.delete(key)) deleted.delete(key); changed.delete(key); }
  const stays = (...keys) => !keys.some((k) => gone.has(k));
  const linked = [...links.values()].filter((l) => stays(l.from, l.to));
  // A link between two nodes that were there before changes the one it starts from.
  for (const l of linked) if (!made.has(l.from) && !made.has(l.to)) touch(l.from);
  // An edit that ended where it began is none.
  for (const [key, at] of changed) {
    const edits = at.edits.filter((e) => JSON.stringify(e.was) !== JSON.stringify(e.now));
    const other = linked.some((l) => l.from === key) || [...members.values()].some((m) => m.node === key);
    const props = at.props.filter((p) => p.status);
    if (at.edits.length + at.props.length && !(edits.length + props.length) && !other) changed.delete(key); else Object.assign(at, { edits, props });
  }
  return {
    made,
    changed,
    deleted,
    members: [...members.values()].filter((m) => stays(m.node)),
    links: linked,
    fresh,
    installs,
    bulk: isBulk ? { ...bulk, added: [...new Set(bulk.added)], changed: [...new Set(bulk.changed)] } : null,
    records: { sent: [...sent], exported: [...exported], repaired: [...repaired] },
    changes: activity.entries.length,
  };
}

/** The ends of an activity's set links that may be a concept's superset, which its entries don't say: for effectsOf's `homes`. */
function setEndsOf(activity) {
  const ends = activity.entries.flatMap(changesOf).flatMap((c) => (c.change === 'set-created' ? [c.from] : ['set-linked', 'set-unlinked'].includes(c.change) ? [c.from, c.to] : []));
  return [...new Set(ends)].filter(isText);
}

/** The new relationship types, by the key of the concept that declares them: they name lines, so they stand apart. */
function splitTypes(effects, typeConcept) {
  const made = [...effects.made.values()];
  const types = made.filter((m) => m.what === 'element' && m.concept && m.concept === typeConcept);
  return { types, others: made.filter((m) => !types.includes(m)) };
}

// ── words ──

const count = (n, [one, many]) => fill(n === 1 ? one : many, { n: Number(n).toLocaleString('en-US') });

function listed(names) {
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} ${RECENT.and} ${names[names.length - 1]}`;
}

/** "tea", "tea and clay", "tea, teapot and clay", "tea, teapot and 4 more". `total` may be more than the names given. */
function namesOf(names, total = names.length) {
  if (total <= NAMES_SHOWN && names.length === total) return listed(names);
  const some = names.slice(0, NAMES_SHOWN - 1);
  return listed([...some, fill(RECENT.more, { n: (total - some.length).toLocaleString('en-US') })]);
}

function packName(name) {
  if (name === null) return SETUP.steps.firmware[0];
  return SETUP.packs[name] ? SETUP.packs[name][0] : name.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
}

/** What a title is made of: { form, keys, total }, or { form, names } where no node is named. `form` is RECENT.titles'. */
function titleParts(activity, effects, typeConcept) {
  const { installs, bulk, records } = effects;
  const of = (form, list) => ({ form, keys: list.slice(0, NAMES_SHOWN), total: list.length });
  if (installs.length) return { form: installs[0].was ? 'updated' : 'installed', names: installs.map((i) => packName(i.name)) };
  if (activity.kind === 'install') return { form: 'installed', names: [packName(null)] };
  if (bulk) {
    const list = bulk.added.length ? bulk.added : bulk.changed;
    return activity.kind === 'import' && list.length > NAMES_SHOWN ? { form: 'imported', names: [count(bulk.nodes || list.length, RECENT.nodes)] } : of('imported', list);
  }
  const { types, others } = splitTypes(effects, typeConcept);
  const concepts = others.filter((m) => m.what === 'concept');
  for (const list of [concepts, others, types]) if (list.length) return of('made', list.map((m) => m.key));
  if (effects.changed.size) return of('changed', [...effects.changed.keys()]);
  if (effects.deleted.size) return of('deleted', [...effects.deleted.keys()]);
  if (records.sent.length) return of('sent', records.sent);
  if (records.exported.length) return { form: 'exported', names: records.exported.map(packName) };
  if (records.repaired.length) return of('repaired', records.repaired);
  return { form: activity.kind === 'record' ? 'upkeep' : 'nothing', names: [] };
}

/** The name an activity's own entries hold for a node, or null. */
function recordedName(effects, key) {
  const at = effects.made.get(key) || effects.changed.get(key) || effects.deleted.get(key);
  return (at && at.name) || null;
}

/** `nameOf(key)` gives a node's name now, or null. A deleted node, or one with no name now, has the name on record. */
function titleOf(parts, effects, nameOf) {
  const names = parts.names || parts.keys.map((k) => nameOf(k) || recordedName(effects, k) || RECENT.noName);
  const form = RECENT.titles[parts.form];
  return form.includes('{names}') ? fill(form, { names: namesOf(names, parts.total === undefined ? names.length : parts.total) }) : form;
}

/** Whether an activity changed what the graph says, so there is something to draw. */
const drawable = (parts) => !['sent', 'exported', 'repaired', 'upkeep', 'nothing'].includes(parts.form);

/** The heading and the one sentence of the summary card, from counts alone. */
function summaryOf(activity, effects, typeConcept) {
  const { types, others } = splitTypes(effects, typeConcept);
  const n = (what) => others.filter((m) => m.what === what).length;
  const added = effects.links.filter((l) => l.status === 'added').length;
  const removed = effects.links.length - added;
  const props = (status) => [...effects.changed.values()].flatMap((c) => c.props).filter((p) => p.status === status).length;
  const some = (pairs) => pairs.filter(([k]) => k).map(([k, w]) => count(k, w));
  const sentence = (form, list) => (list.length ? fill(form, { list: listed(list) }) : null);
  if (effects.installs.length || effects.bulk) {
    const nodes = effects.installs.length ? effects.installs.reduce((a, i) => a + i.nodes, 0) : effects.bulk.nodes;
    return {
      heading: count(nodes, RECENT.newNodes),
      sentence: effects.installs.length ? RECENT.installNote : sentence(RECENT.added, some([[nodes, RECENT.nodes], [effects.bulk.links, RECENT.connections]])),
    };
  }
  const putIn = effects.members.filter((m) => m.status === 'added' && !effects.made.has(m.node)).length;
  const takenOut = effects.members.filter((m) => m.status === 'removed').length;
  const lines = [
    sentence(RECENT.added, some([[n('concept'), RECENT.concepts], [n('element'), RECENT.elements], [n('set'), RECENT.sets], [props('added'), RECENT.properties], [types.length, RECENT.types], [added, RECENT.connections]])),
    sentence(RECENT.changedLine, some([[[...effects.changed.values()].filter((c) => c.edits.length).length, RECENT.nodes], [props('changed'), RECENT.properties]])),
    sentence(RECENT.putIn, some([[putIn, RECENT.nodes]])),
    sentence(RECENT.takenOut, some([[takenOut, RECENT.nodes]])),
    sentence(RECENT.removed, some([[effects.deleted.size, RECENT.nodes], [props('removed'), RECENT.properties], [removed, RECENT.connections]])),
  ].filter(Boolean);
  const heading = [[n('concept'), RECENT.newConcepts], [n('element'), RECENT.newElements], [n('set'), RECENT.newSets], [types.length, RECENT.newTypes], [effects.changed.size, RECENT.changedNodes], [effects.deleted.size, RECENT.deletedNodes]].find(([k]) => k);
  return { heading: heading ? count(...heading) : RECENT.summary, sentence: lines.join(' ') || RECENT.nothing };
}

/**
 * A relationship type as words that read from its start to its end. In this order: RECENT.typeWords, for the types the app
 * makes; the name of the node that declares it, when that starts as the type does (IS_BREWED_IN, "is brewed in"), since a
 * noun ("subsumption", for SUBSUMES) would not read between two names; the type itself in small letters.
 */
function typeWords(type, names) {
  if (Object.prototype.hasOwnProperty.call(RECENT.typeWords, type)) return RECENT.typeWords[type];
  const own = String(type).toLowerCase().replace(/_/g, ' ').trim();
  const name = String((names && names.get(type)) || '').trim();
  const first = (s) => s.toLowerCase().split(/[\s_-]+/)[0];
  return name && first(name) === first(own) ? name : own;
}

/** What stands on a line of the picture. */
function lineLabel(line, names) {
  const type = typeWords(line.type || 'HAS_ELEMENT', names);
  return line.status === 'removed' ? fill(RECENT.removedLabel, { type }) : type;
}

/** What kinds of connection an activity added or took out, the most first: "The new connections: “is brewed in” (4) and …", or null. */
function kindsOf(links, status, names) {
  const kinds = new Map();
  for (const l of links) if (l.status === status) kinds.set(typeWords(l.type, names), (kinds.get(typeWords(l.type, names)) || 0) + 1);
  if (!kinds.size) return null;
  const all = [...kinds].sort((a, b) => b[1] - a[1]);
  const total = all.reduce((sum, [, n]) => sum + n, 0);
  const shown = all.slice(0, all.length > KINDS_SHOWN ? KINDS_SHOWN - 1 : KINDS_SHOWN).map(([type, n]) => fill(RECENT.kind[total === kinds.size ? 0 : 1], { type, n }));
  if (all.length > shown.length) shown.push(count(all.length - shown.length, RECENT.moreKinds));
  return fill(RECENT.kinds[status][total === 1 ? 0 : 1], { list: listed(shown) });
}

/** One line in words: "Sencha is brewed in Kyusu". `line` is one of explorerRecentPicture.js' */
function sayLine(line, nameOf, typeNames) {
  if (line.member && !line.type) return fill(line.status === 'removed' ? RECENT.wasIn : RECENT.isIn, { name: nameOf(line.to), concept: nameOf(line.from) });
  const words = { from: nameOf(line.from), type: typeWords(line.type, typeNames), to: nameOf(line.to) };
  return fill(line.status === 'removed' ? RECENT.unlinked : RECENT.linked, words);
}

/** What became of a concept's properties, a line for each status: "New property: origin". */
function sayProperties(props) {
  return ['added', 'changed', 'removed'].map((status) => {
    const names = props.filter((p) => p.status === status).map((p) => p.name);
    return names.length ? fill(RECENT.property[status][names.length === 1 ? 0 : 1], { names: namesOf(names) }) : null;
  }).filter(Boolean);
}

/** A value for a "was" or "now": text as it is, cut short; nothing as RECENT.unset. */
function valueText(value, max = 160) {
  if (value === null || value === undefined || value === '') return RECENT.unset;
  const s = typeof value === 'string' ? value : JSON.stringify(value);
  return s.length > max ? `${s.slice(0, max).trimEnd()}…` : s;
}

/**
 * Up to `cap` runs of two to four linked nodes, along the lines' own direction: [[{ from, type, to }, …], …]. The longest
 * first, and no link twice, so they say different things.
 */
function chainsOf(links, cap = 3, longest = 3) {
  const out = new Map();
  for (const l of links) out.set(l.from, [...(out.get(l.from) || []), l]);
  const used = new Set();
  const chains = [];
  while (chains.length < cap) {
    let best = [];
    const walk = (path, seen) => {
      if (path.length > best.length) best = [...path];
      if (path.length === longest) return;
      for (const l of out.get(path[path.length - 1].to) || []) {
        if (!used.has(l) && !seen.has(l.to)) walk([...path, l], new Set([...seen, l.to]));
      }
    };
    for (const l of links) if (!used.has(l) && l.from !== l.to) walk([l], new Set([l.from, l.to]));
    if (!best.length) break;
    best.forEach((l) => used.add(l));
    chains.push(best);
  }
  return chains;
}

// ── when, and by whom ──

const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

function dayOf(date, now) {
  const days = Math.round((midnight(now) - midnight(date)) / 86400000);
  if (days === 0) return RECENT.today;
  if (days === 1) return RECENT.yesterday;
  const day = `${date.getDate()} ${MONTHS[date.getMonth()]}`;
  return date.getFullYear() === now.getFullYear() ? day : `${day} ${date.getFullYear()}`;
}

function whenOf(activity, now = new Date()) {
  const [from, to] = [new Date(activity.from), new Date(activity.to)];
  const half = (d) => (d.getHours() < 12 ? 'am' : 'pm');
  const clock = (d) => `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`;
  const [a, b] = [`${clock(from)} ${half(from)}`, `${clock(to)} ${half(to)}`];
  if (midnight(from) !== midnight(to)) return fill(RECENT.span, { from: `${dayOf(from, now)}, ${a}`, to: `${dayOf(to, now)}, ${b}` });
  const day = dayOf(to, now);
  if (a === b) return `${day}, ${b}`;
  return `${day}, ${fill(RECENT.span, { from: half(from) === half(to) ? clock(from) : a, to: b })}`;
}

/**
 * Whose an activity is. The app keeps nothing about an admin but the pubkey, so it can't tell an agent's from a person's,
 * and this never says "agent". who: { me, owner (their pubkey), nameOf(pubkey) → the name on their nostr profile, or null }.
 */
function whoOf(by, { me = null, owner = null, nameOf = () => null } = {}) {
  if (!by || by.role === 'local') return RECENT.by.local;
  if (me && by.pubkey === me) return RECENT.by.you;
  const name = by.pubkey ? nameOf(by.pubkey) : null;
  if (name) return fill(RECENT.by.name, { name });
  if (by.role === 'owner') return RECENT.by.owner;
  if (!by.pubkey) return RECENT.by.admin;
  return fill(me && me === owner ? RECENT.by.anAdmin : RECENT.by.anotherAdmin, { key: `${by.pubkey.slice(0, 8)}…` });
}

module.exports = {
  GAP_MS, READ_CAP, KINDS, kindOf, groupEntries, readActivities, findActivity, effectsOf, splitTypes, count, namesOf, packName, titleParts,
  titleOf, recordedName, drawable, summaryOf, typeWords, lineLabel, kindsOf, setEndsOf, sayLine, sayProperties, valueText, chainsOf, whenOf, whoOf,
};
