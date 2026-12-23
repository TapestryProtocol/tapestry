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

const ERROR_CODE_LABELS = Object.freeze({
  'firmware-locked': 'locked by built-in rules',
  'firmware-install-running': 'paused during an update',
  'firmware-check-unavailable': 'safety check unavailable',
  'input-not-allowed': 'option not allowed here',
  'invalid-input-type': 'wrong input format',
  'rate-limited': 'write limit reached',
  'outcome-unknown': 'no answer arrived',
  'not-sent': 'could not reach the brain',
  'audit-unavailable': 'activity log unavailable',
  'caller-role-not-allowed': 'server account check failed',
  'caller-role-unavailable': 'server account check unavailable',
  'protected-concept': 'protected item',
  'not-allowed': 'not allowed',
  'tool-not-offered': 'action not enabled',
  'call-failed': 'could not reach the brain',
});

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
  if (rawOutcome === 'unchanged') {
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
    label: sanitizeClientNameForDisplay(rawOutcome).replace(/[-_]+/g, ' '),
    changeNote: hasChange ? cleanChange : 'no change',
    isUnknown: false,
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
  return sanitizeClientNameForDisplay(trimmed).replace(/[-_]+/g, ' ').trim() || 'could not complete';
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
