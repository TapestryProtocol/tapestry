'use strict';
/**
 * Minimal Bolt v5.8 stand-in server for testing graph.writeTransaction against the real neo4j-driver.
 * Binds to 127.0.0.1 on an ephemeral port (0), uses no external dependencies, and closes cleanly on demand.
 *
 * Each transaction follows the outcome returned by `planTransaction(txIndex, statements)`:
 *   'confirm'                    commits staged writes and answers COMMIT with SUCCESS { bookmark }
 *   'confirm-wrote-nothing'      answers COMMIT with the bookmark of the last transaction that wrote, as Neo4j 5.26 does for a
 *                                commit that wrote nothing
 *   'empty-after-commit'         drops staged writes; on COMMIT sends empty SUCCESS {} (b1 70 a0) and closes
 *   'empty-before-commit'        drops staged writes; sends empty SUCCESS {} (b1 70 a0) and closes before reading COMMIT
 *   'empty-during-statement'     drops staged writes; sends empty SUCCESS {} (b1 70 a0) and closes during RUN/PULL
 *   'close-at-commit'            drops staged writes; closes the connection on COMMIT with no SUCCESS
 *   'save-then-close-at-commit'  applies staged writes, then closes the connection on COMMIT with no SUCCESS
 *   'close-before-commit'        drops staged writes; closes the connection on the statement's RUN/PULL
 *   'deadlock-on-run'            answers the statement's RUN with Neo.TransientError.Transaction.DeadlockDetected
 *   'deadlock-on-commit'         answers COMMIT with Neo.TransientError.Transaction.DeadlockDetected
 *   'refuse-on-commit'           answers COMMIT with Neo.ClientError.Schema.ConstraintValidationFailed
 *   'fail-on-commit'             drops staged writes, then answers COMMIT with a Neo4j FAILURE whose code is `errorCode`
 *   'save-then-fail-on-commit'   applies staged writes, then answers COMMIT with a Neo4j FAILURE whose code is `errorCode`
 *   'fail-on-rollback'           answers ROLLBACK with Neo.DatabaseError.Transaction.TransactionRollbackFailed
 *
 * A plan may also return an object `{ mode, delayMs, onCommitReceived, failAtStatement, errorCode, errorMessage,
 * refuseLaterConnections }` for timing, error selection, and post-failure shutdown control.
 */

const net = require('net');

const BOLT_MAGIC = 0x6060b017;
const NEGOTIATION_V2 = 0x000001ff;

// Request signatures (client -> server)
const REQ = Object.freeze({
  HELLO: 0x01,
  GOODBYE: 0x02,
  RESET: 0x0f,
  RUN: 0x10,
  BEGIN: 0x11,
  COMMIT: 0x12,
  ROLLBACK: 0x13,
  DISCARD: 0x2f,
  PULL: 0x3f,
  TELEMETRY: 0x54,
  ROUTE: 0x66,
  LOGON: 0x6a,
  LOGOFF: 0x6b,
});

// Response signatures (server -> client)
const RES = Object.freeze({
  SUCCESS: 0x70,
  RECORD: 0x71,
  IGNORED: 0x7e,
  FAILURE: 0x7f,
});

// Exact Bolt frame bytes for an empty SUCCESS {} message: chunk len 0x0003, b1 70 a0, end 0x0000.
const EMPTY_SUCCESS_PAYLOAD = Buffer.from([0xb1, 0x70, 0xa0]);

// ── PackStream v1 encoder ──

