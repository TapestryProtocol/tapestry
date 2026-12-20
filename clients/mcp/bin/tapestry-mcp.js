#!/usr/bin/env node
/**
 * `tapestry-mcp` — thin stdio entry point for the MCP server over a Tapestry instance's operations
 * (story mcp-server #1, ADR mcp-server/0001, design D14).
 *
 * Writes only MCP JSON-RPC frames to stdout; all diagnostics and errors go to stderr.
 */

import { loadConfig } from '../src/config.js';
import { createTapestryClient } from '../src/client.js';
import { runStdioServer } from '../src/stdio.js';

function main() {
  const io = { err: (s) => process.stderr.write(s) };
  let config;
  let client;
  try {
    config = loadConfig(process.env);
    client = createTapestryClient({ env: process.env, io });
  } catch (err) {
    process.stderr.write(`tapestry-mcp: ${(err && err.message) || err}\n`);
    process.exit(2);
  }

  runStdioServer({
    client,
    config,
    onWarning: (msg) => process.stderr.write(`${msg}\n`),
    onError: (err) => process.stderr.write(`tapestry-mcp: ${(err && err.message) || err}\n`),
  });
}

main();
