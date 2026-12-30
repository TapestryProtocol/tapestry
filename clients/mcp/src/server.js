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
  toolNameFor,
  findDisallowedInputs,
  findInvalidInputTypes,
  toOperationInputs,
  isDeclaredRefusal,
  formatOperationResult,
  formatToolError,
} from './mapping.js';
import { brainAddressOf } from './brain-address.js';
import { buildInstructions, formatWritesNote, loadSkillMarkdown, readSkillSections } from './instructions.js';
import { httpAllowedWritesForPhase, httpDisallowedInputsForPhase } from './phases.js';
import { assertWriteAuditLog, extractWriteChange } from './oauth/write-audit.js';
import { assertFirmwareGuard } from './firmware-guard.js';

function isClearWriteSuccess(status, json) {
  return status >= 200 && status < 300
    && json !== null && typeof json === 'object' && !Array.isArray(json)
    && json.success === true;
}

const PKG = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
/** Maximum rate-limited refusal lines appended to the write audit log per approval per 60-second window (ADR 0007). */
export const MAX_RATE_LIMITED_AUDIT_PER_WINDOW = 1;
/** Maximum pre-rate-limit refused-input lines (`input-not-allowed`, `invalid-input-type`, `unknown-input`, `instance-unavailable`) per approval per 60-second window (ADR 0007). */
export const MAX_REFUSED_INPUT_AUDIT_PER_WINDOW = 10;
const RATE_LIMITED_AUDIT_WINDOW_MS = 60_000;
/** Maximum distinct approvals tracked in each local-refusal audit window before oldest eviction (ADR 0007). */
export const MAX_RATE_LIMITED_AUDIT_GRANTS = 500;

function createBoundedAuditGate(maxPerWindow, windowMs, maxGrants) {
  const windows = new Map();
  return (grantKey, now) => {
    const cutoff = now - windowMs;
    const prev = (windows.get(grantKey) || []).filter((t) => t > cutoff);
    if (prev.length >= maxPerWindow) {
      windows.set(grantKey, prev);
      return false;
    }
    prev.push(now);
    if (!windows.has(grantKey) && windows.size >= maxGrants) {
      const oldestKey = windows.keys().next().value;
      if (oldestKey !== undefined) windows.delete(oldestKey);
    }
    windows.set(grantKey, prev);
    return true;
  };
}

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
 * `brainAddress` is what the instructions call the brain's address; null leaves it out of them.
 */
