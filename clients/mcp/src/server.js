/**
 * Transport-agnostic MCP server core (ADR mcp-server/0001 Decision 3, ADR mcp-server/0003 Decision 1,
 * ADR mcp-server/0007).
 * Connects the client adapter, pure mapping and skill-generated instructions to `@modelcontextprotocol/server`'s
 * low-level `Server` so raw JSON Schema inputs from the instance pass through unchanged.
 *
 * Imports nothing from stdio or HTTP transports. When an authenticated HTTP caller (`authInfo`) is present,
 * `tools/list`, `tools/call` and `initialize` instructions are scoped to that grant's approved write level
 * intersected with the server's configured write policy.
 */

import fs from 'node:fs';
import { Server } from '@modelcontextprotocol/server';
import {
  mapOperationsToTools,
  findDisallowedInputs,
  toOperationInputs,
  formatOperationResult,
  formatToolError,
} from './mapping.js';
import { buildInstructions, formatWritesNote, loadSkillMarkdown, readSkillSections } from './instructions.js';
import { httpAllowedWritesForPhase, httpDisallowedInputsForPhase } from './phases.js';
import { extractWriteChange } from './oauth/write-audit.js';
import { assertFirmwareGuard } from './firmware-guard.js';

const PKG = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
/** Maximum rate-limited refusal lines appended to the write audit log per approval per 60-second window (ADR 0007). */
export const MAX_RATE_LIMITED_AUDIT_PER_WINDOW = 1;
const RATE_LIMITED_AUDIT_WINDOW_MS = 60_000;
const MAX_RATE_LIMITED_AUDIT_GRANTS = 500;

function phaseRank(p) {
  if (p === 'phase-2') return 2;
  if (p === 'phase-1') return 1;
  return 0;
}

function policyForCaller(basePolicy, authInfo, { requireAuth = false } = {}) {
  if (!authInfo) {
    if (requireAuth) {
      return {
        writes: 'off',
        allowedWrites: new Set(),
        disallowedInputs: {},
        defaults: basePolicy.defaults,
        denyAll: true,
      };
    }
    return basePolicy;
  }
  const scopes = Array.isArray(authInfo.scopes) ? authInfo.scopes : [];
  const scopeRank = scopes.includes('mcp:write:phase-2') ? 2 : (scopes.includes('mcp:write:phase-1') ? 1 : 0);
  const grantRank = phaseRank(authInfo.extra && authInfo.extra.writes);
  const serverRank = phaseRank(basePolicy.writes);
  const effectiveRank = Math.min(serverRank, grantRank, scopeRank);
  if (effectiveRank <= 0) {
    return {
      writes: 'off',
      allowedWrites: new Set(),
      disallowedInputs: {},
      defaults: basePolicy.defaults,
    };
  }
  const effectivePhase = effectiveRank >= 2 ? 'phase-2' : 'phase-1';
  const phaseAllowed = httpAllowedWritesForPhase(effectivePhase);
  const allowedWrites = new Set([...phaseAllowed].filter((op) => basePolicy.allowedWrites.has(op)));
  return {
    writes: effectivePhase,
    allowedWrites,
    disallowedInputs: httpDisallowedInputsForPhase(effectivePhase),
    defaults: basePolicy.defaults,
  };
}

/**
 * Create a factory `() => Promise<Server>` usable by both `serveStdio` (stdio) and `createMcpHandler` (HTTP).
 */
