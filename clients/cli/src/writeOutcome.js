'use strict';
/**
 * Decides when a write operation's outcome is unknown because no clear answer arrived,
 * and formats the CLI's stdout JSON body and stderr line for that case.
 *
 * Follows the same rule as clients/mcp/src/server.js:
 *   1. Thrown error whose `transport` has `requestSent === true`, `refused !== true`, and `phase !== 'sign-in'`
 *      (`non-json`, `timeout`, `network-error`).
 *   2. HTTP 502, 503, or 504 response with a JSON object body whose `(status, code)` matches none of the
 *      operation's declared `refusals`.
 */

const { Failed, messageOf } = require('./errors');

const UNCLEAR_GATEWAY_STATUSES = new Set([502, 503, 504]);
const ADVICE = 'The change may have been saved; read back what it would have changed, for instance with graph history, before sending it again.';

function isDeclaredRefusal(op, status, body) {
  const code = body && typeof body === 'object' && typeof body.code === 'string' && body.code ? body.code : null;
  if (!code || !Array.isArray(op && op.refusals)) return false;
  return op.refusals.some((r) => r && r.status === status && r.code === code);
}

function singleLine(text) {
  return String(text || '').replace(/[\r\n]+/g, ' ').trim();
}

function formatUnclear(ctx, op, { httpStatus, detail, stdoutError }) {
  const httpPart = typeof httpStatus === 'number' ? ` (HTTP ${httpStatus})` : '';
  const cleanDetail = singleLine(detail).replace(/\.$/, '');
  const stderrLine = `${op.group} ${op.name} outcome unknown on ${ctx.origin}${httpPart}: ${cleanDetail}. ${ADVICE}`;
  return new Failed(stderrLine, { success: false, code: 'outcome-unknown', error: stdoutError });
}

/**
 * If a write operation ended without a clear answer, return a Failed error carrying the CLI's
 * `outcome-unknown` JSON body and stderr line; otherwise return null so the original error or
 * response is handled unchanged.
 */
function unclearWriteError(ctx, op, { error, response }) {
  if (!op || op.kind !== 'write') return null;

  if (error) {
    const t = error && typeof error === 'object' && error.transport && typeof error.transport === 'object'
      ? error.transport : null;
    if (!t || t.requestSent !== true || t.refused === true || t.phase === 'sign-in') return null;

    const msg = String(error.message || '');
    if (t.kind === 'non-json') {
      const httpStatus = typeof t.httpStatus === 'number' ? t.httpStatus : null;
      const m = /that isn't JSON \(([\s\S]*)\)\. Is it a Tapestry instance\?$/.exec(msg);
      const detail = m ? `the answer wasn't JSON (${m[1]})` : "the answer wasn't JSON";
      const statusNote = httpStatus !== null ? ` (HTTP ${httpStatus})` : '';
      return formatUnclear(ctx, op, {
        httpStatus,
        detail,
        stdoutError: `No clear answer arrived after the write was sent${statusNote}, so the change may have been saved. Read back what it would have changed, for instance with graph history, before sending it again.`,
      });
    }

    if (t.kind === 'timeout') {
      const m = /(timed out after [^.]+)\.?$/.exec(msg);
      const detail = m ? m[1] : 'timed out';
      return formatUnclear(ctx, op, {
        httpStatus: null,
        detail,
        stdoutError: 'The write timed out before an answer arrived, so the change may have been saved. Read back what it would have changed, for instance with graph history, before sending it again.',
      });
    }

    if (t.kind === 'network-error') {
      const reachPrefix = `Couldn't reach ${ctx.origin}: `;
      const answerMarker = ` on ${ctx.origin} failed before the instance answered: `;
      const onOriginMarker = ` on ${ctx.origin} `;
      let causeRaw;
      if (msg.startsWith(reachPrefix)) {
        causeRaw = msg.slice(reachPrefix.length);
      } else if (t.code) {
        causeRaw = t.code;
      } else if (msg.includes(answerMarker)) {
        causeRaw = msg.slice(msg.indexOf(answerMarker) + answerMarker.length);
      } else if (msg.includes(onOriginMarker)) {
        causeRaw = msg.slice(msg.indexOf(onOriginMarker) + onOriginMarker.length);
      } else {
        causeRaw = msg;
      }
      const cause = singleLine(causeRaw).replace(/\.$/, '');
      const detail = cause
        ? `the connection failed after the write was sent (${cause})`
        : 'the connection failed after the write was sent';
      return formatUnclear(ctx, op, {
        httpStatus: null,
        detail,
        stdoutError: 'The connection failed after the write was sent, before an answer arrived, so the change may have been saved. Read back what it would have changed, for instance with graph history, before sending it again.',
      });
    }

    const httpStatus = typeof t.httpStatus === 'number' ? t.httpStatus : null;
    const cleaned = singleLine(msg.replace(/\s*Is it a Tapestry instance\?\s*$/i, '')).replace(/\.$/, '');
    return formatUnclear(ctx, op, {
      httpStatus,
      detail: cleaned || 'no clear answer arrived',
      stdoutError: 'No clear answer arrived after the write was sent, so the change may have been saved. Read back what it would have changed, for instance with graph history, before sending it again.',
    });
  }

  if (response) {
    const { status, json } = response;
    if (!UNCLEAR_GATEWAY_STATUSES.has(status)) return null;
    if (!json || typeof json !== 'object' || Array.isArray(json)) return null;
    if (isDeclaredRefusal(op, status, json)) return null;
    const raw = singleLine(messageOf(json)).replace(/\.$/, '');
    return formatUnclear(ctx, op, {
      httpStatus: status,
      detail: raw || `HTTP ${status}`,
      stdoutError: `No clear answer arrived after the write was sent (HTTP ${status}), so the change may have been saved. Read back what it would have changed, for instance with graph history, before sending it again.`,
    });
  }

  return null;
}

module.exports = { unclearWriteError, isDeclaredRefusal, UNCLEAR_GATEWAY_STATUSES };
