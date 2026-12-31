'use strict';
/**
 * Pure helpers for the brain front page, per-host mode cache, the browser's tab on the pages a brain serves, the mark on
 * those it serves its owner, and per-pubkey Advanced tools cache.
 * It requires only the brain's words, so Node suites and Vite share one module via @tapestry/brainHome.
 */

const { WORDS } = require('./brainHomeWords');

const BRAIN_CACHE_PREFIX = 'tapestry_brain_v2_';
const BRAIN_MARK = 'tapestry-brain';
// What an element of an older page carries when it has no place on a brain, such as a link to a page a brain doesn't keep.
const NOT_ON_A_BRAIN = 'data-not-on-a-brain';
// The tab's icon on a brain: the Tapestry mark, the picture the launch page has (ADR brain-home/0006).
const BRAIN_ICON = '/brand/tapestry-mark-small.svg';
const ICON_LINK = /<link\b[^>]*\brel=["'][^"'>]*\bicon\b[^>]*>/gi;
const TITLE = /(<title\b[^>]*>)([^<]*)(?=<\/title>)/i;
const JOINED_NAME = /^\s*brainstorm - | - brainstorm\s*$/gi;
const ADVANCED_STORAGE_PREFIX = 'tapestry_show_advanced_';

function readBrainCache(storage, host) {
  if (!storage || !host) return null;
  try {
    const val = storage.getItem(BRAIN_CACHE_PREFIX + host);
    if (val === 'yes') return true;
    if (val === 'no') return false;
    return null;
  } catch {
    return null;
  }
}

function writeBrainCache(storage, host, isOn) {
  if (!storage || !host || typeof isOn !== 'boolean') return false;
  try {
    storage.setItem(BRAIN_CACHE_PREFIX + host, isOn ? 'yes' : 'no');
    return true;
  } catch {
    return false;
  }
}

/**
 * A page's title on a brain, which never says Brainstorm (ADR brain-home/0007). "Task Explorer - Brainstorm" and
 * "Brainstorm - Profile Search" keep the rest, so that tabs can be told apart; any other that says it is Home's heading.
 */
function brainTitle(title) {
  if (!/brainstorm/i.test(title)) return title;
  const rest = title.replace(JOINED_NAME, '');
  return rest.trim() && !/brainstorm/i.test(rest) ? rest : WORDS.homeHeading;
}

/**
 * What everyone on a brain gets (ADR brain-home/0007): the page with the brain's icon in place of the one it names, so that
 * the browser asks for no other first, and with a title that doesn't say Brainstorm. Only the head is changed. null when
 * the page has no <head>, as a piece of a page has none.
 */
function withBrainTab(html) {
  if (!html.includes('<head>')) return null;
  const end = html.search(/<\/head>/i);
  const [head, rest] = end === -1 ? [html, ''] : [html.slice(0, end), html.slice(end)];
  const icon = `<link rel="icon" type="image/svg+xml" href="${BRAIN_ICON}" />`;
  let named = false;
  const dressed = head
    .replace(ICON_LINK, () => {
      if (named) return '';
      named = true;
      return icon;
    })
    .replace(TITLE, (all, tag, title) => tag + brainTitle(title));
  return (named ? dressed : dressed.replace('<head>', `<head>\n    ${icon}`)) + rest;
}

/**
 * What only the owner and the admins get: the same page with one line more, the mark, right after <head>, so the page's own
 * scripts can read it (ADR brain-home/0004). src/middleware/appPage.js says who is who.
 */
function withBrainMark(html) {
  const page = withBrainTab(html);
  return page && page.replace('<head>', `<head>\n    <meta name="${BRAIN_MARK}" content="yes" />`);
}

/**
 * An older page as a brain sends it (ADR brain-home/0008): the owner's page, with one style rule at the end of its head that
 * hides what the page marks as having no place on a brain.
 */
function withOlderPageDress(html) {
  const page = withBrainMark(html);
  return page && page.replace(/<\/head>/i, `    <style>[${NOT_ON_A_BRAIN}] { display: none !important; }</style>\n</head>`);
}

/**
 * The browser's half of the mark: a page that came with it is the install's newest answer, so it is kept as one, over an
 * older "no". A page without it says nothing. Returns whether an answer was kept.
 */
function keepServedAnswer(doc, storage, host) {
  let marked = false;
  try {
    const meta = doc.querySelector(`meta[name="${BRAIN_MARK}"]`);
    marked = Boolean(meta) && meta.getAttribute('content') === 'yes';
  } catch { /* no document to read */ }
  return marked && writeBrainCache(storage, host, true);
}

function readAdvancedCache(storage, pubkey) {
  if (!storage || !pubkey) return false;
  try {
    return storage.getItem(ADVANCED_STORAGE_PREFIX + pubkey) === 'true';
  } catch {
    return false;
  }
}

function writeAdvancedCache(storage, pubkey, on) {
  if (!storage || !pubkey) return false;
  try {
    storage.setItem(ADVANCED_STORAGE_PREFIX + pubkey, on ? 'true' : 'false');
    return true;
  } catch {
    return false;
  }
}

function syncAdvancedCache(storage, pubkey, on) {
  if (!storage || !pubkey) return false;
  const next = Boolean(on);
  if (next === readAdvancedCache(storage, pubkey)) return false;
  return writeAdvancedCache(storage, pubkey, next);
}

function isOwnerOrAdmin(user) {
  return Boolean(user && (user.classification === 'owner' || user.classification === 'admin'));
}

function needsSetup(data) {
  if (!data || !data.on) return false;
  if (data.graph === 'blank' || data.graph === 'starting') return true;
  return Boolean(data.graph === 'ready' && data.foundation && data.foundation.configured && !data.foundation.installed);
}

function ownCountFromWefts(data) {
  if (!data || !Array.isArray(data.wefts)) return null;
  const own = data.wefts.find((w) => w && w.own === true);
  if (!own) return 0;
  const n = typeof own.inGraph === 'number' ? own.inGraph : own.nodes;
  return Number.isInteger(n) && n >= 0 ? n : null;
}

function candidateKeysForEntry(entry) {
  const seen = new Set();
  const keys = [];
  const add = (k) => {
    if (typeof k === 'string' && k && !seen.has(k)) {
      seen.add(k);
      keys.push(k);
    }
  };
  if (entry && Array.isArray(entry.changes)) {
    for (const c of entry.changes) {
      if (!c || typeof c !== 'object') continue;
      add(c.node);
      add(c.element);
      if (Array.isArray(c.nodes)) {
        for (const k of c.nodes) add(k);
      }
      add(c.from);
      add(c.to);
      add(c.concept);
    }
  }
  if (entry && Array.isArray(entry.keys)) {
    for (const k of entry.keys) add(k);
  }
  return keys;
}

const ADDITION_CHANGE_KINDS = Object.freeze(new Set([
  'element-created',
  'concept-created',
  'set-created',
  'item-adopted',
]));

function additionKeysForEntry(entry) {
  const seen = new Set();
  const keys = [];
  const add = (k) => {
    if (typeof k === 'string' && k && !seen.has(k)) {
      seen.add(k);
      keys.push(k);
    }
  };
  if (entry && Array.isArray(entry.changes)) {
    for (const c of entry.changes) {
      if (!c || typeof c !== 'object' || !ADDITION_CHANGE_KINDS.has(c.change)) continue;
      if (c.change === 'item-adopted') {
        add(c.element);
      } else if (c.change === 'concept-created') {
        add(c.concept);
      } else {
        add(c.node);
      }
    }
  }
  return keys;
}

function isAdditionEntry(entry) {
  return Boolean(
    entry && Array.isArray(entry.changes) && entry.changes.some(
      (c) => c && typeof c === 'object' && ADDITION_CHANGE_KINDS.has(c.change)
    )
  );
}

function allHistoryLookupKeys(entries, maxKeys = 100) {
  const seen = new Set();
  const keys = [];
  if (!Array.isArray(entries)) return keys;
  for (const entry of entries) {
    for (const k of additionKeysForEntry(entry)) {
      if (!seen.has(k)) {
        seen.add(k);
        keys.push(k);
        if (keys.length >= maxKeys) return keys;
      }
    }
  }
  return keys;
}

function shortNpubOf(pubkey, encodeNpub) {
  if (!pubkey || typeof pubkey !== 'string') return null;
  let npub = pubkey;
  if (typeof encodeNpub === 'function') {
    try {
      const encoded = encodeNpub(pubkey);
      if (typeof encoded === 'string' && encoded) npub = encoded;
    } catch { /* fall back to hex prefix */ }
  }
  if (npub.startsWith('npub1') && npub.length > 18) {
    return `${npub.slice(0, 12)}…${npub.slice(-4)}`;
  }
  return `${npub.slice(0, 12)}…`;
}

const isViewer = (by, viewerPubkey) => !!viewerPubkey && !!by && typeof by.pubkey === 'string' && by.pubkey.toLowerCase() === viewerPubkey.toLowerCase();

function formatWho(by, viewerPubkey, words, encodeNpub) {
  const pk = by && typeof by.pubkey === 'string' && by.pubkey ? by.pubkey : null;
  if (isViewer(by, viewerPubkey)) return words.byYou;
  if (pk) {
    const short = shortNpubOf(pk, encodeNpub);
    return short ? `${words.byAnotherKeyPrefix} ${short}` : words.byAnotherKeyBare;
  }
  return words.byAnotherKeyBare;
}

function formatRelativeTime(iso, nowMs = Date.now()) {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '';
  const diffSec = Math.max(0, Math.floor((nowMs - t) / 1000));
  if (diffSec < 60) return 'just now';
  if (diffSec < 3600) {
    const m = Math.floor(diffSec / 60);
    return `${m} ${m === 1 ? 'minute' : 'minutes'} ago`;
  }
  if (diffSec < 86400) {
    const h = Math.floor(diffSec / 3600);
    return `${h} ${h === 1 ? 'hour' : 'hours'} ago`;
  }
  if (diffSec < 86400 * 7) {
    const d = Math.floor(diffSec / 86400);
    return `${d} ${d === 1 ? 'day' : 'days'} ago`;
  }
  if (diffSec < 86400 * 30) {
    const w = Math.floor(diffSec / (86400 * 7));
    return `${w} ${w === 1 ? 'week' : 'weeks'} ago`;
  }
  if (diffSec < 86400 * 365) {
    const mo = Math.floor(diffSec / (86400 * 30));
    return `${mo} ${mo === 1 ? 'month' : 'months'} ago`;
  }
  const y = Math.floor(diffSec / (86400 * 365));
  return `${y} ${y === 1 ? 'year' : 'years'} ago`;
}

function formatFullDateTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso || '');
  try {
    return d.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'medium' });
  } catch {
    return d.toUTCString();
  }
}

