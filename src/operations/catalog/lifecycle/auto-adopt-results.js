'use strict';
/**
 * lifecycle auto-adopt-results — what the automatic adopt did (story dlist-watchlist #5, ADR dlist-watchlist/0005
 * Decisions 8, 9 and 10; Amendment 1 A1.5 and A1.11).
 *
 * It reads the program's three files only — switch.json, status.json and results.json — never Neo4j or a relay, so it
 * answers when Neo4j is down. Items come newest first by firstAt, then by item, and page by reads.js's cursor at the
 * position [firstAt, item] (C1).
 */

const R = require('../../reads');
const AA = require('./_autoAdopt');

const READ = 'lifecycle auto-adopt-results';
/** The program counts as running while its status was written within this long (Decision 10). */
const RUNNING_MS = 90 * 1000;
const OUTCOMES = ['adopted', 'skipped', 'failed'];

const NOT_RUNNING_WORDS = "The automatic adopt is on, but its program isn't running: it hasn't written its status for more than 90 s. "
  + "This instance's image may be older than the automatic adopt, which a brain gets at its next image roll. "
  + '`supervisorctl status auto-adopt` in the container shows why.';
const SWITCH_UNREADABLE_WORDS = "switch.json can't be read, so the automatic adopt reads as off. "
  + 'Turn it on or off with lifecycle auto-adopt, which writes the file afresh.';

const text = { type: 'string', nullable: true };
const PROBLEM = {
  type: 'object',
  nullable: true,
  description: "What stops the trigger now, or null: not-set-up, relay-unreachable, adopt-failed, outcome-unknown (an item's commit couldn't be confirmed, so it may or may not be adopted: graph history says), not-running or switch-unreadable",
  properties: { code: { type: 'string' }, words: { type: 'string' } },
};
const LINE = {
  type: 'object',
  description: 'One item the trigger acted on, as graph adopt answered it. A repeat of the same outcome and reason updates lastTriedAt and tries.',
  properties: {
    item: { type: 'string', description: "The item's ref: a kind 39999 item's address, or a kind 9999 item's event id" },
    author: text,
    via: { type: 'string', enum: ['arrival', 'sweep'], description: 'Whether an arrival or a sweep acted on it' },
    list: { ...text, description: 'The header a sweep swept; null for an arrival' },
    outcome: { type: 'string', enum: OUTCOMES },
    reason: text,
    detail: text,
    path: text,
    element: text,
    externalSource: text,
    change: { ...text, description: "The id of graph history's entry for the adoption, or null" },
    rank: { type: 'number', nullable: true },
    firstAt: { type: 'string' },
    lastTriedAt: { type: 'string' },
    tries: { type: 'integer', minimum: 1 },
  },
};

