/**
 * Shared owner-management view interface for paired browsers, OAuth grants, and the HTTP write audit log
 * (ADR mcp-server/0007).
 *
 * Keeps CLI commands (`tapestry-mcp grants`, `tapestry-mcp writes`, `tapestry-mcp pair list|revoke`) and the
 * HTTP owner management page on a single replaceable contract:
 *   - `listPairedBrowsers()`      -> formatted paired browser rows
 *   - `revokePairedBrowser(id)`   -> `{ ok: true }` or `{ ok: false, reason }`
 *   - `listGrants()`              -> formatted grant rows
 *   - `revokeGrant(id)`           -> `{ ok: true }` or `{ ok: false, reason }`
 *   - `listWrites(opts)`          -> `{ auditPath, entries, malformed }`
 *
 * `createFileOwnerView` reads snapshots / writes sibling revocation files without touching the main store owned
 * by a running server (synchronous methods, usable by both sync CLI commands and `await` callers).
 * `createLiveOwnerView` operates directly against an in-process `OAuthStore` and `WriteAuditLog`.
 */

import path from 'node:path';
import {
  readStoreSnapshot,
  requestGrantRevocation,
  requestBrowserRevocation,
} from './store.js';
import { readWriteAuditLog, writeAuditFileFor } from './write-audit.js';

export const OWNER_VIEW_METHODS = Object.freeze([
  'listPairedBrowsers',
  'revokePairedBrowser',
  'listGrants',
  'revokeGrant',
  'listWrites',
]);

export function assertOwnerView(view) {
  const missing = OWNER_VIEW_METHODS.filter((m) => !view || typeof view[m] !== 'function');
  if (missing.length) throw new Error(`Owner view is missing: ${missing.join(', ')}`);
  return view;
}

function iso(ms) {
  return typeof ms === 'number' && Number.isFinite(ms) ? new Date(ms).toISOString() : '-';
}

function isExpired(ts, now) {
  return typeof ts !== 'number' || !Number.isFinite(ts) || now >= ts;
}

function browserStateOf(b, pendingRevocations, now) {
  if (b.revoked) return 'revoked';
  if (pendingRevocations && pendingRevocations.has(b.id)) return 'revoking';
  if (isExpired(b.expiresAt, now)) return 'expired';
  return 'active';
}

function grantStateOf(g, pendingGrants, pendingBrowsers, now) {
  if (g.revoked) return 'revoked';
  if ((pendingGrants && pendingGrants.has(g.id)) || (g.pairingId && pendingBrowsers && pendingBrowsers.has(g.pairingId))) {
    return 'revoking';
  }
  if (isExpired(g.expiresAt, now) || (g.maxExpiresAt !== undefined && g.maxExpiresAt !== null && isExpired(g.maxExpiresAt, now))) {
    return 'expired';
  }
  return 'active';
}

export function formatPairedBrowserRows(browsers, pendingRevocations = null, now = Date.now()) {
  return [...browsers]
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((b) => ({
      id: b.id,
      state: browserStateOf(b, pendingRevocations, now),
      label: b.label || null,
      pubkey: b.pubkey || null,
      user_agent: b.userAgent || null,
      created_at: iso(b.createdAt),
      last_used_at: iso(b.lastUsedAt),
      expires_at: iso(b.expiresAt),
    }));
}

export function formatGrantRows(grants, { clients = {}, pendingGrants = null, pendingBrowsers = null, now = Date.now() } = {}) {
  return [...grants]
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((g) => ({
      id: g.id,
      state: grantStateOf(g, pendingGrants, pendingBrowsers, now),
      client_id: g.clientId,
      client_name: g.clientName || (clients[g.clientId] && clients[g.clientId].client_name) || null,
      pubkey: g.pubkey,
      pairing_id: g.pairingId || null,
      scope: g.scope,
      writes: g.writes || 'off',
      created_at: iso(g.createdAt),
      last_used_at: iso(g.lastUsedAt),
      expires_at: iso(g.expiresAt),
      max_expires_at: iso(g.maxExpiresAt),
    }));
}

/** File-backed owner view for CLI commands (never modifies a running server's store file directly). */
export function createFileOwnerView({ storePath = null, auditPath = null } = {}) {
  const resolvedStore = storePath ? path.resolve(storePath) : null;
  const resolvedAudit = auditPath
    ? path.resolve(auditPath)
    : (resolvedStore ? writeAuditFileFor(resolvedStore) : null);

  return {
    listPairedBrowsers() {
      if (!resolvedStore) throw new Error('storePath is required to list paired browsers.');
      const snap = readStoreSnapshot(resolvedStore);
      return formatPairedBrowserRows(snap.pairedBrowsers, new Set(snap.browserRevocationRequested), Date.now());
    },
    revokePairedBrowser(browserId) {
      if (!resolvedStore) throw new Error('storePath is required to revoke a paired browser.');
      return requestBrowserRevocation(resolvedStore, browserId);
    },
    listGrants() {
      if (!resolvedStore) throw new Error('storePath is required to list grants.');
      const snap = readStoreSnapshot(resolvedStore);
      return formatGrantRows(snap.grants, {
        clients: snap.clients || {},
        pendingGrants: new Set(snap.revocationRequested),
        pendingBrowsers: new Set(snap.browserRevocationRequested),
        now: Date.now(),
      });
    },
    revokeGrant(grantId) {
      if (!resolvedStore) throw new Error('storePath is required to revoke a grant.');
      return requestGrantRevocation(resolvedStore, grantId);
    },
    listWrites(opts = {}) {
      if (!resolvedAudit) throw new Error('auditPath or storePath is required to list writes.');
      const { entries, malformed } = readWriteAuditLog(resolvedAudit, opts);
      return { auditPath: resolvedAudit, entries, malformed };
    },
  };
}

/** Live in-process owner view backed directly by a running server's `OAuthStore` and `WriteAuditLog`. */
export function createLiveOwnerView({ store, writeAudit }) {
  return {
    async listPairedBrowsers() {
      const browsers = await store.listPairedBrowsers();
      return formatPairedBrowserRows(browsers, null, Date.now());
    },
    async revokePairedBrowser(browserId) {
      const ok = await store.revokePairedBrowser(browserId);
      return ok ? { ok: true } : { ok: false, reason: 'unknown' };
    },
    async listGrants() {
      const grants = await store.listGrants();
      const clients = {};
      if (typeof store.getClient === 'function') {
        for (const g of grants) {
          if (!g.clientName && g.clientId && !clients[g.clientId]) {
            const c = await store.getClient(g.clientId);
            if (c) clients[g.clientId] = c;
          }
        }
      }
      return formatGrantRows(grants, { clients, now: Date.now() });
    },
    async revokeGrant(grantId) {
      const ok = await store.revokeGrant(grantId);
      return ok ? { ok: true } : { ok: false, reason: 'unknown' };
    },
    async listWrites(opts = {}) {
      if (typeof writeAudit.listDetailed === 'function') {
        const { entries, malformed } = await writeAudit.listDetailed(opts);
        return { auditPath: writeAudit.filePath || null, entries, malformed };
      }
      const entries = await writeAudit.list(opts);
      return { auditPath: writeAudit.filePath || null, entries, malformed: [] };
    },
  };
}