function encodePackStream(value) {
  if (value === null || value === undefined) return Buffer.from([0xc0]);
  if (value === false) return Buffer.from([0xc2]);
  if (value === true) return Buffer.from([0xc3]);
  if (typeof value === 'number') {
    if (Number.isInteger(value)) {
      if (value >= -16 && value <= 127) return Buffer.from([value & 0xff]);
      if (value >= -128 && value <= 127) return Buffer.from([0xc8, value & 0xff]);
      if (value >= -32768 && value <= 32767) {
        const b = Buffer.alloc(3);
        b[0] = 0xc9;
        b.writeInt16BE(value, 1);
        return b;
      }
      if (value >= -2147483648 && value <= 2147483647) {
        const b = Buffer.alloc(5);
        b[0] = 0xca;
        b.writeInt32BE(value, 1);
        return b;
      }
      const b = Buffer.alloc(9);
      b[0] = 0xcb;
      b.writeBigInt64BE(BigInt(value), 1);
      return b;
    }
    const b = Buffer.alloc(9);
    b[0] = 0xc1;
    b.writeDoubleBE(value, 1);
    return b;
  }
  if (typeof value === 'bigint') {
    const b = Buffer.alloc(9);
    b[0] = 0xcb;
    b.writeBigInt64BE(value, 1);
    return b;
  }
  if (typeof value === 'string') {
    const raw = Buffer.from(value, 'utf8');
    const len = raw.length;
    if (len < 16) return Buffer.concat([Buffer.from([0x80 | len]), raw]);
    if (len < 256) return Buffer.concat([Buffer.from([0xd0, len]), raw]);
    if (len < 65536) {
      const h = Buffer.alloc(3);
      h[0] = 0xd1;
      h.writeUInt16BE(len, 1);
      return Buffer.concat([h, raw]);
    }
    const h = Buffer.alloc(5);
    h[0] = 0xd2;
    h.writeUInt32BE(len, 1);
    return Buffer.concat([h, raw]);
  }
  if (Array.isArray(value)) {
    const len = value.length;
    let head;
    if (len < 16) head = Buffer.from([0x90 | len]);
    else if (len < 256) head = Buffer.from([0xd4, len]);
    else if (len < 65536) {
      head = Buffer.alloc(3);
      head[0] = 0xd5;
      head.writeUInt16BE(len, 1);
    } else {
      head = Buffer.alloc(5);
      head[0] = 0xd6;
      head.writeUInt32BE(len, 1);
    }
    return Buffer.concat([head, ...value.map(encodePackStream)]);
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value).filter(([, v]) => v !== undefined);
    const len = entries.length;
    let head;
    if (len < 16) head = Buffer.from([0xa0 | len]);
    else if (len < 256) head = Buffer.from([0xd8, len]);
    else if (len < 65536) {
      head = Buffer.alloc(3);
      head[0] = 0xd9;
      head.writeUInt16BE(len, 1);
    } else {
      head = Buffer.alloc(5);
      head[0] = 0xda;
      head.writeUInt32BE(len, 1);
    }
    const parts = [head];
    for (const [k, v] of entries) {
      parts.push(encodePackStream(k));
      parts.push(encodePackStream(v));
    }
    return Buffer.concat(parts);
  }
  return Buffer.from([0xc0]);
}

function encodeStruct(signature, fields) {
  const n = fields.length;
  const head = n < 16 ? Buffer.from([0xb0 | n, signature]) : Buffer.from([0xdc, n, signature]);
  return Buffer.concat([head, ...fields.map(encodePackStream)]);
}

function frameMessage(payload) {
  const maxChunk = 65535;
  const chunks = [];
  for (let i = 0; i < payload.length; i += maxChunk) {
    const slice = payload.subarray(i, Math.min(i + maxChunk, payload.length));
    const h = Buffer.alloc(2);
    h.writeUInt16BE(slice.length, 0);
    chunks.push(h, slice);
  }
  chunks.push(Buffer.from([0x00, 0x00]));
  return Buffer.concat(chunks);
}

// ── PackStream v1 decoder ──

