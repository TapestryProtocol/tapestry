/**
 * HTTP owner management page for viewing and ending access without a terminal (Proposed ADR mcp-server/0010).
 *
 * Off by default (`TAPESTRY_MCP_OWNER_PAGE=off`). When enabled, mounts strictly read-and-end routes:
 *   - `GET  /oauth/owner`                 stateless, unpaired-safe shell page with a signed single-use view token (zero private data, zero server-side state)
 *   - `POST /oauth/owner/view`            verifies owner confirmation and returns paired browsers, approvals, and write log
 *   - `POST /oauth/owner/revoke-browser`  verifies item-bound single-use owner confirmation and revokes one paired browser
 *   - `POST /oauth/owner/revoke-grant`    verifies item-bound single-use owner confirmation and ends one assistant approval
 *
 * Never starts a pairing, never creates an approval, and never widens one. Consumes the shared `ownerView` contract
 * (`owner-view.js`) and both halves of the isolated `ownerAuth` seam (`owner-auth.js`).
 */

import crypto from 'node:crypto';
import { randomHex, sha256Hex, timingSafeEqualStr } from './crypto.js';
import {
  escapeHtml,
  sanitizeClientNameForConsent,
  sanitizeClientNameForDisplay,
} from './consent.js';
import { parseCookieHeader } from './pairing.js';
import { assertOwnerView } from './owner-view.js';
import { assertOwnerAuth } from './owner-auth.js';
import {
  formatBrowserTypePlain,
  formatErrorCodePlain,
  formatOperationPlain,
  formatStatePlain,
  formatTimestampPlain,
  formatWriteLevelPlain,
  formatWriteOutcomePlain,
  shortApprovalId,
} from './plain-words.js';

export const OWNER_CSRF_COOKIE_PREFIX = 'tapestry_mcp_owner_csrf_';
export const DEFAULT_MAX_OWNER_SPENT_VIEWS = 4096;
export const DEFAULT_MAX_OWNER_ACTIONS_PENDING = 256;
const MAX_SINGLE_VIEW_ACTIONS = 2048;

const OWNER_ORIGIN_ERROR = 'This request must be submitted from this server\'s own management page. Open /oauth/owner and try again.';
const WRITES_UNAVAILABLE_MESSAGE = 'The write activity record could not be read right now. Paired browsers and assistant access are still shown above and can still be ended.';

function isExpired(ts, now = Date.now()) {
  return typeof ts !== 'number' || !Number.isFinite(ts) || now >= ts;
}

