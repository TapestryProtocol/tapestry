'use strict';
/**
 * Whole-page and part failure classification and diagnostic sanitization for the Explorer
 * (story tapestry-explorer-finish #3; ADR tapestry-explorer-finish/0002 Decision 1).
 *
 * Pure CJS, zero requires. Imported by the browser through `@tapestry/explorerFailure`.
 */

function rawMessageOf(body, networkError) {
  const fromBody = body && (typeof body.error === 'string' ? body.error : typeof body.message === 'string' ? body.message : '');
  const net = typeof networkError === 'string' ? networkError : networkError && networkError.message ? String(networkError.message) : '';
  return String(fromBody || net || '').trim();
}

function classifyFailure(status, body, networkError) {
  const code = body && typeof body.code === 'string' ? body.code : '';
  const msg = rawMessageOf(body, networkError);
  if (
    status === 408
    || status === 504
    || /timeout/i.test(code)
    || /\b(timed?\s*out|timeout|aborterror|aborted)\b/i.test(msg)
  ) {
    return 'timeout';
  }
  if (
    status === 502
    || status === 503
    || /(unavailable|neo4j)/i.test(code)
    || /\b(neo4j|service\s*unavailable|serviceunavailable|econnrefused|enotfound|econnreset|socket hang up|connection refused|could not connect)\b/i.test(msg)
  ) {
    return 'graph-unreachable';
  }
  return 'part-failed';
}

function isGraphFailure(failure) {
  return Boolean(failure && (failure.kind === 'graph-unreachable' || failure.kind === 'timeout'));
}

function sanitizeFailureDetail(status, body, networkError) {
  let detail = rawMessageOf(body, networkError);
  if (detail) {
    detail = detail
      .replace(/(?:bolt|neo4j|https?|wss?|redis)(?:\+[a-z]+)?:\/\/[^\s,'")}\]]+/gi, '[redacted]')
      .replace(/\b(?:nsec|npub|naddr|nevent|note)1[0-9a-z]{10,}\b/gi, '[redacted]')
      .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '[redacted]')
      .replace(/\b[0-9a-f]{32,}\b/gi, '[redacted]')
      .replace(/\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b/g, '[redacted]')
      .replace(/\blocalhost(?::\d+)?\b/gi, '[redacted]')
      .replace(/\b(?:[a-z0-9-]+\.)+(?:[a-z]{2,}|local|internal)(?::\d+)?\b/gi, '[redacted]')
      .replace(/(?:\/[A-Za-z0-9._~-]+){2,}/g, '[redacted]')
      .replace(/[A-Za-z]:\\[^\s,'")}\]]+/g, '[redacted]')
      .replace(/\s+/g, ' ')
      .trim();
  }
  const meaningful = detail && !/^(\[redacted\]|[:;.,\-/\s])+$/.test(detail);
  if (!meaningful) {
    if (status === 408 || status === 504) return 'Request timed out.';
    if (typeof status === 'number' && status >= 400) return `HTTP ${status}`;
    return 'Connection failed.';
  }
  if (typeof status === 'number' && status >= 400 && !detail.includes(String(status))) {
    return `HTTP ${status}: ${detail}`;
  }
  return detail;
}

function failureOf(status, body, networkError) {
  return {
    kind: classifyFailure(status, body, networkError),
    status: typeof status === 'number' ? status : 0,
    detail: sanitizeFailureDetail(status, body, networkError),
  };
}

module.exports = {
  classifyFailure,
  isGraphFailure,
  sanitizeFailureDetail,
  failureOf,
};