class Reader {
  constructor(buf) { this.buf = buf; this.pos = 0; }
  u8() { return this.buf[this.pos++]; }
  i8() { const v = this.buf.readInt8(this.pos); this.pos += 1; return v; }
  u16() { const v = this.buf.readUInt16BE(this.pos); this.pos += 2; return v; }
  i16() { const v = this.buf.readInt16BE(this.pos); this.pos += 2; return v; }
  u32() { const v = this.buf.readUInt32BE(this.pos); this.pos += 4; return v; }
  i32() { const v = this.buf.readInt32BE(this.pos); this.pos += 4; return v; }
  i64() { const v = this.buf.readBigInt64BE(this.pos); this.pos += 8; return Number.isSafeInteger(Number(v)) ? Number(v) : v; }
  f64() { const v = this.buf.readDoubleBE(this.pos); this.pos += 8; return v; }
  slice(n) { const s = this.buf.subarray(this.pos, this.pos + n); this.pos += n; return s; }
  readValue() {
    const m = this.u8();
    if (m <= 0x7f) return m;
    if (m >= 0xf0) return m - 0x100;
    if (m >= 0x80 && m <= 0x8f) return this.slice(m & 0x0f).toString('utf8');
    if (m >= 0x90 && m <= 0x9f) return this.readList(m & 0x0f);
    if (m >= 0xa0 && m <= 0xaf) return this.readMap(m & 0x0f);
    if (m >= 0xb0 && m <= 0xbf) return this.readStruct(m & 0x0f);
    switch (m) {
      case 0xc0: return null;
      case 0xc1: return this.f64();
      case 0xc2: return false;
      case 0xc3: return true;
      case 0xc8: return this.i8();
      case 0xc9: return this.i16();
      case 0xca: return this.i32();
      case 0xcb: return this.i64();
      case 0xcc: return this.slice(this.u8());
      case 0xcd: return this.slice(this.u16());
      case 0xce: return this.slice(this.u32());
      case 0xd0: return this.slice(this.u8()).toString('utf8');
      case 0xd1: return this.slice(this.u16()).toString('utf8');
      case 0xd2: return this.slice(this.u32()).toString('utf8');
      case 0xd4: return this.readList(this.u8());
      case 0xd5: return this.readList(this.u16());
      case 0xd6: return this.readList(this.u32());
      case 0xd8: return this.readMap(this.u8());
      case 0xd9: return this.readMap(this.u16());
      case 0xda: return this.readMap(this.u32());
      case 0xdc: return this.readStruct(this.u8());
      case 0xdd: return this.readStruct(this.u16());
      default: throw new Error(`Unsupported PackStream marker: 0x${m.toString(16)}`);
    }
  }
  readList(n) { const a = []; for (let i = 0; i < n; i += 1) a.push(this.readValue()); return a; }
  readMap(n) { const o = {}; for (let i = 0; i < n; i += 1) { const k = this.readValue(); o[k] = this.readValue(); } return o; }
  readStruct(n) {
    const signature = this.u8();
    const fields = [];
    for (let i = 0; i < n; i += 1) fields.push(this.readValue());
    return { signature, fields };
  }
}

class Dechunker {
  constructor() { this.buf = Buffer.alloc(0); }
  push(data) {
    this.buf = Buffer.concat([this.buf, data]);
    const messages = [];
    for (;;) {
      let at = 0;
      const parts = [];
      let complete = false;
      while (this.buf.length >= at + 2) {
        const size = this.buf.readUInt16BE(at);
        if (size === 0) { at += 2; complete = true; break; }
        if (this.buf.length < at + 2 + size) break;
        parts.push(this.buf.subarray(at + 2, at + 2 + size));
        at += 2 + size;
      }
      if (!complete) break;
      this.buf = this.buf.subarray(at);
      if (parts.length) {
        const payload = Buffer.concat(parts);
        messages.push(new Reader(payload).readValue());
      }
    }
    return messages;
  }
}

function encodeHandshakeV2(major, minor) {
  // 00 00 01 ff | numVersions=1 | 00 00 minor major | capabilities=0
  return Buffer.from([0x00, 0x00, 0x01, 0xff, 0x01, 0x00, 0x00, minor, major, 0x00]);
}

function readVarIntLength(buf, offset) {
  let i = offset;
  while (i < buf.length && (buf[i] & 0x80) !== 0) i += 1;
  return i < buf.length ? i + 1 : -1;
}

