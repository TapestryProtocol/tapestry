/**
 * HTTP owner management page for viewing and ending access without a terminal (Proposed ADR mcp-server/0010).
 *
 * Off by default (`TAPESTRY_MCP_OWNER_PAGE=off`). When enabled, mounts strictly read-and-end routes:
 *   - `GET  /oauth/owner`                 unpaired-safe shell page with a single-use view challenge (zero private data)
 *   - `POST /oauth/owner/view`            verifies owner confirmation and returns paired browsers, approvals, and write log
 *   - `POST /oauth/owner/revoke-browser`  verifies item-bound single-use owner confirmation and revokes one paired browser
 *   - `POST /oauth/owner/revoke-grant`    verifies item-bound single-use owner confirmation and ends one assistant approval
 *
 * Never starts a pairing, never creates an approval, and never widens one. Consumes the shared `ownerView` contract
 * (`owner-view.js`) and the isolated `ownerAuth` seam (`owner-auth.js`).
 */

import { randomHex, timingSafeEqualStr } from './crypto.js';
import {
  CONSENT_EVENT_KIND,
  escapeHtml,
  sanitizeClientNameForConsent,
  sanitizeClientNameForDisplay,
} from './consent.js';
import { parseCookieHeader } from './pairing.js';
import { assertOwnerView } from './owner-view.js';
import { assertOwnerAuth } from './owner-auth.js';

export const OWNER_CSRF_COOKIE_PREFIX = 'tapestry_mcp_owner_csrf_';
export const DEFAULT_MAX_OWNER_VIEW_PENDING = 32;
export const DEFAULT_MAX_OWNER_VIEW_PER_CALLER = 4;
export const DEFAULT_MAX_OWNER_ACTIONS_PENDING = 256;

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
  return `Remove paired browser${labelPart} (${browserId}) on ${issuer}. `
    + `Confirm this only on ${issuer}. Request ${String(challenge).slice(0, 8)}.`;
}

export function describeEndApproval({ issuer, clientName, approvalId, challenge }) {
  const safeName = sanitizeClientNameForConsent(clientName || 'Assistant');
  const shortId = String(approvalId || '').replace(/^grant_/, '').slice(0, 12) || 'item';
  return `End assistant access for "${safeName}" (access ${shortId}) on ${issuer}. `
    + `Confirm this only on ${issuer}. Request ${String(challenge).slice(0, 8)}.`;
}

const refuseJson = (description, status = 400, error = 'invalid_request') => ({ ok: false, status, error, description });