export function createTapestryMcpFactory({
  client,
  config,
  skillMarkdown = loadSkillMarkdown(),
  brainAddress = brainAddressOf(client.origin),
  getAuth = null,
  requireAuth = false,
  writeAudit = null,
  writeLimiter = null,
  firmwareGuard = null,
  verifyWriteCallerRole = null,
  hasRawProtoArg = null,
  onWarning = (msg) => process.stderr.write(`${msg}\n`),
  onError = (err) => process.stderr.write(`tapestry-mcp: ${(err && err.message) || err}\n`),
}) {
  if (writeAudit) assertWriteAuditLog(writeAudit);
  if (firmwareGuard) assertFirmwareGuard(firmwareGuard);
  readSkillSections(skillMarkdown); // a skill without the sections the instructions need stops the server at start
  const basePolicy = config.policy;
  if (requireAuth && basePolicy.writes !== 'off') {
    if (typeof verifyWriteCallerRole !== 'function') {
      throw new Error('HTTP write mode requires a verifyWriteCallerRole callback.');
    }
    if (!firmwareGuard) {
      throw new Error('HTTP write mode requires a firmwareGuard.');
    }
    if (!writeAudit) {
      throw new Error('HTTP write mode requires a writeAudit log.');
    }
  }
  const warnedMissing = new Set();
  const shouldAuditRateLimit = createBoundedAuditGate(
    MAX_RATE_LIMITED_AUDIT_PER_WINDOW,
    RATE_LIMITED_AUDIT_WINDOW_MS,
    MAX_RATE_LIMITED_AUDIT_GRANTS,
  );
  const shouldAuditRefusedInput = createBoundedAuditGate(
    MAX_REFUSED_INPUT_AUDIT_PER_WINDOW,
    RATE_LIMITED_AUDIT_WINDOW_MS,
    MAX_RATE_LIMITED_AUDIT_GRANTS,
  );
  let sharedRaw = null; // { operations, fresh }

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
      brainAddress,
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
      let next;
      try {
        next = await refresh();
      } catch (err) {
        const errMsg = err && err.message ? err.message : String(err);
        onError(new Error(`tools/list failed: ${errMsg}`));
        const denied = Boolean(err && (err.callerNotAllowed === true || err.exit === 1));
        throw new Error(denied
          ? 'The server account is not allowed to list tools on the brain.'
          : 'The server could not reach the brain to list tools.');
      }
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
          const errMsg = err && err.message ? err.message : String(err);
          onError(new Error(`operations list unavailable for '${name}': ${errMsg}`));
          const matchedWriteOp = auth && callerPolicy.allowedWrites instanceof Set
            ? [...callerPolicy.allowedWrites].find((full) => {
                const idx = full.indexOf(' ');
                return idx > 0 && toolNameFor(full.slice(0, idx), full.slice(idx + 1)) === name;
              }) || null
            : null;
          if (matchedWriteOp && writeAudit) {
            const unavailGrantKey = `grant:${(auth.extra && auth.extra.grantId) || auth.clientId || 'unknown'}`;
            if (shouldAuditRefusedInput(unavailGrantKey, Date.now())) {
              const unavailEntry = {
                at: new Date().toISOString(),
                grantId: (auth.extra && auth.extra.grantId) || null,
                clientId: auth.clientId || null,
                clientName: (auth.extra && auth.extra.clientName) || null,
                pubkey: (auth.extra && auth.extra.pubkey) || null,
                operation: matchedWriteOp,
                tool: name,
                outcome: 'not-sent',
                changeId: null,
                changeAt: null,
                status: null,
                ok: false,
                errorCode: 'instance-unavailable',
              };
              try {
                writeAudit.preflight();
                writeAudit.record(unavailEntry);
              } catch (recErr) {
                onError(new Error(
                  `write audit record could not be saved for instance-unavailable (${recErr && recErr.message ? recErr.message : recErr}); fallback record: ${JSON.stringify(unavailEntry)}`,
                ));
              }
            }
          }
          return formatToolError(
            'instance-unavailable',
            matchedWriteOp
              ? 'The server could not reach the brain to load its operations list, so this write was not sent. Nothing changed.'
              : 'The server could not reach the brain to load its operations list.',
          );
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

      const recordLocalRefusal = (code, status, outcome = 'refused') => {
        if (!isRemoteWrite || !writeAudit) return;
        const refusedEntry = {
          at: new Date().toISOString(),
          ...baseAuditFields,
          outcome,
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
            `write audit record could not be saved for ${code} (${err && err.message ? err.message : err}); fallback record: ${JSON.stringify(refusedEntry)}`,
          ));
        }
      };

      const grantKey = isRemoteWrite
        ? `grant:${(auth.extra && auth.extra.grantId) || auth.clientId || 'unknown'}`
        : null;

      const disallowed = findDisallowedInputs(args, op, callerPolicy);
      if (disallowed.length > 0) {
        if (!grantKey || shouldAuditRefusedInput(grantKey, Date.now())) {
          recordLocalRefusal('input-not-allowed', 400);
        }
        return formatToolError(
          'input-not-allowed',
          `Input '${disallowed[0]}' on '${name}' is not allowed in this write phase.`,
        );
      }

      if (isRemoteWrite) {
        const invalidTypes = findInvalidInputTypes(args, op);
        if (invalidTypes.length > 0) {
          const bad = invalidTypes[0];
          if (shouldAuditRefusedInput(grantKey, Date.now())) {
            recordLocalRefusal('invalid-input-type', 400);
          }
          return formatToolError(
            'invalid-input-type',
            `Input '${bad.name}' on '${name}' must be ${bad.expected}, not ${bad.actual}. Nothing changed.`,
          );
        }
      }

      let argsForMapping = args;
      if (typeof hasRawProtoArg === 'function' && hasRawProtoArg(extra && extra.mcpReq ? extra.mcpReq.id : undefined)) {
        argsForMapping = args && typeof args === 'object' && !Array.isArray(args)
          ? Object.assign(Object.create(null), args)
          : Object.create(null);
        Object.defineProperty(argsForMapping, '__proto__', { value: null, enumerable: true, configurable: true });
      }
      let opInputs;
      try {
        opInputs = toOperationInputs(argsForMapping, op, callerPolicy.defaults);
      } catch (err) {
        if (err && err.code === 'unknown-input') {
          if (isRemoteWrite && (!grantKey || shouldAuditRefusedInput(grantKey, Date.now()))) {
            recordLocalRefusal('unknown-input', 400);
          }
          return formatToolError(
            'unknown-input',
            isRemoteWrite
              ? `Input '${err.input}' on '${name}' is not recognized. Nothing changed.`
              : `Input '${err.input}' on '${name}' is not recognized.`,
          );
        }
        throw err;
      }

      if (isRemoteWrite && writeLimiter) {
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

      if (isRemoteWrite && firmwareGuard) {
        let guard;
        try {
          guard = await firmwareGuard.checkWrite({ op, inputs: opInputs, operations: sharedRaw.operations });
        } catch (err) {
          const errMsg = err && err.message ? err.message : String(err);
          onError(new Error(`write '${op.group} ${op.name}' firmware-check-unavailable: ${errMsg}`));
          recordLocalRefusal('firmware-check-unavailable', 503, 'refused');
          return formatToolError(
            'firmware-check-unavailable',
            'Cannot check firmware lock because the check failed unexpectedly. Nothing changed.',
          );
        }
        if (!guard || guard.allow !== true) {
          const code = (guard && guard.code) || 'firmware-locked';
          const outcome = (guard && guard.outcome) || 'refused';
          const message = (guard && guard.message) || 'Firmware is locked over HTTP. Nothing changed.';
          const guardStatus = guard && typeof guard.status === 'number'
            ? guard.status
            : (outcome === 'not-sent' ? null : (code === 'firmware-locked' ? 403 : (code === 'invalid-input-type' ? 400 : 503)));
          if (guard && guard.detail) {
            onError(new Error(`write '${op.group} ${op.name}' ${code}: ${guard.detail}`));
          }
          recordLocalRefusal(code, guardStatus, outcome);
          return formatToolError(code, message);
        }
      }

      if (isRemoteWrite && writeAudit) {
        try {
          writeAudit.preflight();
        } catch (err) {
          onError(new Error(`write audit log unavailable before '${op.group} ${op.name}': ${err && err.message ? err.message : err}`));
          return formatToolError(
            'audit-unavailable',
            'The server could not record this write in its activity log, so the write was refused and nothing changed.',
          );
        }
      }

      // Caller role is read right after the firmware guard and audit preflight, followed by the final install-state read.
      if (isRemoteWrite && typeof verifyWriteCallerRole === 'function') {
        const roleCheck = await verifyWriteCallerRole();
        if (!roleCheck || roleCheck.ok !== true) {
          const code = (roleCheck && roleCheck.code) || 'caller-role-unavailable';
          const outcome = (roleCheck && roleCheck.outcome) || 'refused';
          const status = roleCheck && typeof roleCheck.status === 'number' ? roleCheck.status : (outcome === 'not-sent' ? null : 503);
          const message = (roleCheck && roleCheck.message) || 'This write was refused because the server could not verify its account role. Nothing changed.';
          if (roleCheck && roleCheck.detail) {
            onError(new Error(`write '${op.group} ${op.name}' ${code}: ${roleCheck.detail}`));
          }
          recordLocalRefusal(code, status, outcome);
          return formatToolError(code, message);
        }
      }

      // Final install-state read as the last check right before writing the pending audit line and sending the write.
      if (isRemoteWrite && firmwareGuard) {
        let installCheck;
        try {
          installCheck = await firmwareGuard.checkNoFirmwareInstall();
        } catch (err) {
          const errMsg = err && err.message ? err.message : String(err);
          onError(new Error(`write '${op.group} ${op.name}' firmware-check-unavailable: ${errMsg}`));
          recordLocalRefusal('firmware-check-unavailable', 503, 'refused');
          return formatToolError(
            'firmware-check-unavailable',
            'Cannot check whether a firmware install is running. Nothing changed.',
          );
        }
        if (!installCheck || installCheck.allow !== true) {
          const code = (installCheck && installCheck.code) || 'firmware-check-unavailable';
          const outcome = (installCheck && installCheck.outcome) || 'refused';
          const message = (installCheck && installCheck.message) || 'Cannot check whether a firmware install is running. Nothing changed.';
          const installStatus = installCheck && typeof installCheck.status === 'number'
            ? installCheck.status
            : (outcome === 'not-sent' ? null : 503);
          if (installCheck && installCheck.detail) {
            onError(new Error(`write '${op.group} ${op.name}' ${code}: ${installCheck.detail}`));
          }
          recordLocalRefusal(code, installStatus, outcome);
          return formatToolError(code, message);
        }
      }

      let writeId = null;
      if (isRemoteWrite && writeAudit) {
        try {
          writeId = writeAudit.begin({ at: new Date().toISOString(), ...baseAuditFields });
        } catch (err) {
          onError(new Error(`write audit log unavailable before '${op.group} ${op.name}': ${err && err.message ? err.message : err}`));
          return formatToolError(
            'audit-unavailable',
            'The server could not record this write in its activity log, so the write was refused and nothing changed.',
          );
        }
      }

      let response;
      try {
        response = await client.callOperation(op, opInputs);
      } catch (err) {
        const errMsg = err && err.message ? err.message : String(err);
        if (op.kind === 'write') {
          const t = err && typeof err === 'object' && err.transport && typeof err.transport === 'object' ? err.transport : null;
          const recordWriteError = (entry) => {
            if (!isRemoteWrite || !writeAudit) return;
            try {
              writeAudit.record(entry);
            } catch (recErr) {
              onError(new Error(
                `write audit record could not be saved after ${entry.outcome} write (${recErr && recErr.message ? recErr.message : recErr}); fallback record: ${JSON.stringify(entry)}`,
              ));
            }
          };

          if (t && (t.phase === 'sign-in' || t.requestSent === false)) {
            onError(new Error(`write '${op.group} ${op.name}' not sent: ${errMsg}`));
            recordWriteError({
              ...(writeId ? { writeId } : {}),
              at: new Date().toISOString(),
              ...baseAuditFields,
              outcome: 'not-sent',
              changeId: null,
              changeAt: null,
              status: typeof t.httpStatus === 'number' ? t.httpStatus : null,
              ok: false,
              errorCode: 'not-sent',
            });
            return formatToolError(
              'not-sent',
              `Write '${op.group} ${op.name}' was not sent because the server could not reach or sign in to the brain. Nothing changed.`,
            );
          }

          if (t && t.refused === true) {
            const code = t.kind === 'redirect' ? 'http-redirect' : (t.httpStatus ? `http-${t.httpStatus}` : 'write-refused');
            onError(new Error(`write '${op.group} ${op.name}' refused (${code}): ${errMsg}`));
            recordWriteError({
              ...(writeId ? { writeId } : {}),
              at: new Date().toISOString(),
              ...baseAuditFields,
              outcome: 'refused',
              changeId: null,
              changeAt: null,
              status: typeof t.httpStatus === 'number' ? t.httpStatus : null,
              ok: false,
              errorCode: code,
            });
            const msg = t.kind === 'redirect'
              ? `Write '${op.group} ${op.name}' was refused because the brain answered with a redirect. Nothing changed.`
              : `Write '${op.group} ${op.name}' was refused (HTTP ${t.httpStatus || 'error'}). Nothing changed.`;
            return formatToolError(code, msg);
          }

          onError(new Error(`write '${op.group} ${op.name}' outcome unknown: ${errMsg}`));
          recordWriteError({
            ...(writeId ? { writeId } : {}),
            at: new Date().toISOString(),
            ...baseAuditFields,
            outcome: 'unknown',
            changeId: null,
            changeAt: null,
            status: t && typeof t.httpStatus === 'number' ? t.httpStatus : null,
            ok: false,
            errorCode: 'outcome-unknown',
          });
          return formatToolError(
            'outcome-unknown',
            `Write '${op.group} ${op.name}' may have reached the brain, but no clear answer arrived. The outcome is unknown: the brain may already have saved this change. Check graph history before trying again.`,
          );
        }
        onError(new Error(`read '${op.group} ${op.name}' failed: ${errMsg}`));
        return formatToolError(
          'call-failed',
          `Read '${op.group} ${op.name}' failed because the server could not reach the brain or read its answer.`,
        );
      }

      if (op.kind === 'write'
        && !isClearWriteSuccess(response.status, response.json)
        && !isDeclaredRefusal(op, response.status, response.json)) {
        const snippet = response && response.json !== undefined ? JSON.stringify(response.json).slice(0, 200) : '';
        onError(new Error(`write '${op.group} ${op.name}' received unclear HTTP ${response.status} from ${client.origin}: ${snippet}`));
        if (isRemoteWrite && writeAudit) {
          const unknownEntry = {
            ...(writeId ? { writeId } : {}),
            at: new Date().toISOString(),
            ...baseAuditFields,
            outcome: 'unknown',
            changeId: null,
            changeAt: null,
            status: response.status,
            ok: false,
            errorCode: 'outcome-unknown',
          };
          try {
            writeAudit.record(unknownEntry);
          } catch (recErr) {
            onError(new Error(
              `write audit record could not be saved after unclear response (${recErr && recErr.message ? recErr.message : recErr}); fallback record: ${JSON.stringify(unknownEntry)}`,
            ));
          }
        }
        // The brain's own outcome-unknown says what it knows, such as which item or which letters: its words go on as they are.
        const said = response.status === 500 && response.json && response.json.code === 'outcome-unknown'
          && typeof response.json.error === 'string' ? response.json.error.trim() : '';
        if (said) return formatToolError('outcome-unknown', `The outcome of write '${op.group} ${op.name}' is unknown. The brain answered: ${said}`);
        return formatToolError(
          'outcome-unknown',
          `Write '${op.group} ${op.name}' may have reached the brain, but no clear answer arrived (HTTP ${response.status}). The outcome is unknown: the brain may already have saved this change. Check graph history before trying again.`,
        );
      }

      const formatted = formatOperationResult(op, response, { onError });
      if (isRemoteWrite && writeAudit) {
        const { outcome: rawOutcome, changeId, changeAt } = extractWriteChange(response);
        const errorCode = formatted.isError
          ? (response && response.json && typeof response.json.code === 'string' && response.json.code
            ? response.json.code
            : `http-${response.status}`)
          : null;
        const outcome = rawOutcome || (formatted.isError ? 'refused' : null);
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