export function createTapestryMcpFactory({
  client,
  config,
  skillMarkdown = loadSkillMarkdown(),
  getAuth = null,
  requireAuth = false,
  writeAudit = null,
  writeLimiter = null,
  firmwareGuard = null,
  onWarning = (msg) => process.stderr.write(`${msg}\n`),
  onError = (err) => process.stderr.write(`tapestry-mcp: ${(err && err.message) || err}\n`),
}) {
  if (firmwareGuard) assertFirmwareGuard(firmwareGuard);
  readSkillSections(skillMarkdown); // a skill without the sections the instructions need stops the server at start
  const basePolicy = config.policy;
  const warnedMissing = new Set();
  const rateLimitAuditWindows = new Map(); // grantKey -> timestamps within current 60s window
  let sharedRaw = null; // { operations, fresh }

  const shouldAuditRateLimit = (grantKey, now) => {
    const cutoff = now - RATE_LIMITED_AUDIT_WINDOW_MS;
    const prev = (rateLimitAuditWindows.get(grantKey) || []).filter((t) => t > cutoff);
    if (prev.length >= MAX_RATE_LIMITED_AUDIT_PER_WINDOW) {
      rateLimitAuditWindows.set(grantKey, prev);
      return false;
    }
    prev.push(now);
    if (!rateLimitAuditWindows.has(grantKey) && rateLimitAuditWindows.size >= MAX_RATE_LIMITED_AUDIT_GRANTS) {
      const oldestKey = rateLimitAuditWindows.keys().next().value;
      if (oldestKey !== undefined) rateLimitAuditWindows.delete(oldestKey);
    }
    rateLimitAuditWindows.set(grantKey, prev);
    return true;
  };

  const refresh = async () => {
    const data = await client.fetchOperations();
    const operations = Array.isArray(data && data.operations) ? data.operations : [];
    const serverMapped = mapOperationsToTools(operations, basePolicy);
    for (const full of serverMapped.missingWrites || []) {
      if (!warnedMissing.has(full)) {
        warnedMissing.add(full);
        onWarning(`tapestry-mcp: write '${full}' enabled by TAPESTRY_MCP_WRITES=${basePolicy.writes} is not listed by ${client.origin}; leaving it out.`);
      }
    }
    sharedRaw = { operations, fresh: true };
    return sharedRaw;
  };

  const resolveAuth = (extra) => (extra && extra.authInfo) || (typeof getAuth === 'function' ? getAuth() : null);

  return async function buildServer() {
    if (!sharedRaw) {
      try {
        await refresh();
      } catch (err) {
        onWarning(`tapestry-mcp: initial operations list fetch failed (${err && err.message ? err.message : err}); will retry on tools/list.`);
        sharedRaw = null;
      }
    }

    const initialAuth = resolveAuth(null);
    const initialPolicy = policyForCaller(basePolicy, initialAuth, { requireAuth });
    const initialMapped = sharedRaw && !initialPolicy.denyAll ? mapOperationsToTools(sharedRaw.operations, initialPolicy) : null;
    const offeredNames = initialPolicy.denyAll ? new Set() : (initialMapped ? new Set(initialMapped.byName.keys()) : null);
    const offeredWrites = initialMapped
      ? [...initialMapped.byName.entries()].filter(([, op]) => op.kind === 'write').map(([name]) => name).sort()
      : null;
    const writesNote = initialMapped
      ? formatWritesNote(initialPolicy.writes, offeredWrites, { perGrant: Boolean(initialAuth) })
      : (initialPolicy.denyAll || (initialAuth && initialPolicy.writes === 'off')
        ? formatWritesNote('off', [], { perGrant: true })
        : config.writesNote);
    const instructions = buildInstructions({
      skillMarkdown,
      offeredToolNames: offeredNames,
      writesNote,
    });

    const server = new Server(
      { name: PKG.name, version: PKG.version },
      {
        capabilities: { tools: {} },
        instructions,
      },
    );

    server.setRequestHandler('tools/list', async (_request, extra) => {
      const callerPolicy = policyForCaller(basePolicy, resolveAuth(extra), { requireAuth });
      if (callerPolicy.denyAll) return { tools: [] };
      if (sharedRaw && sharedRaw.fresh) {
        sharedRaw.fresh = false;
        return { tools: mapOperationsToTools(sharedRaw.operations, callerPolicy).tools };
      }
      const next = await refresh();
      next.fresh = false;
      return { tools: mapOperationsToTools(next.operations, callerPolicy).tools };
    });

    server.setRequestHandler('tools/call', async (request, extra) => {
      const name = request && request.params ? request.params.name : '';
      const args = request && request.params ? request.params.arguments : {};
      const auth = resolveAuth(extra);
      const callerPolicy = policyForCaller(basePolicy, auth, { requireAuth });
      if (callerPolicy.denyAll) {
        return formatToolError('tool-not-offered', `Tool '${name}' is not offered by this server.`);
      }

      if (!sharedRaw) {
        try {
          await refresh();
        } catch (err) {
          return formatToolError('instance-unavailable', err && err.message ? err.message : String(err));
        }
      }
      const mapped = mapOperationsToTools(sharedRaw.operations, callerPolicy);
      const op = mapped.byName.get(name);
      if (!op) {
        return formatToolError('tool-not-offered', `Tool '${name}' is not offered by this server.`);
      }

      const isRemoteWrite = op.kind === 'write' && Boolean(auth);
      const baseAuditFields = isRemoteWrite ? {
        grantId: (auth.extra && auth.extra.grantId) || null,
        clientId: auth.clientId || null,
        clientName: (auth.extra && auth.extra.clientName) || null,
        pubkey: (auth.extra && auth.extra.pubkey) || null,
        operation: `${op.group} ${op.name}`,
        tool: name,
      } : null;

      const recordLocalRefusal = (code, status) => {
        if (!isRemoteWrite || !writeAudit) return;
        const refusedEntry = {
          at: new Date().toISOString(),
          ...baseAuditFields,
          outcome: 'refused',
          changeId: null,
          changeAt: null,
          status,
          ok: false,
          errorCode: code,
        };
        try {
          writeAudit.preflight();
          writeAudit.record(refusedEntry);
        } catch (err) {
          onError(new Error(
            `write audit record could not be saved for ${code} refusal (${err && err.message ? err.message : err}); fallback record: ${JSON.stringify(refusedEntry)}`,
          ));
        }
      };

      const disallowed = findDisallowedInputs(args, op, callerPolicy);
      if (disallowed.length > 0) {
        recordLocalRefusal('input-not-allowed', 400);
        return formatToolError(
          'input-not-allowed',
          `Input '${disallowed[0]}' on '${name}' is not allowed in this write phase.`,
        );
      }

      if (isRemoteWrite && writeLimiter) {
        const grantKey = `grant:${(auth.extra && auth.extra.grantId) || auth.clientId || 'unknown'}`;
        const lim = writeLimiter.take('write', grantKey, { lane: 'owner' });
        if (!lim.ok) {
          if (shouldAuditRateLimit(grantKey, Date.now())) {
            recordLocalRefusal('rate-limited', 429);
          }
          return formatToolError(
            'rate-limited',
            `Write rate limit exceeded for this approval; try again in ${lim.retryAfterSec}s.`,
          );
        }
      }

      const opInputs = toOperationInputs(args, op, callerPolicy.defaults);

      if (isRemoteWrite && firmwareGuard) {
        const guard = await firmwareGuard.checkWrite({ op, inputs: opInputs, operations: sharedRaw.operations });
        if (!guard || guard.allow !== true) {
          const code = (guard && guard.code) || 'firmware-locked';
          const message = (guard && guard.message) || 'Firmware is locked over HTTP. Nothing changed.';
          recordLocalRefusal(code, code === 'firmware-locked' ? 403 : 503);
          return formatToolError(code, message);
        }
      }

      let writeId = null;
      if (isRemoteWrite && writeAudit) {
        try {
          writeAudit.preflight();
          if (typeof writeAudit.begin === 'function') {
            writeId = writeAudit.begin({ at: new Date().toISOString(), ...baseAuditFields });
          }
        } catch (err) {
          return formatToolError(
            'audit-unavailable',
            `Write audit log is not writable (${err && err.message ? err.message : err}); write refused before calling the instance.`,
          );
        }
      }

      let response;
      try {
        response = await client.callOperation(op, opInputs);
      } catch (err) {
        const errMsg = err && err.message ? err.message : String(err);
        if (op.kind === 'write') {
          if (isRemoteWrite && writeAudit) {
            const unknownEntry = {
              ...(writeId ? { writeId } : {}),
              at: new Date().toISOString(),
              ...baseAuditFields,
              outcome: 'unknown',
              changeId: null,
              changeAt: null,
              status: null,
              ok: false,
              errorCode: 'outcome-unknown',
            };
            try {
              writeAudit.record(unknownEntry);
            } catch (recErr) {
              onError(new Error(
                `write audit record could not be saved after unknown write outcome (${recErr && recErr.message ? recErr.message : recErr}); fallback record: ${JSON.stringify(unknownEntry)}`,
              ));
            }
          }
          return formatToolError(
            'outcome-unknown',
            `Write '${op.group} ${op.name}' was sent, but no answer arrived (${errMsg}). The outcome is unknown: the brain may already have saved this change. Check graph history before trying again.`,
          );
        }
        return formatToolError('call-failed', errMsg);
      }

      const formatted = formatOperationResult(op, response);
      if (isRemoteWrite && writeAudit) {
        const { outcome, changeId, changeAt } = extractWriteChange(response);
        const errorCode = formatted.isError && response && response.json && typeof response.json.code === 'string'
          ? response.json.code
          : null;
        const entry = {
          ...(writeId ? { writeId } : {}),
          at: new Date().toISOString(),
          ...baseAuditFields,
          outcome,
          changeId,
          changeAt,
          status: response.status,
          ok: !formatted.isError,
          ...(errorCode ? { errorCode } : {}),
        };
        try {
          writeAudit.record(entry);
        } catch (err) {
          onError(new Error(
            `write audit record could not be saved after committed write (${err && err.message ? err.message : err}); fallback record: ${JSON.stringify(entry)}`,
          ));
        }
      }
      return formatted;
    });

    return server;
  };
}
