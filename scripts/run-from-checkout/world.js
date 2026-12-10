'use strict';
/**
 * The things the command acts through, as the machine has them (ADR graph-operations-first-slice/0071 Decision 1).
 * scripts/run-from-checkout.js builds this world when it runs; a test hands main() a world of stand-ins instead.
 * Loading this file starts nothing and opens nothing.
 *
 *   docker(args)          `docker` with an argument list and no shell: { status, stdout, stderr }
 *   neo4j.connect(o)      { run(cypher) -> rows as plain objects, close() } through the neo4j-driver package
 *   tcpPing(port)         whether Redis on 127.0.0.1:port answers PING
 *   httpReady(url)        whether a GET of url answers at all
 *   portFree(port)        whether 127.0.0.1:port can be listened on now
 *   spawnServer(spec)     the server started detached, its output appended to spec.log (mode 600): { pid }
 *   processes             alive(pid), commandLine(pid) by `ps`, kill(pid, signal)
 *   random, now, sleep, tmpdir, checkout, execPath, env, print (stdout), say (stderr), interrupted
 */

const fs = require('fs');
const os = require('os');
const net = require('net');
const http = require('http');
const path = require('path');
const crypto = require('crypto');
const { spawn, spawnSync } = require('child_process');
const { portFree } = require('./ports');

function docker(args) {
  const r = spawnSync('docker', args, { encoding: 'utf8', timeout: args[0] === 'run' ? 600000 : 60000, maxBuffer: 16 * 1024 * 1024 });
  if (r.error) return { status: 127, stdout: '', stderr: `docker could not be run: ${r.error.code || r.error.message}` };
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}

const neo4j = {
  connect({ uri, user, password }) {
    const driverLib = require('neo4j-driver');
    const driver = driverLib.driver(uri, driverLib.auth.basic(user, password), { disableLosslessIntegers: true, connectionTimeout: 5000 });
    return {
      async run(cypher) {
        const session = driver.session({ defaultAccessMode: driverLib.session.WRITE });
        try { return (await session.run(cypher)).records.map((r) => r.toObject()); } finally { await session.close(); }
      },
      close: () => driver.close(),
    };
  },
};

function tcpPing(port) {
  return new Promise((resolve) => {
    const s = net.connect({ host: '127.0.0.1', port });
    let got = '';
    const done = (ok) => { s.destroy(); resolve(ok); };
    s.setTimeout(3000, () => done(false));
    s.once('error', () => done(false));
    s.once('connect', () => s.write('PING\r\n'));
    s.on('data', (d) => { got += d.toString('utf8'); if (got.includes('\r\n')) done(got.startsWith('+PONG')); });
    s.once('close', () => resolve(got.startsWith('+PONG')));
  });
}

function httpReady(url) {
  return new Promise((resolve) => {
    const req = http.get(url, { timeout: 3000 }, (res) => { res.resume(); resolve(true); });
    req.once('timeout', () => { req.destroy(); resolve(false); });
    req.once('error', () => resolve(false));
  });
}

function spawnServer(spec) {
  const fd = fs.openSync(spec.log, 'a', 0o600);
  try {
    fs.fchmodSync(fd, 0o600);
    const child = spawn(spec.command, spec.args, { cwd: spec.cwd, env: spec.env, detached: spec.detached, stdio: ['ignore', fd, fd] });
    if (!child.pid) throw new Error('the server could not be started');
    child.unref();
    return { pid: child.pid };
  } finally { fs.closeSync(fd); }
}

const processes = {
  alive(pid) {
    try { process.kill(pid, 0); return true; } catch (e) { return !!e && e.code === 'EPERM'; }
  },
  commandLine(pid) {
    const r = spawnSync('ps', ['-ww', '-p', String(pid), '-o', 'command='], { encoding: 'utf8', timeout: 10000 });
    return r.status === 0 ? r.stdout.trim() : null;
  },
  kill(pid, signal) { process.kill(pid, signal); },
};

/** The real world. `interrupted` follows the flag the caller sets on SIGINT or SIGTERM. */
function realWorld({ interruptedFlag = { set: false } } = {}) {
  return {
    docker, neo4j, tcpPing, httpReady, portFree, spawnServer, processes,
    random: (n) => crypto.randomBytes(n),
    now: () => Date.now(),
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    tmpdir: os.tmpdir(),
    checkout: path.resolve(__dirname, '..', '..'),
    execPath: process.execPath,
    env: process.env,
    print: (s) => process.stdout.write(s),
    say: (s) => process.stderr.write(s),
    interrupted: () => interruptedFlag.set,
  };
}

module.exports = { realWorld };
