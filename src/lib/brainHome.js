'use strict';
/**
 * Pure helpers for the brain front page, per-host mode cache, the mark on the page a brain serves its owner, and
 * per-pubkey Advanced tools cache.
 * Zero requires so Node suites and Vite share one module via @tapestry/brainHome.
 */

const BRAIN_CACHE_PREFIX = 'tapestry_brain_v2_';
const BRAIN_MARK = 'tapestry-brain';
// The tab's icon: the Tapestry mark, the picture the launch page has, and the one ui/index.html names (ADR brain-home/0006).
const BRAIN_ICON = '/brand/tapestry-mark-small.svg';
const BUILT_ICON = '/brainstorm.svg';
const ICON_LINK = /<link\b[^>]*\brel=["'][^"'>]*\bicon\b[^>]*>/gi;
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
 * The server's half of the mark: the page with one line more, right after <head>, so the page's own scripts can read it,
 * and with the brain's icon in place of the one it names, so that the browser asks for no other first (ADR
 * brain-home/0006). null when the page has no <head>. src/middleware/appPage.js says who gets it (ADR brain-home/0004).
 */
function withBrainMark(html) {
  if (!html.includes('<head>')) return null;
  const icon = `<link rel="icon" type="image/svg+xml" href="${BRAIN_ICON}" />`;
  let named = false;
  const page = html.replace(ICON_LINK, () => {
    if (named) return '';
    named = true;
    return icon;
  });
  return page.replace('<head>', `<head>\n    <meta name="${BRAIN_MARK}" content="yes" />${named ? '' : `\n    ${icon}`}`);
}

/**
 * The browser's half: a page that came with the mark is the install's newest answer, so it is kept as one, over an older
 * "no". A page without it says nothing. Returns whether an answer was kept.
 */
function keepServedAnswer(doc, storage, host) {
  let marked = false;
  try {
    const meta = doc.querySelector(`meta[name="${BRAIN_MARK}"]`);
    marked = Boolean(meta) && meta.getAttribute('content') === 'yes';
  } catch { /* no document to read */ }
  return marked && writeBrainCache(storage, host, true);
}

/** Puts the icon that goes with the install's answer in the tab. One that is there already is not asked for again. */
function wearTabIcon(doc, onBrain) {
  try {
    const link = doc.querySelector('link[rel~="icon"]');
    const icon = onBrain ? BRAIN_ICON : BUILT_ICON;
    if (link.getAttribute('href') !== icon) link.setAttribute('href', icon);
  } catch { /* no document, or no icon in it */ }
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
  BUILT_ICON,
  readBrainCache,
  writeBrainCache,
  withBrainMark,
  keepServedAnswer,
  wearTabIcon,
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
