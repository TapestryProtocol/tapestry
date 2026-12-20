/**
 * Configuration loader for the Tapestry MCP server (ADR mcp-server/0001, ADR mcp-server/0002).
 * Shares the external CLI's environment and home settings (`TAPESTRY_INSTANCE`, `TAPESTRY_HOME`,
 * `TAPESTRY_PROFILE`, `TAPESTRY_KEY_FILE`, `TAPESTRY_SECRET_KEY`, `TAPESTRY_SIGNER`, `TAPESTRY_PUBKEY`,
 * `TAPESTRY_TIMEOUT`, and `config.json`), plus `TAPESTRY_MCP_WRITES` (`off` | `phase-1` | `phase-2`).
 */

import { resolveWritePhase } from './phases.js';
import { toolNameFor } from './mapping.js';

export function formatWritesNote(phase, offeredWriteTools) {
  if (phase === 'off') return 'Writes are disabled (TAPESTRY_MCP_WRITES=off; reads only).';
  if (offeredWriteTools && offeredWriteTools.length > 0) {
    return `Writes enabled (${phase}): ${offeredWriteTools.map((t) => `\`${t}\``).join(', ')}. All other writes, deletes, lifecycle and owner-only operations remain disabled.`;
  }
  return `Writes configured (${phase}), but none of this phase's writes are listed by this instance (reads only).`;
}

export function loadConfig(env = process.env) {
  const { phase, allowedWrites } = resolveWritePhase(env.TAPESTRY_MCP_WRITES);
  const configuredTools = [...allowedWrites].map((full) => {
    const [group, name] = full.split(' ');
    return toolNameFor(group, name);
  }).sort();

  return Object.freeze({
    env,
    policy: Object.freeze({
      writes: phase,
      allowedWrites,
    }),
    writesNote: formatWritesNote(phase, configuredTools),
  });
}
