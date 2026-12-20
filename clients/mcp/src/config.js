/**
 * Configuration loader for the Tapestry MCP server (ADR mcp-server/0001).
 * Shares the external CLI's environment and home settings (`TAPESTRY_INSTANCE`, `TAPESTRY_HOME`,
 * `TAPESTRY_PROFILE`, `TAPESTRY_KEY_FILE`, `TAPESTRY_SECRET_KEY`, `TAPESTRY_SIGNER`, `TAPESTRY_PUBKEY`,
 * `TAPESTRY_TIMEOUT`, and `config.json`). Writes are off in Story 1.
 */

export function loadConfig(env = process.env) {
  return Object.freeze({
    env,
    policy: Object.freeze({
      writes: 'off',
      allowedWrites: null,
    }),
    writesNote: 'Writes are disabled (reads only).',
  });
}
