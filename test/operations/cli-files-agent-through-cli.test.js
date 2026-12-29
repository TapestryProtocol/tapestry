'use strict';
/**
 * The external CLI sends and receives files (ADR graph-operations-first-slice/0130) — its own suite, found and run by
 * test/operations.test.js.
 *
 * Stack-free. Uses two loopback servers:
 *   1. test/helpers/externalCliServer.js over a fixture catalog with real express-session, central auth middleware,
 *      sign-in handlers and registerOperationRoutes: file-body writes (lifecycle upload-backup, import file,
 *      graph small-upload, graph stream-upload, graph mid-refuse-upload), file-result reads (lifecycle download-backup,
 *      export file, graph stream-download, graph trickle-download, graph stall-download) and an ordinary JSON read
 *      (graph echo-inputs).
 *   2. A raw Node http.createServer for transport-level faults that Express handlers don't produce: connections that
 *      drop halfway (Content-Length and chunked downloads, mid-upload drops), wrong Content-Type on HTTP 200, proxy
 *      HTML 413, direct 403 refusals, stalled uploads, 302 redirects to a trap server, and an upload that answers once
 *      it holds the whole declared body and reports how each such upload ended (CF18). Its modes that refuse an
 *      upload before reading it (403, 415, proxy 413, 302) refuse as an instance does: the answer, with its length,
 *      then the rest of the body read within the instance's bounds, then the close (CF20).
 *
 *   CF1   upload from a file (tar body and JSON file with query inputs + --note-file)
 *   CF2   upload from standard input (--file-body -), and refusal on a terminal
 *   CF3   download to a file (--output <path>), mode 0600, atomic rename, no leftover temp file
 *   CF4   download to a pipe (stdout, and --output -), and refusal on a terminal
 *   CF5   both sign-in paths (local key, env secret, external signer), named profiles, and 401 session-expired retry
 *   CF6   owner-only refusal for an admin stays readable (omitted from list, and direct 403 refusal)
 *   CF7   upload failures: missing file, folder, unreadable file, empty file, empty stdin, over declared maxBytes
 *   CF8   existing target file refused without --overwrite; replaced atomically with --overwrite; folder refused
 *   CF9   connection drops halfway each way (Content-Length download, chunked download, --overwrite keeps old file, pipe,
 *         upload, which says the connection closed while sending), and a file answer with neither a length nor chunked
 *         encoding is refused under --output
 *   CF10  wrong Content-Type on download (200 HTML / JSON), 415 JSON refusal on upload, 413 HTML proxy refusal
 *   CF11  JSON refusal in the middle of a file operation (404/413 on download; mid-upload 422 JSON while streaming
 *         4 MiB arrives with exit 1 because the instance drains refused bodies up to its bound before closing)
 *   CF12  redirects (302) on upload and download are never followed, naming target, nothing reaches trap
 *   CF13  idle/silence timeout (TAPESTRY_TIMEOUT): stalls fail and clean up; active trickle longer than timeout succeeds
 *   CF14  guarded CLI files (home, key files, links, stdin < key) are never sent by --file-body
 *   CF15  flag validation: wrong operation, missing --file-body, CLI own commands, --help, --all-pages, duplicates
 *   CF16  200 MB stream both ways (upload and download), SHA-256 verified, child RSS and heap measured and capped
 *   CF17  generic design, modularity (files.js behind sendFile/receiveFile, called by instance.js), help and docs
 *   CF18  a file that grows while it is sent fails exit 3, as one that shrinks does, and neither reaches the instance
 *         whole. The file is changed by a preload (test/helpers/cliFileBodyChange.js) right after the CLI's first read
 *         of it, so the change always lands part-way through the send (story test-suite-hermeticity #9).
 *   CF19  a download stopped by SIGINT or SIGTERM removes its temporary file
 *   CF20  the fault server refuses an upload as an instance does (ADR graph-operations-first-slice/0131): each mode
 *         that answers before it reads the body (403, 415, proxy 413, 302) reads the rest, within the instance's
 *         bounds, before it closes, so its answer is never lost to a reset (story test-suite-hermeticity #10)
 *   CF21  upload answered 504 with an HTML page exits 3 with outcome-unknown
 *   CF22  upload time-outs and post-send dropped connections (RST, clean close, mid-response drop, file and stdin) exit
 *         3 with outcome-unknown; pre-send connect failure stays Couldn't reach with empty stdout
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const net = require('net');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { PassThrough, Readable } = require('stream');
const S = require('../helpers/graphOpsSuite');

const { ROOT, NL, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: external CLI sends and receives files');

const CLI_DIR = path.join(ROOT, 'clients/cli');
const BIN = path.join(CLI_DIR, 'bin/tapestry.js');
const EXT_MAIN = path.join(CLI_DIR, 'src/main.js');
const SERVER = path.join(ROOT, 'test/helpers/externalCliServer.js');
const REFUSAL = path.join(ROOT, 'src/operations/refusal.js');
const READY = 'externalCliServer-ready ';
const CHANGE = path.join(ROOT, 'test/helpers/cliFileBodyChange.js');
const HTTP_OPS = path.join(ROOT, 'src/operations/http.js');
const NT = require(require.resolve('nostr-tools', { paths: [ROOT] }));

const TWO_HUNDRED_MB = 200 * 1024 * 1024;
const RSS_CAP_BYTES = 185 * 1024 * 1024;
const HEAP_CAP_BYTES = 50 * 1024 * 1024;
const AB_CAP_BYTES = 110 * 1024 * 1024;

function makeKey() {
  const sk = NT.generateSecretKey();
  const pubkey = NT.getPublicKey(sk);
  return { sk, hex: Buffer.from(sk).toString('hex'), nsec: NT.nip19.nsecEncode(sk), pubkey, npub: NT.nip19.npubEncode(pubkey) };
}
const OWNER = makeKey();
const ADMIN = makeKey();

function keyFile(key, mode = 0o600) {
  const f = path.join(tmp('cf-key-'), 'agent.key');
  fs.writeFileSync(f, `${key.nsec}${NL}`);
  fs.chmodSync(f, mode);
  return f;
}
const newHome = () => path.join(tmp('cf-home-'), 'tapestry-home');
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const sha256File = (filePath) => new Promise((resolve, reject) => {
  const h = crypto.createHash('sha256');
  const s = fs.createReadStream(filePath);
  s.on('data', (c) => h.update(c));
  s.on('error', reject);
  s.on('end', () => resolve(h.digest('hex')));
});

const json = (s) => { try { return JSON.parse(s); } catch { return null; } };
/** What the CLI says when the instance closes the connection while a file body is still being sent. */
const CLOSED_WHILE_SENDING = /closed the connection while the file was being sent.*probably refused/is;
const said = (r) => `exit ${r.code}${r.timedOut ? ' (timed out)' : ''}; stdout ${show(String(r.stdout || '').slice(-300))}; stderr ${show(String(r.stderr || '').slice(-400))}`;
const isRoot = () => typeof process.getuid === 'function' && process.getuid() === 0;

// ── Fixture catalog ───────────────────────────────────────────────────────────────────────────────────────────────

const BASE = {
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'A file transfer fixture operation',
  description: 'Made by test/operations/cli-files-agent-through-cli.test.js.',
  inputs: {},
  result: { description: 'Anything', schema: { type: 'object' } },
  refusals: [],
};

function declSource(fields, { run: runFn = 'async run() { return { ok: true }; }', head = '' } = {}) {
  const body = Object.entries(fields).map(([k, v]) => `  ${show(k)}: ${show(v)},`).join(NL);
  return `'use strict';${NL}${head}${NL}module.exports = {${NL}${body}${NL}  ${runFn}${NL}};${NL}`;
}

function buildCatalog(payloadsDir) {
  return {
    'lifecycle/download-backup.js': declSource({
      ...BASE,
      group: 'lifecycle',
      name: 'download-backup',
      access: 'owner-only',
      summary: 'Download a backup tar',
      inputs: { backup: { schema: { type: 'string' }, required: true, description: 'Backup id' } },
      result: { description: 'The backup tar', file: { contentType: 'application/x-tar' } },
      refusals: [
        { code: 'unknown-backup', status: 404, when: 'No backup with that id' },
        { code: 'too-large', status: 413, when: 'Backup exceeds 8 GiB' },
      ],
    }, {
      head: `const fs = require('fs'); const path = require('path'); const { refusal } = require(${show(REFUSAL)});`,
      run: `async run(inputs) {
        if (inputs.backup === 'missing') throw refusal('unknown-backup', 'This instance holds no backup missing.');
        if (inputs.backup === 'huge') throw refusal('too-large', 'Backup huge exceeds 8 GiB.');
        const p = path.join(${show(payloadsDir)}, inputs.backup + '.tar');
        if (!fs.existsSync(p)) throw refusal('unknown-backup', 'Unknown backup ' + inputs.backup);
        const size = fs.statSync(p).size;
        return { file: { name: 'tapestry-backup-' + inputs.backup + '.tar', size, contentType: 'application/x-tar', open: () => fs.createReadStream(p) } };
      }`,
    }),
    'lifecycle/upload-backup.js': declSource({
      ...BASE,
      group: 'lifecycle',
      name: 'upload-backup',
      kind: 'write',
      access: 'owner-only',
      summary: 'Upload a backup tar',
      inputs: {},
      body: { file: { contentTypes: ['application/x-tar', 'application/octet-stream'], maxBytes: 260 * 1024 * 1024 } },
      refusals: [
        { code: 'not-a-backup', status: 422, when: 'Body is not a valid backup' },
        { code: 'backup-exists', status: 409, when: 'Backup already exists' },
      ],
    }, {
      head: `const crypto = require('crypto'); const { refusal } = require(${show(REFUSAL)});`,
      run: `async run(inputs, context) {
        const h = crypto.createHash('sha256');
        let bytes = 0;
        let first = null;
        for await (const c of context.body) {
          const b = Buffer.isBuffer(c) ? c : Buffer.from(c);
          if (first === null) first = b.subarray(0, 16).toString('utf8');
          h.update(b);
          bytes += b.length;
        }
        if (first && first.startsWith('BAD-BACKUP')) throw refusal('not-a-backup', 'This is not a valid backup archive.');
        return { bytes, sha256: h.digest('hex'), role: context.caller.role, pubkey: context.caller.pubkey };
      }`,
    }),
    'import/file.js': declSource({
      ...BASE,
      group: 'import',
      name: 'file',
      kind: 'write',
      access: 'owner-only',
      summary: 'Import a tapestry file',
      inputs: {
        dryRun: { schema: { type: 'boolean' }, required: false, description: 'Preview only' },
        note: { schema: { type: 'string' }, required: false, description: 'Optional note' },
      },
      body: { file: { contentTypes: ['application/octet-stream'], maxBytes: 10 * 1024 * 1024 } },
      refusals: [{ code: 'bad-file', status: 400, when: 'Not a tapestry file' }],
    }, {
      head: `const crypto = require('crypto');`,
      run: `async run(inputs, context) {
        const h = crypto.createHash('sha256');
        let bytes = 0;
        for await (const c of context.body) { const b = Buffer.isBuffer(c) ? c : Buffer.from(c); h.update(b); bytes += b.length; }
        return { dryRun: !!inputs.dryRun, note: inputs.note || null, bytes, sha256: h.digest('hex') };
      }`,
    }),
    'export/file.js': declSource({
      ...BASE,
      group: 'export',
      name: 'file',
      kind: 'read',
      access: 'owner-and-admins',
      summary: 'Export a tapestry as one JSON file',
      inputs: { graph: { schema: { type: 'string' }, required: true, description: 'Tapestry ref' } },
      result: { description: 'Tapestry JSON file', file: { contentType: 'application/json' } },
      refusals: [{ code: 'not-a-tapestry', status: 400, when: 'Not a tapestry' }],
    }, {
      head: `const { Readable } = require('stream'); const { refusal } = require(${show(REFUSAL)});`,
      run: `async run(inputs) {
        if (inputs.graph === 'bad') throw refusal('not-a-tapestry', 'bad is not a tapestry.');
        const buf = Buffer.from(JSON.stringify({ format: 'tapestry-graph-file', formatVersion: 1, graph: inputs.graph }, null, 2) + '\\n', 'utf8');
        return { file: { name: inputs.graph + '.json', size: buf.length, contentType: 'application/json', open: () => Readable.from([buf]) } };
      }`,
    }),
    'graph/echo-inputs.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'echo-inputs',
      summary: 'Ordinary JSON read',
      inputs: { text: { schema: { type: 'string' }, required: false, description: 'Text' } },
    }, {
      run: 'async run(inputs) { return { inputs }; }',
    }),
    'graph/small-upload.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'small-upload',
      kind: 'write',
      access: 'owner-and-admins',
      summary: 'Upload with a 1 KiB cap',
      inputs: {},
      body: { file: { contentTypes: ['application/octet-stream'], maxBytes: 1024 } },
    }, {
      run: `async run(inputs, context) {
        let bytes = 0;
        for await (const c of context.body) bytes += c.length;
        return { bytes };
      }`,
    }),
    'graph/stream-upload.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'stream-upload',
      kind: 'write',
      access: 'owner-and-admins',
      summary: 'Stream upload up to 260 MiB',
      inputs: {},
      body: { file: { contentTypes: ['application/octet-stream'], maxBytes: 260 * 1024 * 1024 } },
    }, {
      head: `const crypto = require('crypto');`,
      run: `async run(inputs, context) {
        const h = crypto.createHash('sha256');
        let bytes = 0;
        for await (const c of context.body) { h.update(c); bytes += c.length; }
        return { bytes, sha256: h.digest('hex') };
      }`,
    }),
    'graph/stream-download.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'stream-download',
      kind: 'read',
      access: 'owner-and-admins',
      summary: 'Stream deterministic bytes on the fly',
      inputs: { bytes: { schema: { type: 'integer', minimum: 1 }, required: true, description: 'Byte count' } },
      result: { description: 'Deterministic binary stream', file: { contentType: 'application/octet-stream' } },
    }, {
      head: `const { Readable } = require('stream');`,
      run: `async run(inputs) {
        const total = inputs.bytes;
        const unit = Buffer.alloc(65536);
        for (let i = 0; i < unit.length; i++) unit[i] = (i * 31 + 17) & 0xff;
        const open = () => {
          let left = total;
          return new Readable({
            read() {
              if (left <= 0) { this.push(null); return; }
              const n = Math.min(left, unit.length);
              left -= n;
              this.push(n === unit.length ? unit : unit.subarray(0, n));
            },
          });
        };
        return { file: { name: 'stream.bin', size: total, contentType: 'application/octet-stream', open } };
      }`,
    }),
    'graph/trickle-download.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'trickle-download',
      kind: 'read',
      access: 'owner-and-admins',
      summary: 'Send chunks spaced by delayMs',
      inputs: {
        chunks: { schema: { type: 'integer', minimum: 1 }, required: true, description: 'Chunk count' },
        delayMs: { schema: { type: 'integer', minimum: 0 }, required: true, description: 'Delay between chunks' },
      },
      result: { description: 'Trickled stream', file: { contentType: 'application/octet-stream' } },
    }, {
      head: `const { Readable } = require('stream');`,
      run: `async run(inputs) {
        const chunk = Buffer.from('0123456789abcdef');
        const total = inputs.chunks * chunk.length;
        const open = () => Readable.from((async function* () {
          for (let i = 0; i < inputs.chunks; i++) {
            if (i > 0 && inputs.delayMs > 0) await new Promise((r) => setTimeout(r, inputs.delayMs));
            yield chunk;
          }
        })());
        return { file: { name: 'trickle.bin', size: total, contentType: 'application/octet-stream', open } };
      }`,
    }),
    'graph/stall-download.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'stall-download',
      kind: 'read',
      access: 'owner-and-admins',
      summary: 'Send one chunk then stall',
      inputs: { stallMs: { schema: { type: 'integer', minimum: 0 }, required: true, description: 'Stall duration' } },
      result: { description: 'Stalled stream', file: { contentType: 'application/octet-stream' } },
    }, {
      head: `const { Readable } = require('stream');`,
      run: `async run(inputs) {
        const first = Buffer.alloc(1024, 0x41);
        const open = () => {
          let sent = false;
          let timer = null;
          return new Readable({
            read() {
              if (!sent) {
                sent = true;
                this.push(first);
                timer = setTimeout(() => { this.push(first); this.push(null); }, inputs.stallMs);
                timer.unref();
              }
            },
            destroy(err, cb) { if (timer) clearTimeout(timer); cb(err); },
          });
        };
        return { file: { name: 'stall.bin', size: 2048, contentType: 'application/octet-stream', open } };
      }`,
    }),
    'graph/mid-refuse-upload.js': declSource({
      ...BASE,
      group: 'graph',
      name: 'mid-refuse-upload',
      kind: 'write',
      access: 'owner-and-admins',
      summary: 'Refuse with JSON mid-upload after reading first chunk',
      inputs: {},
      body: { file: { contentTypes: ['application/octet-stream'], maxBytes: 20 * 1024 * 1024 } },
      refusals: [{ code: 'not-a-backup', status: 422, when: 'Refused after reading first chunk' }],
    }, {
      head: `const { refusal } = require(${show(REFUSAL)});`,
      run: `async run(inputs, context) {
        for await (const chunk of context.body) {
          if (chunk.length > 0) throw refusal('not-a-backup', 'Rejected mid-stream after inspecting header.');
        }
        return { ok: true };
      }`,
    }),
  };
}