function recentAddedFromHistory(entries, resolvedNodes, { viewerPubkey, words, encodeNpub, nowMs = Date.now(), limit = 5 } = {}) {
  if (!Array.isArray(entries) || entries.length === 0) return [];
  const byKey = new Map();
  if (Array.isArray(resolvedNodes)) {
    for (const n of resolvedNodes) {
      if (n && n.exists === true && typeof n.tapestryKey === 'string') {
        byKey.set(n.tapestryKey, n);
      }
    }
  }
  const out = [];
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object' || !isAdditionEntry(entry)) continue;
    let name = null;
    for (const k of additionKeysForEntry(entry)) {
      const hit = byKey.get(k);
      if (!hit) continue;
      const own = typeof hit.name === 'string' && hit.name.trim() ? hit.name.trim() : null;
      const worked = typeof hit.workedOutName === 'string' && hit.workedOutName.trim() ? hit.workedOutName.trim() : null;
      if (own || worked) {
        name = own || worked;
        break;
      }
    }
    if (!name) continue;
    out.push({
      id: entry.id || `${entry.at}-${out.length}`,
      name,
      who: formatWho(entry.by, viewerPubkey, words, encodeNpub),
      // Whether `who` says it was you, for the threads beside the list (threads.js).
      yours: isViewer(entry.by, viewerPubkey),
      when: formatRelativeTime(entry.at, nowMs),
      at: entry.at || '',
      title: formatFullDateTime(entry.at),
    });
    if (out.length >= limit) break;
  }
  return out;
}

module.exports = {
  BRAIN_CACHE_PREFIX,
  ADVANCED_STORAGE_PREFIX,
  BRAIN_ICON,
  readBrainCache,
  writeBrainCache,
  withBrainTab,
  withBrainMark,
  withOlderPageDress,
  keepServedAnswer,
  readAdvancedCache,
  writeAdvancedCache,
  syncAdvancedCache,
  isOwnerOrAdmin,
  needsSetup,
  ownCountFromWefts,
  ADDITION_CHANGE_KINDS,
  additionKeysForEntry,
  isAdditionEntry,
  candidateKeysForEntry,
  allHistoryLookupKeys,
  shortNpubOf,
  formatWho,
  formatRelativeTime,
  formatFullDateTime,
  recentAddedFromHistory,
};
