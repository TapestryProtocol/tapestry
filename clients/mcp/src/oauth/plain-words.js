/**
 * Shared plain-language display helpers for the owner management page and `tapestry-mcp writes list`
 * (Proposed ADRs mcp-server/0007 and mcp-server/0010).
 *
 * Converts internal write levels, operation names, outcomes, error codes, timestamps, and browser types into
 * plain words for human display while leaving stored values and `--json` output untouched.
 */

import { sanitizeClientNameForDisplay } from './consent.js';

const MONTHS = Object.freeze(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']);

const OPERATION_LABELS = Object.freeze({
  'graph create-element': 'Add note',
  'graph add-relationship': 'Add link',
  'graph create-concept': 'Add category',
  'graph update-node': 'Edit note',
  'graph add-to-concept': 'Add to category',
  'graph add-property': 'Add field',
  'graph update-property': 'Edit field',
});

export const ERROR_CODE_LABELS = Object.freeze({
  'firmware-locked': 'locked by built-in rules',
  'firmware-install-running': 'paused during an update',
  'firmware-check-unavailable': 'safety check unavailable',
  'input-not-allowed': 'option not allowed here',
  'invalid-input-type': 'wrong input format',
  'rate-limited': 'write limit reached',
  'outcome-unknown': 'could not be confirmed',
  'not-sent': 'could not reach the brain',
  'audit-unavailable': 'activity log unavailable',
  'caller-role-not-allowed': 'server account check failed',
  'caller-role-unavailable': 'server account check unavailable',
  'protected-concept': 'protected item',
  'not-allowed': 'not allowed',
  'tool-not-offered': 'action not enabled',
  'call-failed': 'could not reach the brain',
  'instance-unavailable': 'could not reach the brain',
  'write-refused': 'the request was turned away before it ran',
  'http-redirect': 'the brain redirected the request, and the bridge did not follow it',
  'bad-description': 'description is not valid',
  'bad-fields': 'note details are not valid',
  'bad-name': 'name is not valid',
  'bad-parent': 'parent item is not valid',
  'bad-schema': 'field rules are not valid',
  'bad-type': 'type is not valid',
  'broken-end': 'this change would break one of the brain\'s built-in rules',
  'concept-needed': 'a category must be chosen',
  'enumerated-field': 'this change would leave a field unable to hold what it points to',
  'firmware-concept': 'built-in category is locked',
  'firmware-node': 'built-in item is locked',
  'firmware-record': 'built-in record is locked',
  'firmware-unlisted': 'built-in item list could not be checked',
  'format-in-use': 'other items name this one by a field this change would break',
  'has-atoms': 'cannot change because sub-items exist',
  'has-properties': 'cannot change because fields exist',
  'invalid-body': 'request details are not valid',
  'invalid-fields': 'note details did not match the category rules',
  'invalid-input': 'one of the inputs is not valid',
  'concept-exists': 'that name is already used',
  'key-in-use': 'that name is already used',
  'load-bearing': 'the brain relies on this item',
  'made-elsewhere': 'a different action looks after that kind of item',
  'marked-field': 'this field is managed separately',
  'missing-input': 'a required input was missing',
  'name-in-use': 'that name is already in use',
  'no-free-address': 'could not pick a free address',
  'no-primary-property': 'that category has no main field',
  'no-schema': 'that category has no field rules',
  'no-section': 'that note has no section for this category',
  'no-superset': 'that category is missing its main group',
  'not-a-set': 'the chosen group is not a list',
  'not-an-element': 'that item does not belong to the category',
  'not-in-class-thread': 'that group does not belong to the category',
  'not-in-schema': 'the category rules do not include that field',
  'not-installed': 'built-in rules are not installed yet',
  'not-its-concept': 'that item belongs to another category',
  'not-own-concept': 'that category belongs to another source',
  'not-own-node': 'that item belongs to another source',
  'not-wrapped': 'that item cannot be updated this way',
  'nothing-to-change': 'the request did not say what to change',
  'person-node': 'person profiles cannot be edited this way',
  'placeholder-node': 'placeholder items cannot be edited yet',
  'reserved-key': 'that identifier is reserved',
  'reserved-type': 'that link type is reserved',
  'retired-concept': 'a newer version retired that category, so it takes nothing new',
  'schema-too-large': 'the field rules are too large',
  'sign-in-required': 'the server needs to reconnect to the brain',
  'tag-node': 'tag items cannot be edited directly',
  'tangled-tree': 'field hierarchy has a conflict',
  'undeclared-type': 'that link type does not exist',
  'unknown-concept': 'that category was not found',
  'unknown-input': 'an unrecognized input was sent',
  'unknown-node': 'that note was not found',
  'unknown-property': 'that field was not found',
  'unreadable-json': 'saved note details could not be read',
  'unreadable-schema': 'category rules could not be read',
  'value-in-use': 'other items still use the old value',
  'value-missing': 'a value other items may point to would be left empty',
  'value-not-allowed': 'that value is not allowed here',
  'value-taken': 'another item already has this value',
  'wrong-content-type': 'unexpected request format',
});

const UNCHANGED_OUTCOMES = Object.freeze(new Set([
  'unchanged',
  'already-exists',
  'already-there',
  'already-element',
]));

const STATE_LABELS = Object.freeze({
  active: 'active',
  revoked: 'removed',
  revoking: 'ending',
  expired: 'expired',
});

/** Shared short approval identifier used by both approval rows and end-access confirmation text. */
export function shortApprovalId(approvalId) {
  return String(approvalId || '').replace(/^grant_/, '').slice(0, 12) || 'item';
}

/** Convert an internal write level (`off`, `phase-1`, `phase-2`) to plain words. */
export function formatWriteLevelPlain(level) {
  if (!level || level === 'off') return 'read only';
  if (level === 'phase-1') return 'add notes and links';
  if (level === 'phase-2') return 'add and edit notes';
  return 'restricted';
}

/** Convert an internal operation name (`graph create-element`, etc.) to plain words. */
export function formatOperationPlain(operation) {
  if (typeof operation !== 'string' || !operation.trim()) return 'Change';
  const trimmed = operation.trim();
  if (Object.prototype.hasOwnProperty.call(OPERATION_LABELS, trimmed)) {
    return OPERATION_LABELS[trimmed];
  }
  const withoutGroup = trimmed.replace(/^[a-z]+\s+/i, '');
  const words = sanitizeClientNameForDisplay(withoutGroup).replace(/[-_]+/g, ' ').trim();
  if (!words) return 'Change';
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * Shared plain-words formatter for a write audit entry's outcome and change status.
 * Used by both the owner management page and `tapestry-mcp writes list` so "no change" appears only when
 * certain and unknown outcomes always say "change not known".
 */
export function formatWriteOutcomePlain(entry) {
  const w = entry && typeof entry === 'object' ? entry : { outcome: entry };
  const rawOutcome = typeof w.outcome === 'string' ? w.outcome : '';
  const hasChange = typeof w.changeId === 'string' && w.changeId.length > 0;
  const cleanChange = hasChange ? `change ${sanitizeClientNameForDisplay(w.changeId)}` : null;

  if (rawOutcome === 'not-sent') {
    return { label: 'not sent', changeNote: 'no change', isUnknown: false };
  }
  if (rawOutcome === 'unknown') {
    return { label: 'outcome unknown', changeNote: 'change not known', isUnknown: true };
  }
  if (rawOutcome === 'refused') {
    return { label: 'refused', changeNote: 'no change', isUnknown: false };
  }
  if (UNCHANGED_OUTCOMES.has(rawOutcome)) {
    if (hasChange) {
      return { label: 'already there, records brought up to date', changeNote: cleanChange, isUnknown: false };
    }
    return { label: 'no change needed', changeNote: 'no change', isUnknown: false };
  }
  if (rawOutcome === 'created' || rawOutcome === 'added') {
    return { label: 'added', changeNote: cleanChange || 'saved', isUnknown: false };
  }
  if (rawOutcome === 'updated') {
    return { label: 'updated', changeNote: cleanChange || 'saved', isUnknown: false };
  }
  if (w.ok === true) {
    return { label: 'saved', changeNote: cleanChange || 'saved', isUnknown: false };
  }
  if (rawOutcome === 'error' || !rawOutcome) {
    return { label: 'not completed', changeNote: hasChange ? cleanChange : 'change not known', isUnknown: !hasChange };
  }
  return {
    label: 'outcome unknown',
    changeNote: hasChange ? cleanChange : 'change not known',
    isUnknown: !hasChange,
  };
}

/** Convert an internal error code (`http-500`, `firmware-locked`, etc.) to plain words. */
export function formatErrorCodePlain(code) {
  if (typeof code !== 'string' || !code.trim()) return null;
  const trimmed = code.trim();
  if (Object.prototype.hasOwnProperty.call(ERROR_CODE_LABELS, trimmed)) {
    return ERROR_CODE_LABELS[trimmed];
  }
  if (/^http-\d{3}$/i.test(trimmed)) {
    return 'the brain returned an error';
  }
  return 'the brain refused this change';
}

/** Format an ISO timestamp or epoch milliseconds into readable UTC text without ISO T/Z formatting. */
export function formatTimestampPlain(value) {
  if (value === null || value === undefined || value === '' || value === '-') return 'not recorded';
  const ms = typeof value === 'number' ? value : Date.parse(String(value));
  if (!Number.isFinite(ms)) return 'not recorded';
  const d = new Date(ms);
  const day = String(d.getUTCDate()).padStart(2, '0');
  const mon = MONTHS[d.getUTCMonth()];
  const year = d.getUTCFullYear();
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${day} ${mon} ${year}, ${hh}:${mm} UTC`;
}

/** Clean a caller-supplied browser User-Agent string for safe single-line display. */
export function formatBrowserTypePlain(userAgent) {
  if (typeof userAgent !== 'string' || !userAgent.trim()) return null;
  const cleaned = sanitizeClientNameForDisplay(userAgent, 80);
  return cleaned || null;
}

/** Convert an internal browser/approval state into plain words. */
export function formatStatePlain(state) {
  if (typeof state !== 'string' || !state) return 'unknown';
  return Object.prototype.hasOwnProperty.call(STATE_LABELS, state) ? STATE_LABELS[state] : sanitizeClientNameForDisplay(state);
}