// ── Instance launchers ────────────────────────────────────────────────────────────────────────────────────────────

const children = [];
const servers = [];

function startInstance(payloadsDir) {
  const dir = tmp('cf-inst-');
  const catalogDir = path.join(dir, 'catalog');
  for (const [rel, text] of Object.entries(buildCatalog(payloadsDir))) {
    fs.mkdirSync(path.dirname(path.join(catalogDir, rel)), { recursive: true });
    fs.writeFileSync(path.join(catalogDir, rel), text);
  }
  const recordFile = path.join(dir, 'requests.jsonl');
  fs.writeFileSync(recordFile, '');
  const specFile = path.join(dir, 'spec.json');
  fs.writeFileSync(specFile, JSON.stringify({ root: ROOT, catalogDir, recordFile }));
  const env = S.childEnv(dir);
  fs.writeFileSync(env.BRAINSTORM_CONF_PATH, [
    `export BRAINSTORM_OWNER_PUBKEY="${OWNER.pubkey}"`,
    'export NEO4J_URI="bolt://127.0.0.1:9"',
    'export REDIS_HOST="127.0.0.1"',
    'export REDIS_PORT="9"',
  ].join(NL) + NL);
  fs.writeFileSync(env.TAPESTRY_SETTINGS_PATH, JSON.stringify({ adminPubkeys: [ADMIN.pubkey] }));
  const proc = spawn(process.execPath, [SERVER, specFile], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(proc);
  return new Promise((resolve, reject) => {
    let out = '', err = '', ready = false;
    const timer = setTimeout(() => reject(new Error(`test instance did not start within 30 s: ${err.slice(-400)}`)), 30000);
    proc.stdout.on('data', (d) => {
      if (ready) return;
      out += d;
      const at = out.indexOf(READY);
      const end = at >= 0 ? out.indexOf(NL, at) : -1;
      if (end < 0) return;
      ready = true;
      clearTimeout(timer);
      const ports = JSON.parse(out.slice(at + READY.length, end));
      const requests = () => fs.readFileSync(recordFile, 'utf8').split(NL).filter(Boolean).map((l) => JSON.parse(l));
      resolve({
        url: `http://127.0.0.1:${ports.port}`,
        controlPort: ports.control,
        requests,
        mark: () => requests().length,
        since: (n) => requests().slice(n),
      });
    });
    proc.stderr.on('data', (d) => { err += d; if (err.length > 65536) err = err.slice(-65536); });
    proc.on('exit', (code) => { if (!ready) { clearTimeout(timer); reject(new Error(`test instance exited ${code}: ${err.slice(-600)}`)); } });
  });
}

function control(inst, method, p) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: inst.controlPort, method, path: p }, (res) => {
      let b = '';
      res.on('data', (d) => { b += d; });
      res.on('end', () => { try { resolve(JSON.parse(b || 'null')); } catch (e) { reject(e); } });
    });
    req.on('error', reject);
    req.end();
  });
}

/**
 * Refuse an upload as an instance does (answerJson in src/operations/http.js, ADR graph-operations-first-slice/0131):
 * the whole answer first, saying its length, with `Connection: close`; then the rest of the body read and thrown away
 * within the instance's own bounds (its drainRequestBody: 8 MiB, 2 s); then a clean close, or the socket destroyed if
 * a bound was passed. Closing with the body unread makes the kernel reset the connection, and the reset can throw the
 * answer away before the sender reads it, as CF6's 403 once was (story test-suite-hermeticity #10). A proxy such as
 * nginx also says its 413's length and reads on before it closes. CF20 checks each mode that uses it.
 */
function refuseUpload(req, res, status, headers, text) {
  const { drainRequestBody } = require(HTTP_OPS);
  const payload = Buffer.from(text, 'utf8');
  req.on('error', () => {});
  res.writeHead(status, { ...headers, 'Content-Length': String(payload.length), Connection: 'close' });
  const drainThenClose = async () => {
    const outcome = await drainRequestBody(req);
    if (outcome.exceeded) {
      if (req.socket && !req.socket.destroyed) req.socket.destroy();
      if (!res.destroyed) res.destroy();
    } else if (!res.writableEnded && !res.destroyed) {
      res.end();
    }
  };
  if (payload.length === 0) {
    res.flushHeaders();
    drainThenClose();
    return;
  }
  res.write(payload, (err) => { if (!err) drainThenClose(); });
}

/** Raw HTTP fault-injection server with minimal valid sign-in and custom faulty file routes. */
async function startFaultServer(trapUrl) {
  let trapHits = 0;
  let onUploadEnded = null;
  const trap = http.createServer((req, res) => {
    trapHits++;
    req.resume();
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('trap');
  });
  await new Promise((r) => trap.listen(0, '127.0.0.1', r));
  servers.push(trap);
  const actualTrapUrl = trapUrl || `http://127.0.0.1:${trap.address().port}`;

  const ops = [
    {
      group: 'fault', name: 'dl', kind: 'read', access: 'owner-and-admins', method: 'GET',
      route: '/api/tapestry/fault/dl', command: 'tapestry fault dl', summary: 'Faulty download',
      inputs: { mode: { schema: { type: 'string' }, required: true, description: 'Fault mode' } },
      result: { description: 'A tar', file: { contentType: 'application/x-tar' } },
      refusals: [],
    },
    {
      group: 'fault', name: 'ul', kind: 'write', access: 'owner-only', method: 'POST',
      route: '/api/tapestry/fault/ul', command: 'tapestry fault ul', summary: 'Faulty upload',
      inputs: { mode: { schema: { type: 'string' }, required: true, description: 'Fault mode' } },
      body: { file: { contentTypes: ['application/x-tar'], maxBytes: 10 * 1024 * 1024 } },
      result: { description: 'JSON', schema: { type: 'object' } },
      refusals: [],
    },
  ];

  const reqLog = [];
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    reqLog.push({ method: req.method, path: u.pathname, url: req.url, headers: { ...req.headers } });
    const sendJson = (status, obj, extra = {}) => {
      const body = JSON.stringify(obj);
      res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': String(Buffer.byteLength(body)), ...extra });
      res.end(body);
    };

    if (req.method === 'POST' && u.pathname === '/api/auth/verify-user') {
      req.resume();
      req.on('end', () => sendJson(200, { authorized: true, challenge: 'aa'.repeat(32) }, { 'Set-Cookie': 'connect.sid=fault-pending; Path=/; HttpOnly' }));
      return;
    }
    if (req.method === 'POST' && u.pathname === '/api/auth/login-user') {
      req.resume();
      req.on('end', () => sendJson(200, { success: true }, { 'Set-Cookie': 'connect.sid=fault-ok; Path=/; HttpOnly' }));
      return;
    }
    if (req.method === 'GET' && u.pathname === '/api/tapestry/operations') {
      sendJson(200, { success: true, data: { caller: { role: 'owner', pubkey: OWNER.pubkey }, operations: ops, problems: [] } });
      return;
    }

    const mode = u.searchParams.get('mode') || '';
    if (req.method === 'GET' && u.pathname === '/api/tapestry/fault/dl') {
      if (mode === 'drop-cl') {
        res.writeHead(200, { 'Content-Type': 'application/x-tar', 'Content-Length': '100000' });
        res.write(Buffer.alloc(16384, 0x58), () => { res.socket.destroy(); });
        return;
      }
      if (mode === 'drop-chunked') {
        res.writeHead(200, { 'Content-Type': 'application/x-tar', 'Transfer-Encoding': 'chunked' });
        res.write(Buffer.alloc(8192, 0x59), () => { res.socket.destroy(); });
        return;
      }
      if (mode === 'wrong-html') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<!doctype html><html><body>Login page</body></html>');
        return;
      }
      if (mode === 'wrong-json') {
        sendJson(200, { success: true, data: { oops: true } });
        return;
      }
      if (mode === 'redirect') {
        res.writeHead(302, { Location: `${actualTrapUrl}/escaped` });
        res.end();
        return;
      }
      if (mode === 'forbidden-403') {
        sendJson(403, { success: false, error: 'Only the owner can do this.', code: 'not-allowed' });
        return;
      }
      if (mode === 'nolen-clean') {
        // A close-delimited answer: no Content-Length, no chunked encoding, cut short by a clean close.
        const sock = req.socket;
        sock.write('HTTP/1.1 200 OK\r\nContent-Type: application/x-tar\r\nConnection: close\r\n\r\n');
        sock.end(Buffer.alloc(1000, 0x4e));
        return;
      }
      if (mode === 'stall-cl') {
        res.writeHead(200, { 'Content-Type': 'application/x-tar', 'Content-Length': '100000' });
        res.write(Buffer.alloc(100, 0x53));
        return;
      }
      if (mode === 'ok-chunked') {
        const data = Buffer.from('chunked-tar-payload-1234567890');
        res.writeHead(200, { 'Content-Type': 'application/x-tar', 'Transfer-Encoding': 'chunked' });
        res.write(data.subarray(0, 10), () => res.end(data.subarray(10)));
        return;
      }
      sendJson(404, { success: false, error: 'unknown mode', code: 'unknown' });
      return;
    }

    if (req.method === 'POST' && u.pathname === '/api/tapestry/fault/ul') {
      // The modes that answer before reading the body refuse as an instance does: refuseUpload, above.
      const JSON_TYPE = { 'Content-Type': 'application/json' };
      if (mode === 'redirect') {
        refuseUpload(req, res, 302, { Location: `${actualTrapUrl}/escaped-upload` }, '');
        return;
      }
      if (mode === 'drop-mid') {
        let seen = 0;
        req.on('data', (c) => {
          seen += c.length;
          if (seen >= 16384) req.socket.destroy();
        });
        return;
      }
      if (mode === 'wrong-ct-415') {
        refuseUpload(req, res, 415, JSON_TYPE, JSON.stringify({ success: false, error: 'Wrong content type.', code: 'wrong-content-type' }));
        return;
      }
      if (mode === 'proxy-413-html') {
        refuseUpload(req, res, 413, { 'Content-Type': 'text/html' }, '<html><body>413 Request Entity Too Large</body></html>');
        return;
      }
      if (mode === 'proxy-504-html') {
        req.resume();
        req.on('end', () => {
          const html = '<html><head><title>504 Gateway Time-out</title></head><body><h1>504 Gateway Time-out from proxy</h1></body></html>';
          res.writeHead(504, { 'Content-Type': 'text/html', 'Content-Length': String(Buffer.byteLength(html)) });
          res.end(html);
        });
        return;
      }
      if (mode === 'forbidden-403') {
        refuseUpload(req, res, 403, JSON_TYPE, JSON.stringify({ success: false, error: 'Only the owner can do this.', code: 'not-allowed' }));
        return;
      }
      if (mode === 'stall-response') {
        req.resume();
        // Read entire body, then stall silently before answering.
        req.on('end', () => {
          const t = setTimeout(() => { if (!res.writableEnded) sendJson(200, { success: true, data: { late: true } }); }, 10000);
          t.unref();
        });
        return;
      }
      if (mode === 'close-after-read') {
        req.resume();
        req.on('end', () => { req.socket.destroy(); });
        return;
      }
      if (mode === 'close-clean-after-read') {
        req.resume();
        req.on('end', () => { req.socket.end(); });
        return;
      }
      if (mode === 'drop-response-body') {
        req.resume();
        req.on('end', () => {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Length': '100' });
          res.write('{"success":', () => { res.socket.destroy(); });
        });
        return;
      }
      if (mode === 'answer-when-whole') {
        // As an instance does: it acts once it holds the whole declared body, and answers. However the request ends,
        // whole or cut off, the waiter set by uploadEnded() learns how many bytes arrived of how many declared.
        const declared = Number(req.headers['content-length']);
        const ended = onUploadEnded;
        onUploadEnded = null;
        let bytes = 0;
        let whole = false;
        req.on('data', (c) => { bytes += c.length; });
        req.on('end', () => { whole = true; sendJson(200, { success: true, data: { bytes } }); });
        req.on('close', () => { if (ended) ended({ declared, bytes, whole }); });
        req.on('error', () => {});
        return;
      }
      if (mode === 'slow-ok') {
        const h = crypto.createHash('sha256');
        let bytes = 0;
        req.on('data', (c) => { h.update(c); bytes += c.length; });
        req.on('end', () => sendJson(200, { success: true, data: { bytes, sha256: h.digest('hex') } }));
        return;
      }
      req.resume();
      req.on('end', () => sendJson(400, { success: false, error: 'unknown mode', code: 'unknown' }));
      return;
    }

    res.writeHead(404);
    res.end();
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  servers.push(server);
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    trapUrl: actualTrapUrl,
    trapHits: () => trapHits,
    requests: () => reqLog,
    /** How the next answer-when-whole upload ends: { declared, bytes, whole }, once its request has closed. */
    uploadEnded: () => new Promise((resolve) => { onUploadEnded = resolve; }),
  };
}

