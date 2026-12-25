'use strict';
/**
 * graph adopt — make an item of a DList the owner watches an element of the owner's concept, or every item of one
 * watched DList, with no LLM involved (catalog §2; story dlist-watchlist #4, AC1–AC5; ADR dlist-watchlist/0004).
 *
 * A write with run, not the write path (Decision 1): one call reads the Watchlist, the items and the ranks outside any
 * transaction, then adopts each item that passes the cheap checks and the rank in a write transaction of its own,
 * through the write path, with an inline declaration whose apply is _adopt.js's adoptOne (Decision 7). So each item is
 * all or nothing, with one change entry, graph adopt. A dry run is the same transaction, rolled back. The rank is read
 * through _rank.js's defaultDeps, called through that module at each call (the seam a suite replaces). Nothing is signed
 * or published: the owner's new element and external source have no event behind them (CLAUDE.md principle 4).
 *
 * An item whose commit can't be confirmed may or may not be adopted, so it has no outcome of an item's: the call stops
 * there and answers outcome-unknown, with that item named and the items before it counted (unconfirmed, below).
 */

const { refusal, isRefusal } = require('../../refusal');
const { CHANGE_ENTRY } = require('../../changes');
const { TOLERATED_ITEM } = require('./_schemas');

const RANK_CUTOFF = 5;
const PROTECTED = 'protected-concept';
const MAX_ITEMS = 200;
const PAGE = 500;
const BUDGET_MS = 40000;
const OWN_RELAY = 'ws://127.0.0.1:7777';
const ITEM_KINDS = Object.freeze([9999, 39999]);
const NARROWER = "More items may be held in this second than this instance's relay answers one request, even read by kind: the items it didn't answer weren't read";

const NO_SOURCE = Object.freeze({ code: 'no-source', status: 400, when: 'Neither item nor list: nothing to adopt' });
const TWO_SOURCES = Object.freeze({ code: 'two-sources', status: 400, when: 'Both item and list: a call adopts one item or one watched DList' });
const BAD_ITEM = Object.freeze({ code: 'bad-item', status: 400, when: "An item that isn't an address (kind:pubkey:d-tag, or an naddr) or an event id (64 lowercase hex, a note or an nevent)" });
const BAD_LIST = Object.freeze({ code: 'bad-list', status: 400, when: "A list that isn't a DList header's address (39998:pubkey:d-tag, or an naddr)" });
const BAD_CURSOR = Object.freeze({ code: 'bad-cursor', status: 400, when: "An after that isn't an event id (64 lowercase hex), or one given without until, or on an item call: after carries on a list call from the next it answered" });
const NOT_SET_UP = Object.freeze({ code: 'not-set-up', status: 409, when: "The instance lacks a piece graph adopt needs: the owner's pubkey, the assistant's key, the Watchlist for DLists, external source or source type concept, source type's own element \"nostr\", or the relationship type SOURCED_FROM; the refusal names each one missing" });
const NOT_WATCHED_LIST = Object.freeze({ code: 'not-watched-list', status: 409, when: "A list whose header no Watchlist entry of the instance's own names: nothing is read" });

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const quote = (x) => JSON.stringify(x);
const L = () => require('../import/_letters');
const A = () => require('./_adopt');

const ITEM = {
  type: 'object',
  required: ['item', 'author', 'outcome', 'reason', 'detail', 'path', 'tolerated', 'nameTaken', 'rank', 'element', 'externalSource', 'reused', 'change'],
  properties: {
    item: { type: 'string', description: "The item's address, or a kind 9999 item's event id" },
    author: { type: 'string', nullable: true, description: "The item's author, or null for an item not found" },
    outcome: { type: 'string', enum: ['adopted', 'skipped', 'failed'], description: 'adopted; skipped, with the reason it wasn\'t adopted, and nothing changed; or failed, with the refusal or failure that stopped it, and nothing changed' },
    reason: { type: 'string', nullable: true, description: 'For skipped: not-found, not-watched, own, already-adopted, no-rank or rank-too-low. For failed: the code of the refusal that stopped it. Null when adopted' },
    detail: { type: 'string', nullable: true, description: "In words, starting with the sub-reason where there is one (no-entry, no-concept, watched-twice, not-an-item, no-owner-map, map-unreadable, no-rank-provider, no-assertion, assertion-unreadable); for rank-too-low, the cutoff; when adopted, the owner's element that has the name (nameTaken) and tolerate's note, or null" },
    path: { type: 'string', nullable: true, enum: ['own-element', 'item', null], description: "When adopted: own-element, the owner's own new element; or item, the author's item itself. Null otherwise" },
    tolerated: { type: 'array', items: TOLERATED_ITEM, description: "On the item path, each misfit graph add-to-concept's tolerate let through: empty otherwise" },
    nameTaken: { type: 'boolean', description: "Whether the owner's own element of the concept already had the item's name, so the item came in as its author's node beside it" },
    rank: { type: 'number', nullable: true, description: "The author's rank, as the owner's Treasure Map says to read it, or null when none was read" },
    element: { type: 'string', nullable: true, description: "When adopted, the tapestryKey of the owner's new element, or of the item's node" },
    externalSource: { type: 'string', nullable: true, description: 'When adopted, the tapestryKey of its external source' },
    reused: { type: 'boolean', description: 'Whether an external source already naming the item, with nothing linked to it, was linked to rather than a new one made' },
    change: CHANGE_ENTRY,
  },
};