export function renderOwnerPage({ entry, issuer, instanceOrigin, nonce }) {
  const graphRow = instanceOrigin ? `<dt>Notes at</dt><dd><code>${escapeHtml(instanceOrigin)}</code></dd>` : '';
  const data = {
    url: `${issuer}/oauth/owner/view`,
    content: entry.content,
    body: {
      request_id: entry.requestId,
      csrf: entry.csrf,
      challenge: entry.challenge,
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

      async function sha256Hex(text) {
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
      }

      async function postConfirmed(url, bodyObj, content) {
        if (!window.nostr || typeof window.nostr.signEvent !== 'function') {
          throw new Error('No browser approval extension found.');
        }
        const body = JSON.stringify(bodyObj);
        const event = await window.nostr.signEvent({
          kind: ${CONSENT_EVENT_KIND},
          created_at: Math.floor(Date.now() / 1000),
          tags: [['u', url], ['method', 'POST'], ['payload', await sha256Hex(body)]],
          content,
        });
        const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(event))));
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'Authorization': 'Nostr ' + b64,
          },
          body,
          credentials: 'same-origin',
        });
        const out = await res.json().catch(() => ({}));
        return { res, out };
      }

      function clearEl(el) {
        while (el.firstChild) el.removeChild(el.firstChild);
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
            title.textContent = (b.label ? b.label + ' ' : '') + '(' + b.id + ') — ' + b.state;
            const meta = document.createElement('div');
            meta.className = 'meta';
            meta.textContent = 'Paired: ' + b.created_at + ' · Last used: ' + b.last_used_at + ' · Ends: ' + b.expires_at;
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
                  const { res, out } = await postConfirmed(act.url, {
                    request_id: act.request_id,
                    challenge: act.challenge,
                    csrf: act.csrf,
                    target_id: act.target_id,
                  }, act.content);
                  if (res.ok && out.removed) {
                    statusEl.className = 'ok';
                    statusEl.textContent = 'Browser removed. Reload this page to refresh.';
                    btn.textContent = 'Removed';
                    return;
                  }
                  btn.disabled = false;
                  statusEl.textContent = out.error_description || out.error || ('Could not remove browser (' + res.status + ')');
                } catch (err) {
                  btn.disabled = false;
                  statusEl.textContent = (err && err.message) ? err.message : 'Approval was cancelled or failed.';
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
            title.textContent = (a.client_name_display || 'Assistant') + ' — ' + a.state + ' (writes: ' + a.writes + ')';
            const meta = document.createElement('div');
            meta.className = 'meta';
            meta.textContent = 'Created: ' + a.created_at + ' · Last used: ' + a.last_used_at + ' · Ends: ' + a.expires_at;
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
                  const { res, out } = await postConfirmed(act.url, {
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
                  statusEl.textContent = out.error_description || out.error || ('Could not end access (' + res.status + ')');
                } catch (err) {
                  btn.disabled = false;
                  statusEl.textContent = (err && err.message) ? err.message : 'Approval was cancelled or failed.';
                }
              });
              row.appendChild(btn);
            }
            approvalsEl.appendChild(row);
          }
        }

        clearEl(writesEl);
        const writes = payload.writes || { entries: [], malformed: [] };
        if (Array.isArray(writes.malformed) && writes.malformed.length > 0) {
          writesWarnEl.hidden = false;
          writesWarnEl.textContent = 'Warning: skipped ' + writes.malformed.length + ' unreadable record line(s).';
        } else {
          writesWarnEl.hidden = true;
        }
        const entries = Array.isArray(writes.entries) ? writes.entries : [];
        if (entries.length === 0) {
          addEmpty(writesEl, 'No write activity recorded.');
        } else {
          for (const w of entries) {
            const row = document.createElement('div');
            row.className = 'row';
            const info = document.createElement('div');
            const title = document.createElement('div');
            title.textContent = (w.at || '-') + ' · ' + (w.clientNameDisplay || 'Assistant') + ' · ' + (w.operation || '-') + ' · ';
            const badge = document.createElement('span');
            badge.textContent = w.outcome || 'unknown';
            if (w.outcome === 'unknown') badge.className = 'badge-unknown';
            title.appendChild(badge);
            const meta = document.createElement('div');
            meta.className = 'meta';
            meta.textContent = w.changeId ? ('Change: ' + w.changeId) : (w.errorCode ? ('Code: ' + w.errorCode) : '');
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
          const { res, out } = await postConfirmed(data.url, data.body, data.content);
          if (res.ok) {
            statusEl.className = 'ok';
            statusEl.textContent = 'Showing current access and recent write activity.';
            renderRows(out);
            return;
          }
          viewBtn.disabled = false;
          statusEl.textContent = out.error_description || out.error || ('Could not load access details (' + res.status + ')');
        } catch (err) {
          viewBtn.disabled = false;
          statusEl.textContent = (err && err.message) ? err.message : 'Approval was cancelled or failed.';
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
  maxPendingViews = DEFAULT_MAX_OWNER_VIEW_PENDING,
  maxPendingViewsPerCaller = DEFAULT_MAX_OWNER_VIEW_PER_CALLER,
  maxPendingActions = DEFAULT_MAX_OWNER_ACTIONS_PENDING,
}) {
  assertOwnerView(ownerView);
  assertOwnerAuth(ownerAuth);

  const viewUrl = `${issuer}/oauth/owner/view`;
  const revokeBrowserUrl = `${issuer}/oauth/owner/revoke-browser`;
  const revokeGrantUrl = `${issuer}/oauth/owner/revoke-grant`;
  const secureCookie = issuer.startsWith('https://');

  const pendingViews = new Map();
  const pendingActions = new Map();

  function pruneMap(map, now) {
    for (const [k, v] of map) {
      if (!v || isExpired(v.expiresAt, now)) map.delete(k);
    }
  }

  function openOwnerPage({ peerKey = 'default' } = {}) {
    const now = Date.now();
    pruneMap(pendingViews, now);
    const caller = typeof peerKey === 'string' && peerKey ? peerKey : 'default';

    // Cap per-caller share by evicting only this caller's oldest waiting view challenge.
    const sameCaller = [];
    for (const [id, e] of pendingViews) {
      if (e.peerKey === caller) sameCaller.push(id);
    }
    while (sameCaller.length >= maxPendingViewsPerCaller) {
      const oldest = sameCaller.shift();
      if (oldest !== undefined) pendingViews.delete(oldest);
    }
    if (pendingViews.size >= maxPendingViews) {
      return {
        ok: false,
        status: 503,
        title: 'Too many requests waiting',
        message: 'Too many management page requests are waiting on this server; try again in a few minutes.',
      };
    }

    const requestId = `ownv_${randomHex(16)}`;
    const challenge = randomHex(32);
    const csrf = randomHex(24);
    const expiresAt = now + challengeTtlMs;
    const entry = {
      type: 'view',
      requestId,
      peerKey: caller,
      challenge,
      csrf,
      content: describeOwnerView({ issuer, instanceOrigin, challenge }),
      createdAt: now,
      expiresAt,
    };
    pendingViews.set(requestId, entry);
    const maxAgeSec = Math.max(1, Math.ceil((expiresAt - now) / 1000));
    return {
      ok: true,
      entry,
      setCsrfCookie: formatOwnerCsrfCookie(requestId, csrf, { maxAgeSec, secure: secureCookie, path: '/oauth/owner' }),
    };
  }

  function mintAction(type, targetId, content, { csrfId, csrf, url, now, expiresAt }) {
    if (pendingActions.size >= maxPendingActions) {
      pruneMap(pendingActions, now);
      if (pendingActions.size >= maxPendingActions) {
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
      return refuseJson('This request must be submitted from this server\'s own management page.', 403, 'access_denied');
    }
    const now = Date.now();
    pruneMap(pendingViews, now);
    const requestId = body && typeof body.request_id === 'string' ? body.request_id : '';
    const entry = requestId ? pendingViews.get(requestId) : null;
    if (!entry || entry.type !== 'view' || isExpired(entry.expiresAt, now)) {
      if (requestId) pendingViews.delete(requestId);
      return refuseJson('This request is unknown, expired, or has already been used.');
    }
    const cookie = parseCookieHeader(request.headers.get('cookie')).get(ownerCsrfCookieName(requestId, secureCookie));
    if (typeof body.csrf !== 'string' || !timingSafeEqualStr(body.csrf, entry.csrf)
      || typeof cookie !== 'string' || !timingSafeEqualStr(cookie, entry.csrf)) {
      return refuseJson('This request must be submitted from this server\'s own management page.', 403, 'access_denied');
    }
    const verified = ownerAuth.verifyOwnerAction({
      authorizationHeader: request.headers.get('authorization'),
      expectedUrl: viewUrl,
      rawBody,
      body,
      expectedContent: entry.content,
      expectedChallenge: entry.challenge,
    });
    pendingViews.delete(requestId);
    if (!verified.ok) return verified;

    const [rawBrowsers, rawGrants, rawWrites] = await Promise.all([
      ownerView.listPairedBrowsers(),
      ownerView.listGrants(),
      ownerView.listWrites({ limit: 100 }),
    ]);

    const actionSessionId = `act_${randomHex(12)}`;
    const actionCsrf = randomHex(24);
    const actionExpiresAt = now + challengeTtlMs;
    const actionMaxAgeSec = Math.max(1, Math.ceil((actionExpiresAt - now) / 1000));

    const browsers = rawBrowsers.map((b) => {
      const row = {
        id: b.id,
        state: b.state,
        label: b.label || null,
        user_agent: b.user_agent || null,
        created_at: b.created_at,
        last_used_at: b.last_used_at,
        expires_at: b.expires_at,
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
      const row = {
        id: g.id,
        state: g.state,
        client_id: g.client_id,
        client_name: g.client_name || null,
        client_name_display: displayName,
        pairing_id: g.pairing_id || null,
        writes: g.writes || 'off',
        created_at: g.created_at,
        last_used_at: g.last_used_at,
        expires_at: g.expires_at,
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

    const writes = {
      entries: (rawWrites.entries || []).map((w) => ({
        at: w.at || null,
        clientId: w.clientId || null,
        clientName: w.clientName || null,
        clientNameDisplay: sanitizeClientNameForDisplay(w.clientName || w.clientId || 'Assistant'),
        operation: w.operation || null,
        tool: w.tool || null,
        outcome: w.outcome || 'unknown',
        changeId: w.changeId || null,
        changeAt: w.changeAt || null,
        ok: Boolean(w.ok),
        errorCode: w.errorCode || null,
      })),
      malformed: (rawWrites.malformed || []).map((m) => ({ line: m.line })),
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
      return refuseJson('This request must be submitted from this server\'s own management page.', 403, 'access_denied');
    }
    const now = Date.now();
    pruneMap(pendingActions, now);
    const requestId = body && typeof body.request_id === 'string' ? body.request_id : '';
    const entry = requestId ? pendingActions.get(requestId) : null;
    if (!entry || entry.type !== expectedType || isExpired(entry.expiresAt, now)) {
      if (requestId && entry && isExpired(entry.expiresAt, now)) pendingActions.delete(requestId);
      return refuseJson('This removal request is unknown, expired, or has already been used.');
    }
    const cookie = parseCookieHeader(request.headers.get('cookie')).get(ownerCsrfCookieName(entry.csrfId, secureCookie));
    if (typeof body.csrf !== 'string' || !timingSafeEqualStr(body.csrf, entry.csrf)
      || typeof cookie !== 'string' || !timingSafeEqualStr(cookie, entry.csrf)) {
      return refuseJson('This request must be submitted from this server\'s own management page.', 403, 'access_denied');
    }

    const verified = ownerAuth.verifyOwnerAction({
      authorizationHeader: request.headers.get('authorization'),
      expectedUrl,
      rawBody,
      body,
      expectedContent: entry.content,
      expectedChallenge: entry.challenge,
      expectedTargetId: entry.targetId,
    });
    // Consume the single-use action whether verification passes or fails.
    pendingActions.delete(requestId);
    if (!verified.ok) return verified;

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
    renderOwnerPage: (entry, nonce) => renderOwnerPage({ entry, issuer, instanceOrigin, nonce }),
    completeOwnerView,
    completeRemoveBrowser: (request, rawBody, body) => completeOwnerAction('revoke-browser', revokeBrowserUrl, request, rawBody, body),
    completeEndApproval: (request, rawBody, body) => completeOwnerAction('revoke-grant', revokeGrantUrl, request, rawBody, body),
  };
}