/** A fake external signer script (same contract as test/external-cli.test.js). */
function fakeSigner(signKey) {
  const dir = tmp('cf-signer-');
  const keyPath = path.join(dir, 'signer.key');
  fs.writeFileSync(keyPath, signKey.hex);
  fs.chmodSync(keyPath, 0o600);
  const script = path.join(dir, 'signer.js');
  fs.writeFileSync(script, [
    "'use strict';",
    "const fs = require('fs');",
    `const { finalizeEvent } = require(${show(require.resolve('nostr-tools/pure', { paths: [ROOT] }))});`,
    "let input = '';",
    "process.stdin.on('data', (d) => { input += d; });",
    "process.stdin.on('end', () => {",
    "  const t = JSON.parse(input.trim().split('\\n')[0]);",
    `  const sk = Uint8Array.from(Buffer.from(fs.readFileSync(${show(keyPath)}, 'utf8').trim(), 'hex'));`,
    '  const ev = finalizeEvent({ kind: t.kind, created_at: t.created_at, tags: t.tags, content: t.content }, sk);',
    "  process.stdout.write(JSON.stringify(ev) + '\\n');",
    '});',
  ].join(NL));
  return `"${process.execPath}" "${script}"`;
}

let BASE_HOME = null;
let PAYLOADS_DIR = null;
let INST = null;
let FAULT = null;
let OWNER_AGENT = null;
let ADMIN_AGENT = null;
let SAMPLE_TAR = null;
let SAMPLE_JSON = null;

async function ready() {
  if (INST) return;
  BASE_HOME = tmp('cf-base-');
  PAYLOADS_DIR = tmp('cf-payloads-');
  SAMPLE_TAR = crypto.randomBytes(128 * 1024 + 37);
  fs.writeFileSync(path.join(PAYLOADS_DIR, 'b1.tar'), SAMPLE_TAR);
  SAMPLE_JSON = Buffer.from(JSON.stringify({ format: 'tapestry-graph-file', formatVersion: 1, nodes: [{ id: 1 }] }, null, 2) + NL, 'utf8');
  INST = await startInstance(PAYLOADS_DIR);
  FAULT = await startFaultServer();
  OWNER_AGENT = { home: newHome(), keyFile: keyFile(OWNER), env: { TAPESTRY_INSTANCE: INST.url } };
  OWNER_AGENT.env.TAPESTRY_KEY_FILE = OWNER_AGENT.keyFile;
  ADMIN_AGENT = { home: newHome(), keyFile: keyFile(ADMIN), env: { TAPESTRY_INSTANCE: INST.url } };
  ADMIN_AGENT.env.TAPESTRY_KEY_FILE = ADMIN_AGENT.keyFile;
}

/**
 * Run clients/cli/bin/tapestry.js as a child process.
 * Options:
 *   agent / home / env / cwd / timeoutMs
 *   stdin: undefined (none), { buf }, { file }, { stream: fn(stdin) }
 *   binaryStdout: true -> collect stdout as Buffer instead of UTF-8 string
 *   memProbe: path to JSON file where a preload hook records peak RSS / heapUsed / maxRSS
 */
function cli(args, { agent, home, env, cwd, stdin, binaryStdout = false, memProbe = null, timeoutMs = 60000, onSpawn = null } = {}) {
  const baseEnv = agent ? agent.env : {};
  const tHome = home || (agent && agent.home) || newHome();
  const childEnv = { PATH: process.env.PATH, HOME: BASE_HOME || tmp('cf-h-'), TAPESTRY_HOME: tHome, ...baseEnv, ...(env || {}) };
  for (const k of Object.keys(childEnv)) if (childEnv[k] === undefined) delete childEnv[k];
  let fd = null;
  let stdio0 = 'ignore';
  if (stdin && stdin.file) { fd = fs.openSync(stdin.file, 'r'); stdio0 = fd; }
  else if (stdin) stdio0 = 'pipe';

  const nodeArgs = [];
  if (memProbe) {
    const hook = path.join(path.dirname(memProbe), `probe-${process.pid}-${Math.random().toString(36).slice(2)}.js`);
    fs.writeFileSync(hook, [
      "'use strict';",
      "const fs = require('fs');",
      'let peakRss = 0, peakHeap = 0, peakAb = 0;',
      'const sample = () => { const m = process.memoryUsage(); if (m.rss > peakRss) peakRss = m.rss; if (m.heapUsed > peakHeap) peakHeap = m.heapUsed; if (m.arrayBuffers > peakAb) peakAb = m.arrayBuffers; };',
      'sample();',
      'const t = setInterval(sample, 25); t.unref();',
      `process.on('exit', () => { sample(); const maxRssBytes = process.resourceUsage().maxRSS * 1024; fs.writeFileSync(${show(memProbe)}, JSON.stringify({ maxRssBytes, peakRssBytes: peakRss, peakHeapBytes: peakHeap, peakArrayBuffersBytes: peakAb })); });`,
    ].join(NL));
    nodeArgs.push('-r', hook);
  }
  nodeArgs.push(BIN, ...args);

  return new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(process.execPath, nodeArgs, { cwd: cwd || BASE_HOME, env: childEnv, stdio: [stdio0, 'pipe', 'pipe'] });
    if (fd !== null) fs.closeSync(fd);
    if (onSpawn) onSpawn(child);
    if (child.stdin) {
      child.stdin.on('error', () => {});
      if (stdin.buf !== undefined) child.stdin.end(stdin.buf);
      else if (typeof stdin.write === 'function') stdin.write(child.stdin);
    }
    const outChunks = [];
    let stderr = '';
    let timedOut = false;
    child.stdout.on('data', (d) => outChunks.push(d));
    child.stderr.on('data', (d) => { stderr += d; });
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, timeoutMs);
    child.on('exit', () => { if (child.stdin) child.stdin.destroy(); });
    child.on('close', (code) => {
      clearTimeout(timer);
      const outBuf = Buffer.concat(outChunks);
      resolve({
        code,
        stdout: binaryStdout ? outBuf : outBuf.toString('utf8'),
        stderr,
        timedOut,
        signal: child.signalCode,
        ms: Date.now() - started,
      });
    });
  });
}

function terminal() { const s = new PassThrough(); s.isTTY = true; return s; }

// ── CF1: upload from a file ───────────────────────────────────────────────────────────────────────────────────────

test('CF1: upload from a file streams with declared Content-Type, Content-Length, and query inputs (upload-backup and import file)', async () => {
  await ready();
  const d = tmp('cf1-');
  const tarFile = path.join(d, 'backup.tar');
  const jsonFile = path.join(d, 'tapestry.json');
  const noteFile = path.join(d, 'note.txt');
  fs.writeFileSync(tarFile, SAMPLE_TAR);
  fs.writeFileSync(jsonFile, SAMPLE_JSON);
  fs.writeFileSync(noteFile, `from file${NL}`);

  const m1 = INST.mark();
  const up = await cli(['--file-body', tarFile, 'lifecycle', 'upload-backup'], { agent: OWNER_AGENT, cwd: d });
  assert(up.code === 0, `upload-backup succeeds; ${said(up)}`);
  const uj = json(up.stdout);
  assert(uj && uj.success === true && uj.data.bytes === SAMPLE_TAR.length && uj.data.sha256 === sha256(SAMPLE_TAR) && uj.data.role === 'owner',
    `server received exact bytes and sha256; got ${show(uj)}`);
  const req1 = INST.since(m1).find((x) => x.path === '/api/tapestry/lifecycle/upload-backup');
  assert(req1 && req1.method === 'POST' && req1.headers['content-type'] === 'application/x-tar',
    `POST with declared Content-Type application/x-tar; got ${show(req1)}`);

  const m2 = INST.mark();
  const imp = await cli(['--file-body', 'tapestry.json', 'import', 'file', '--dryRun', '--note-file', 'note.txt'], { agent: OWNER_AGENT, cwd: d });
  assert(imp.code === 0, `import file with --dryRun and --note-file succeeds; ${said(imp)}`);
  const ij = json(imp.stdout);
  assert(ij && ij.success === true && ij.data.dryRun === true && ij.data.note === 'from file' && ij.data.bytes === SAMPLE_JSON.length && ij.data.sha256 === sha256(SAMPLE_JSON),
    `import file got dryRun, note and exact file bytes; got ${show(ij)}`);
  const req2 = INST.since(m2).find((x) => x.path === '/api/tapestry/import/file');
  assert(req2 && req2.method === 'POST' && req2.headers['content-type'] === 'application/octet-stream',
    `POST with declared Content-Type application/octet-stream; got ${show(req2)}`);
  const q = new URL(req2.url, 'http://x').searchParams;
  assert(q.get('dryRun') === 'true' && q.get('note') === 'from file', `inputs travel in query string; got ${show(req2.url)}`);
});

// ── CF2: upload from standard input, and TTY refusal ──────────────────────────────────────────────────────────────

test('CF2: upload from standard input (--file-body -) streams chunked; refuses a terminal with exit 2', async () => {
  await ready();
  const up = await cli(['--file-body', '-', 'lifecycle', 'upload-backup'], { agent: OWNER_AGENT, stdin: { buf: SAMPLE_TAR } });
  assert(up.code === 0, `upload-backup from stdin succeeds; ${said(up)}`);
  const uj = json(up.stdout);
  assert(uj && uj.success === true && uj.data.bytes === SAMPLE_TAR.length && uj.data.sha256 === sha256(SAMPLE_TAR),
    `exact stdin bytes reached server; got ${show(uj)}`);

  const imp = await cli(['--file-body=-', 'import', 'file', '--dryRun'], { agent: OWNER_AGENT, stdin: { buf: SAMPLE_JSON } });
  assert(imp.code === 0, `import file from stdin succeeds; ${said(imp)}`);
  const ij = json(imp.stdout);
  assert(ij && ij.success === true && ij.data.dryRun === true && ij.data.sha256 === sha256(SAMPLE_JSON), `got ${show(ij)}`);

  // Terminal refusal via main() directly with isTTY stdin
  const { main } = require(EXT_MAIN);
  let out = '', err = '';
  const m = INST.mark();
  const code = await main(
    ['--file-body', '-', 'lifecycle', 'upload-backup'],
    { stdin: terminal(), stdout: { write: (s) => { out += s; } }, stderr: { write: (s) => { err += s; } } },
    { PATH: process.env.PATH, HOME: BASE_HOME, TAPESTRY_HOME: OWNER_AGENT.home, ...OWNER_AGENT.env },
  );
  assert(code === 2 && out === '' && /terminal/i.test(err), `TTY stdin refused with exit 2; exit ${code}, out=${show(out)}, err=${show(err)}`);
  assert(!INST.since(m).some((x) => x.path === '/api/tapestry/lifecycle/upload-backup'), 'nothing sent to upload route on TTY');
});

