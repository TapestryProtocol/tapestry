/**
 * Stdio transport binding for the Tapestry MCP server (ADR mcp-server/0001 Decision 3).
 * Uses `@modelcontextprotocol/server/stdio`'s `serveStdio` so both 2025-era and 2026-07-28 MCP clients
 * connect over stdio. Imports nothing from HTTP transports.
 */

import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { createTapestryMcpFactory } from './server.js';

export function runStdioServer({ client, config, skillMarkdown, onWarning, onError }) {
  let factory;
  try {
    factory = createTapestryMcpFactory({ client, config, skillMarkdown, onWarning });
  } catch (err) {
    process.stderr.write(`tapestry-mcp: ${(err && err.message) || err}\n`);
    process.exit(2);
  }
  return serveStdio(factory, {
    onerror: onError || ((err) => {
      process.stderr.write(`tapestry-mcp: ${(err && err.message) || err}\n`);
    }),
  });
}