module.exports = {
  group: 'graph',
  name: 'adopt',
  kind: 'write',
  access: 'owner-and-admins',
  summary: "Make an item of a DList the owner watches an element of the owner's concept, or every item of one watched DList, once its author's rank is high enough",
  description: [
    "Adopts an item of a DList the owner watches into the owner's graph, with no LLM involved: `item`, an item's address (39999:<pubkey>:<d-tag>, or an naddr), or a kind 9999 item's event id (hex, a note or an nevent); or `list`, a DList header's address, as a Watchlist entry's zTag gives it, for every item of it on this instance's own relay, each once, newest first. One of the two. Items are read from this instance's own relay only, which the router's streams fill. With `dryRun: true` (`--dryRun true` on a command line), each item is answered as it would be, and nothing is written. A list call answers up to 200 items within 40 seconds, both checked before each item, every item answered counting. A call that stops answers `next`: `next.until` to carry on from with `until`, and, when it stopped partway through that second, `next.after`, the id of the last item it passed there (answered, or passed over as an older version of one it answered), to pass as `after`, so the next call goes on from the item after it (the lower id first) and no item is answered twice. The time cap waits for the call's first item, so following `next` always makes progress. Across calls, only the newest version of an address is adopted because this instance's own relay, strfry, keeps only the newest version of an addressable item (kind 39999), so an older one isn't there to read; a kind 9999 item has no versions. `after` goes only with `until`, on a list call, as 64 lowercase hex; otherwise the call is refused bad-cursor, before anything is read. A second a full page stops in is read again on its own, then by kind, as import nostr reads one; a second still too full is named in `crowded`, with how many of its items the relay gave the call, by every call that finds it so, a call that stops inside it included, and the call goes on past it.",
    `Each item is checked in this order, the cheap checks first, and gets the first reason that applies, answered as skipped with its reason and a detail that starts with its sub-reason, and nothing changes: \`not-found\`, no such item on this instance's relay, or the event named isn't a list item, kind 9999 or 39999 (not-an-item); \`not-watched\`, none of its z tags is a header on the owner's Watchlist (no-entry), its entry names no concept or one that isn't a concept header (no-concept), or two of the owner's entries watch it, through one header or through two its z tags name, on an item call and a list call alike (watched-twice, naming the headers); \`own\`, its author is the owner or this instance's assistant, with no rank read; \`already-adopted\`, an external source of the owner's names its address (for kind 9999, its id) and something links to it by SOURCED_FROM, with no rank read; then the rank: \`no-rank\`, none could be read (no-owner-map, map-unreadable, no-rank-provider, no-assertion, assertion-unreadable), or \`rank-too-low\`, below the cutoff, ${RANK_CUTOFF}. A rank of exactly ${RANK_CUTOFF} counts.`,
    "An item that passes is adopted in one transaction of its own, under the lock on the watched concept's header, checked again there for already-adopted. If it fits the watched concept's schema, it takes the own-element path: a new element of the owner's own, holding the item's name and the fields of its section, made as graph create-element makes one. If it doesn't fit, or the owner's own element already has its name (nameTaken), it takes the item path: the author's event is recorded as their node, its letter unchanged, and added to the concept as graph add-to-concept with tolerate adds one, every problem listed in tolerated; graph list-misfits lists what is left to fix, and graph update-node fixes it. Either way, an external source of the owner's is made, named \"<name>, from <first 8 hex of the author>\", with sourceType nostr, bTag the item's address and bTagType pointer (own element) or inherit (item), or one already naming the item with nothing linked to it is reused, and the element or the item's node links to it by SOURCED_FROM. A refusal tolerate can't help, such as a concept with no schema, leaves the item failed, and nothing changes. So does an admin's adoption into a concept the owner protects: the item fails with reason protected-concept, since adopt takes no ruling, and the owner or the command inside the instance adopts it instead. The automatic adopt (lifecycle auto-adopt) adds nothing to a concept the owner protects either, whoever turned it on: its item fails the same way, and the owner adopts it with graph adopt. One change entry, graph adopt, records each item adopted, with an item-adopted line; the event's recording is import nostr's own entry.",
    "When the commit that adopts an item can't be confirmed, the call stops there and answers HTTP 500 `outcome-unknown`: the item may or may not be adopted. The answer names it and counts the items answered before it, and no item after it is tried; each one adopted before it stays adopted, with its own entry in graph history. Look there first. The same call again is safe: an item already adopted is skipped as already-adopted.",
    "The Watchlist and the rank are the owner's: only the Watchlist entries of this instance's own count, never another author's, and the rank is the one the provider the owner's Treasure Map names for 30382:rank publishes for the author, read from this instance's relay first, then from the relay the Map names for it, once the relay host guard finds its host public. Nothing is stored: the next call reads again, and another instance watching the same DList reaches its own answer.",
    "An instance without the Watchlist for DLists, external source or source type concept, source type's own element \"nostr\", or the relationship type SOURCED_FROM refuses every call (not-set-up), naming each piece missing, before anything is read. A list whose header no Watchlist entry of the owner's names is refused (not-watched-list), before anything is read. Nothing is signed or published.",
  ].join('\n\n'),
  inputs: {
    item: { schema: { type: 'string', minLength: 1, maxLength: 2000 }, description: "The item to adopt: its address, 39999:<pubkey>:<d-tag> or an naddr, or a kind 9999 item's event id, as hex, a note or an nevent" },
    list: { schema: { type: 'string', minLength: 1, maxLength: 2000 }, description: "A watched DList's header address, 39998:<pubkey>:<d-tag> or an naddr, as its Watchlist entry's zTag gives it: adopt every item of it on this instance's relay" },
    dryRun: { schema: { type: 'boolean', default: false }, description: 'true: answer what each item would get, and write nothing (--dryRun true on a command line); false by default' },
    until: { schema: { type: 'integer', minimum: 0 }, description: "With list: carry on from a call that stopped, by the next.until it answered (a unix time; items created after it aren't read)" },
    // No pattern here: the 64-hex check is run's, so a bad one is refused bad-cursor rather than invalid-input.
    after: { schema: { type: 'string', maxLength: 2000 }, description: "With list and until: carry on from a call that stopped partway through until's second, by the next.after it answered (the id of the last item it passed there, 64 lowercase hex); that second's items up to and including it, the lower id first, aren't read again" },
  },
  result: {
    description: "What each item got (`items`), the counts of each kind of result, and where a list call that stopped goes on",
    schema: {
      type: 'object',
      required: ['source', 'list', 'dryRun', 'counts', 'items', 'next', 'crowded'],
      properties: {
        source: { type: 'string', enum: ['item', 'list'], description: 'item or list, the input given' },
        list: { type: 'string', nullable: true, description: "The watched DList's header address, for a list call; null for an item call" },
        dryRun: { type: 'boolean', description: 'Whether this was a dry run, which wrote nothing' },
        counts: {
          type: 'object',
          required: ['adopted', 'skipped', 'failed'],
          properties: { adopted: { type: 'integer', minimum: 0 }, skipped: { type: 'integer', minimum: 0 }, failed: { type: 'integer', minimum: 0 } },
          description: 'How many items had each outcome',
        },
        items: { type: 'array', items: ITEM, description: 'Each item, once, in the order handled' },
        next: {
          type: 'object',
          nullable: true,
          required: ['until'],
          properties: {
            until: { type: 'integer', description: 'The second to carry on from' },
            after: { type: 'string', description: "When the call stopped partway through until's second: the id of the last item it passed there, answered or passed over as an older version of one it answered, to pass as after. Absent otherwise" },
          },
          description: "For a list call stopped by its item cap, its time, or a read this instance's relay didn't answer: pass until, and after when it is given, to carry on. Null when it read everything, and for an item call",
        },
        crowded: {
          type: 'array',
          nullable: true,
          description: "For a list call, each second whose items one request could not read whole, even by kind; null for an item call",
          items: {
            type: 'object',
            required: ['second', 'read', 'note'],
            properties: { second: { type: 'integer' }, read: { type: 'integer', description: "How many of its items the relay gave this call, answered or not" }, note: { type: 'string' } },
          },
        },
      },
    },
  },
  refusals: [NO_SOURCE, TWO_SOURCES, BAD_ITEM, BAD_LIST, BAD_CURSOR, NOT_SET_UP, NOT_WATCHED_LIST],
  // The cutoff and the caps, read through the declaration at each call, so a suite can shorten them (Implementation notes).
  RANK_CUTOFF,
  MAX_ITEMS,
  PAGE,
  BUDGET_MS,

  async run(inputs, ctx) {
    const decl = module.exports;
    const dryRun = inputs.dryRun === true;

    // 1. The inputs (Decision 1).
    const given = ['item', 'list'].filter((k) => inputs[k] !== undefined);
    if (!given.length) throw refusal(NO_SOURCE.code, 'Give graph adopt an item (an item\'s address, or a kind 9999 item\'s event id) or a list (a watched DList\'s header address). Nothing changed.');
    if (given.length > 1) throw refusal(TWO_SOURCES.code, 'You gave both item and list: graph adopt takes one item, or one watched DList, a call. Nothing changed.', { input: 'list' });
    const source = given[0];
    let asked = null;
    let header = null;
    if (source === 'item') {
      asked = L().parseRef(inputs.item, 'address') || L().parseRef(inputs.item, 'id');
      if (!asked) throw refusal(BAD_ITEM.code, `The item ${quote(inputs.item)} can't be read: give an address, kind:pubkey:d-tag (an naddr too), or an event id, 64 lowercase hex characters (a note or an nevent too). Nothing changed.`, { input: 'item' });
    } else {
      const r = L().parseRef(inputs.list, 'address');
      if (!r || r.kind !== 39998) throw refusal(BAD_LIST.code, `The list ${quote(inputs.list)} can't be read: give a DList header's address, 39998:pubkey:d-tag, or its naddr. Nothing changed.`, { input: 'list' });
      header = r.address;
    }
    // The cursor (Amendment 3.2): an event id, only with until, only on a list call.
    if (inputs.after !== undefined) {
      if (source !== 'list') throw refusal(BAD_CURSOR.code, 'after carries on a list call; an item call takes none. Nothing was read, and nothing changed.', { input: 'after' });
      if (!Number.isInteger(inputs.until)) throw refusal(BAD_CURSOR.code, "after needs until: it names an item within until's second, as a stopped call's next gives both. Nothing was read, and nothing changed.", { input: 'after' });
      if (typeof inputs.after !== 'string' || !/^[0-9a-f]{64}$/.test(inputs.after)) throw refusal(BAD_CURSOR.code, `after ${quote(inputs.after)} isn't an event id, 64 lowercase hex characters, as a stopped call's next.after gives it. Nothing was read, and nothing changed.`, { input: 'after' });
    }

    // 2. The set-up (Decision 2), before anything is read from a relay.
    const graph = require('../../graph');
    const read = (cypher, params) => graph.read(cypher, params);
    const set = await A().setUp(read);
    if (set.missing.length) throw refusal(NOT_SET_UP.code, `graph adopt can't run on this instance yet: ${set.missing.join('; ')}. Nothing was read, and nothing changed.`);

    // 3. The owner's Watchlist (Decision 3); a list no entry of the owner's names is refused before reading (Decision 4).
    const watch = await A().watchlistOf(read, set.watchlist);
    if (header !== null && !watch.has(header)) throw refusal(NOT_WATCHED_LIST.code, `No Watchlist entry of this instance's own names ${header} as its zTag, so its items have nowhere to go. Add the entry first. Nothing was read, and nothing changed.`, { input: 'list' });

    // 4. Once a call: the owner's external sources by bTag (Decision 5.4), and the rank reader (Decision 6).
    const sources = await A().externalSourcesByBTag(read, set.externalSource);
    const rankOf = require('./_rank').rankReader(require('./_rank').defaultDeps(), { owner: set.owner });
    const own = require('../../reads').ownKeys();
    const concepts = new Map();
    const conceptOf = (key) => { if (!concepts.has(key)) concepts.set(key, A().conceptFor(read, key)); return concepts.get(key); };
    const cutoff = decl.RANK_CUTOFF;
    const op = { group: 'graph', name: 'adopt', declaration: { guards: [], apply: (x, c) => A().adoptOne(x, c) } };

    const blank = (ref, author) => ({ item: ref, author, outcome: 'skipped', reason: null, detail: null, path: null, tolerated: [], nameTaken: false, rank: null, element: null, externalSource: null, reused: false, change: null });
    const skip = (ref, author, reason, detail, extra = {}) => ({ ...blank(ref, author), reason, detail, ...extra });

    /** The entries watching an item: every entry its z tags name, each once, on an item call and a list call alike (Amendment 3.3). */
    const entriesFor = (e) => {
      const out = [];
      for (const t of e.tags) if (t[0] === 'z' && watch.has(t[1])) for (const x of watch.get(t[1])) if (!out.some((y) => y.key === x.key)) out.push(x);
      return out;
    };

    const items = [];
    /** One verified event → its answer (Decision 5's order, then Decision 7). */
    const judge = async (e) => {
      const ref = L().keyOf(e).address || e.id;
      if (!ITEM_KINDS.includes(e.kind)) return skip(ref, e.pubkey, 'not-found', `not-an-item: the event is kind ${e.kind}, not a list item (kind 9999 or 39999). Nothing changed.`);
      const entries = entriesFor(e);
      if (!entries.length) return skip(ref, e.pubkey, 'not-watched', "no-entry: none of the item's z tags is a header a Watchlist entry of this instance's own names. Nothing changed.");
      if (entries.length > 1) return skip(ref, e.pubkey, 'not-watched', `watched-twice: ${entries.length} of this instance's own Watchlist entries watch it, ${entries.map((x) => `${quote(x.name)} (${x.key}) through the header ${x.zTag}`).join(' and ')}, so which concept it goes to isn't guessed. Nothing changed.`);
      const entry = entries[0];
      const concept = entry.conceptTapestryKey ? await conceptOf(entry.conceptTapestryKey) : null;
      if (!concept) {
        return skip(ref, e.pubkey, 'not-watched', entry.conceptTapestryKey
          ? `no-concept: the Watchlist entry ${quote(entry.name)} (${entry.key}) names ${entry.conceptTapestryKey}, which isn't a concept header. Nothing changed.`
          : `no-concept: the Watchlist entry ${quote(entry.name)} (${entry.key}) names no concept (its conceptTapestryKey). Nothing changed.`);
      }
      if (own.includes(e.pubkey)) return skip(ref, e.pubkey, 'own', "Its author is this instance's owner or its assistant: the item is the instance's own already. Nothing changed.");
      const known = sources.get(ref) || [];
      const linked = known.find((s) => s.linked);
      if (linked) return skip(ref, e.pubkey, 'already-adopted', `The external source ${linked.key} names ${ref}, and something links to it by SOURCED_FROM. Nothing changed.`);
      const r = await rankOf(e.pubkey);
      if (r.rank === null) return skip(ref, e.pubkey, 'no-rank', `${r.detail}. Nothing changed.`);
      if (r.rank < cutoff) return skip(ref, e.pubkey, 'rank-too-low', `The author's rank, ${r.rank}, is below the cutoff, ${cutoff}. Nothing changed.`, { rank: r.rank });
      try {
        return await require('../../write').applyWrite(op, { event: e, ref, author: e.pubkey, rank: r.rank, concept, set, dryRun }, ctx);
      } catch (err) {
        if (err instanceof A().Answer) return { ...err.data, rank: err.data.rank === undefined ? r.rank : err.data.rank };
        if (L().isUnreachable(err)) throw err;
        if (graph.isCommitOutcomeUnknown(err)) throw graph.commitOutcomeUnknown(unconfirmed(ref, source, items), { cause: err });
        const code = isRefusal(err) ? err.code : 'failed';
        const words = `${(err && err.message) || String(err)}`;
        return { ...blank(ref, e.pubkey), outcome: 'failed', reason: code, detail: code === PROTECTED && err.held ? heldDetail(err.held, ctx && ctx.caller) : words, rank: r.rank };
      }
    };

    // 5. The items, from this instance's own relay (Decision 4).
    const conn = await require('../import/_relay').open(OWN_RELAY);
    if (conn.error) throw new Error(`this instance's own relay, ${OWN_RELAY}, couldn't be reached: ${conn.error}`);
    let next = null;
    let crowded = null;
    try {
      if (source === 'item') items.push(await adoptAsked(conn, asked, judge, skip));
      else ({ next, crowded } = await adoptList(conn, { header, until: Number.isInteger(inputs.until) ? inputs.until : null, after: inputs.after === undefined ? null : inputs.after, decl }, judge, items));
    } finally {
      conn.close();
    }
    const counts = countsOf(items);
    return { source, list: header, dryRun, counts, items, next, crowded };
  },
};