// ── CF3: download to a file (--output <path>) ─────────────────────────────────────────────────────────────────────

test('CF3: download to a file writes via temp file beside target, checks bytes, renames atomically (mode 0600), and prints JSON summary', async () => {
  await ready();
  const d = tmp('cf3-');
  const outTar = path.join(d, 'downloaded.tar');
  const r = await cli(['--output', outTar, 'lifecycle', 'download-backup', '--backup', 'b1'], { agent: OWNER_AGENT, cwd: d });
  assert(r.code === 0, `download-backup to file succeeds; ${said(r)}`);
  const j = json(r.stdout);
  assert(j && j.success === true && j.file === outTar && j.bytes === SAMPLE_TAR.length && j.contentType === 'application/x-tar' && j.name === 'tapestry-backup-b1.tar',
    `JSON summary on stdout; got ${show(j)}`);
  assert(fs.existsSync(outTar), 'target file exists');
  assert(fs.readFileSync(outTar).equals(SAMPLE_TAR), 'downloaded tar matches byte for byte');
  assert((fs.statSync(outTar).mode & 0o777) === 0o600, `downloaded file is 0600; got ${(fs.statSync(outTar).mode & 0o777).toString(8)}`);
  assert(fs.readdirSync(d).length === 1, `no leftover temp files beside target; found ${show(fs.readdirSync(d))}`);

  // Also works for export file (owner-and-admins, application/json) as admin!
  const outJson = path.join(d, 'graph.json');
  const ex = await cli(['--output=graph.json', 'export', 'file', '--graph', 'my-tapestry'], { agent: ADMIN_AGENT, cwd: d });
  assert(ex.code === 0, `admin export file to --output succeeds; ${said(ex)}`);
  const exJson = JSON.parse(fs.readFileSync(outJson, 'utf8'));
  assert(exJson.format === 'tapestry-graph-file' && exJson.graph === 'my-tapestry', `exported JSON file valid; got ${show(exJson)}`);
});

// ── CF4: download to a pipe (stdout) and TTY refusal ──────────────────────────────────────────────────────────────

test('CF4: download to a pipe writes raw bytes alone to stdout (omitted or --output -); refuses a terminal with exit 2', async () => {
  await ready();
  const piped = await cli(['lifecycle', 'download-backup', '--backup', 'b1'], { agent: OWNER_AGENT, binaryStdout: true });
  assert(piped.code === 0 && piped.stderr === '' && piped.stdout.equals(SAMPLE_TAR),
    `piped stdout equals tar byte for byte; code=${piped.code}, len=${piped.stdout.length}, err=${show(piped.stderr)}`);

  const dash = await cli(['--output', '-', 'lifecycle', 'download-backup', '--backup', 'b1'], { agent: OWNER_AGENT, binaryStdout: true });
  assert(dash.code === 0 && dash.stderr === '' && dash.stdout.equals(SAMPLE_TAR),
    `--output - equals tar byte for byte; code=${dash.code}, len=${dash.stdout.length}, err=${show(dash.stderr)}`);

  // Terminal refusal via main() directly with isTTY stdout
  const { main } = require(EXT_MAIN);
  let out = '', err = '';
  const ttyOut = { isTTY: true, write: (s) => { out += s; } };
  const m = INST.mark();
  const code = await main(
    ['lifecycle', 'download-backup', '--backup', 'b1'],
    { stdout: ttyOut, stderr: { write: (s) => { err += s; } } },
    { PATH: process.env.PATH, HOME: BASE_HOME, TAPESTRY_HOME: OWNER_AGENT.home, ...OWNER_AGENT.env },
  );
  assert(code === 2 && out === '' && /terminal/i.test(err) && /--output/.test(err),
    `TTY stdout refused with exit 2 mentioning --output; exit ${code}, out=${show(out)}, err=${show(err)}`);
  assert(!INST.since(m).some((x) => x.path === '/api/tapestry/lifecycle/download-backup'), 'nothing sent to download route on TTY');
});

// ── CF5: both sign-in paths, profiles, and 401 retry ──────────────────────────────────────────────────────────────

test('CF5: both sign-in paths (key file / env secret, and external signer), named profiles, and expired-session 401 retry work for upload and download', async () => {
  await ready();
  const d = tmp('cf5-');
  const tarFile = path.join(d, 'up.tar');
  fs.writeFileSync(tarFile, SAMPLE_TAR);

  // 1. External signer (TAPESTRY_SIGNER + TAPESTRY_PUBKEY) — upload from file, upload from stdin, download to file, download to pipe
  const signerCmd = fakeSigner(OWNER);
  const signerHome = newHome();
  const signerEnv = { TAPESTRY_INSTANCE: INST.url, TAPESTRY_SIGNER: signerCmd, TAPESTRY_PUBKEY: OWNER.npub };

  const su1 = await cli(['--file-body', tarFile, 'lifecycle', 'upload-backup'], { home: signerHome, env: signerEnv });
  assert(su1.code === 0 && json(su1.stdout).data.sha256 === sha256(SAMPLE_TAR), `signer upload file; ${said(su1)}`);
  const su2 = await cli(['--file-body', '-', 'lifecycle', 'upload-backup'], { home: signerHome, env: signerEnv, stdin: { buf: SAMPLE_TAR } });
  assert(su2.code === 0 && json(su2.stdout).data.sha256 === sha256(SAMPLE_TAR), `signer upload stdin; ${said(su2)}`);
  const sd1Path = path.join(d, 'signer-dl.tar');
  const sd1 = await cli(['--output', sd1Path, 'lifecycle', 'download-backup', '--backup', 'b1'], { home: signerHome, env: signerEnv });
  assert(sd1.code === 0 && fs.readFileSync(sd1Path).equals(SAMPLE_TAR), `signer download file; ${said(sd1)}`);
  const sd2 = await cli(['lifecycle', 'download-backup', '--backup', 'b1'], { home: signerHome, env: signerEnv, binaryStdout: true });
  assert(sd2.code === 0 && sd2.stdout.equals(SAMPLE_TAR), `signer download pipe; code=${sd2.code}`);

  // 2. Named profile (--profile ownerprof)
  const profHome = newHome();
  fs.mkdirSync(path.join(profHome, 'keys'), { recursive: true, mode: 0o700 });
  const profKey = path.join(profHome, 'keys', 'ownerprof');
  fs.writeFileSync(profKey, `${OWNER.nsec}${NL}`);
  fs.chmodSync(profKey, 0o600);
  fs.writeFileSync(path.join(profHome, 'config.json'), JSON.stringify({
    instance: INST.url,
    profiles: { ownerprof: { keyFile: 'keys/ownerprof' } },
  }));
  const profOut = path.join(d, 'prof-dl.tar');
  const pd = await cli(['--profile', 'ownerprof', '--output', profOut, 'lifecycle', 'download-backup', '--backup', 'b1'], { home: profHome, env: {} });
  assert(pd.code === 0 && fs.readFileSync(profOut).equals(SAMPLE_TAR), `profile download; ${said(pd)}`);
  const pu = await cli(['--profile', 'ownerprof', '--file-body', tarFile, 'lifecycle', 'upload-backup'], { home: profHome, env: {} });
  assert(pu.code === 0 && json(pu.stdout).data.sha256 === sha256(SAMPLE_TAR), `profile upload; ${said(pu)}`);

  // 3. Expired session 401 recovery on upload and download
  await control(INST, 'POST', '/forget');
  const retryUp = await cli(['--file-body', tarFile, 'lifecycle', 'upload-backup'], { agent: OWNER_AGENT });
  assert(retryUp.code === 0 && json(retryUp.stdout).data.sha256 === sha256(SAMPLE_TAR), `upload after session forget; ${said(retryUp)}`);
  await control(INST, 'POST', '/forget');
  const retryDlPath = path.join(d, 'retry-dl.tar');
  const retryDl = await cli(['--output', retryDlPath, 'lifecycle', 'download-backup', '--backup', 'b1'], { agent: OWNER_AGENT });
  assert(retryDl.code === 0 && fs.readFileSync(retryDlPath).equals(SAMPLE_TAR), `download after session forget; ${said(retryDl)}`);
});

// ── CF6: readable admin refusal for owner-only file operations ────────────────────────────────────────────────────

test('CF6: an admin calling owner-only file operations gets a readable refusal (omitted from list, or direct 403)', async () => {
  await ready();
  const d = tmp('cf6-');
  const f = path.join(d, 'b.tar');
  fs.writeFileSync(f, SAMPLE_TAR);
  const out = path.join(d, 'out.tar');

  for (const argv of [
    ['--output', out, 'lifecycle', 'download-backup', '--backup', 'b1'],
    ['--file-body', f, 'lifecycle', 'upload-backup'],
    ['--file-body', f, 'import', 'file'],
  ]) {
    const r = await cli(argv, { agent: ADMIN_AGENT });
    assert(r.code === 2 && r.stdout === '' && /owner/i.test(r.stderr), `admin refused cleanly for ${argv.join(' ')}; ${said(r)}`);
    assert(!fs.existsSync(out), 'no output file created');
  }

  // Direct 403 not-allowed from fault server (e.g. if listed then revoked): exit 1, JSON on stdout, readable stderr, no file created
  const fa = { home: newHome(), env: { TAPESTRY_INSTANCE: FAULT.url, TAPESTRY_KEY_FILE: OWNER_AGENT.keyFile } };
  const dl403 = await cli(['--output', out, 'fault', 'dl', '--mode', 'forbidden-403'], { agent: fa });
  assert(dl403.code === 1 && json(dl403.stdout) && json(dl403.stdout).code === 'not-allowed' && !fs.existsSync(out), `direct 403 download; ${said(dl403)}`);
  const ul403 = await cli(['--file-body', f, 'fault', 'ul', '--mode', 'forbidden-403'], { agent: fa });
  assert(ul403.code === 1 && json(ul403.stdout) && json(ul403.stdout).code === 'not-allowed' && /owner/i.test(ul403.stderr), `direct 403 upload; ${said(ul403)}`);
});

// ── CF7: upload failures (missing, folder, unreadable, empty, over cap) ───────────────────────────────────────────

test('CF7: missing file, folder, unreadable file, empty file/stdin, and over-cap file/stdin each fail exit 2 without sending a bad upload', async () => {
  await ready();
  const d = tmp('cf7-');
  const empty = path.join(d, 'empty.bin');
  const locked = path.join(d, 'locked.bin');
  const over = path.join(d, 'over.bin');
  const folder = path.join(d, 'subdir');
  fs.writeFileSync(empty, Buffer.alloc(0));
  fs.writeFileSync(locked, Buffer.from('secret'));
  fs.writeFileSync(over, Buffer.alloc(1025, 0x61));
  fs.mkdirSync(folder);

  const m = INST.mark();
  const missing = await cli(['--file-body', path.join(d, 'nope.bin'), 'graph', 'small-upload'], { agent: ADMIN_AGENT });
  assert(missing.code === 2 && missing.stdout === '' && /no such file/i.test(missing.stderr), `missing file; ${said(missing)}`);

  const isDir = await cli(['--file-body', folder, 'graph', 'small-upload'], { agent: ADMIN_AGENT });
  assert(isDir.code === 2 && isDir.stdout === '' && /folder/i.test(isDir.stderr), `folder; ${said(isDir)}`);

  if (!isRoot()) {
    fs.chmodSync(locked, 0o000);
    const perm = await cli(['--file-body', locked, 'graph', 'small-upload'], { agent: ADMIN_AGENT });
    fs.chmodSync(locked, 0o600);
    assert(perm.code === 2 && perm.stdout === '' && /permission denied/i.test(perm.stderr), `unreadable file; ${said(perm)}`);
  }

  const emptyF = await cli(['--file-body', empty, 'graph', 'small-upload'], { agent: ADMIN_AGENT });
  assert(emptyF.code === 2 && emptyF.stdout === '' && /empty/i.test(emptyF.stderr), `empty file; ${said(emptyF)}`);

  const emptyIn = await cli(['--file-body', '-', 'graph', 'small-upload'], { agent: ADMIN_AGENT, stdin: { buf: Buffer.alloc(0) } });
  assert(emptyIn.code === 2 && emptyIn.stdout === '' && /empty/i.test(emptyIn.stderr), `empty stdin; ${said(emptyIn)}`);

  const overF = await cli(['--file-body', over, 'graph', 'small-upload'], { agent: ADMIN_AGENT });
  assert(overF.code === 2 && overF.stdout === '' && /1,024|1024/.test(overF.stderr), `over-cap file; ${said(overF)}`);

  assert(!INST.since(m).some((x) => x.path === '/api/tapestry/graph/small-upload'), 'none of the pre-flight failures reached small-upload');

  // Piped stdin over cap (multi-chunk so streaming limit trips even after chunk 1!)
  const overIn = await cli(['--file-body', '-', 'graph', 'small-upload'], {
    agent: ADMIN_AGENT,
    stdin: {
      write: (s) => {
        s.write(Buffer.alloc(512, 0x61));
        setTimeout(() => s.end(Buffer.alloc(600, 0x62)), 20);
      },
    },
  });
  assert(overIn.code === 2 && overIn.stdout === '' && /1,024|1024/.test(overIn.stderr), `over-cap piped stdin; ${said(overIn)}`);
});

