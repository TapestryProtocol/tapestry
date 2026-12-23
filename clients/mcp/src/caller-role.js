/**
 * Verify that the Tapestry instance identifies this server's own key as an `admin` held by protected-concept
 * checks (`src/operations/protected.js`), refusing `owner`, `local`, plain member, unknown, or unreadable roles.
 *
 * Shared by HTTP startup (`resolveStartupAccess` in `http.js`) and the per-write HTTP guard in `server.js`,
 * reading fresh from the instance with no cache on every write (Proposed ADRs mcp-server/0003 and mcp-server/0007).
 */

/** Upper bound (ms) for each per-write caller-role check so a slow instance fails promptly instead of waiting 300s. */
export const ROLE_CHECK_TIMEOUT_MS = 15_000;

/**
 * Read the server key's current role from the Tapestry instance and verify it is `admin` (not `owner` or any other
 * role). Returns `{ ok: true, role: 'admin', opsData }` on success, or a structured refusal/not-sent result whose
 * `message` is safe for assistants and whose `detail` is for server stderr / startup output.
 */
export async function verifyAdminWriteRole(client) {
  let opsData;
  try {
    opsData = await client.fetchOperations({ timeout: ROLE_CHECK_TIMEOUT_MS });
  } catch (err) {
    const detail = (err && err.message) || String(err);
    const t = err && typeof err === 'object' && err.transport && typeof err.transport === 'object' ? err.transport : null;
    if (t && (t.phase === 'sign-in' || t.requestSent === false)) {
      return {
        ok: false,
        role: 'unreachable',
        outcome: 'not-sent',
        code: 'not-sent',
        status: typeof t.httpStatus === 'number' ? t.httpStatus : null,
        message: 'Write was not sent because the server could not reach or sign in to the brain. Nothing changed.',
        detail,
      };
    }
    const isPlainMember = Boolean(
      err && (
        err.callerNotAllowed === true
        || (err.exit === 1 && err.httpStatus === 403)
        || (err.exit === 1 && err.body && err.body.code === 'not-allowed')
      ),
    );
    if (isPlainMember) {
      return {
        ok: false,
        role: 'member',
        outcome: 'refused',
        code: 'caller-role-not-allowed',
        status: 403,
        message: 'This write was refused because the server account is no longer an administrator on this brain. Nothing changed.',
        detail,
      };
    }
    return {
      ok: false,
      role: 'unknown',
      outcome: 'refused',
      code: 'caller-role-unavailable',
      status: 503,
      message: 'This write was refused because the server could not verify its account role with the brain. Nothing changed.',
      detail,
    };
  }
  const caller = opsData && opsData.caller ? opsData.caller : null;
  const role = caller && typeof caller.role === 'string' && caller.role ? caller.role : 'unknown';
  if (role !== 'admin') {
    return {
      ok: false,
      role,
      outcome: 'refused',
      code: 'caller-role-not-allowed',
      status: 403,
      message: 'This write was refused because the server account must be an administrator (not the owner or another role) to write over HTTP. Nothing changed.',
      detail: `instance identified the caller as '${role}'`,
    };
  }
  return { ok: true, role: 'admin', opsData };
}