/** How many of `items` had each outcome. */
function countsOf(items) {
  const counts = { adopted: 0, skipped: 0, failed: 0 };
  for (const x of items) counts[x.outcome] += 1;
  return counts;
}

/** What a call answers at the item `ref`, whose commit couldn't be confirmed, with `items` the ones answered before it. */
function unconfirmed(ref, source, items) {
  const own = `The commit that adopts ${ref} could not be confirmed, so the item may or may not be adopted.`;
  const look = 'Look in graph history before you try again.';
  if (source === 'item') return `${own} ${look}`;
  const { adopted, skipped, failed } = countsOf(items);
  return `${own} The call stopped there, and tried no item after it. Before it: ${adopted} adopted, ${skipped} skipped, ${failed} failed; each one adopted has its own entry in graph history. ${look}`;
}

/**
 * An item the owner's protected concepts held, the write's or its recording's: the guard's parts (protected.js's
 * heldRefusal) in graph adopt's words, with no ask for a ruling, since graph adopt takes none, then who adopts it
 * instead. The automatic adopt's program is held whoever turned it on, so for its caller (held) the owner does (story
 * graph-operations-first-slice #126, ADR graph-operations-first-slice/0126 Decision 1 and Amendment 1).
 */
function heldDetail({ them, control }, caller) {
  const what = control
    ? `graph adopt would change ${them}, the owner's own list of protected concepts and rulings, which only the owner changes.`
    : `graph adopt would change ${them}, which the owner protects.`;
  const who = caller && caller.held === true
    ? 'The automatic adopt adds nothing to a concept the owner protects, whoever turned it on: the owner adopts this item with graph adopt.'
    : 'graph adopt takes no ruling: the owner adopts this item with graph adopt, or the command inside the instance does.';
  return `${what} ${who} Nothing changed.`;
}