// ── CF8: existing target file & --overwrite ───────────────────────────────────────────────────────────────────────

test('CF8: existing target file is never overwritten unless --overwrite is given; a folder target is always refused', async () => {
  await ready();
  const d = tmp('cf8-');
  const existing = path.join(d, 'keep.tar');
  const keepBytes = Buffer.from('original-precious-data');
  fs.writeFileSync(existing, keepBytes);
  const folder = path.join(d, 'afolder');
  fs.mkdirSync(folder);

  const m = INST.mark();
  const refused = await cli(['--output', existing, 'lifecycle', 'download-backup', '--backup', 'b1'], { agent: OWNER_AGENT });
  assert(refused.code === 2 && refused.stdout === '' && /already exists/i.test(refused.stderr) && /--overwrite/.test(refused.stderr),
    `existing target refused; ${said(refused)}`);
  assert(fs.readFileSync(existing).equals(keepBytes), 'existing file untouched');
  assert(!INST.since(m).some((x) => x.path === '/api/tapestry/lifecycle/download-backup'), 'did not call download route');

  const dirRefused = await cli(['--output', folder, '--overwrite', 'lifecycle', 'download-backup', '--backup', 'b1'], { agent: OWNER_AGENT });
  assert(dirRefused.code === 2 && /folder/i.test(dirRefused.stderr), `folder target refused even with --overwrite; ${said(dirRefused)}`);

  const replaced = await cli(['--output', existing, '--overwrite', 'lifecycle', 'download-backup', '--backup', 'b1'], { agent: OWNER_AGENT });
  assert(replaced.code === 0 && fs.readFileSync(existing).equals(SAMPLE_TAR), `--overwrite replaces file; ${said(replaced)}`);
  assert(fs.readdirSync(d).filter((n) => n.endsWith('.tmp')).length === 0, 'no temp files left');

  const bareOverwrite = await cli(['--overwrite', 'lifecycle', 'download-backup', '--backup', 'b1'], { agent: OWNER_AGENT });
  assert(bareOverwrite.code === 2 && /--overwrite/.test(bareOverwrite.stderr) && /--output/.test(bareOverwrite.stderr), `bare --overwrite refused; ${said(bareOverwrite)}`);
  const dashOverwrite = await cli(['--output', '-', '--overwrite', 'lifecycle', 'download-backup', '--backup', 'b1'], { agent: OWNER_AGENT });
  assert(dashOverwrite.code === 2 && /--overwrite/.test(dashOverwrite.stderr), `--output - --overwrite refused; ${said(dashOverwrite)}`);
});

// ── CF9: connection drops halfway each way ────────────────────────────────────────────────────────────────────────

test('CF9: connection dropping halfway on download (Content-Length, chunked, --overwrite, pipe) or upload exits 3 and leaves no half file; a saved answer with no length and no chunking is refused', async () => {
  await ready();
  const d = tmp('cf9-');
  const fa = { home: newHome(), env: { TAPESTRY_INSTANCE: FAULT.url, TAPESTRY_KEY_FILE: OWNER_AGENT.keyFile } };

  // Download drops halfway (Content-Length)
  const t1 = path.join(d, 'drop-cl.tar');
  const r1 = await cli(['--output', t1, 'fault', 'dl', '--mode', 'drop-cl'], { agent: fa });
  assert(r1.code === 3 && r1.stdout === '' && !fs.existsSync(t1), `drop-cl exits 3 and creates no target; ${said(r1)}`);
  assert(fs.readdirSync(d).length === 0, `no temp file left after drop-cl; found ${show(fs.readdirSync(d))}`);

  // Download drops halfway (chunked)
  const t2 = path.join(d, 'drop-chunked.tar');
  const r2 = await cli(['--output', t2, 'fault', 'dl', '--mode', 'drop-chunked'], { agent: fa });
  assert(r2.code === 3 && r2.stdout === '' && !fs.existsSync(t2), `drop-chunked exits 3 and creates no target; ${said(r2)}`);
  assert(fs.readdirSync(d).length === 0, `no temp file left after drop-chunked; found ${show(fs.readdirSync(d))}`);

  // Download drops halfway WITH --overwrite: existing file MUST survive untouched!
  const t3 = path.join(d, 'keep-on-drop.tar');
  const orig = Buffer.from('must-survive-drop');
  fs.writeFileSync(t3, orig);
  const r3 = await cli(['--output', t3, '--overwrite', 'fault', 'dl', '--mode', 'drop-cl'], { agent: fa });
  assert(r3.code === 3 && fs.readFileSync(t3).equals(orig), `--overwrite preserves original file on drop; ${said(r3)}`);
  assert(fs.readdirSync(d).filter((n) => n.endsWith('.tmp')).length === 0, 'no temp file left after overwrite drop');

  // Download to pipe drops halfway
  const r4 = await cli(['fault', 'dl', '--mode', 'drop-cl'], { agent: fa, binaryStdout: true });
  assert(r4.code === 3 && r4.stderr.trim().length > 0, `piped download drop exits 3 with stderr; code=${r4.code}, err=${show(r4.stderr)}`);

  // Clean chunked download still succeeds
  const tOk = path.join(d, 'ok-chunked.tar');
  const rOk = await cli(['--output', tOk, 'fault', 'dl', '--mode', 'ok-chunked'], { agent: fa });
  assert(rOk.code === 0 && fs.readFileSync(tOk, 'utf8') === 'chunked-tar-payload-1234567890', `clean chunked download succeeds; ${said(rOk)}`);

  // Upload drops halfway
  const big = path.join(d, 'big.tar');
  fs.writeFileSync(big, Buffer.alloc(1024 * 1024, 0x42));
  const r5 = await cli(['--file-body', big, 'fault', 'ul', '--mode', 'drop-mid'], { agent: fa });
  assert(r5.code === 3 && r5.stdout === '' && CLOSED_WHILE_SENDING.test(r5.stderr) && r5.stderr.includes('tapestry fault ul --help'),
    `upload drop exits 3, says the connection closed while sending and points to the operation's help; ${said(r5)}`);

  // A file answer with no Content-Length and no chunked encoding, cut by a clean close: refused, nothing saved.
  const t6 = path.join(d, 'nolen.tar');
  const r6 = await cli(['--output', t6, 'fault', 'dl', '--mode', 'nolen-clean'], { agent: fa });
  assert(r6.code === 3 && r6.stdout === '' && /declared no length/i.test(r6.stderr) && !fs.existsSync(t6),
    `a close-delimited file answer is refused under --output; ${said(r6)}`);
  assert(fs.readdirSync(d).filter((n) => n.endsWith('.tmp')).length === 0, `no temp file left after nolen-clean; found ${show(fs.readdirSync(d))}`);
});

// ── CF10: wrong content type & proxy 413 ──────────────────────────────────────────────────────────────────────────

test('CF10: wrong Content-Type on download exits 3 with no file written; 415 JSON on upload exits 1; 413 HTML proxy exits 3', async () => {
  await ready();
  const d = tmp('cf10-');
  const fa = { home: newHome(), env: { TAPESTRY_INSTANCE: FAULT.url, TAPESTRY_KEY_FILE: OWNER_AGENT.keyFile } };

  for (const mode of ['wrong-html', 'wrong-json']) {
    const out = path.join(d, `${mode}.tar`);
    const r = await cli(['--output', out, 'fault', 'dl', '--mode', mode], { agent: fa });
    assert(r.code === 3 && r.stdout === '' && /content-type/i.test(r.stderr) && !fs.existsSync(out), `${mode}: exit 3 naming Content-Type, no file; ${said(r)}`);
  }
  assert(fs.readdirSync(d).length === 0, `no temp files left; found ${show(fs.readdirSync(d))}`);

  const f = path.join(d, 'small.tar');
  fs.writeFileSync(f, Buffer.from('hello'));
  const r415 = await cli(['--file-body', f, 'fault', 'ul', '--mode', 'wrong-ct-415'], { agent: fa });
  assert(r415.code === 1 && json(r415.stdout) && json(r415.stdout).code === 'wrong-content-type', `415 JSON refusal exits 1; ${said(r415)}`);

  const r413 = await cli(['--file-body', f, 'fault', 'ul', '--mode', 'proxy-413-html'], { agent: fa });
  assert(r413.code === 3 && r413.stdout === '' && /413/.test(r413.stderr) && /too large/i.test(r413.stderr), `proxy 413 HTML exits 3; ${said(r413)}`);
});

// ── CF11: JSON refusal in the middle of a file operation ──────────────────────────────────────────────────────────

test('CF11: JSON refusal on download (404/413) exits 1 with the instance JSON; mid-upload (422 while streaming 4 MiB) exits 1 with the refusal JSON', async () => {
  await ready();
  const d = tmp('cf11-');
  const out = path.join(d, 'should-not-exist.tar');

  const r404 = await cli(['--output', out, 'lifecycle', 'download-backup', '--backup', 'missing'], { agent: OWNER_AGENT });
  assert(r404.code === 1 && json(r404.stdout) && json(r404.stdout).code === 'unknown-backup' && !fs.existsSync(out), `404 JSON on download; ${said(r404)}`);

  const r413 = await cli(['--output', out, 'lifecycle', 'download-backup', '--backup', 'huge'], { agent: OWNER_AGENT });
  assert(r413.code === 1 && json(r413.stdout) && json(r413.stdout).code === 'too-large' && !fs.existsSync(out), `413 JSON on download is exit 1 Refused; ${said(r413)}`);

  const badEx = await cli(['--output', out, 'export', 'file', '--graph', 'bad'], { agent: ADMIN_AGENT });
  assert(badEx.code === 1 && json(badEx.stdout) && json(badEx.stdout).code === 'not-a-tapestry' && !fs.existsSync(out), `400 JSON on export file; ${said(badEx)}`);
  assert(fs.readdirSync(d).length === 0, 'no temp files left on JSON refusals');

  // Mid-upload JSON refusal while streaming 4 MiB (within the instance's 8 MiB drain bound): must deliver the refusal.
  const midFile = path.join(d, 'four-mb.bin');
  fs.writeFileSync(midFile, Buffer.alloc(4 * 1024 * 1024, 0x5a));
  const mid = await cli(['--file-body', midFile, 'graph', 'mid-refuse-upload'], { agent: ADMIN_AGENT });
  assert(mid.code === 1 && json(mid.stdout) && json(mid.stdout).code === 'not-a-backup',
    `mid-upload 422 within drain bound must deliver the instance's refusal (exit 1); ${said(mid)}`);

  // End-of-upload JSON refusal
  const badTar = path.join(d, 'bad.tar');
  fs.writeFileSync(badTar, Buffer.from('BAD-BACKUP-bytes'));
  const badUp = await cli(['--file-body', badTar, 'lifecycle', 'upload-backup'], { agent: OWNER_AGENT });
  assert(badUp.code === 1 && json(badUp.stdout) && json(badUp.stdout).code === 'not-a-backup', `upload 422 refusal; ${said(badUp)}`);
});

// ── CF12: redirects never followed ────────────────────────────────────────────────────────────────────────────────

test('CF12: 302 redirects on download and upload are refused with exit 3, naming target, and nothing reaches the trap', async () => {
  await ready();
  const d = tmp('cf12-');
  const fa = { home: newHome(), env: { TAPESTRY_INSTANCE: FAULT.url, TAPESTRY_KEY_FILE: OWNER_AGENT.keyFile } };
  const f = path.join(d, 'f.tar');
  const out = path.join(d, 'out.tar');
  fs.writeFileSync(f, Buffer.from('hello'));

  const hitsBefore = FAULT.trapHits();
  const dl = await cli(['--output', out, 'fault', 'dl', '--mode', 'redirect'], { agent: fa });
  assert(dl.code === 3 && dl.stdout === '' && dl.stderr.includes(FAULT.trapUrl) && !fs.existsSync(out), `download redirect refused; ${said(dl)}`);
  const ul = await cli(['--file-body', f, 'fault', 'ul', '--mode', 'redirect'], { agent: fa });
  assert(ul.code === 3 && ul.stdout === '' && ul.stderr.includes(FAULT.trapUrl), `upload redirect refused; ${said(ul)}`);
  assert(FAULT.trapHits() === hitsBefore, `nothing reached redirect trap; got ${FAULT.trapHits() - hitsBefore} hits`);
});

// ── CF13: idle / silence timeout ──────────────────────────────────────────────────────────────────────────────────