/**
 * Start a Bolt v5.8 stand-in server.
 * @param {object} [opts]
 * @param {(txIndex: number) => string|object} [opts.planTransaction]
 * @param {(ctx: { cypher: string, params: object, tx: object|null, connId: number }) => { fields?: string[], rows?: Array<Array<*>>, counters?: object, commit?: Function, error?: { code: string, message: string } }} [opts.onRun]
 * @param {string} [opts.serverVersion='Neo4j/5.26.10']
 * @param {string} [opts.protocolVersion='5.8']
 */
async function startBoltStandIn(opts = {}) {
  const serverVersion = opts.serverVersion || 'Neo4j/5.26.10';
  const protocolVersion = opts.protocolVersion || '5.8';
  const [protoMajor, protoMinor] = protocolVersion.split('.').map(Number);
  const planTransaction = opts.planTransaction || (() => 'confirm');
  const onRun = opts.onRun || (() => ({ fields: [], rows: [], counters: {} }));

  const sockets = new Set();
  const log = [];
  let nextConnId = 0;
  let nextTxIndex = 0;
  let nextBookmark = 1;
  let lastTxBookmark = 'FB:standin-tx-0';
  const commitBookmarks = [];
  let committedCount = 0;

  function normalizePlan(raw) {
    if (typeof raw === 'string') return { mode: raw };
    return { mode: 'confirm', ...raw };
  }

  function sendSuccess(socket, meta) {
    if (!socket.destroyed) socket.write(frameMessage(encodeStruct(RES.SUCCESS, [meta])));
  }

  function sendEmptySuccess(socket) {
    if (!socket.destroyed) socket.write(frameMessage(EMPTY_SUCCESS_PAYLOAD));
  }

  function sendFailure(socket, code, message, onFlushed) {
    if (!socket.destroyed) {
      socket.write(frameMessage(encodeStruct(RES.FAILURE, [{
        neo4j_code: code,
        code,
        message,
        gql_status: '50N42',
        description: message,
        diagnostic_record: {},
      }])), onFlushed);
    } else if (typeof onFlushed === 'function') {
      onFlushed();
    }
  }

  function sendRecord(socket, values) {
    if (!socket.destroyed) socket.write(frameMessage(encodeStruct(RES.RECORD, [values])));
  }

  function sendIgnored(socket) {
    if (!socket.destroyed) socket.write(frameMessage(encodeStruct(RES.IGNORED, [{}])));
  }

  function closeSocket(socket) {
    sockets.delete(socket);
    if (!socket.destroyed) socket.end();
    setImmediate(() => { if (!socket.destroyed) socket.destroy(); });
  }

  function statsFromCounters(counters) {
    if (!counters) return null;
    const map = {};
    if (counters.nodesCreated) map['nodes-created'] = counters.nodesCreated;
    if (counters.nodesDeleted) map['nodes-deleted'] = counters.nodesDeleted;
    if (counters.relationshipsCreated) map['relationships-created'] = counters.relationshipsCreated;
    if (counters.relationshipsDeleted) map['relationships-deleted'] = counters.relationshipsDeleted;
    if (counters.propertiesSet) map['properties-set'] = counters.propertiesSet;
    if (counters.labelsAdded) map['labels-added'] = counters.labelsAdded;
    if (Object.keys(map).length) map['contains-updates'] = true;
    return Object.keys(map).length ? map : null;
  }

  /** The bookmark of a COMMIT that wrote: a new one, which a later commit that writes nothing answers with again. */
  function newTxBookmark() {
    lastTxBookmark = `FB:standin-tx-${nextBookmark++}`;
    commitBookmarks.push(lastTxBookmark);
    return lastTxBookmark;
  }

  function commitStaged(tx) {
    for (const fn of tx.stagedCommits) fn();
    committedCount += 1;
    tx.committed = true;
  }

  const server = net.createServer((socket) => {
    sockets.add(socket);
    const connId = ++nextConnId;
    const dechunker = new Dechunker();
    let phase = 'handshake-init'; // handshake-init -> handshake-select -> messages
    let buf = Buffer.alloc(0);
    let currentTx = null;
    let lastResult = null;
    let failed = false;
    let qid = 0;

    socket.on('close', () => sockets.delete(socket));
    socket.on('error', () => sockets.delete(socket));

    function handleMessage(msg) {
      const { signature, fields } = msg;
      log.push({ connId, sig: signature, txIndex: currentTx ? currentTx.index : null });

      if (signature === REQ.HELLO) {
        sendSuccess(socket, {
          server: serverVersion,
          protocol_version: protocolVersion,
          connection_id: `bolt-${connId}`,
          hints: { 'ssr.enabled': false },
        });
        return;
      }
      if (signature === REQ.LOGON) {
        sendSuccess(socket, {});
        return;
      }
      if (signature === REQ.LOGOFF) {
        sendSuccess(socket, {});
        return;
      }
      if (signature === REQ.TELEMETRY) {
        sendSuccess(socket, {});
        return;
      }
      if (signature === REQ.GOODBYE) {
        closeSocket(socket);
        return;
      }
      if (signature === REQ.RESET) {
        failed = false;
        currentTx = null;
        lastResult = null;
        sendSuccess(socket, {});
        return;
      }
      if (failed) {
        sendIgnored(socket);
        return;
      }
      if (signature === REQ.BEGIN) {
        const index = nextTxIndex++;
        const plan = normalizePlan(planTransaction(index));
        currentTx = { index, plan, statements: [], stagedCommits: [], committed: false, statementCount: 0 };
        sendSuccess(socket, {});
        return;
      }
      if (signature === REQ.RUN) {
        const cypher = fields[0];
        const params = fields[1] || {};
        if (currentTx) {
          currentTx.statementCount += 1;
          currentTx.statements.push({ cypher, params });
          const { mode, failAtStatement } = currentTx.plan;
          const isTarget = !failAtStatement || currentTx.statementCount === failAtStatement;
          if (mode === 'deadlock-on-run' && isTarget) {
            failed = true;
            sendFailure(socket, 'Neo.TransientError.Transaction.DeadlockDetected', 'LockClient deadlock detected');
            return;
          }
          if (mode === 'empty-during-statement' && isTarget) {
            sendEmptySuccess(socket);
            closeSocket(socket);
            return;
          }
          if (mode === 'close-before-commit' && isTarget) {
            socket.destroy();
            return;
          }
        }
        const res = onRun({ cypher, params, tx: currentTx, connId }) || {};
        if (res.error) {
          failed = true;
          sendFailure(socket, res.error.code, res.error.message);
          return;
        }
        if (currentTx && typeof res.commit === 'function') {
          currentTx.stagedCommits.push(res.commit);
        }
        const resultFields = res.fields || [];
        lastResult = { fields: resultFields, rows: res.rows || [], counters: res.counters || null };
        const meta = { fields: resultFields, t_first: 0 };
        if (currentTx) meta.qid = qid++;
        sendSuccess(socket, meta);
        return;
      }
      if (signature === REQ.PULL) {
        const res = lastResult || { fields: [], rows: [], counters: null };
        lastResult = null;
        for (const row of res.rows) sendRecord(socket, row);
        const stats = statsFromCounters(res.counters);
        const meta = {
          ...(stats ? { stats } : {}),
          type: stats ? 'rw' : 'r',
          t_last: 0,
          db: 'neo4j',
        };
        if (!currentTx) {
          meta.bookmark = `FB:standin-auto-${nextBookmark++}`;
        }
        sendSuccess(socket, meta);

        if (currentTx && currentTx.plan.mode === 'empty-before-commit') {
          const triggerAt = currentTx.plan.sendBeforeCommitAtStatement || 1;
          if (currentTx.statementCount >= triggerAt) {
            const delayMs = currentTx.plan.delayMs || 0;
            const fire = () => {
              sendEmptySuccess(socket);
              closeSocket(socket);
            };
            if (delayMs > 0) setTimeout(fire, delayMs);
            else fire();
          }
        }
        return;
      }
      if (signature === REQ.DISCARD) {
        lastResult = null;
        sendSuccess(socket, { t_last: 0, db: 'neo4j' });
        return;
      }
      if (signature === REQ.ROLLBACK) {
        if (currentTx && currentTx.plan.mode === 'fail-on-rollback') {
          failed = true;
          sendFailure(socket, 'Neo.DatabaseError.Transaction.TransactionRollbackFailed', 'the rollback failed');
          return;
        }
        currentTx = null;
        lastResult = null;
        sendSuccess(socket, {});
        return;
      }
      if (signature === REQ.COMMIT) {
        const tx = currentTx;
        currentTx = null;
        lastResult = null;
        if (!tx) {
          sendSuccess(socket, { bookmark: newTxBookmark() });
          return;
        }
        const { mode, delayMs, onCommitReceived } = tx.plan;
        if (typeof onCommitReceived === 'function') onCommitReceived(tx);
        const finish = () => {
          if (mode === 'confirm') {
            commitStaged(tx);
            sendSuccess(socket, { bookmark: newTxBookmark() });
            return;
          }
          if (mode === 'confirm-wrote-nothing') {
            commitStaged(tx);
            commitBookmarks.push(lastTxBookmark);
            sendSuccess(socket, { bookmark: lastTxBookmark });
            return;
          }
          if (mode === 'empty-after-commit') {
            sendEmptySuccess(socket);
            closeSocket(socket);
            return;
          }
          if (mode === 'empty-before-commit') {
            // Already sent or scheduled before COMMIT; never confirm COMMIT.
            return;
          }
          if (mode === 'close-at-commit') {
            socket.destroy();
            return;
          }
          if (mode === 'save-then-close-at-commit') {
            commitStaged(tx);
            socket.destroy();
            return;
          }
          if (mode === 'deadlock-on-commit') {
            failed = true;
            sendFailure(socket, 'Neo.TransientError.Transaction.DeadlockDetected', 'LockClient deadlock on commit');
            return;
          }
          if (mode === 'refuse-on-commit') {
            failed = true;
            sendFailure(socket, 'Neo.ClientError.Schema.ConstraintValidationFailed', 'the commit breaks a constraint');
            return;
          }
          if (mode === 'fail-on-commit' || mode === 'save-then-fail-on-commit') {
            if (mode === 'save-then-fail-on-commit') commitStaged(tx);
            failed = true;
            const code = tx.plan.errorCode || 'Neo.TransientError.General.DatabaseUnavailable';
            const message = tx.plan.errorMessage || 'commit failed';
            if (tx.plan.refuseLaterConnections) {
              if (server.listening) server.close();
              sendFailure(socket, code, message, () => closeSocket(socket));
            } else {
              sendFailure(socket, code, message);
            }
            return;
          }
          commitStaged(tx);
          sendSuccess(socket, { bookmark: newTxBookmark() });
        };
        if (delayMs > 0 && mode !== 'empty-before-commit') setTimeout(finish, delayMs);
        else finish();
        return;
      }
      if (signature === REQ.ROUTE) {
        sendSuccess(socket, {
          rt: { ttl: 300, db: 'neo4j', servers: [{ addresses: [`127.0.0.1:${server.address().port}`], role: 'WRITE' }, { addresses: [`127.0.0.1:${server.address().port}`], role: 'READ' }, { addresses: [`127.0.0.1:${server.address().port}`], role: 'ROUTE' }] },
        });
        return;
      }
      sendSuccess(socket, {});
    }

    socket.on('data', (chunk) => {
      if (phase === 'handshake-init') {
        buf = Buffer.concat([buf, chunk]);
        if (buf.length < 20) return;
        const magic = buf.readUInt32BE(0);
        if (magic !== BOLT_MAGIC) { socket.destroy(); return; }
        let offersV2 = false;
        for (let i = 4; i < 20; i += 4) {
          if (buf.readUInt32BE(i) === NEGOTIATION_V2) offersV2 = true;
        }
        buf = buf.subarray(20);
        if (offersV2) {
          socket.write(encodeHandshakeV2(protoMajor, protoMinor));
          phase = 'handshake-select';
        } else {
          socket.write(Buffer.from([0x00, 0x00, protoMinor, protoMajor]));
          phase = 'messages';
        }
        if (buf.length === 0) return;
      }
      if (phase === 'handshake-select') {
        buf = Buffer.concat([buf, chunk]);
        chunk = Buffer.alloc(0);
        if (buf.length < 5) return;
        const capLen = readVarIntLength(buf, 4);
        if (capLen < 0) return;
        buf = buf.subarray(capLen);
        phase = 'messages';
        if (buf.length === 0) return;
      }
      const data = buf.length ? Buffer.concat([buf, chunk]) : chunk;
      buf = Buffer.alloc(0);
      for (const msg of dechunker.push(data)) handleMessage(msg);
    });
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });

  const { port } = server.address();
  return {
    port,
    uri: `bolt://127.0.0.1:${port}`,
    log,
    get txCount() { return nextTxIndex; },
    get committedCount() { return committedCount; },
    /** The bookmark each confirmed COMMIT was answered with, in order. */
    get commitBookmarks() { return commitBookmarks.slice(); },
    async close() {
      for (const s of [...sockets]) { s.destroy(); sockets.delete(s); }
      if (!server.listening) return;
      await new Promise((resolve) => server.close(() => resolve()));
    },
  };
}

