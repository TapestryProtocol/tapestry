'use strict';
/**
 * The automatic adopt's files (story dlist-watchlist #5, ADR dlist-watchlist/0005 Decisions 2, 8 and 9).
 *
 * Everything lives in one folder on the data volume, so it survives a restart and a redeploy (AC5). The folder is
 * AUTO_ADOPT_STATE_DIR, else /var/lib/brainstorm/auto-adopt; it is 0700 and every file 0600. Every write goes through
 * tagging-edges' writeAtomic (temp file, fsync, rename).
 *
 *   switch.json   the switch, in one canonical compact form the bash wrapper reads (Decision 2). Written only by
 *                 `lifecycle auto-adopt`. Missing means off, every 60 minutes; text that isn't a switch reads as off.
 *   results.json  the record of what the trigger did: { version, items, problems, dropped } (Decision 8). Written only
 *                 by the engine. It is a log: nothing reads it to decide whether to try an item.
 *   status.json   the engine's status (Decision 9). Written only by the engine.
 *
 * It requires only fs, path and tagging-edges' state.js, so the wrapper's engine and the two lifecycle operations can
 * share it without opening anything.
 */

const fs = require('fs');
const path = require('path');
const { writeAtomic } = require('../tagging-edges/state');

const DEFAULT_DIR = '/var/lib/brainstorm/auto-adopt';
const VERSION = 1;
const DEFAULT_SWEEP_MINUTES = 60;
const MIN_SWEEP_MINUTES = 5;
const MAX_SWEEP_MINUTES = 1440;
/** Lines and problems last seen within this many days are kept (AC4 "at least the last 30 days"). */
const RETAIN_DAYS = 30;
/** The record's cap; past it the oldest skipped lines go first (owner question 3). */
const LINES_MAX = 20000;
const PROBLEMS_MAX = 200;
const DAY_MS = 24 * 3600 * 1000;

function stateDir() {
  return process.env.AUTO_ADOPT_STATE_DIR || DEFAULT_DIR;
}

const fileOf = (name) => path.join(stateDir(), name);

/** The folder, made 0700 if it is missing, and set to 0700 if it isn't. */
function ensureDir() {
  const dir = stateDir();
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.chmodSync(dir, 0o700);
  return dir;
}

const isObject = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const isTextOrNull = (x) => x === null || typeof x === 'string';

// ── the switch (Decision 2) ──

/** The switch as `lifecycle auto-adopt` writes it: compact JSON, keys in this order, nothing else. */
function canonicalSwitch(s) {
  const by = isObject(s.by) ? s.by : {};
  return JSON.stringify({
    version: VERSION,
    on: s.on === true,
    sweepMinutes: s.sweepMinutes,
    onSince: s.onSince === undefined ? null : s.onSince,
    changedAt: s.changedAt === undefined ? null : s.changedAt,
    by: { role: by.role === undefined ? null : by.role, pubkey: by.pubkey === undefined ? null : by.pubkey },
  });
}

/** The switch `text` holds, or null when it isn't one. */
function parseSwitch(text) {
  let j;
  try { j = JSON.parse(String(text)); } catch (_) { return null; }
  if (!isObject(j) || j.version !== VERSION || typeof j.on !== 'boolean') return null;
  if (!Number.isInteger(j.sweepMinutes) || j.sweepMinutes < MIN_SWEEP_MINUTES || j.sweepMinutes > MAX_SWEEP_MINUTES) return null;
  if (!isTextOrNull(j.onSince) || !isTextOrNull(j.changedAt)) return null;
  if (!isObject(j.by) || typeof j.by.role !== 'string' || !isTextOrNull(j.by.pubkey)) return null;
  return { version: VERSION, on: j.on, sweepMinutes: j.sweepMinutes, onSince: j.onSince, changedAt: j.changedAt, by: { role: j.by.role, pubkey: j.by.pubkey } };
}

const offSwitch = () => ({ version: VERSION, on: false, sweepMinutes: DEFAULT_SWEEP_MINUTES, onSince: null, changedAt: null, by: null });

/**
 * The switch as it is now. Missing reads as off, every 60 minutes, with `missing: true` (a new instance); text that
 * isn't a switch reads the same, with `unreadable: true`.
 */
function readSwitch() {
  let text;
  try { text = fs.readFileSync(fileOf('switch.json'), 'utf8'); } catch (_) { return { ...offSwitch(), missing: true }; }
  const s = parseSwitch(text.replace(/\n$/, ''));
  return s || { ...offSwitch(), unreadable: true };
}

function writeSwitch(s) {
  ensureDir();
  writeAtomic(fileOf('switch.json'), canonicalSwitch(s));
}

// ── the record (Decision 8) ──

const emptyRecord = () => ({ version: VERSION, items: [], problems: [], dropped: 0 });

/** Newest first by firstAt, then by item, ascending. */
function lineOrder(a, b) {
  if (a.firstAt !== b.firstAt) return a.firstAt < b.firstAt ? 1 : -1;
  if (a.item !== b.item) return a.item < b.item ? -1 : 1;
  return 0;
}