test('CF13: TAPESTRY_TIMEOUT measures silence: stalled transfers fail and clean up, while active transfers longer than TAPESTRY_TIMEOUT succeed', async () => {
  await ready();
  const d = tmp('cf13-');

  // 1. Stalled download fails at ~1s and cleans up temp file
  const stallOut = path.join(d, 'stall.bin');
  const stallDl = await cli(['--output', stallOut, 'graph', 'stall-download', '--stallMs', '6000'], {
    agent: ADMIN_AGENT, env: { TAPESTRY_TIMEOUT: '1' }, timeoutMs: 20000,
  });
  assert(stallDl.code === 3 && /time/i.test(stallDl.stderr) && stallDl.ms < 5000 && !fs.existsSync(stallOut),
    `stalled download times out cleanly; ${said(stallDl)} (${stallDl.ms} ms)`);
  assert(fs.readdirSync(d).filter((n) => n.endsWith('.tmp')).length === 0, 'temp file removed on timeout');

  // 2. Active trickled download (> 2.2s total with 300ms gaps, TAPESTRY_TIMEOUT=1) SUCCEEDS!
  const trickleOut = path.join(d, 'trickle.bin');
  const trickleDl = await cli(['--output', trickleOut, 'graph', 'trickle-download', '--chunks', '8', '--delayMs', '300'], {
    agent: ADMIN_AGENT, env: { TAPESTRY_TIMEOUT: '1' }, timeoutMs: 20000,
  });
  assert(trickleDl.code === 0 && trickleDl.ms >= 1800 && fs.statSync(trickleOut).size === 8 * 16,
    `active download longer than TAPESTRY_TIMEOUT succeeds; ${said(trickleDl)} (${trickleDl.ms} ms)`);

  // 3. Stalled upload response fails at ~1s
  const fa = { home: newHome(), env: { TAPESTRY_INSTANCE: FAULT.url, TAPESTRY_KEY_FILE: OWNER_AGENT.keyFile, TAPESTRY_TIMEOUT: '1' } };
  const small = path.join(d, 'small.tar');
  fs.writeFileSync(small, Buffer.from('hello'));
  const stallUl = await cli(['--file-body', small, 'fault', 'ul', '--mode', 'stall-response'], { agent: fa, timeoutMs: 20000 });
  assert(stallUl.code === 3 && /time/i.test(stallUl.stderr) && stallUl.ms < 5000,
    `stalled upload times out; ${said(stallUl)} (${stallUl.ms} ms)`);

  // 4. Active trickled upload from stdin (> 2s total with 300ms gaps, TAPESTRY_TIMEOUT=1) SUCCEEDS!
  const chunks = Array.from({ length: 8 }, (_, i) => Buffer.alloc(1024, 0x30 + i));
  const wantHash = sha256(Buffer.concat(chunks));
  const trickleUl = await cli(['--file-body', '-', 'fault', 'ul', '--mode', 'slow-ok'], {
    agent: fa,
    timeoutMs: 20000,
    stdin: {
      write: (s) => {
        let i = 0;
        const step = () => {
          if (i >= chunks.length) { s.end(); return; }
          s.write(chunks[i++]);
          setTimeout(step, 300);
        };
        step();
      },
    },
  });
  assert(trickleUl.code === 0 && trickleUl.ms >= 1800 && json(trickleUl.stdout) && json(trickleUl.stdout).data.sha256 === wantHash,
    `active upload longer than TAPESTRY_TIMEOUT succeeds; ${said(trickleUl)} (${trickleUl.ms} ms)`);
});

// ── CF14: guarded files never sent by --file-body ─────────────────────────────────────────────────────────────────

test('CF14: --file-body never sends files in TAPESTRY_HOME or any key file (direct, symlink, hard link, or redirected stdin)', async () => {
  await ready();
  // Ensure OWNER_AGENT home has sessions.json
  const who = await cli(['whoami'], { agent: OWNER_AGENT });
  assert(who.code === 0, `whoami; ${said(who)}`);
  const d = tmp('cf14-');
  const sym = path.join(d, 'sym.key');
  const hard = path.join(d, 'hard.key');
  fs.symlinkSync(OWNER_AGENT.keyFile, sym);
  fs.linkSync(OWNER_AGENT.keyFile, hard);

  const m = INST.mark();
  for (const p of [OWNER_AGENT.keyFile, path.join(OWNER_AGENT.home, 'sessions.json'), sym, hard]) {
    const r = await cli(['--file-body', p, 'lifecycle', 'upload-backup'], { agent: OWNER_AGENT });
    assert(r.code === 2 && r.stdout === '' && /home or is its key file/i.test(r.stderr), `guarded path ${p} refused; ${said(r)}`);
  }
  const redirected = await cli(['--file-body', '-', 'lifecycle', 'upload-backup'], { agent: OWNER_AGENT, stdin: { file: OWNER_AGENT.keyFile } });
  assert(redirected.code === 2 && redirected.stdout === '' && /home or is its key file/i.test(redirected.stderr), `guarded stdin refused; ${said(redirected)}`);
  assert(!INST.since(m).some((x) => x.path === '/api/tapestry/lifecycle/upload-backup'), 'no guarded file reached upload route');
});

// ── CF15: flag validation & CLI rules ─────────────────────────────────────────────────────────────────────────────

test('CF15: flag validation rejects wrong operations, missing --file-body, CLI own commands, duplicates, and --all-pages; --help touches nothing', async () => {
  await ready();
  const d = tmp('cf15-');
  const f = path.join(d, 'f.bin');
  fs.writeFileSync(f, Buffer.from('abc'));
  const out = path.join(d, 'out.bin');

  const cases = [
    ['--file-body on non-file op', ['--file-body', f, 'graph', 'echo-inputs'], ADMIN_AGENT],
    ['--output on non-file op', ['--output', out, 'graph', 'echo-inputs'], ADMIN_AGENT],
    ['missing --file-body on file-body op', ['lifecycle', 'upload-backup'], OWNER_AGENT],
    ['--file-body on own command', ['--file-body', f, 'whoami'], OWNER_AGENT],
    ['--output on own command', ['--output', out, 'whoami'], OWNER_AGENT],
    ['--output on group listing', ['--output', out, 'lifecycle'], OWNER_AGENT],
    ['--file-body no value', ['--file-body'], OWNER_AGENT],
    ['--file-body empty value', ['--file-body=', 'lifecycle', 'upload-backup'], OWNER_AGENT],
    ['--output no value', ['--output'], OWNER_AGENT],
    ['--output empty value', ['--output=', 'lifecycle', 'download-backup'], OWNER_AGENT],
    ['duplicate --file-body', ['--file-body', f, '--file-body', f, 'lifecycle', 'upload-backup'], OWNER_AGENT],
    ['duplicate --output', ['--output', out, '--output', out, 'lifecycle', 'download-backup'], OWNER_AGENT],
    ['--overwrite with value', ['--output', out, '--overwrite=yes', 'lifecycle', 'download-backup'], OWNER_AGENT],
    ['--all-pages on file download', ['--all-pages', '--output', out, 'lifecycle', 'download-backup', '--backup', 'b1'], OWNER_AGENT],
    ['--all-pages on file upload', ['--all-pages', '--file-body', f, 'lifecycle', 'upload-backup'], OWNER_AGENT],
  ];
  for (const [why, argv, agent] of cases) {
    const r = await cli(argv, { agent });
    assert(r.code === 2 && r.stdout === '' && r.stderr.trim().length > 0, `${why}: exit 2, empty stdout; ${said(r)}`);
  }

  // --help with --file-body / --output touches no file and runs nothing
  const h1 = await cli(['--file-body', path.join(d, 'missing.bin'), 'lifecycle', 'upload-backup', '--help'], { agent: OWNER_AGENT });
  assert(h1.code === 0 && h1.stdout.includes('--file-body') && h1.stdout.includes('application/x-tar'), `upload --help names --file-body and content type; ${said(h1)}`);
  const h2 = await cli(['--output', out, 'lifecycle', 'download-backup', '--help'], { agent: OWNER_AGENT });
  assert(h2.code === 0 && h2.stdout.includes('--output') && h2.stdout.includes('--overwrite') && h2.stdout.includes('application/x-tar') && !fs.existsSync(out),
    `download --help names --output, --overwrite and content type; ${said(h2)}`);
});

// ── CF16: 200 MB stream both ways, memory measured and capped ─────────────────────────────────────────────────────

test('CF16: 200 MB upload and 200 MB download stream in constant memory (RSS < 185 MiB, heap < 50 MiB, ArrayBuffers < 110 MiB) with exact SHA-256', async () => {
  await ready();
  const d = tmp('cf16-');
  const srcPath = path.join(d, 'two-hundred-mb.bin');
  const dstPath = path.join(d, 'downloaded-200mb.bin');
  const upProbe = path.join(d, 'mem-up.json');
  const dlProbe = path.join(d, 'mem-dl.json');

  // Generate 200 MB file using 1 MiB blocks while computing SHA-256 (low memory in test too)
  const block = Buffer.alloc(1024 * 1024);
  for (let i = 0; i < block.length; i++) block[i] = (i * 31 + 17) & 0xff;
  const expectedHash = crypto.createHash('sha256');
  const fd = fs.openSync(srcPath, 'w');
  try {
    for (let i = 0; i < 200; i++) {
      fs.writeSync(fd, block, 0, block.length);
      expectedHash.update(block);
    }
  } finally {
    fs.closeSync(fd);
  }
  const wantSha = expectedHash.digest('hex');

  try {
    // 200 MB upload
    const up = await cli(['--file-body', srcPath, 'graph', 'stream-upload'], { agent: ADMIN_AGENT, memProbe: upProbe, timeoutMs: 120000 });
    assert(up.code === 0, `200 MB upload succeeds; ${said(up)}`);
    const uj = json(up.stdout);
    assert(uj && uj.success === true && uj.data.bytes === TWO_HUNDRED_MB && uj.data.sha256 === wantSha,
      `200 MB upload exact bytes and sha256; got ${show(uj)}`);
    const upMem = JSON.parse(fs.readFileSync(upProbe, 'utf8'));
    assert(upMem.maxRssBytes < RSS_CAP_BYTES && upMem.peakHeapBytes < HEAP_CAP_BYTES && upMem.peakArrayBuffersBytes < AB_CAP_BYTES,
      `200 MB upload memory capped (maxRSS ${(upMem.maxRssBytes / 1048576).toFixed(1)} MiB, peakRSS ${(upMem.peakRssBytes / 1048576).toFixed(1)} MiB, peakHeap ${(upMem.peakHeapBytes / 1048576).toFixed(1)} MiB, peakAB ${(upMem.peakArrayBuffersBytes / 1048576).toFixed(1)} MiB)`);

    // 200 MB download
    const dl = await cli(['--output', dstPath, 'graph', 'stream-download', '--bytes', String(TWO_HUNDRED_MB)], { agent: ADMIN_AGENT, memProbe: dlProbe, timeoutMs: 120000 });
    assert(dl.code === 0, `200 MB download succeeds; ${said(dl)}`);
    const dj = json(dl.stdout);
    assert(dj && dj.success === true && dj.bytes === TWO_HUNDRED_MB && fs.statSync(dstPath).size === TWO_HUNDRED_MB,
      `200 MB download exact size; got ${show(dj)}`);
    // stream-download uses the exact same deterministic 64 KiB pattern repeated to 200 MiB (1 MiB is 16 * 64 KiB -> identical SHA-256!)
    const gotSha = await sha256File(dstPath);
    assert(gotSha === wantSha, `200 MB download sha256 matches (${gotSha} vs ${wantSha})`);
    const dlMem = JSON.parse(fs.readFileSync(dlProbe, 'utf8'));
    assert(dlMem.maxRssBytes < RSS_CAP_BYTES && dlMem.peakHeapBytes < HEAP_CAP_BYTES && dlMem.peakArrayBuffersBytes < AB_CAP_BYTES,
      `200 MB download memory capped (maxRSS ${(dlMem.maxRssBytes / 1048576).toFixed(1)} MiB, peakRSS ${(dlMem.peakRssBytes / 1048576).toFixed(1)} MiB, peakHeap ${(dlMem.peakHeapBytes / 1048576).toFixed(1)} MiB, peakAB ${(dlMem.peakArrayBuffersBytes / 1048576).toFixed(1)} MiB)`);

    console.log(`        200 MB upload:   maxRSS=${(upMem.maxRssBytes / 1048576).toFixed(1)} MiB, peakRSS=${(upMem.peakRssBytes / 1048576).toFixed(1)} MiB, peakHeap=${(upMem.peakHeapBytes / 1048576).toFixed(1)} MiB, peakArrayBuffers=${(upMem.peakArrayBuffersBytes / 1048576).toFixed(1)} MiB (${up.ms} ms)`);
    console.log(`        200 MB download: maxRSS=${(dlMem.maxRssBytes / 1048576).toFixed(1)} MiB, peakRSS=${(dlMem.peakRssBytes / 1048576).toFixed(1)} MiB, peakHeap=${(dlMem.peakHeapBytes / 1048576).toFixed(1)} MiB, peakArrayBuffers=${(dlMem.peakArrayBuffersBytes / 1048576).toFixed(1)} MiB (${dl.ms} ms)`);
  } finally {
    fs.rmSync(srcPath, { force: true });
    fs.rmSync(dstPath, { force: true });
  }
});

// ── CF17: generic design, modularity, help & docs ─────────────────────────────────────────────────────────────────