function jsonForScript(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

function sanitizeLabel(label) {
  if (typeof label !== 'string') return null;
  const cleaned = label.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069\u200b-\u200f\u061c\ufeff"]/g, ' ')
    .replace(/\s+/g, ' ').trim().slice(0, 60);
  return cleaned || null;
}

function signViewToken(secret, payloadObj) {
  const encoded = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const mac = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${mac}`;
}

function verifyViewToken(secret, token) {
  if (typeof token !== 'string' || token.length > 1024) return null;
  const dot = token.indexOf('.');
  if (dot <= 0 || dot !== token.lastIndexOf('.')) return null;
  const encoded = token.slice(0, dot);
  const mac = token.slice(dot + 1);
  if (!encoded || !mac) return null;
  const expected = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  if (!timingSafeEqualStr(mac, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    if (typeof parsed.id !== 'string' || typeof parsed.ch !== 'string'
      || typeof parsed.csrfHash !== 'string' || typeof parsed.exp !== 'number') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function ownerCsrfCookieName(id, secure = false) {
  return `${secure ? '__Host-' : ''}${OWNER_CSRF_COOKIE_PREFIX}${String(id).slice(0, 16)}`;
}

export function formatOwnerCsrfCookie(id, csrf, { maxAgeSec, secure, path = '/oauth/owner' }) {
  const pathAttr = secure ? '/' : path;
  return `${ownerCsrfCookieName(id, secure)}=${csrf}; Path=${pathAttr}; Max-Age=${Math.max(1, Math.round(maxAgeSec))}; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`;
}

export function describeOwnerView({ issuer, instanceOrigin, challenge }) {
  const graphPart = instanceOrigin ? ` for notes at ${instanceOrigin}` : '';
  return `View paired browsers, active assistant access, and recent write activity on the Tapestry bridge at ${issuer}${graphPart}. `
    + `Confirm this only on ${issuer}. Request ${String(challenge).slice(0, 8)}.`;
}

export function describeRemoveBrowser({ issuer, label, browserId, challenge }) {
  const safeLabel = sanitizeLabel(label);
  const labelPart = safeLabel ? ` "${safeLabel}"` : '';
  return `Remove paired browser${labelPart} (${browserId}) and end all assistant access it approved on ${issuer}. `
    + `Confirm this only on ${issuer}. Request ${String(challenge).slice(0, 8)}.`;
}

export function describeEndApproval({ issuer, clientName, approvalId, challenge }) {
  const safeName = sanitizeClientNameForConsent(clientName || 'Assistant');
  const shortId = shortApprovalId(approvalId);
  return `End assistant access for "${safeName}" (access ${shortId}) on ${issuer}. `
    + `Confirm this only on ${issuer}. Request ${String(challenge).slice(0, 8)}.`;
}

const refuseJson = (description, status = 400, error = 'invalid_request') => ({ ok: false, status, error, description });

export function renderOwnerPage({ entry, issuer, instanceOrigin, nonce, browserConfirmScript }) {
  const graphRow = instanceOrigin ? `<dt>Notes at</dt><dd><code>${escapeHtml(instanceOrigin)}</code></dd>` : '';
  const data = {
    url: `${issuer}/oauth/owner/view`,
    content: entry.content,
    body: {
      request_id: entry.requestId,
      csrf: entry.csrf,
      challenge: entry.challenge,
      view_token: entry.viewToken,
    },
  };
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Manage brain access</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 52rem; margin: 2.5rem auto; padding: 0 1.25rem; color: #111; line-height: 1.5; }
    .card { border: 1px solid #d4d4d8; border-radius: 10px; padding: 1.5rem; margin-bottom: 1.25rem; }
    h1 { font-size: 1.3rem; margin: 0 0 0.6rem; }
    h2 { font-size: 1.05rem; margin: 1.25rem 0 0.5rem; }
    dt { font-weight: 600; font-size: 0.85rem; color: #52525b; margin-top: 0.5rem; }
    dd { margin: 0.15rem 0 0; word-break: break-all; }
    code { font-family: ui-monospace, SFMono-Regular, monospace; }
    .actions { display: flex; gap: 0.75rem; margin-top: 1rem; flex-wrap: wrap; }
    button { padding: 0.5rem 0.95rem; border-radius: 6px; border: 1px solid #27272a; cursor: pointer; font-size: 0.9rem; background: #18181b; color: #fff; }
    button.danger { background: #991b1b; border-color: #7f1d1d; }
    button:disabled { opacity: 0.55; cursor: not-allowed; }
    .err { color: #b91c1c; font-weight: 600; min-height: 1.25rem; margin-top: 0.75rem; }
    .ok { color: #166534; font-weight: 600; margin-top: 0.75rem; }
    .warn { color: #92400e; font-weight: 600; margin: 0.5rem 0; }
    .row { border-top: 1px solid #e4e4e7; padding: 0.75rem 0; display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-wrap: wrap; }
    .meta { font-size: 0.85rem; color: #52525b; }
    .badge-unknown { display: inline-block; padding: 0.1rem 0.45rem; border-radius: 4px; background: #fef3c7; color: #92400e; font-weight: 600; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Manage brain access</h1>
    <p>View paired browsers, active assistant access, and recent write activity for this bridge, or remove access you no longer want. This page only views and ends access.</p>
    <dl>
      <dt>Bridge</dt><dd><code>${escapeHtml(issuer)}</code></dd>
      ${graphRow}
    </dl>
    <p>Your browser extension will ask you to confirm these words:</p>
    <p><code id="owner-view-text">${escapeHtml(entry.content)}</code></p>
    <div class="actions">
      <button type="button" id="owner-view-btn">View access and activity</button>
    </div>
    <div id="status" class="err" role="alert"></div>
  </div>
  <div id="owner-panel" hidden>
    <div class="card">
      <h2>Paired browsers</h2>
      <p class="meta">Removing a paired browser also ends all assistant access that it approved.</p>
      <div id="browsers-list"></div>
    </div>
    <div class="card">
      <h2>Assistant access</h2>
      <div id="approvals-list"></div>
    </div>
    <div class="card">
      <h2>Recent write activity</h2>
      <div id="writes-warn" class="warn" hidden></div>
      <div id="writes-list"></div>
    </div>
  </div>
  <script type="application/json" id="owner-data">${jsonForScript(data)}</script>
  <script nonce="${escapeHtml(nonce)}">
    (function () {
      const data = JSON.parse(document.getElementById('owner-data').textContent);
      const viewBtn = document.getElementById('owner-view-btn');
      const statusEl = document.getElementById('status');
      const panelEl = document.getElementById('owner-panel');
      const browsersEl = document.getElementById('browsers-list');
      const approvalsEl = document.getElementById('approvals-list');
      const writesEl = document.getElementById('writes-list');
      const writesWarnEl = document.getElementById('writes-warn');
${browserConfirmScript}
      function clearEl(el) {
        while (el.firstChild) el.removeChild(el.firstChild);
      }

      function renderStatus(el, text) {
        clearEl(el);
        const parts = String(text || '').split(/(\\/oauth\\/owner)(?![A-Za-z0-9\\/_-])/);
        for (let i = 0; i < parts.length; i += 1) {
          const part = parts[i];
          if (!part) continue;
          if (part === '/oauth/owner') {
            const a = document.createElement('a');
            a.setAttribute('href', part);
            a.textContent = part;
            el.appendChild(a);
          } else {
            el.appendChild(document.createTextNode(part));
          }
        }
      }

      function addEmpty(el, text) {
        const p = document.createElement('p');
        p.className = 'meta';
        p.textContent = text;
        el.appendChild(p);
      }

      function renderRows(payload) {
        clearEl(browsersEl);
        const browsers = Array.isArray(payload.browsers) ? payload.browsers : [];
        if (browsers.length === 0) {
          addEmpty(browsersEl, 'No paired browsers.');
        } else {
          for (const b of browsers) {
            const row = document.createElement('div');
            row.className = 'row';
            const info = document.createElement('div');
            const title = document.createElement('div');
            const namePart = b.label_display || b.user_agent_display || 'Unnamed browser';
            title.textContent = namePart + ' (' + b.id + ') — ' + (b.state_display || b.state);
            const meta = document.createElement('div');
            meta.className = 'meta';
            meta.textContent = 'Paired: ' + (b.created_at_display || 'not recorded')
              + ' · Last used: ' + (b.last_used_at_display || 'not recorded')
              + ' · Ends: ' + (b.expires_at_display || 'not recorded');
            info.appendChild(title);
            info.appendChild(meta);
            row.appendChild(info);
            if (b.remove_action) {
              const btn = document.createElement('button');
              btn.type = 'button';
              btn.className = 'danger';
              btn.textContent = 'Remove browser';
              btn.addEventListener('click', async () => {
                btn.disabled = true;
                statusEl.className = 'err';
                statusEl.textContent = '';
                try {
                  const act = b.remove_action;
                  const { res, out } = await confirmOwnerAction(act.url, {
                    request_id: act.request_id,
                    challenge: act.challenge,
                    csrf: act.csrf,
                    target_id: act.target_id,
                  }, act.content);
                  if (res.ok && out.removed) {
                    statusEl.className = 'ok';
                    statusEl.textContent = 'Browser removed and its assistant access ended. Reload this page to refresh.';
                    btn.textContent = 'Removed';
                    return;
                  }
                  btn.disabled = false;
                  renderStatus(statusEl, out.error_description || out.error || ('Could not remove browser (' + res.status + ')'));
                } catch (err) {
                  btn.disabled = false;
                  renderStatus(statusEl, (err && err.message) ? err.message : 'Approval was cancelled or failed.');
                }
              });
              row.appendChild(btn);
            }
            browsersEl.appendChild(row);
          }
        }

        clearEl(approvalsEl);
        const approvals = Array.isArray(payload.approvals) ? payload.approvals : [];
        if (approvals.length === 0) {
          addEmpty(approvalsEl, 'No assistant access records.');
        } else {
          for (const a of approvals) {
            const row = document.createElement('div');
            row.className = 'row';
            const info = document.createElement('div');
            const title = document.createElement('div');
            const idPart = a.short_id ? (' (access ' + a.short_id + ')') : '';
            title.textContent = (a.client_name_display || 'Assistant') + idPart + ' — ' + (a.state_display || a.state)
              + ' (' + (a.writes_display || 'read only') + ')';
            const meta = document.createElement('div');
            meta.className = 'meta';
            meta.textContent = 'Created: ' + (a.created_at_display || 'not recorded')
              + ' · Last used: ' + (a.last_used_at_display || 'not recorded')
              + ' · Ends: ' + (a.expires_at_display || 'not recorded');
            info.appendChild(title);
            info.appendChild(meta);
            row.appendChild(info);
            if (a.end_action) {
              const btn = document.createElement('button');
              btn.type = 'button';
              btn.className = 'danger';
              btn.textContent = 'End access';
              btn.addEventListener('click', async () => {
                btn.disabled = true;
                statusEl.className = 'err';
                statusEl.textContent = '';
                try {
                  const act = a.end_action;
                  const { res, out } = await confirmOwnerAction(act.url, {
                    request_id: act.request_id,
                    challenge: act.challenge,
                    csrf: act.csrf,
                    target_id: act.target_id,
                  }, act.content);
                  if (res.ok && out.ended) {
                    statusEl.className = 'ok';
                    statusEl.textContent = 'Assistant access ended. Reload this page to refresh.';
                    btn.textContent = 'Ended';
                    return;
                  }
                  btn.disabled = false;
                  renderStatus(statusEl, out.error_description || out.error || ('Could not end access (' + res.status + ')'));
                } catch (err) {
                  btn.disabled = false;
                  renderStatus(statusEl, (err && err.message) ? err.message : 'Approval was cancelled or failed.');
                }
              });
              row.appendChild(btn);
            }
            approvalsEl.appendChild(row);
          }
        }

        clearEl(writesEl);
        const writes = payload.writes || { entries: [], malformed: [] };
        if (writes.unreadable) {
          writesWarnEl.hidden = false;
          writesWarnEl.textContent = writes.unavailableMessage || 'The write activity record could not be read right now.';
        } else if (Array.isArray(writes.malformed) && writes.malformed.length > 0) {
          writesWarnEl.hidden = false;
          writesWarnEl.textContent = 'Warning: skipped ' + writes.malformed.length + ' unreadable record line(s).';
        } else {
          writesWarnEl.hidden = true;
          writesWarnEl.textContent = '';
        }
        const entries = Array.isArray(writes.entries) ? writes.entries : [];
        if (entries.length === 0) {
          if (!writes.unreadable) addEmpty(writesEl, 'No write activity recorded.');
        } else {
          for (const w of entries) {
            const row = document.createElement('div');
            row.className = 'row';
            const info = document.createElement('div');
            const title = document.createElement('div');
            title.textContent = (w.at_display || 'not recorded') + ' · ' + (w.clientNameDisplay || 'Assistant')
              + ' · ' + (w.operation_display || 'Change') + ' · ';
            const badge = document.createElement('span');
            badge.textContent = w.outcome_display || 'outcome unknown';
            if (w.outcome_unknown) badge.className = 'badge-unknown';
            title.appendChild(badge);
            const meta = document.createElement('div');
            meta.className = 'meta';
            const detailParts = [];
            if (w.outcome_note) detailParts.push(w.outcome_note);
            if (w.error_display) detailParts.push('Reason: ' + w.error_display);
            meta.textContent = detailParts.join(' · ');
            info.appendChild(title);
            if (meta.textContent) info.appendChild(meta);
            row.appendChild(info);
            writesEl.appendChild(row);
          }
        }
        panelEl.hidden = false;
      }

      viewBtn.addEventListener('click', async () => {
        statusEl.className = 'err';
        statusEl.textContent = '';
        viewBtn.disabled = true;
        try {
          const { res, out } = await confirmOwnerAction(data.url, data.body, data.content);
          if (res.ok) {
            statusEl.className = 'ok';
            statusEl.textContent = 'Showing current access and recent write activity.';
            renderRows(out);
            return;
          }
          viewBtn.disabled = false;
          renderStatus(statusEl, out.error_description || out.error || ('Could not load access details (' + res.status + ')'));
        } catch (err) {
          viewBtn.disabled = false;
          renderStatus(statusEl, (err && err.message) ? err.message : 'Approval was cancelled or failed.');
        }
      });
    })();
  </script>
</body>
</html>
`;
}

export function createOwnerPageService({
  ownerView,
  ownerAuth,
  issuer,
  instanceOrigin = null,
  challengeTtlMs = 5 * 60 * 1000,
  maxSpentViews = DEFAULT_MAX_OWNER_SPENT_VIEWS,
  maxPendingActions = DEFAULT_MAX_OWNER_ACTIONS_PENDING,
}) {
  assertOwnerView(ownerView);
  assertOwnerAuth(ownerAuth);

  const viewUrl = `${issuer}/oauth/owner/view`;
  const revokeBrowserUrl = `${issuer}/oauth/owner/revoke-browser`;
  const revokeGrantUrl = `${issuer}/oauth/owner/revoke-grant`;
  const secureCookie = issuer.startsWith('https://');
  const viewTokenSecret = crypto.randomBytes(32);

  // Bounded replay tracking for verified views only; GET /oauth/owner allocates zero server-side state.
  const spentViews = new Map();
  const inFlightViews = new Set();
  const pendingActions = new Map();

  function pruneMap(map, now) {
    for (const [k, v] of map) {
      if (!v || isExpired(v.expiresAt, now)) map.delete(k);
    }
  }

  function pruneSpentViews(now) {
    for (const [id, expiresAt] of spentViews) {
      if (isExpired(expiresAt, now)) spentViews.delete(id);
    }
  }

  /** Stateless GET /oauth/owner: mints a signed short-lived view token with zero server-side storage. */
  function openOwnerPage() {
    const now = Date.now();
    const requestId = `ownv_${randomHex(16)}`;
    const challenge = randomHex(32);
    const csrf = randomHex(24);
    const expiresAt = now + challengeTtlMs;
    const viewToken = signViewToken(viewTokenSecret, {
      id: requestId,
      ch: challenge,
      csrfHash: sha256Hex(csrf),
      exp: expiresAt,
    });
    const entry = {
      type: 'view',
      requestId,
      challenge,
      csrf,
      viewToken,
      content: describeOwnerView({ issuer, instanceOrigin, challenge }),
      createdAt: now,
      expiresAt,
    };
    const maxAgeSec = Math.max(1, Math.ceil((expiresAt - now) / 1000));
    return {
      ok: true,
      entry,
      setCsrfCookie: formatOwnerCsrfCookie(requestId, csrf, { maxAgeSec, secure: secureCookie, path: '/oauth/owner' }),
    };
  }

  function peekLiveActionSessionId(requestId) {
    if (typeof requestId !== 'string' || !requestId) return null;
    const entry = pendingActions.get(requestId);
    if (!entry || isExpired(entry.expiresAt, Date.now())) return null;
    return entry.csrfId || null;
  }

  function mintAction(type, targetId, content, { csrfId, csrf, url, now, expiresAt }) {
    if (pendingActions.size >= maxPendingActions) {
      pruneMap(pendingActions, now);
      if (pendingActions.size >= maxPendingActions) {
        // Evict entries from earlier views first so one view's own buttons never push each other out.
        for (const [k, v] of pendingActions) {
          if (v && v.csrfId !== csrfId) {
            pendingActions.delete(k);
            if (pendingActions.size < maxPendingActions) break;
          }
        }
      }
      if (pendingActions.size >= MAX_SINGLE_VIEW_ACTIONS) {
        const oldest = pendingActions.keys().next().value;
        if (oldest !== undefined) pendingActions.delete(oldest);
      }
    }
    const requestId = `owna_${randomHex(16)}`;
    const challenge = randomHex(32);
    const entry = {
      type,
      requestId,
      targetId,
      challenge,
      csrfId,
      csrf,
      url,
      content: content(challenge),
      createdAt: now,
      expiresAt,
    };
    pendingActions.set(requestId, entry);
    return {
      request_id: requestId,
      challenge,
      target_id: targetId,
      csrf,
      url,
      content: entry.content,
    };
  }

  async function completeOwnerView(request, rawBody, body) {
    const origin = request.headers.get('origin');
    if (!origin || origin !== issuer) {
      return refuseJson(OWNER_ORIGIN_ERROR, 403, 'access_denied');
    }
    const now = Date.now();
    pruneSpentViews(now);
    const token = verifyViewToken(viewTokenSecret, body && body.view_token);
    const requestId = body && typeof body.request_id === 'string' ? body.request_id : '';
    if (!token || !requestId || !timingSafeEqualStr(requestId, token.id) || isExpired(token.exp, now)) {
      return refuseJson('This request is unknown, expired, or has already been used. Reload this page to try again.');
    }
    if (spentViews.has(token.id) || inFlightViews.has(token.id)) {
      return refuseJson('This request is unknown, expired, or has already been used. Reload this page to try again.');
    }
    const cookie = parseCookieHeader(request.headers.get('cookie')).get(ownerCsrfCookieName(token.id, secureCookie));
    if (typeof body.csrf !== 'string' || typeof cookie !== 'string'
      || !timingSafeEqualStr(body.csrf, cookie)
      || !timingSafeEqualStr(sha256Hex(cookie), token.csrfHash)) {
      return refuseJson(OWNER_ORIGIN_ERROR, 403, 'access_denied');
    }
    if (spentViews.size >= maxSpentViews) {
      return refuseJson(
        'Too many confirmed views are waiting to expire on this server; wait a few minutes and try again.',
        503,
        'temporarily_unavailable',
      );
    }

    const expectedContent = describeOwnerView({ issuer, instanceOrigin, challenge: token.ch });
    inFlightViews.add(token.id);
    let verified;
    try {
      verified = await ownerAuth.verifyOwnerAction({
        authorizationHeader: request.headers.get('authorization'),
        expectedUrl: viewUrl,
        rawBody,
        body,
        expectedContent,
        expectedChallenge: token.ch,
      });
      if (!verified || verified.ok !== true) {
        return verified && typeof verified === 'object'
          ? verified
          : refuseJson('The confirmation could not be verified.', 400, 'invalid_request');
      }
      if (spentViews.has(token.id)) {
        return refuseJson('This request is unknown, expired, or has already been used. Reload this page to try again.');
      }
      if (spentViews.size >= maxSpentViews) {
        pruneSpentViews(Date.now());
        if (spentViews.size >= maxSpentViews) {
          return refuseJson(
            'Too many confirmed views are waiting to expire on this server; wait a few minutes and try again.',
            503,
            'temporarily_unavailable',
          );
        }
      }
      spentViews.set(token.id, token.exp);
    } finally {
      inFlightViews.delete(token.id);
    }

    const [rawBrowsers, rawGrants] = await Promise.all([
      ownerView.listPairedBrowsers(),
      ownerView.listGrants(),
    ]);

    let rawWrites = null;
    let writesUnreadable = false;
    try {
      rawWrites = await ownerView.listWrites({ limit: 100 });
    } catch {
      writesUnreadable = true;
    }

    const actionSessionId = `act_${randomHex(12)}`;
    const actionCsrf = randomHex(24);
    const actionExpiresAt = now + challengeTtlMs;
    const actionMaxAgeSec = Math.max(1, Math.ceil((actionExpiresAt - now) / 1000));

    const browsers = rawBrowsers.map((b) => {
      const labelDisplay = b.label ? sanitizeClientNameForDisplay(b.label) : null;
      const userAgentDisplay = formatBrowserTypePlain(b.user_agent);
      const row = {
        id: b.id,
        state: b.state,
        state_display: formatStatePlain(b.state),
        label: b.label || null,
        label_display: labelDisplay,
        user_agent: b.user_agent || null,
        user_agent_display: userAgentDisplay,
        created_at: b.created_at,
        created_at_display: formatTimestampPlain(b.created_at),
        last_used_at: b.last_used_at,
        last_used_at_display: formatTimestampPlain(b.last_used_at),
        expires_at: b.expires_at,
        expires_at_display: formatTimestampPlain(b.expires_at),
      };
      if (b.state === 'active') {
        row.remove_action = mintAction(
          'revoke-browser',
          b.id,
          (ch) => describeRemoveBrowser({ issuer, label: b.label, browserId: b.id, challenge: ch }),
          { csrfId: actionSessionId, csrf: actionCsrf, url: revokeBrowserUrl, now, expiresAt: actionExpiresAt },
        );
      }
      return row;
    });

    const approvals = rawGrants.map((g) => {
      const displayName = sanitizeClientNameForDisplay(g.client_name || g.client_id || 'Assistant');
      const shortId = shortApprovalId(g.id);
      const writesLevel = g.writes || 'off';
      const row = {
        id: g.id,
        short_id: shortId,
        state: g.state,
        state_display: formatStatePlain(g.state),
        client_id: g.client_id,
        client_name: g.client_name || null,
        client_name_display: displayName,
        pairing_id: g.pairing_id || null,
        writes: writesLevel,
        writes_display: formatWriteLevelPlain(writesLevel),
        created_at: g.created_at,
        created_at_display: formatTimestampPlain(g.created_at),
        last_used_at: g.last_used_at,
        last_used_at_display: formatTimestampPlain(g.last_used_at),
        expires_at: g.expires_at,
        expires_at_display: formatTimestampPlain(g.expires_at),
        max_expires_at: g.max_expires_at,
      };
      if (g.state === 'active') {
        row.end_action = mintAction(
          'revoke-grant',
          g.id,
          (ch) => describeEndApproval({ issuer, clientName: displayName, approvalId: g.id, challenge: ch }),
          { csrfId: actionSessionId, csrf: actionCsrf, url: revokeGrantUrl, now, expiresAt: actionExpiresAt },
        );
      }
      return row;
    });

    const writes = writesUnreadable
      ? {
          entries: [],
          malformed: [],
          unreadable: true,
          unavailableMessage: WRITES_UNAVAILABLE_MESSAGE,
        }
      : {
          entries: ((rawWrites && rawWrites.entries) || []).map((w) => {
            const plainOutcome = formatWriteOutcomePlain(w);
            return {
              at: w.at || null,
              at_display: formatTimestampPlain(w.at),
              clientId: w.clientId || null,
              clientName: w.clientName || null,
              clientNameDisplay: sanitizeClientNameForDisplay(w.clientName || w.clientId || 'Assistant'),
              operation: w.operation || null,
              operation_display: formatOperationPlain(w.operation),
              tool: w.tool || null,
              outcome: w.outcome || 'unknown',
              outcome_display: plainOutcome.label,
              outcome_note: plainOutcome.changeNote,
              outcome_unknown: plainOutcome.isUnknown,
              changeId: w.changeId || null,
              changeAt: w.changeAt || null,
              ok: Boolean(w.ok),
              errorCode: w.errorCode || null,
              error_display: w.errorCode ? formatErrorCodePlain(w.errorCode) : null,
            };
          }),
          malformed: ((rawWrites && rawWrites.malformed) || []).map((m) => ({ line: m.line })),
          unreadable: false,
        };

    return {
      ok: true,
      data: { browsers, approvals, writes },
      setCsrfCookie: formatOwnerCsrfCookie(actionSessionId, actionCsrf, {
        maxAgeSec: actionMaxAgeSec,
        secure: secureCookie,
        path: '/oauth/owner',
      }),
    };
  }

  async function completeOwnerAction(expectedType, expectedUrl, request, rawBody, body) {
    const origin = request.headers.get('origin');
    if (!origin || origin !== issuer) {
      return refuseJson(OWNER_ORIGIN_ERROR, 403, 'access_denied');
    }
    const now = Date.now();
    pruneMap(pendingActions, now);
    const requestId = body && typeof body.request_id === 'string' ? body.request_id : '';
    const entry = requestId ? pendingActions.get(requestId) : null;
    if (!entry || entry.type !== expectedType || isExpired(entry.expiresAt, now)) {
      if (requestId && entry && isExpired(entry.expiresAt, now)) pendingActions.delete(requestId);
      return refuseJson('This removal request is unknown, expired, or has already been used. Reload this page to refresh your lists and try again.');
    }
    const cookie = parseCookieHeader(request.headers.get('cookie')).get(ownerCsrfCookieName(entry.csrfId, secureCookie));
    if (typeof body.csrf !== 'string' || !timingSafeEqualStr(body.csrf, entry.csrf)
      || typeof cookie !== 'string' || !timingSafeEqualStr(cookie, entry.csrf)) {
      return refuseJson(OWNER_ORIGIN_ERROR, 403, 'access_denied');
    }

    // Remove the single-use action before awaiting verification so concurrent replays are refused immediately.
    pendingActions.delete(requestId);
    const verified = await ownerAuth.verifyOwnerAction({
      authorizationHeader: request.headers.get('authorization'),
      expectedUrl,
      rawBody,
      body,
      expectedContent: entry.content,
      expectedChallenge: entry.challenge,
      expectedTargetId: entry.targetId,
    });
    if (!verified || verified.ok !== true) {
      return verified && typeof verified === 'object'
        ? verified
        : refuseJson('The confirmation could not be verified.', 400, 'invalid_request');
    }

    if (expectedType === 'revoke-browser') {
      const res = await ownerView.revokePairedBrowser(entry.targetId);
      if (!res || !res.ok) return refuseJson('That paired browser was not found.', 404, 'not_found');
      return { ok: true, body: { removed: true, id: entry.targetId, state: 'revoked' } };
    }
    const res = await ownerView.revokeGrant(entry.targetId);
    if (!res || !res.ok) return refuseJson('That access approval was not found.', 404, 'not_found');
    return { ok: true, body: { ended: true, id: entry.targetId, state: 'revoked' } };
  }

  return {
    openOwnerPage,
    peekLiveActionSessionId,
    renderOwnerPage: (entry, nonce) => renderOwnerPage({
      entry,
      issuer,
      instanceOrigin,
      nonce,
      browserConfirmScript: ownerAuth.browserConfirmScript(),
    }),
    completeOwnerView,
    completeRemoveBrowser: (request, rawBody, body) => completeOwnerAction('revoke-browser', revokeBrowserUrl, request, rawBody, body),
    completeEndApproval: (request, rawBody, body) => completeOwnerAction('revoke-grant', revokeGrantUrl, request, rawBody, body),
  };
}