/** The record in results.json, or the empty record when there is none or it can't be read. */
function readRecord() {
  let j;
  try { j = JSON.parse(fs.readFileSync(fileOf('results.json'), 'utf8')); } catch (_) { return emptyRecord(); }
  if (!isObject(j) || !Array.isArray(j.items)) return emptyRecord();
  return {
    version: VERSION,
    items: j.items,
    problems: Array.isArray(j.problems) ? j.problems : [],
    dropped: Number.isInteger(j.dropped) ? j.dropped : 0,
  };
}

/**
 * One item of graph adopt's answer, into the record. When the item's newest line (latest firstAt) has the same outcome
 * and reason, that line is updated and none is added (AC4, third bullet), as it is when the newest line is adopted and
 * the answer is skipped already-adopted (Amendment 2.4); otherwise a new line starts, in order.
 * @param {{ via: 'arrival'|'sweep', list: string|null, at: string }} how  at is ISO text
 */
function addResult(record, a, { via, list, at }) {
  let newest = null;
  for (const l of record.items) {
    if (l.item === a.item && (newest === null || l.firstAt > newest.firstAt)) newest = l;
  }
  // An already-adopted skip of an item recorded adopted repeats that line (Amendment 2.4): one line per adopted item.
  if (newest && newest.outcome === 'adopted' && a.outcome === 'skipped' && a.reason === 'already-adopted') {
    newest.lastTriedAt = at;
    newest.tries += 1;
    return record;
  }
  if (newest && newest.outcome === a.outcome && newest.reason === a.reason) {
    newest.lastTriedAt = at;
    newest.tries += 1;
    newest.via = via;
    newest.detail = a.detail === undefined ? null : a.detail;
    newest.rank = a.rank === undefined ? null : a.rank;
    return record;
  }
  const line = {
    item: a.item,
    author: a.author === undefined ? null : a.author,
    via,
    list: list === undefined ? null : list,
    outcome: a.outcome,
    reason: a.reason === undefined ? null : a.reason,
    detail: a.detail === undefined ? null : a.detail,
    path: a.path === undefined ? null : a.path,
    element: a.element === undefined ? null : a.element,
    externalSource: a.externalSource === undefined ? null : a.externalSource,
    change: a.change && typeof a.change === 'object' ? (a.change.id === undefined ? null : a.change.id) : null,
    rank: a.rank === undefined ? null : a.rank,
    firstAt: at,
    lastTriedAt: at,
    tries: 1,
  };
  // A new line is usually the newest, so its place is found from the top.
  let i = 0;
  while (i < record.items.length && lineOrder(record.items[i], line) <= 0) i++;
  record.items.splice(i, 0, line);
  return record;
}

/** A problem, into the record: one of the same code and words is updated (lastAt, tries) rather than added. */
function addProblem(record, { code, words }, { at }) {
  const p = record.problems.find((x) => x.code === code && x.words === words);
  if (p) {
    p.lastAt = at;
    p.tries += 1;
    return record;
  }
  record.problems.push({ code, words, firstAt: at, lastAt: at, tries: 1 });
  return record;
}

/**
 * Keep what is due: lines and problems last seen within 30 days (older ones go without counting), then at most 20,000
 * lines, the oldest skipped lines dropped first and then the oldest of the rest, each counted in `dropped`, and at most
 * 200 problems, the most recent kept.
 * @param {number} now  milliseconds
 */
function prune(record, now) {
  const cut = new Date(now - RETAIN_DAYS * DAY_MS).toISOString();
  record.items = record.items.filter((l) => l.lastTriedAt >= cut);
  let over = record.items.length - LINES_MAX;
  if (over > 0) {
    const oldestFirst = (a, b) => (a.lastTriedAt < b.lastTriedAt ? -1 : a.lastTriedAt > b.lastTriedAt ? 1 : 0);
    const gone = new Set();
    for (const group of [record.items.filter((l) => l.outcome === 'skipped'), record.items.filter((l) => l.outcome !== 'skipped')]) {
      for (const l of group.sort(oldestFirst)) {
        if (over === 0) break;
        gone.add(l);
        over -= 1;
      }
    }
    record.items = record.items.filter((l) => !gone.has(l));
    record.dropped += gone.size;
  }
  record.problems = record.problems
    .filter((p) => p.lastAt >= cut)
    .sort((a, b) => (a.lastAt < b.lastAt ? 1 : a.lastAt > b.lastAt ? -1 : 0))
    .slice(0, PROBLEMS_MAX);
  return record;
}

function writeRecord(record) {
  ensureDir();
  writeAtomic(fileOf('results.json'), JSON.stringify(record));
}

// ── the status (Decision 9) ──

/** The engine's status, or null when there is none (it has never run) or it can't be read. */
function readStatus() {
  try {
    const j = JSON.parse(fs.readFileSync(fileOf('status.json'), 'utf8'));
    return isObject(j) ? j : null;
  } catch (_) {
    return null;
  }
}

function writeStatus(status) {
  ensureDir();
  writeAtomic(fileOf('status.json'), JSON.stringify(status));
}

module.exports = {
  DEFAULT_SWEEP_MINUTES, MIN_SWEEP_MINUTES, MAX_SWEEP_MINUTES, RETAIN_DAYS, LINES_MAX, PROBLEMS_MAX,
  stateDir, lineOrder,
  parseSwitch, canonicalSwitch, readSwitch, writeSwitch,
  readRecord, addResult, addProblem, prune, writeRecord,
  readStatus, writeStatus,
};
