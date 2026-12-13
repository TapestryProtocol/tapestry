/**
 * Pure rules and display helpers for a node that is not a word (tag node, change entry, person node, placeholder):
 * tapestry-explorer-nodes #2 (ADR tapestry-explorer-nodes/0002 Decision 4).
 *
 * Pure CJS, zero requires and zero imports. Imported by the browser through the `@tapestry/explorerNonWord` alias
 * in ui/vite.config.js.
 */

'use strict';

const NON_WORD_KINDS = ['tag-node', 'change-entry', 'person-node', 'placeholder', 'outside'];
const VALUE_PREVIEW_MAX = 300;
const KEY_CUT = 8;

const text = (x) => (typeof x === 'string' && x !== '' ? x : null);

/** Whether `kind` is one of the four P10/B20 non-word kinds built in queue story 15. */
function isNonWordKind(kind) {
  return typeof kind === 'string' && NON_WORD_KINDS.includes(kind);
}

/**
 * Kind line id, block sentence ids, and optional owner name for a non-word node's head.
 */
function nonWordMeta(data, WORDS) {
  const kind = data && data.kind;
  const fallback = (WORDS && WORDS.X84) || '';
  if (kind === 'tag-node') {
    const tag = data.tag || {};
    const owner = tag.belongsTo && text(tag.belongsTo.name);
    return {
      kindId: 'K21',
      sentenceIds: tag.type === 'json' ? ['NW1', 'NW2'] : ['NW1'],
      ownerName: owner || fallback,
    };
  }
  if (kind === 'change-entry') {
    return { kindId: 'K22', sentenceIds: ['NW3'], ownerName: fallback };
  }
  if (kind === 'person-node') {
    return { kindId: 'K23', sentenceIds: ['NW4'], ownerName: fallback };
  }
  if (kind === 'placeholder') {
    return { kindId: 'K24', sentenceIds: ['NW5'], ownerName: fallback };
  }
  if (kind === 'outside') {
    return { kindId: 'K27', sentenceIds: ['NW8'], ownerName: fallback };
  }
  return null;
}

/**
 * Truncate a tag node's value to 300 characters on initial display, reporting whether "Show all" applies.
 */
function previewTagValue(value, max = VALUE_PREVIEW_MAX) {
  if (value === null || value === undefined) return { text: null, truncated: false };
  const s = String(value);
  if (s.length <= max) return { text: s, truncated: false };
  return { text: s.slice(0, max), truncated: true };
}

/**
 * Plain-word caller label from `X164` for a GraphChange `byRole`.
 */
function whoLabel(byRole, WORDS) {
  if (byRole === 'owner') return WORDS.X164[0];
  if (byRole === 'admin') return WORDS.X164[1];
  if (byRole === 'local') return WORDS.X164[2];
  return WORDS.X83;
}

/**
 * Cut a public key to its first 8 characters with a trailing ellipsis.
 */
function cutPubkey(pubkey) {
  const s = text(pubkey);
  if (!s) return null;
  return `${s.slice(0, KEY_CUT)}…`;
}

/**
 * Cut the public key inside a Nostr address (`kind:pubkey:d-tag`) to 8 characters with `…`.
 */
function cutAddress(address) {
  const s = text(address);
  if (!s) return null;
  const parts = s.split(':');
  if (parts.length >= 3 && parts[1].length > KEY_CUT) {
    return [parts[0], `${parts[1].slice(0, KEY_CUT)}…`, ...parts.slice(2)].join(':');
  }
  return s.length > KEY_CUT ? `${s.slice(0, KEY_CUT)}…` : s;
}

const stringifyVal = (v) => {
  if (v === undefined) return '';
  if (v === null) return 'null';
  if (typeof v === 'string') return v;
  return JSON.stringify(v);
};

/**
 * Flatten a GraphChange `changes` array into structured rows for the "What changed" table.
 */
function formatChangeRows(changes) {
  if (!Array.isArray(changes)) return [];
  return changes.filter((c) => c && typeof c === 'object').map((c) => {
    const action = text(c.change) || '';
    const target = text(c.field) || text(c.type) || text(c.slug) || text(c.property) || text(c.name) || text(c.node) || '';
    const before = 'was' in c ? stringifyVal(c.was) : '';
    const after = 'now' in c ? stringifyVal(c.now) : '';
    const extra = [];
    if (text(c.from)) extra.push(`from ${c.from.slice(0, KEY_CUT)}…`);
    if (text(c.to)) extra.push(`to ${c.to.slice(0, KEY_CUT)}…`);
    if (typeof c.count === 'number') extra.push(`count ${c.count}`);
    if (text(c.address)) extra.push(c.address);
    return { action, target, before, after, extra: extra.join(' · ') };
  });
}

/**
 * Query parameters for `graph list-relationships` on the three non-word kinds that have a Relationships tab.
 */
function relationshipQuery(kind) {
  if (kind === 'tag-node') return { type: 'HAS_TAG', direction: 'in' };
  if (kind === 'person-node') return { type: 'FOLLOWS', direction: 'both' };
  if (kind === 'placeholder') return { type: 'REFERENCES', direction: 'in' };
  return null;
}

module.exports = {
  NON_WORD_KINDS,
  VALUE_PREVIEW_MAX,
  isNonWordKind,
  nonWordMeta,
  previewTagValue,
  whoLabel,
  cutPubkey,
  cutAddress,
  formatChangeRows,
  relationshipQuery,
};
