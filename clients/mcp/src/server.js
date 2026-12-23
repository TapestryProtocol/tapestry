/**
 * Transport-agnostic MCP server core (ADR mcp-server/0001 Decision 3, ADR mcp-server/0003 Decision 1).
 * Connects the client adapter, pure mapping and skill-generated instructions to `@modelcontextprotocol/server`'s
 * low-level `Server` so raw JSON Schema inputs from the instance pass through unchanged.
 *
 * Imports nothing from stdio or HTTP transports.
 */

import fs from 'node:fs';
import { Server } from '@modelcontextprotocol/server';
import {
  mapOperationsToTools,
  toOperationInputs,
  formatOperationResult,
  formatToolError,
} from './mapping.js';
import { buildInstructions, formatWritesNote, loadSkillMarkdown, readSkillSections } from './instructions.js';

const PKG = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

/**
 * Create a factory `() => Promise<Server>` usable by both `serveStdio` (stdio) and `createMcpHandler` (HTTP).
 *
 * List-refresh behavior (ADR 0001 Option 4C; ADR 0003 Decision 1):
 * - Caches the latest mapped operations snapshot on the factory so per-request HTTP `tools/call` invokes
 *   operations directly (and refuses unoffered tool calls locally with zero upstream requests).
 * - On initial build, fetches the operations list once so `initialize` / `server/discover` carries
 *   instructions tailored to the instance's actual offered tools.
 * - The first `tools/list` returns that freshly loaded map; subsequent `tools/list` calls re-fetch the
 *   list and update the tool map if the instance's list changed.
 * - Any write named in the active phase that the instance does not list is omitted and warned once on stderr.
 * - Calling any tool name not in the offered map returns an MCP tool error (`tool-not-offered`) and never
 *   sends a request to the instance.
 */
export function createTapestryMcpFactory({ client, config, skillMarkdown = loadSkillMarkdown(), onWarning = (msg) => process.stderr.write(`${msg}\n`) }) {
  readSkillSections(skillMarkdown); // a skill without the sections the instructions need stops the server at start
  const policy = config.policy;
  const warnedMissing = new Set();
  let sharedState = null; // { tools, byName, fresh }

  const refresh = async () => {
    const data = await client.fetchOperations();
    const mapped = mapOperationsToTools(data.operations, policy);
    for (const full of mapped.missingWrites || []) {
      if (!warnedMissing.has(full)) {
        warnedMissing.add(full);
        onWarning(`tapestry-mcp: write '${full}' enabled by TAPESTRY_MCP_WRITES=${policy.writes} is not listed by ${client.origin}; leaving it out.`);
      }
    }
    sharedState = { tools: mapped.tools, byName: mapped.byName, fresh: true };
    return sharedState;
  };

  return async function buildServer() {
    if (!sharedState) {
      try {
        await refresh();
      } catch (err) {
        onWarning(`tapestry-mcp: initial operations list fetch failed (${err && err.message ? err.message : err}); will retry on tools/list.`);
        sharedState = null;
      }
    }

    const offeredNames = sharedState ? new Set(sharedState.byName.keys()) : null;
    const offeredWrites = sharedState
      ? [...sharedState.byName.entries()].filter(([, op]) => op.kind === 'write').map(([name]) => name).sort()
      : null;
    const writesNote = sharedState ? formatWritesNote(policy.writes, offeredWrites) : config.writesNote;
    const instructions = buildInstructions({
      skillMarkdown,
      offeredToolNames: offeredNames,
      offersWrites: !!(offeredWrites && offeredWrites.length),
      writesNote,
    });

    const server = new Server(
      { name: PKG.name, version: PKG.version },
      {
        capabilities: { tools: {} },
        instructions,
      },
    );

    server.setRequestHandler('tools/list', async () => {
      if (sharedState && sharedState.fresh) {
        sharedState.fresh = false;
        return { tools: sharedState.tools };
      }
      const next = await refresh();
      next.fresh = false;
      return { tools: next.tools };
    });

    server.setRequestHandler('tools/call', async (request) => {
      const name = request && request.params ? request.params.name : '';
      const args = request && request.params ? request.params.arguments : {};
      if (!sharedState) {
        try {
          await refresh();
        } catch (err) {
          return formatToolError('instance-unavailable', err && err.message ? err.message : String(err));
        }
      }
      const op = sharedState.byName.get(name);
      if (!op) {
        return formatToolError('tool-not-offered', `Tool '${name}' is not offered by this server.`);
      }
      try {
        const response = await client.callOperation(op, toOperationInputs(args, op, policy.defaults));
        return formatOperationResult(op, response, client.origin);
      } catch (err) {
        return formatToolError('call-failed', err && err.message ? err.message : String(err));
      }
    });

    return server;
  };
}
