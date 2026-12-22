/**
 * Configuration loader for the Tapestry MCP server (ADR mcp-server/0001, 0002, 0003).
 * Shares the external CLI's environment and home settings (`TAPESTRY_INSTANCE`, `TAPESTRY_HOME`,
 * `TAPESTRY_PROFILE`, `TAPESTRY_KEY_FILE`, `TAPESTRY_SECRET_KEY`, `TAPESTRY_SIGNER`, `TAPESTRY_PUBKEY`,
 * `TAPESTRY_TIMEOUT`, and `config.json`), plus:
 *   - `TAPESTRY_MCP_WRITES` (`off` | `phase-1` | `phase-2`)
 *   - `TAPESTRY_MCP_DEFAULTS` (`on` | `off`)
 *   - `TAPESTRY_MCP_TRANSPORT` (`stdio` | `http`) or `--http` / `--stdio`
 * Over HTTP, writes stay off by default; `phase-1` is opt-in (requiring explicit per-grant approval on the consent
 * screen, ADR 0007), while `phase-2` stops the server at startup (an open owner decision, ADR 0003).
 * It returns the transport, the write policy (with the read defaults) and the writes note. The HTTP transport's own
 * settings (`--host`, `--port`, `--public-url` and the `TAPESTRY_MCP_*` HTTP variables) are read by `http-config.js`,
 * so the HTTP transport can be replaced without touching this module; this one only passes the HTTP flags on as
 * `httpArgs`.
 */

import { resolveWritePhase, resolveHttpPhase2Flag } from './phases.js';
import { MCP_DEFAULTS, toolNameFor } from './mapping.js';
import { formatWritesNote } from './instructions.js';

const NO_DEFAULTS = Object.freeze({ enabled: false, view: null, pageLimit: null });

export function resolveMcpDefaults(raw) {
  if (raw === undefined || raw === 'on') return MCP_DEFAULTS;
  if (raw === 'off') return NO_DEFAULTS;
  throw new Error(`Invalid TAPESTRY_MCP_DEFAULTS=${JSON.stringify(String(raw))}. Valid values: on, off.`);
}

function parseCliArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--http') opts.transport = 'http';
    else if (arg === '--stdio') opts.transport = 'stdio';
    else if (arg === '--host' && i + 1 < argv.length) opts.host = argv[++i];
    else if (arg === '--port' && i + 1 < argv.length) opts.port = argv[++i];
    else if (arg === '--public-url' && i + 1 < argv.length) opts.publicUrl = argv[++i];
    else if (arg.startsWith('--host=')) opts.host = arg.slice('--host='.length);
    else if (arg.startsWith('--port=')) opts.port = arg.slice('--port='.length);
    else if (arg.startsWith('--public-url=')) opts.publicUrl = arg.slice('--public-url='.length);
    else {
      throw new Error(`Unknown option '${arg}'. Supported options: --stdio, --http, --host, --port, --public-url.`);
    }
  }
  return opts;
}

export function loadConfig(env = process.env, argv = []) {
  const cli = parseCliArgs(argv);
  const rawTransport = (cli.transport || env.TAPESTRY_MCP_TRANSPORT || 'stdio').trim().toLowerCase();
  if (rawTransport !== 'stdio' && rawTransport !== 'http') {
    throw new Error(`Invalid TAPESTRY_MCP_TRANSPORT='${rawTransport}'. Valid values: stdio, http.`);
  }

  const allowHttpPhase2 = rawTransport === 'http' ? resolveHttpPhase2Flag(env.TAPESTRY_MCP_HTTP_PHASE_2) : false;
  const { phase, allowedWrites, disallowedInputs } = resolveWritePhase(env.TAPESTRY_MCP_WRITES, {
    transport: rawTransport,
    allowHttpPhase2,
  });
  const defaults = resolveMcpDefaults(env.TAPESTRY_MCP_DEFAULTS);
  const configuredTools = [...allowedWrites].map((full) => {
    const [group, name] = full.split(' ');
    return toolNameFor(group, name);
  }).sort();

  const httpArgs = rawTransport === 'http'
    ? Object.freeze({ host: cli.host, port: cli.port, publicUrl: cli.publicUrl })
    : null;

  return Object.freeze({
    env,
    transport: rawTransport,
    httpArgs,
    policy: Object.freeze({
      writes: phase,
      allowedWrites,
      disallowedInputs,
      defaults,
    }),
    writesNote: formatWritesNote(phase, configuredTools),
  });
}