/** One item asked for: read from the relay, the newest version that verifies judged (Decision 4). */
async function adoptAsked(conn, asked, judge, skip) {
  const ref = asked.address || asked.id;
  const filter = asked.address ? { kinds: [asked.kind], authors: [asked.pubkey], '#d': [asked.d] } : { ids: [asked.id] };
  const answer = await conn.request(filter);
  if (!answer.ok) return { ...skip(ref, null, 'failed', `This instance's own relay didn't answer the request for the item: ${answer.error}. Nothing changed.`), outcome: 'failed' };
  const mine = answer.events.filter((e) => isObject(e) && (asked.id ? e.id === asked.id : Number.isInteger(e.kind) && Array.isArray(e.tags) && L().keyOf(e).address === asked.address));
  const valid = mine.filter((e) => { try { return !L().checkEvent(e); } catch { return false; } });
  if (!valid.length) {
    return skip(ref, null, 'not-found', mine.length
      ? `not-an-item: the event this instance's relay holds for it doesn't verify (${L().checkEvent(mine[0])}). Nothing changed.`
      : "No such item is on this instance's own relay. Nothing changed.");
  }
  return judge(valid.reduce((a, b) => (L().newer(b, a) ? b : a)));
}

/**
 * A watched DList's items, newest first by until, in pages of PAGE, each address once at its newest version (Decision
 * 4). A full page's oldest second is read again on its own, then split by kind, as import nostr reads one; a part still
 * full is crowded: named in crowded by every call that finds it so, and the call goes on past it (Amendments 3.1, 4.2).
 * MAX_ITEMS and BUDGET_MS are checked before each item, every answered item counting, the time not before the first
 * (Amendment 4.3); a call stopped partway through a second answers that second as next.until, with after the id of the
 * last item it passed there, an older version passed over included (Amendment 4.1); a call given after skips until's second's items up
 * to and including it, the lower id first (Amendment 3.2). → { next ({ until, after? } or null), crowded }.
 */
