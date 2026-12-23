/**
 * Pure rules and display helpers for a node that is not a word (tag node, change entry, person node, placeholder, node
 * outside every concept, Atom, tapestry value): tapestry-explorer-nodes #2 (ADR tapestry-explorer-nodes/0002 Decision
 * 4) and node-reduction-verdict #2 (ADR node-reduction-verdict/0002 Decisions 6, 8 and 9).
 *
 * Pure CJS, zero requires and zero imports. Imported by the browser through the `@tapestry/explorerNonWord` alias
 * in ui/vite.config.js.
 */

'use strict';

const NON_WORD_KINDS = ['tag-node', 'change-entry', 'person-node', 'placeholder', 'outside', 'atom', 'tapestry-value'];
// The nodes whose key is no UUID: value nodes, whose key is the value itself (ADR node-reduction-verdict/0002 Decision 3).
const UUID_RE = /^[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}$/i;
const VALUE_PREVIEW_MAX = 300;
const KEY_CUT = 8;

const text = (x) => (typeof x === 'string' && x !== '' ? x : null);

/** Whether `kind` is one of the kinds of a node that is not a word. */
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
  if (kind === 'atom') {
    return { kindId: 'K28', sentenceIds: ['NW9'], ownerName: fallback };
  }
  if (kind === 'tapestry-value') {
    return { kindId: 'K29', sentenceIds: ['NW10'], ownerName: fallback };
  }
  return null;
}

/**
 * The value of a value node that is no word, which stands as its name, or null for any other node (ADR
 * node-reduction-verdict/0002 Decision 8). A read that gives the node's kind says which it is. One that gives none, such
 * as list-elements, tells by the node: it has no name and no address, and its key is no UUID.
 */
function valueText(node) {
  const key = text(node && node.tapestryKey);
  if (key === null || text(node.name)) return null;
  const isValue = text(node.kind) ? node.kind === 'tapestry-value' : !text(node.address) && !UUID_RE.test(key);
  return isValue ? key : null;
}

/** Whether nothing opens a node: a value node has a page only when its value happens to be a UUID (Decision 8). */
function opensNothing(node) {
  return valueText(node) !== null && !UUID_RE.test(node.tapestryKey);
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
  valueText,
  opensNothing,
  previewTagValue,
  whoLabel,
  cutPubkey,
  cutAddress,
  formatChangeRows,
  relationshipQuery,
};