/**
 * Start a Bolt v5.8 stand-in backed by test/helpers/cypherGraphFake.js's in-memory Cypher engine.
 * Each explicit transaction clones the live state on its first statement and stages one commit hook
 * that promotes the cloned state on 'confirm', 'save-then-close-at-commit', and 'save-then-fail-on-commit'.
 */
async function startCypherBoltStandIn(initialState, opts = {}) {
  const CG = require('./cypherGraphFake');
  let liveState = JSON.parse(JSON.stringify(initialState));
  const standIn = await startBoltStandIn({
    ...opts,
    onRun({ cypher, params, tx }) {
      const target = tx
        ? (tx.workState || (tx.workState = JSON.parse(JSON.stringify(liveState))))
        : liveState;
      try {
        const res = CG.exec(target, cypher, params || {}, { write: !!tx });
        const rows = Array.isArray(res.rows) ? res.rows : [];
        const fieldSet = new Set();
        for (const r of rows) {
          if (r && typeof r === 'object') for (const k of Object.keys(r)) fieldSet.add(k);
        }
        const fields = [...fieldSet];
        const out = {
          fields,
          rows: rows.map((r) => fields.map((f) => (r && r[f] !== undefined ? r[f] : null))),
          counters: res.counters || {},
        };
        if (tx && !tx.hasCommitHook) {
          tx.hasCommitHook = true;
          out.commit = () => { liveState = tx.workState; };
        }
        return out;
      } catch (err) {
        return {
          error: {
            code: (err && typeof err.code === 'string' && err.code.startsWith('Neo.'))
              ? err.code
              : 'Neo.DatabaseError.General.UnknownError',
            message: String((err && err.message) || err),
          },
        };
      }
    },
  });
  return {
    port: standIn.port,
    uri: standIn.uri,
    log: standIn.log,
    get txCount() { return standIn.txCount; },
    get committedCount() { return standIn.committedCount; },
    close: () => standIn.close(),
    getState() { return liveState; },
    setState(s) { liveState = JSON.parse(JSON.stringify(s)); },
    read(cypher, params) { return CG.exec(liveState, cypher, params || {}, { write: false }).rows; },
  };
}

module.exports = { startBoltStandIn, startCypherBoltStandIn, REQ, RES, EMPTY_SUCCESS_PAYLOAD };