module.exports = {
  group: 'lifecycle',
  name: 'auto-adopt-results',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'What the automatic adopt did, newest first, and whether it is on and running',
  description: [
    "The automatic adopt runs graph adopt by itself, with the owner's Watchlist and rank: on each item of a watched DList as it arrives on this instance's relay, and in a sweep of every watched DList on a schedule.",
    'This shows whether it is on and running, when it last acted on an arrival, when the last sweep ran and finished and when the next is due, what it watches (`watching`, the headers), and any problem that stops it, in words. `problems` lists the problems of the last 30 days, the latest first.',
    'Then `items`: each item it acted on, newest first, with its outcome, reason and detail as graph adopt gave them, and whether an arrival or a sweep acted on it.',
    'An item skipped again for the same reason shows once, on one line, with when it was last tried and how often.',
    'The automatic adopt adds nothing to a concept the owner protects, whoever turned it on: such an item shows as failed, reason protected-concept, is tried again at each sweep, and the owner adopts it with graph adopt.',
    'At least the last 30 days are kept. It reads only the program\'s own files, never the graph or a relay.',
    'Turn the automatic adopt on and off with lifecycle auto-adopt.',
  ].join(' '),
  inputs: {
    limit: R.LIMIT_INPUT,
    cursor: R.CURSOR_INPUT,
    outcome: { schema: { type: 'string', enum: OUTCOMES }, required: false, description: 'Only the items with this outcome: adopted, skipped or failed' },
  },
  result: {
    description: 'The switch, the program\'s status, and a page of what it did',
    schema: {
      type: 'object',
      required: ['on', 'sweepMinutes', 'onSince', 'changedAt', 'by', 'running', 'startedAt', 'seenAt', 'watching', 'lastArrivalAt', 'lastSweep', 'nextSweepDueAt', 'queued', 'dropped', 'problem', 'problems', 'items', 'cursor'],
      properties: {
        ...AA.SWITCH_PROPERTIES,
        running: { type: 'boolean', description: 'Whether the program wrote its status within the last 90 s' },
        startedAt: { ...text, description: 'When the program last started' },
        seenAt: { ...text, description: 'When the program last wrote its status' },
        watching: { type: 'array', items: { type: 'string' }, description: 'The watched headers it subscribes to and sweeps' },
        lastArrivalAt: { ...text, description: 'When it last acted on an arrival' },
        lastSweep: {
          type: 'object',
          nullable: true,
          description: 'The last sweep: when it started and finished, whether it covered every watched list, what graph adopt answered, and the headers',
          properties: {
            startedAt: { type: 'string' },
            finishedAt: { type: 'string' },
            covered: { type: 'boolean' },
            counts: { type: 'object', properties: { adopted: { type: 'integer' }, skipped: { type: 'integer' }, failed: { type: 'integer' } } },
            headers: { type: 'array', items: { type: 'string' } },
          },
        },
        nextSweepDueAt: { ...text, description: 'When the next sweep is due; null while it is off' },
        queued: { type: 'integer', minimum: 0, description: 'Arrivals waiting for graph adopt' },
        dropped: { type: 'integer', minimum: 0, description: 'Arrivals not queued since the program started, the queue being full; a sweep reaches them' },
        problem: PROBLEM,
        problems: {
          type: 'array',
          description: 'The problems of the last 30 days, the latest first: { code, words, firstAt, lastAt, tries }',
          items: { type: 'object', properties: { code: { type: 'string' }, words: { type: 'string' }, firstAt: { type: 'string' }, lastAt: { type: 'string' }, tries: { type: 'integer' } } },
        },
        items: { type: 'array', items: LINE, description: 'What it did, newest first' },
        cursor: { ...text, description: 'The cursor for the next page, or null on the last' },
      },
    },
  },
  refusals: [R.INVALID_CURSOR],

  async run(inputs) {
    const S = AA.store();
    const sw = S.readSwitch();
    const st = S.readStatus() || {};
    const record = S.readRecord();

    const seen = typeof st.seenAt === 'string' ? Date.parse(st.seenAt) : NaN;
    const running = Number.isFinite(seen) && Date.now() - seen <= RUNNING_MS;
    let problem = null;
    if (sw.unreadable) problem = { code: 'switch-unreadable', words: SWITCH_UNREADABLE_WORDS };
    else if (sw.on && !running) problem = { code: 'not-running', words: NOT_RUNNING_WORDS };
    else if (sw.on) problem = st.problem || null;

    const outcome = inputs.outcome === undefined ? null : inputs.outcome;
    const scope = R.scopeOf([outcome]);
    let items = record.items.filter((x) => outcome === null || x.outcome === outcome).sort(S.lineOrder);
    if (inputs.cursor !== undefined) {
      const [firstAt, item] = R.decodeCursor(READ, scope, inputs.cursor, (p) => Array.isArray(p) && p.length === 2 && typeof p[0] === 'string' && typeof p[1] === 'string');
      items = items.filter((x) => S.lineOrder(x, { firstAt, item }) > 0);
    }
    const limit = inputs.limit === undefined ? 50 : inputs.limit;
    const page = R.pageOf(items.slice(0, limit + 1), limit, (x) => R.encodeCursor(READ, scope, [x.firstAt, x.item]));

    const or = (v, d) => (v === undefined ? d : v);
    return {
      on: sw.on,
      sweepMinutes: sw.sweepMinutes,
      onSince: sw.onSince,
      changedAt: sw.changedAt,
      by: sw.by,
      running,
      startedAt: or(st.startedAt, null),
      seenAt: or(st.seenAt, null),
      watching: Array.isArray(st.watching) ? st.watching : [],
      lastArrivalAt: or(st.lastArrivalAt, null),
      lastSweep: or(st.lastSweep, null),
      nextSweepDueAt: sw.on ? or(st.nextSweepDueAt, null) : null,
      queued: Number.isInteger(st.queued) ? st.queued : 0,
      dropped: Number.isInteger(st.dropped) ? st.dropped : 0,
      problem,
      problems: record.problems,
      items: page.items,
      cursor: page.cursor,
    };
  },
};