test('CF17: generic design (no operation names in CLI code), modular files.js behind sendFile/receiveFile, and updated docs', async () => {
  await ready();
  const filesModPath = path.join(CLI_DIR, 'src/files.js');
  assert(fs.existsSync(filesModPath), 'clients/cli/src/files.js exists');
  const filesMod = require(filesModPath);
  assert(typeof filesMod.sendFile === 'function' && typeof filesMod.receiveFile === 'function', 'files.js exports sendFile and receiveFile');
  const instMod = require(path.join(CLI_DIR, 'src/instance.js'));
  assert(typeof instMod.sendFile === 'function' && typeof instMod.receiveFile === 'function', 'instance.js exposes sendFile and receiveFile');
  const cmds = require(path.join(CLI_DIR, 'src/commands.js'));
  assert(cmds.FILES && Object.isFrozen(cmds.FILES) && cmds.FILES.body === '--file-body' && cmds.FILES.output === '--output' && cmds.FILES.overwrite === '--overwrite',
    `commands.js exports frozen FILES; got ${show(cmds.FILES)}`);

  // No operation name or tar knowledge hardcoded in clients/cli/src/*.js
  const srcFiles = fs.readdirSync(path.join(CLI_DIR, 'src')).filter((f) => f.endsWith('.js'));
  for (const f of srcFiles) {
    const code = S.stripComments(fs.readFileSync(path.join(CLI_DIR, 'src', f), 'utf8'));
    for (const forbidden of ['download-backup', 'upload-backup', 'import file', 'export file', 'x-tar', 'tapestry-backup']) {
      assert(!code.includes(forbidden), `clients/cli/src/${f} must not hardcode ${show(forbidden)}`);
    }
  }

  // Help, README, SKILL.md, docs/STACK.md
  const h = await cli(['help'], { agent: OWNER_AGENT });
  assert(h.code === 0 && h.stdout.includes('--file-body') && h.stdout.includes('--output') && h.stdout.includes('--overwrite'),
    `tapestry help names file transfer flags; ${said(h)}`);
  const readme = fs.readFileSync(path.join(CLI_DIR, 'README.md'), 'utf8');
  assert(readme.includes('--file-body') && readme.includes('--output') && readme.includes('--overwrite'), 'README documents file transfer flags');
  const skill = fs.readFileSync(path.join(CLI_DIR, 'skill/SKILL.md'), 'utf8');
  assert(skill.includes('--file-body') && skill.includes('--output') && skill.includes('--overwrite'), 'SKILL.md documents file transfer flags');
  const stack = fs.readFileSync(path.join(ROOT, 'docs/STACK.md'), 'utf8');
  assert(!/Not built:\s*sending and receiving files/i.test(stack), 'docs/STACK.md no longer lists CLI file transfers as Not built');
});

// ── CF18: a file that grows while it is sent ──────────────────────────────────────────────────────────────────────

// The file changes right after the CLI's first read of it (test/helpers/cliFileBodyChange.js), so the change always
// lands part-way through the send, before the CLI reaches the file's end, whatever the machine's speed. The fault
// server answers as soon as it holds the whole declared body, as an instance does, so a CLI that hands over every byte
// it checked before it reads past them lets the instance act on the old size whole (story test-suite-hermeticity #9).

test('CF18: a file that grows while it is sent fails exit 3 naming the change, as one that shrinks does', async () => {
  await ready();
  const EIGHT_MIB = 8 * 1024 * 1024;
  const fa = { home: newHome(), env: { TAPESTRY_INSTANCE: FAULT.url, TAPESTRY_KEY_FILE: OWNER_AGENT.keyFile } };
  const cases = [
    { name: 'grows', by: 1024 * 1024, says: /changed size while uploading \(read more than the 8,388,608 bytes it held when checked\)/ },
    { name: 'shrinks', by: -4 * 1024 * 1024, says: /changed size while uploading \(sent 4,194,304 of 8,388,608 bytes\)/ },
  ];
  for (const c of cases) {
    const f = path.join(tmp('cf18-'), `${c.name}.tar`);
    fs.writeFileSync(f, Buffer.alloc(EIGHT_MIB, 0x47));
    const isThisUpload = (q) => q.method === 'POST' && q.path === '/api/tapestry/fault/ul' && /[?&]mode=answer-when-whole(&|$)/.test(q.url);
    const before = FAULT.requests().filter(isThisUpload).length;
    const ended = FAULT.uploadEnded();
    const r = await cli(['--file-body', f, 'fault', 'ul', '--mode', 'answer-when-whole'], {
      agent: fa,
      env: { NODE_OPTIONS: `--require "${CHANGE}"`, CLI_CHANGE_FILE: f, CLI_CHANGE_BYTES: String(c.by) },
    });
    // The server reports once the upload's request closes, which the CLI's exit ensures. A CLI that never sent it
    // (its preload failed to load, or sign-in broke) fails here, rather than leaving that report to wait forever.
    assert(FAULT.requests().filter(isThisUpload).length > before, `the CLI sent the upload of the file that ${c.name}; ${said(r)}`);
    const got = await ended;
    const marker = `${f}.changed`;
    const change = fs.existsSync(marker) ? json(fs.readFileSync(marker, 'utf8')) : null;
    assert(change && change.afterBytes > 0 && change.afterBytes < EIGHT_MIB && change.size === EIGHT_MIB + c.by,
      `the file that ${c.name} was changed right after the CLI's first read of it; marker ${show(change)}; ${said(r)}`);
    assert(got.declared === EIGHT_MIB && got.bytes > 0,
      `the upload of the file that ${c.name} reached the instance, declaring the size the CLI checked; got ${show(got)}`);
    assert(!got.whole && got.bytes < EIGHT_MIB,
      `the instance never held the whole body of the file that ${c.name}: it got ${got.bytes} of ${EIGHT_MIB} bytes, whole ${got.whole}; ${said(r)}`);
    assert(r.code === 3 && r.stdout === '' && c.says.test(r.stderr), `a file that ${c.name} fails exit 3 naming the change; ${said(r)}`);
  }
});

// ── CF19: a download stopped by a signal removes its temporary file ───────────────────────────────────────────────

test('CF19: a download stopped by SIGINT or SIGTERM leaves neither the target nor its temporary file', async () => {
  await ready();
  const fa = { home: newHome(), env: { TAPESTRY_INSTANCE: FAULT.url, TAPESTRY_KEY_FILE: OWNER_AGENT.keyFile } };
  for (const sig of ['SIGINT', 'SIGTERM']) {
    const d = tmp('cf19-');
    const out = path.join(d, 'stopped.tar');
    const r = await cli(['--output', out, 'fault', 'dl', '--mode', 'stall-cl'], {
      agent: fa,
      timeoutMs: 20000,
      onSpawn: (child) => {
        const poll = setInterval(() => {
          if (fs.readdirSync(d).some((n) => n.endsWith('.tmp'))) { clearInterval(poll); child.kill(sig); }
        }, 20);
        child.on('exit', () => clearInterval(poll));
      },
    });
    assert(!r.timedOut && r.signal === sig, `${sig} stops the download by that signal; signal ${r.signal}; ${said(r)}`);
    assert(fs.readdirSync(d).length === 0, `${sig}: no target and no temp file left; found ${show(fs.readdirSync(d))}`);
  }
});

// ── CF20: the fault server refuses an upload as an instance does ─────────────────────────────────────────────────
//
// An instance that refuses an upload answers, then reads the rest of the body, up to 8 MiB and 2 s, before it closes
// (ADR graph-operations-first-slice/0131). Closing with the body unread makes the kernel reset the connection, and the
// reset can throw the answer away before the sender reads it: CF6's 403 was lost that way (ledger row
// 2026-12-22-cf6-refusal-lost-to-reset). Each fault-server mode that answers an upload before reading its body must
// therefore refuse as the instance does, or the cases that use it test the CLI against something no instance does.
// These checks use a raw socket, so they see what the server does, not what the CLI makes of it.

const EARLY_ANSWER_MODES = [
  { mode: 'forbidden-403', status: 403, check: (a) => json(a.body) && json(a.body).code === 'not-allowed' },
  { mode: 'wrong-ct-415', status: 415, check: (a) => json(a.body) && json(a.body).code === 'wrong-content-type' },
  { mode: 'proxy-413-html', status: 413, check: (a) => /413 Request Entity Too Large/.test(a.body) },
  { mode: 'redirect', status: 302, check: (a) => String(a.headers.location || '').startsWith(FAULT.trapUrl) },
];
const CF6_FILE_BYTES = 128 * 1024 + 37;

/**
 * A raw upload to one fault-server mode, declaring `declared` bytes. It sends the request head alone, then reads the
 * answer. `answer` resolves to { status, headers, body, at } once the whole answer (by its Content-Length) is in, to
 * { ..., noLength: true } as soon as the head of an answer with no Content-Length is in, or to null if the connection
 * closes first. `state` says whether and when the server ended its side (FIN), the socket
 * closed, or an error such as ECONNRESET came, and how many body bytes went out. A guard destroys the socket after
 * `guardMs`, so no check can hang the suite.
 */
