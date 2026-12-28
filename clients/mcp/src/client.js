/**
 * Client adapter over `clients/cli` (ADR mcp-server/0001 Decisions 2 and 3).
 * Reuses the CLI's library directly for identity, configuration, sign-in, session reuse,
 * 401 retry, operations listing and operation calls — zero copied code.
 *
 * Imports nothing from the MCP SDK or any transport.
 */

import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const cliMain = require('../../cli/src/main.js');
const cliIdentity = require('../../cli/src/identity.js');
const cliInstance = require('../../cli/src/instance.js');
const cliOps = require('../../cli/src/operations.js');
const cliSignin = require('../../cli/src/signin.js');
const cliErrors = require('../../cli/src/errors.js');

export const { CliError, Usage, Setup, Refused, Failed } = cliErrors;

/**
 * Create a narrow Tapestry operations client backed by the external CLI's library.
 * Eagerly validates instance URL, key/profile/signer config and timeout through `clients/cli/src/main.js#context`.
 */
export function createTapestryClient({ env = process.env, io = { err: (s) => process.stderr.write(s) }, flags = {} } = {}) {
  const home = cliIdentity.homeDir(env);
  const baseCtx = cliMain.context(io, env, home, flags);

  const freshCtx = () => ({ ...baseCtx, signedInAgain: false });

  return {
    origin: baseCtx.origin,
    home,
    identity: {
      npub: baseCtx.identity.npub,
      pubkey: baseCtx.identity.pubkey,
      source: baseCtx.identity.source,
      profile: baseCtx.identity.profile,
    },
    /** Fetch `GET /api/tapestry/operations` via the CLI library; throws Refused if neither owner nor admin. */
    async fetchOperations({ timeout } = {}) {
      const ctx = freshCtx();
      if (typeof timeout === 'number' && Number.isFinite(timeout) && timeout > 0) {
        ctx.http = { ...ctx.http, timeout: Math.min(ctx.http.timeout, timeout) };
      }
      const data = await cliOps.fetchList(ctx);
      if (data.neither) {
        const err = new Refused(cliOps.notOwnerOrAdmin(ctx), data.neither);
        err.callerNotAllowed = true;
        err.httpStatus = 403;
        throw err;
      }
      return data;
    },
    /** Call one listed operation via the CLI library; returns `{ status, json }`. */
    async callOperation(op, inputs, { timeout } = {}) {
      const ctx = freshCtx();
      if (typeof timeout === 'number' && Number.isFinite(timeout) && timeout > 0) {
        ctx.http = { ...ctx.http, timeout: Math.min(ctx.http.timeout, timeout) };
      }
      return cliOps.callOperation(ctx, op, inputs);
    },
    /**
     * Read `GET /api/deploy-safety/status` via the CLI transport; returns `{ status, json }`. It is asked without a
     * sign-in first, which is all a public instance needs. A private one answers its sign-in refusal, and then the read
     * goes once more through the CLI's signed-in call. `timeout` holds for each request.
     */
    async fetchDeploySafety({ timeout } = {}) {
      const ctx = freshCtx();
      if (typeof timeout === 'number' && Number.isFinite(timeout) && timeout > 0) {
        ctx.http = { ...ctx.http, timeout: Math.min(ctx.http.timeout, timeout) };
      }
      const route = '/api/deploy-safety/status';
      const answer = await cliInstance.send(ctx.origin, 'GET', route, { ...ctx.http });
      return cliSignin.isSignInRefusal(answer) ? cliSignin.authed(ctx, 'GET', route) : answer;
    },
  };
}