async function adoptList(conn, { header, until: from, after, decl }, judge, items) {
  const deadline = Date.now() + decl.BUDGET_MS;
  const base = { kinds: [...ITEM_KINDS], '#z': [header] };
  const crowded = [];
  const done = new Set();
  let counted = 0;
  // The time cap waits for a first item answered, so following next always makes progress (Amendment 4.3).
  const spent = () => counted >= decl.MAX_ITEMS || (counted > 0 && Date.now() > deadline);
  // The last item passed, by second and id: what a stop within that second answers as next.after.
  let mark = from !== null && after !== null ? { second: from, id: after } : null;
  const stopAt = (s) => ({ next: { until: s, ...(mark && mark.second === s ? { after: mark.id } : {}) }, crowded });
  const usable = (list) => list.filter((e) => isObject(e) && typeof e.id === 'string' && Number.isSafeInteger(e.created_at));
  /** The second `s` read again on its own, then by kind when that is full too → { events, crowd }, or null unanswered. */
  const sweep = async (s, events) => {
    const byId = new Map(events.map((e) => [e.id, e]));
    const read = async (extra) => {
      const answer = await conn.request({ ...base, ...extra, since: s, until: s, limit: decl.PAGE });
      if (!answer.ok) return null;
      for (const e of usable(answer.events)) if (e.created_at === s && !byId.has(e.id)) byId.set(e.id, e);
      return answer.events.length >= decl.PAGE;
    };
    const full = await read({});
    if (full === null) return null;
    let crowd = false;
    if (full) {
      for (const k of ITEM_KINDS) {
        const f = await read({ kinds: [k] });
        if (f === null) return null;
        if (f) crowd = true;
      }
    }
    return { events: [...byId.values()], crowd };
  };

  let until = from;
  let first = true;
  for (;;) {
    if (!first && spent()) return { next: { until }, crowded };
    const answer = await conn.request({ ...base, limit: decl.PAGE, ...(until !== null ? { until } : {}) });
    if (!answer.ok) {
      if (first) throw new Error(`this instance's own relay didn't answer the request for ${header}'s items: ${answer.error}`);
      return { next: { until }, crowded };
    }
    first = false;
    const got = usable(answer.events);
    if (!got.length) return { next: null, crowded };
    const full = answer.events.length >= decl.PAGE;
    const seconds = [...new Set(got.map((e) => e.created_at))].sort((a, b) => b - a);
    const oldest = seconds[seconds.length - 1];
    for (const s of seconds) {
      let list = got.filter((e) => e.created_at === s);
      let crowd = false;
      // A full page's oldest second may hold more than it answered: read it again on its own (Amendment 3.1).
      if (full && s === oldest) {
        if (spent()) return stopAt(s);
        const swept = await sweep(s, list);
        if (!swept) return stopAt(s);
        ({ events: list, crowd } = swept);
        // Named now, so a call that stops inside it names it too; read is what the relay gave this call (Amendment 4.2).
        if (crowd) crowded.push({ second: s, read: list.length, note: NARROWER });
      }
      // The lower id first: on a tie it is the newer version (NIP-01).
      for (const e of list.sort((a, b) => String(a.id).localeCompare(String(b.id)))) {
        // The cursor: this second's items up to and including after were answered by the call before.
        if (s === from && after !== null && String(e.id).localeCompare(after) <= 0) continue;
        const why = L().checkEvent(e);
        const ref = why ? null : L().keyOf(e).address || e.id;
        // An older version of an address answered in this call: passed over before the caps, so a stop never falls
        // between an address's newer version and its older one (Amendment 4.1).
        if (ref !== null && done.has(ref)) { mark = { second: s, id: e.id }; continue; }
        if (spent()) return stopAt(s);
        mark = { second: s, id: e.id };
        if (why) { counted += 1; items.push({ item: e.id, author: typeof e.pubkey === 'string' ? e.pubkey : null, outcome: 'skipped', reason: 'not-found', detail: `not-an-item: ${why}. Nothing changed.`, path: null, tolerated: [], nameTaken: false, rank: null, element: null, externalSource: null, reused: false, change: null }); continue; }
        done.add(ref);
        items.push(await judge(e));
        counted += 1;
      }
    }
    if (!full) return { next: null, crowded };
    until = oldest - 1;
  }
}
