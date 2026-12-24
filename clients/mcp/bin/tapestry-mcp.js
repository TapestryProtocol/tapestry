#!/usr/bin/env node
/**
 * `tapestry-mcp` — thin entry point for the MCP server over a Tapestry instance's operations
 * (stories mcp-server #1–#3, ADRs mcp-server/0001–0003, design D14).
 *
 * Defaults to stdio (only MCP JSON-RPC frames on stdout; diagnostics on stderr).
 * With `--http` or `TAPESTRY_MCP_TRANSPORT=http`, starts the Streamable HTTP + OAuth 2.1 server.
 * `tapestry-mcp grants list | revoke <id>` lists and revokes OAuth grants without starting a server.
 * `tapestry-mcp writes list [--json] [--grant <id>] [--limit <n>]` lists the remote write audit log.
 * `tapestry-mcp pair [list | revoke <id>]` issues one-time browser pairing links and manages paired browsers.
 */

import { loadConfig } from '../src/config.js';
import { createTapestryClient } from '../src/client.js';

async function main() {
  const argv = process.argv.slice(2);
  if (argv[0] === 'grants') {
    const { runGrantsCommand } = await import('../src/grants.js');
    try {
      process.exitCode = runGrantsCommand(argv.slice(1));
    } catch (err) {
      process.stderr.write(`tapestry-mcp: ${(err && err.message) || err}\n`);
      process.exitCode = 2;
    }
    return;
  }
  if (argv[0] === 'writes') {
    const { runWritesCommand } = await import('../src/writes.js');
    try {
      process.exitCode = runWritesCommand(argv.slice(1));
    } catch (err) {
      process.stderr.write(`tapestry-mcp: ${(err && err.message) || err}\n`);
      process.exitCode = 2;
    }
    return;
  }
  if (argv[0] === 'pair') {
    const { runPairCommand } = await import('../src/pair.js');
    try {
      process.exitCode = await runPairCommand(argv.slice(1));
    } catch (err) {
      process.stderr.write(`tapestry-mcp: ${(err && err.message) || err}\n`);
      process.exitCode = 2;
    }
    return;
  }

  const io = { err: (s) => process.stderr.write(s) };
  let config;
  let client;
  try {
    config = loadConfig(process.env, process.argv.slice(2));
    client = createTapestryClient({ env: process.env, io });
  } catch (err) {
    process.stderr.write(`tapestry-mcp: ${(err && err.message) || err}\n`);
    process.exit(2);
  }

  const onWarning = (msg) => process.stderr.write(`${msg}\n`);
  const onError = (err) => process.stderr.write(`tapestry-mcp: ${(err && err.message) || err}\n`);

  if (config.transport === 'http') {
    const { startHttpServer } = await import('../src/http.js');
    let running;
    try {
      running = await startHttpServer({ client, config, onWarning, onError });
    } catch (err) {
      process.stderr.write(`tapestry-mcp: ${(err && err.message) || err}\n`);
      process.exit(2);
    }
    process.stderr.write(`tapestry-mcp: listening on ${running.mcpUrl}\n`);
    const shutdown = () => {
      running.close().finally(() => process.exit(0));
    };
    process.once('SIGTERM', shutdown);
    process.once('SIGINT', shutdown);
    return;
  }

  const { runStdioServer } = await import('../src/stdio.js');
  runStdioServer({ client, config, onWarning, onError });
}

main();