function rawUpload(mode, declared, { guardMs = 8000 } = {}) {
  const u = new URL(FAULT.url);
  const st = { ended: false, endedAt: null, closed: false, closedAt: null, error: null, guard: false, written: 0 };
  let resolveAnswer;
  const answer = new Promise((r) => { resolveAnswer = r; });
  let buf = Buffer.alloc(0);
  let parsed = null;
  const sock = net.connect(Number(u.port), u.hostname, () => {
    sock.write([
      `POST /api/tapestry/fault/ul?mode=${mode} HTTP/1.1`,
      `Host: ${u.host}`,
      'Content-Type: application/x-tar',
      `Content-Length: ${declared}`,
      'Cookie: connect.sid=fault-ok',
      '',
      '',
    ].join('\r\n'));
  });
  sock.on('data', (d) => {
    if (parsed && parsed.done) return;
    buf = Buffer.concat([buf, d]);
    if (!parsed) {
      const cut = buf.indexOf('\r\n\r\n');
      if (cut < 0) return;
      const lines = buf.subarray(0, cut).toString('latin1').split('\r\n');
      const headers = {};
      for (const line of lines.slice(1)) {
        const i = line.indexOf(':');
        if (i > 0) headers[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
      }
      parsed = { status: Number((lines[0].match(/^HTTP\/1\.[01] (\d{3})/) || [])[1]), headers, start: cut + 4, done: false };
    }
    const len = Number(parsed.headers['content-length']);
    if (parsed.headers['content-length'] === undefined) {
      // No length: the answer ends only when the connection does, so the sender can't know it has the whole answer
      // while the server still reads. An instance's refusal always says its length.
      parsed.done = true;
      resolveAnswer({ status: parsed.status, headers: parsed.headers, body: buf.subarray(parsed.start).toString('utf8'), noLength: true, at: Date.now() });
    } else if (Number.isFinite(len) && buf.length - parsed.start >= len) {
      parsed.done = true;
      resolveAnswer({ status: parsed.status, headers: parsed.headers, body: buf.subarray(parsed.start, parsed.start + len).toString('utf8'), at: Date.now() });
    }
  });
  sock.on('end', () => { st.ended = true; st.endedAt = Date.now(); });
  sock.on('error', (e) => { if (!st.error) st.error = e.code || e.message; });
  const closed = new Promise((resolve) => {
    sock.on('close', () => { st.closed = true; st.closedAt = Date.now(); resolveAnswer(null); resolve(); });
  });
  const guard = setTimeout(() => { st.guard = true; sock.destroy(); }, guardMs);
  guard.unref();
  sock.once('close', () => clearTimeout(guard));
  /** Write n more body bytes; resolves once they are handed to the kernel, or the socket is gone. */
  const send = (n) => new Promise((resolve) => {
    if (sock.destroyed || n <= 0) { resolve(); return; }
    st.written += n;
    sock.write(Buffer.alloc(n, 0x52), () => resolve());
  });
  /** Write without stopping, never reading, until the socket closes or `capBytes` have gone out. */
  const pump = (capBytes) => new Promise((resolve) => {
    const chunk = Buffer.alloc(64 * 1024, 0x50);
    const go = () => {
      while (!sock.destroyed && st.written < capBytes) {
        st.written += chunk.length;
        if (!sock.write(chunk)) { sock.once('drain', go); return; }
      }
      resolve();
    };
    sock.once('close', resolve);
    go();
  });
  return { sock, st, answer, closed, send, pump };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const commas = (x) => Number(x).toLocaleString('en-US');

test('CF20: each fault-server upload mode that answers early reads the whole body, within the instance\'s bounds, before it closes', async () => {
  await ready();
  const { REFUSED_BODY_DRAIN_BYTES: BOUND_BYTES, REFUSED_BODY_DRAIN_MS: BOUND_MS } = require(HTTP_OPS);
  const PAUSE_MS = 250;
  const FIRST = 16 * 1024;
  const problems = [];

  // AC1: answer, then still open after a pause with the body part-sent; the rest sent, it ends cleanly.
  await Promise.all(EARLY_ANSWER_MODES.map(async ({ mode, status, check }) => {
    const up = rawUpload(mode, CF6_FILE_BYTES);
    const a = await up.answer;
    if (!a) { problems.push(`${mode}: no whole answer before the connection closed (${show(up.st)})`); return; }
    if (a.noLength) {
      problems.push(`${mode}: its ${a.status} answer has no Content-Length, so a sender learns it is whole only when the connection closes; an instance's refusal says its length`);
    } else if (a.status !== status || !check(a)) {
      problems.push(`${mode}: answer ${a.status} ${show(a.body.slice(0, 120))}, not the mode's ${status}`);
    }
    await up.send(FIRST);
    await sleep(PAUSE_MS);
    if (up.st.ended || up.st.closed || up.st.error) {
      const after = up.st.endedAt || up.st.closedAt;
      problems.push(`${mode}: the server closed the connection ${after ? `${after - a.at} ms after its ${a.status} answer` : 'after its answer'}, with ${commas(up.st.written)} of ${commas(CF6_FILE_BYTES)} declared bytes sent (${show(up.st)}); an instance reads the rest first`);
      up.sock.destroy();
      return;
    }
    await up.send(CF6_FILE_BYTES - FIRST);
    await up.closed;
    if (up.st.guard || !up.st.ended || up.st.error) {
      // How long after the answer it closed tells a slow sender (the rest arrived after the time bound) from a server
      // that never ends cleanly; the time bound is the instance's, so the rest must arrive within it.
      problems.push(`${mode}: once the whole body was sent, the connection didn't end cleanly, ${up.st.closedAt - a.at} ms after its answer (the instance's time bound is ${commas(BOUND_MS)} ms) (${show(up.st)})`);
    }
  }));

  // AC2, time: a sender that sends nothing after the head is cut off at the instance's time bound, not before.
  await Promise.all(EARLY_ANSWER_MODES.map(async ({ mode }) => {
    const up = rawUpload(mode, CF6_FILE_BYTES, { guardMs: BOUND_MS + 6000 });
    const a = await up.answer;
    if (!a) { problems.push(`${mode} (stalled sender): no whole answer (${show(up.st)})`); return; }
    await up.closed;
    const ms = up.st.closedAt - a.at;
    if (up.st.guard || ms < BOUND_MS - 500 || ms > BOUND_MS + 2500) {
      problems.push(`${mode} (stalled sender): closed ${ms} ms after its answer${up.st.guard ? ' (by the suite\'s guard)' : ''}; the instance's bound is ${commas(BOUND_MS)} ms`);
    }
  }));

  // AC2, bytes: a sender that never stops writing is cut off just past the instance's byte bound. If a runner is so
  // slow that the time bound comes first, fewer than 8 MiB go out; the message's time since the answer then shows
  // that, rather than read as a missing byte bound (a failed CI run gets no second attempt, OPERATIONS.md §15).
  for (const { mode } of EARLY_ANSWER_MODES) {
    const cap = 64 * 1024 * 1024;
    const up = rawUpload(mode, 1024 * 1024 * 1024);
    const a = await up.answer;
    if (!a) { problems.push(`${mode} (endless sender): no whole answer (${show(up.st)})`); continue; }
    await up.pump(cap);
    await up.closed;
    if (up.st.guard || up.st.written < BOUND_BYTES || up.st.written >= BOUND_BYTES + 24 * 1024 * 1024) {
      const ms = up.st.closedAt - a.at;
      problems.push(`${mode} (endless sender): cut off after ${commas(up.st.written)} bytes written, ${commas(ms)} ms after its answer${up.st.guard ? ' (by the suite\'s guard)' : ''}; the instance reads ${commas(BOUND_BYTES)} bytes and stops, or stops at ${commas(BOUND_MS)} ms${!up.st.guard && ms >= BOUND_MS - 500 && up.st.written < BOUND_BYTES ? ', so here the time bound came first' : ''}`);
    }
  }

  assert(problems.length === 0, `the fault server must refuse an upload as an instance does:${NL}        ${problems.join(`${NL}        `)}`);
});

// ── CF21: upload answered 504 with an HTML page ───────────────────────────────────────────────────────────────────

test('CF21: an upload answered 504 with an HTML page exits 3 with outcome-unknown, once, without asking if it is a Tapestry instance', async () => {
  await ready();
  const d = tmp('cf21-');
  const f = path.join(d, 'upload.tar');
  fs.writeFileSync(f, Buffer.from('upload-payload'));
  const fa = { home: newHome(), env: { TAPESTRY_INSTANCE: FAULT.url, TAPESTRY_KEY_FILE: OWNER_AGENT.keyFile } };
  const before = FAULT.requests().filter((x) => x.path === '/api/tapestry/fault/ul' && x.url.includes('mode=proxy-504-html')).length;
  const r = await cli(['--file-body', f, 'fault', 'ul', '--mode', 'proxy-504-html'], { agent: fa });
  const after = FAULT.requests().filter((x) => x.path === '/api/tapestry/fault/ul' && x.url.includes('mode=proxy-504-html')).length;
  assert(r.code === 3, `upload 504 HTML must exit 3; ${said(r)}`);
  const j = json(r.stdout);
  assert(
    j && j.success === false && j.code === 'outcome-unknown' && typeof j.error === 'string'
      && /may have been saved/i.test(j.error) && /graph history/i.test(j.error) && !/Is it a Tapestry instance/i.test(j.error),
    `upload 504 HTML must print outcome-unknown JSON on stdout; ${said(r)}`,
  );
  const lines = r.stderr.trim().split(NL);
  assert(lines.length === 1, `expected one stderr line; got ${show(r.stderr)}`);
  assert(
    lines[0].startsWith(`fault ul outcome unknown on ${FAULT.url} (HTTP 504): `)
      && /may have been saved/i.test(lines[0]) && /graph history/i.test(lines[0])
      && lines[0].includes('504 Gateway Time-out') && !/Is it a Tapestry instance/i.test(lines[0]),
    `stderr must start with fault ul outcome unknown and keep the HTML snippet; got ${show(lines[0])}`,
  );
  assert(after === before + 1, `upload must be sent once; got ${after - before}`);
});

// ── CF22: upload time-outs and dropped connections after sending ──────────────────────────────────────────────────

test('CF22: upload time-outs and post-send dropped connections exit 3 with outcome-unknown, once; pre-send connect failure stays Couldn\'t reach', async () => {
  await ready();
  const d = tmp('cf22-');
  const small = path.join(d, 'small.tar');
  const medium = path.join(d, 'medium.tar');
  fs.writeFileSync(small, Buffer.from('upload-payload'));
  fs.writeFileSync(medium, Buffer.alloc(256 * 1024, 0x4b));
  const fa = { home: newHome(), env: { TAPESTRY_INSTANCE: FAULT.url, TAPESTRY_KEY_FILE: OWNER_AGENT.keyFile } };

  const countMode = (mode) => FAULT.requests().filter((x) => x.path === '/api/tapestry/fault/ul' && x.url.includes(`mode=${mode}`)).length;
  const checkUnknown = (label, r, { stderrPrefix, stderrNeedle }) => {
    assert(r.code === 3, `${label}: must exit 3; ${said(r)}`);
    const j = json(r.stdout);
    assert(
      j && j.success === false && j.code === 'outcome-unknown' && typeof j.error === 'string'
        && /may have been saved/i.test(j.error) && /graph history/i.test(j.error)
        && !/Is it a Tapestry instance/i.test(j.error),
      `${label}: must print outcome-unknown JSON on stdout; ${said(r)}`,
    );
    const lines = r.stderr.trim().split(NL);
    assert(lines.length === 1, `${label}: expected one stderr line; got ${show(r.stderr)}`);
    assert(
      lines[0].startsWith(stderrPrefix) && stderrNeedle.test(lines[0])
        && /may have been saved/i.test(lines[0]) && /graph history/i.test(lines[0])
        && !/probably refused/i.test(lines[0]) && !/Is it a Tapestry instance/i.test(lines[0]),
      `${label}: unexpected stderr line ${show(lines[0])}`,
    );
    // Cause detail must not repeat the origin URL or route a second time.
    const rest = lines[0].slice(stderrPrefix.length);
    assert(!rest.includes(FAULT.url) && !rest.includes('/api/tapestry/'),
      `${label}: stderr detail must not repeat origin or route; got ${show(lines[0])}`);
  };

  // 1. Upload timeout (stall-response after whole file sent).
  const beforeStall = countMode('stall-response');
  const rStall = await cli(['--file-body', small, 'fault', 'ul', '--mode', 'stall-response'], {
    agent: fa,
    env: { TAPESTRY_TIMEOUT: '1' },
    timeoutMs: 20000,
  });
  checkUnknown('upload timeout', rStall, {
    stderrPrefix: `fault ul outcome unknown on ${FAULT.url}: `,
    stderrNeedle: /timed out after 1 seconds/,
  });
  assert(countMode('stall-response') === beforeStall + 1, 'timed-out upload must be sent once');

  // 2. Post-send RST (close-after-read): small file, 256 KiB file, and stdin chunked upload.
  for (const [label, args, extra] of [
    ['close-after-read (small file)', ['--file-body', small, 'fault', 'ul', '--mode', 'close-after-read'], {}],
    ['close-after-read (256 KiB file)', ['--file-body', medium, 'fault', 'ul', '--mode', 'close-after-read'], {}],
    ['close-after-read (stdin)', ['--file-body', '-', 'fault', 'ul', '--mode', 'close-after-read'], { stdin: { buf: Buffer.from('stdin-payload') } }],
  ]) {
    const before = countMode('close-after-read');
    const r = await cli(args, { agent: fa, ...extra });
    checkUnknown(label, r, {
      stderrPrefix: `fault ul outcome unknown on ${FAULT.url}: `,
      stderrNeedle: /the connection failed after the write was sent/,
    });
    assert(countMode('close-after-read') === before + 1, `${label}: upload must be sent once`);
  }

  // 3. Post-send clean close without HTTP answer (close-clean-after-read).
  const beforeClean = countMode('close-clean-after-read');
  const rClean = await cli(['--file-body', small, 'fault', 'ul', '--mode', 'close-clean-after-read'], { agent: fa });
  checkUnknown('close-clean-after-read', rClean, {
    stderrPrefix: `fault ul outcome unknown on ${FAULT.url}: `,
    stderrNeedle: /the connection failed after the write was sent/,
  });
  assert(countMode('close-clean-after-read') === beforeClean + 1, 'clean-close upload must be sent once');

  // 4. Dropped connection mid-JSON response (drop-response-body).
  const beforeDropResp = countMode('drop-response-body');
  const rDropResp = await cli(['--file-body', small, 'fault', 'ul', '--mode', 'drop-response-body'], { agent: fa });
  checkUnknown('drop-response-body', rDropResp, {
    stderrPrefix: `fault ul outcome unknown on ${FAULT.url}: `,
    stderrNeedle: /the connection failed after the write was sent/,
  });
  assert(countMode('drop-response-body') === beforeDropResp + 1, 'mid-response-drop upload must be sent once');

  // 5. Pre-send connect failure during sendFile (server shuts down right after answering /operations):
  // must stay "Couldn't reach" with empty stdout, never outcome-unknown.
  const ops = [{
    group: 'fault', name: 'ul', kind: 'write', access: 'owner-only', method: 'POST',
    route: '/api/tapestry/fault/ul', command: 'tapestry fault ul', summary: 'Faulty upload',
    inputs: {},
    body: { file: { contentTypes: ['application/x-tar'], maxBytes: 10 * 1024 * 1024 } },
    result: { description: 'JSON', schema: { type: 'object' } },
    refusals: [],
  }];
  const vanish = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    const sendJson = (status, obj, extra = {}) => {
      const body = JSON.stringify(obj);
      res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': String(Buffer.byteLength(body)), Connection: 'close', ...extra });
      res.end(body);
    };
    if (req.method === 'POST' && u.pathname === '/api/auth/verify-user') {
      req.resume();
      req.on('end', () => sendJson(200, { authorized: true, challenge: 'cc'.repeat(32) }, { 'Set-Cookie': 'connect.sid=v-pending; Path=/; HttpOnly' }));
      return;
    }
    if (req.method === 'POST' && u.pathname === '/api/auth/login-user') {
      req.resume();
      req.on('end', () => sendJson(200, { success: true }, { 'Set-Cookie': 'connect.sid=v-ok; Path=/; HttpOnly' }));
      return;
    }
    if (req.method === 'GET' && u.pathname === '/api/tapestry/operations') {
      const body = JSON.stringify({ success: true, data: { caller: { role: 'owner', pubkey: OWNER.pubkey }, operations: ops, problems: [] } });
      res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Length': String(Buffer.byteLength(body)), Connection: 'close' });
      res.end(body, () => { vanish.close(); });
      return;
    }
    res.writeHead(404);
    res.end();
  });
  await new Promise((r) => vanish.listen(0, '127.0.0.1', r));
  const vanishUrl = `http://127.0.0.1:${vanish.address().port}`;
  try {
    const rConn = await cli(['--file-body', small, 'fault', 'ul'], {
      home: newHome(),
      env: { TAPESTRY_INSTANCE: vanishUrl, TAPESTRY_KEY_FILE: OWNER_AGENT.keyFile },
    });
    assert(
      rConn.code === 3 && rConn.stdout === '' && rConn.stderr.includes(`Couldn't reach ${vanishUrl}`) && !/outcome unknown/i.test(rConn.stderr),
      `pre-send connect failure during upload must keep Couldn't reach with empty stdout; ${said(rConn)}`,
    );
  } finally {
    try { vanish.close(); } catch { /* already closed */ }
  }
});

async function runAll() {
  try {
    return await run();
  } finally {
    for (const c of children) { try { c.kill('SIGKILL'); } catch { /* gone */ } }
    for (const s of servers) { try { s.close(); } catch { /* gone */ } }
  }
}

if (require.main === module) runAll().then(({ fail }) => process.exit(fail ? 1 : 0));

// startFaultServer is exported for the CF6 probe of story test-suite-hermeticity #10, which sends CF6's upload to this
// fault server many times with the real CLI. Requiring this file runs nothing.
module.exports = { run: runAll, startFaultServer };
