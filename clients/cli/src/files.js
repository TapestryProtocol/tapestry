'use strict';
/**
 * Streaming file transfers for the external CLI (ADR graph-operations-first-slice/0130).
 *
 * All file-transfer HTTP transport and atomic temp-file writing live here behind two functions — `sendFile` and
 * `receiveFile` — called by `instance.js`. Nothing here knows any operation name, archive format or sign-in flow:
 * swapping the HTTP library or adding resumable transfers touches this module alone.
 *
 * Guarantees:
 *   - Constant-memory streaming both ways via `stream.pipeline` (no whole-file buffering; safe for multi-GiB transfers).
 *   - Silence/idle timeout (`timeout` ms): resets on every chunk sent or received, so a long active transfer succeeds
 *     while a stalled transfer fails promptly.
 *   - No redirects followed (3xx fails naming `Location`).
 *   - Atomic download placement: refuses an answer with neither `Content-Length` nor chunked encoding, writes to a 0600
 *     temp file beside the target, verifies exact byte count against declared `Content-Length` and stream completeness, and only then places into the target (never overwriting unless
 *     `overwrite` is true, and never leaving a partial file or leftover temp file on failure, or when SIGINT or SIGTERM
 *     stops the process mid-download).
 *   - An upload from a regular file sends exactly as many bytes as it held when checked, its `Content-Length`. The last chunk of
 *     them waits until the file's read finds its end there, so the instance holds a whole body only once the CLI knows
 *     the file still ends where it was checked. A file that grows before then fails (exit 3) with that chunk unsent,
 *     and one that shrinks fails at its end; either way the instance never holds the whole body (story
 *     test-suite-hermeticity #9).
 *   - An upload's write-side EPIPE/ECONNRESET waits for 'response' or 'close', so a refusal already parsed is kept. The
 *     instance drains up to 8 MiB and 2 seconds of a refused body before closing (ADR 0131) so refusals within that
 *     bound arrive cleanly; when a transfer is cut off past that bound or dropped mid-upload before the whole body is
 *     sent, the error says that the connection closed while the file was being sent and that the instance probably
 *     refused it. Time-outs and connection drops after the upload was sent (including mid-response drops) carry
 *     `err.transport` metadata so write callers answer `outcome-unknown`.
 */

const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const crypto = require('crypto');
const { Transform, Writable, pipeline } = require('stream');
const { Usage, Failed } = require('./errors');
const { commas } = require('./format');

const MAX_JSON_RESPONSE_BYTES = 64 * 1024 * 1024;
const MAX_ERROR_RESPONSE_BYTES = 16 * 1024 * 1024;
const IMMEDIATE_FAIL_CODES = new Set(['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'EHOSTUNREACH', 'ENETUNREACH', 'EADDRNOTAVAIL']);
/** Errors from the instance closing the connection while the CLI is still writing a body. */
const CLOSED_WHILE_SENDING_CODES = new Set(['EPIPE', 'ECONNRESET']);


/** The media type part of a Content-Type header, lower-cased ('' when absent). */
function mediaType(header) {
  return String(header || '').split(';')[0].trim().toLowerCase();
}

/** Normalize Node's res.headers['set-cookie'] into a string array. */
function cookiesOf(res) {
  const sc = res && res.headers && res.headers['set-cookie'];
  if (!sc) return [];
  return Array.isArray(sc) ? sc : [String(sc)];
}

/** Extract an optional base filename from Content-Disposition (informational only). */
function dispositionName(header) {
  if (!header) return null;
  const s = String(header);
  const q = /filename="([^"]+)"/i.exec(s);
  const raw = q ? q[1] : ((/filename=([^;\s]+)/i.exec(s) || [])[1] || '');
  if (!raw) return null;
  const base = path.basename(raw.trim());
  return base && base !== '.' && base !== '..' ? base : null;
}

/** Silence/idle timer that resets whenever data moves. */
function idleTimer(ms, onTimeout) {
  let timer = null;
  let stopped = false;
  const bump = () => {
    if (stopped) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      if (stopped) return;
      stopped = true;
      onTimeout();
    }, ms);
  };
  const stop = () => {
    stopped = true;
    if (timer) { clearTimeout(timer); timer = null; }
  };
  bump();
  return { bump, stop };
}

function redirectError(origin, what, res) {
  const loc = res.headers.location;
  let to = loc;
  try { to = new URL(loc, origin).href; } catch { /* as given */ }
  return new Failed(`${origin} answered ${what} with a redirect (HTTP ${res.statusCode}) to ${to || 'nowhere'}. Redirects aren't followed, so nothing was sent there; if that is the instance, use its address.`);
}

function parseJsonBody(origin, what, status, text, cookies, bytesSent) {
  let json;
  try { json = JSON.parse(text); } catch { json = undefined; }
  if (json && typeof json === 'object' && !Array.isArray(json)) {
    return { status, json, cookies };
  }
  if (status === 413) {
    const size = typeof bytesSent === 'number' ? ` (${commas(bytesSent)} bytes)` : '';
    throw new Failed(`${origin} answered ${what} with HTTP 413: the instance, or a proxy in front of it, refused the request's body${size} as too large.`);
  }
  const err = new Failed(`${origin} answered ${what} with HTTP ${status} that isn't JSON (${JSON.stringify(String(text).slice(0, 80))}). Is it a Tapestry instance?`);
  err.transport = { kind: 'non-json', httpStatus: status, requestSent: true };
  throw err;
}

/** Read a bounded text response from `res`, bumping `timer` on each chunk and checking `res.complete`. */
async function readResponseText(res, origin, what, maxBytes, timer) {
  const chunks = [];
  let total = 0;
  let aborted = false;
  const onAborted = () => { aborted = true; };
  res.once('aborted', onAborted);
  try {
    for await (const raw of res) {
      timer.bump();
      const b = Buffer.isBuffer(raw) ? raw : Buffer.from(raw);
      total += b.length;
      if (total > maxBytes) {
        res.destroy();
        throw new Failed(`${origin} answered ${what} with more than ${commas(maxBytes)} bytes of text.`);
      }
      chunks.push(b);
    }
  } catch (e) {
    if (e instanceof Failed) throw e;
    const err = new Failed(`${what} on ${origin} ended before the answer finished: ${(e && e.message) || e}.`);
    err.transport = { kind: 'network-error', requestSent: true, ...(e && e.code ? { code: e.code } : {}) };
    throw err;
  } finally {
    res.removeListener('aborted', onAborted);
  }
  if (aborted || !res.complete) {
    const err = new Failed(`${what} on ${origin} closed before the answer finished.`);
    err.transport = { kind: 'network-error', requestSent: true };
    throw err;
  }
  return Buffer.concat(chunks, total).toString('utf8');
}

/** Place `tmpPath` at `target` atomically; refuse to clobber an existing file unless `overwrite` is true. */
function placeFile(tmpPath, target, overwrite) {
  if (overwrite) {
    fs.renameSync(tmpPath, target);
    return;
  }
  try {
    fs.linkSync(tmpPath, target);
    fs.unlinkSync(tmpPath);
    return;
  } catch (e) {
    if (e && e.code === 'EEXIST') {
      throw new Usage(`${target} already exists. Give --overwrite before the command to replace it, or choose another path.`);
    }
    if (!e || !['EPERM', 'EXDEV', 'ENOTSUP', 'ENOSYS'].includes(e.code)) throw e;
  }
  if (fs.existsSync(target)) {
    throw new Usage(`${target} already exists. Give --overwrite before the command to replace it, or choose another path.`);
  }
  fs.renameSync(tmpPath, target);
}

const STOP_SIGNALS = ['SIGINT', 'SIGTERM'];

/**
 * While a temporary file exists, a SIGINT or SIGTERM removes it and then stops the process by the same signal. Returns
 * the function that removes the handlers again.
 */
function removeOnSignal(cleanup) {
  const handlers = STOP_SIGNALS.map((sig) => {
    const h = () => {
      off();
      try { cleanup(); } catch { /* best effort */ }
      process.kill(process.pid, sig);
    };
    process.once(sig, h);
    return [sig, h];
  });
  function off() { for (const [sig, h] of handlers) process.removeListener(sig, h); }
  return off;
}

/** A Writable sink forwarding to `stdout` with backpressure without ever calling `stdout.end()`. */
function stdoutSink(stdout) {
  return new Writable({
    highWaterMark: 64 * 1024,
    write(chunk, _enc, cb) {
      if (typeof stdout.once !== 'function') {
        try { stdout.write(chunk); cb(); } catch (e) { cb(e); }
        return;
      }
      let done = false;
      const finish = (err) => {
        if (done) return;
        done = true;
        stdout.removeListener('error', onErr);
        stdout.removeListener('drain', onDrain);
        cb(err);
      };
      const onErr = (err) => finish(err);
      const onDrain = () => finish();
      stdout.once('error', onErr);
      const ok = stdout.write(chunk, (err) => {
        if (err) finish(err);
        else if (ok) finish();
      });
      if (!ok) stdout.once('drain', onDrain);
    },
  });
}

/**
 * Stream a file body to an operation route and return its JSON answer `{ status, json, cookies }`.
 *
 * @param {string} origin
 * @param {string} method
 * @param {string} route
 * @param {{
 *   open: () => import('stream').Readable,
 *   contentType: string,
 *   contentLength?: number|null,
 *   maxBytes?: number,
 *   label?: string,
 *   checks?: string,
 *   cookie?: string,
 *   timeout: number,
 *   version: string,
 * }} opts  `checks` is the command whose help lists the operation's refusals, named when the instance closes early
 * @returns {Promise<{ status: number, json: object, cookies: string[] }>}
 */
function sendFile(origin, method, route, { open, contentType, contentLength = null, maxBytes, label = 'The file', checks, cookie, timeout, version }) {
  const url = new URL(route, origin);
  const transport = url.protocol === 'https:' ? https : http;
  const what = `${method} ${route.split('?')[0]}`;
  const headers = {
    'User-Agent': `tapestry-operations-cli/${version}`,
    Accept: 'application/json',
    'Content-Type': contentType,
  };
  if (cookie) headers.Cookie = cookie;
  if (typeof contentLength === 'number') headers['Content-Length'] = String(contentLength);

  return new Promise((resolve, reject) => {
    let settled = false;
    let gotResponse = false;
    let timedOut = false;
    let connected = false;
    let bodyFinished = false;
    let reqErr = null;
    let source = null;
    let counter = null;
    let bytesRead = 0;
    // The chunk that completes a regular file's checked size, held until the file's read finds its end there.
    let held = null;
    const bytesSent = () => bytesRead - (held ? held.length : 0);

    const stopUpload = () => {
      if (source && !source.destroyed) { try { source.destroy(); } catch { /* best effort */ } }
      if (counter && !counter.destroyed) { try { counter.destroy(); } catch { /* best effort */ } }
    };

    let req;
    const timer = idleTimer(timeout, () => {
      timedOut = true;
      stopUpload();
      if (req && !req.destroyed) req.destroy();
      const err = new Failed(`${what} on ${origin} timed out after ${timeout / 1000} seconds (TAPESTRY_TIMEOUT).`);
      err.transport = { kind: 'timeout', requestSent: connected || bytesSent() > 0 };
      rejectOnce(err);
    });

    const resolveOnce = (val) => {
      if (settled) return;
      settled = true;
      timer.stop();
      resolve(val);
    };
    const rejectOnce = (err) => {
      if (settled) return;
      settled = true;
      timer.stop();
      stopUpload();
      reject(err);
    };

    const isPreSendErr = (err) => Boolean(
      err && (
        IMMEDIATE_FAIL_CODES.has(err.code)
        || (!connected && (err.syscall === 'connect' || err.syscall === 'getaddrinfo'))
      ),
    );

    const failFromReqErr = () => {
      if (settled || gotResponse || timedOut) return;
      const code = (reqErr && reqErr.code) || (reqErr && reqErr.message) || 'connection closed';
      if (isPreSendErr(reqErr)) {
        const err = new Failed(`Couldn't reach ${origin}: ${code}.`);
        err.transport = { kind: 'connect-failed', requestSent: false, ...(reqErr.code ? { code: reqErr.code } : {}) };
        rejectOnce(err);
        return;
      }
      const allBytesSent = bodyFinished || req.writableFinished;
      if (!allBytesSent && reqErr && CLOSED_WHILE_SENDING_CODES.has(reqErr.code)) {
        const next = checks ? `Run \`${checks}\` for the checks it makes, or send it again.` : 'Send it again.';
        rejectOnce(new Failed(`${what} on ${origin}: the instance closed the connection while the file was being sent (${code}, after ${commas(bytesSent())} bytes), so it probably refused the file; its answer, if it gave one, was lost. ${next}`));
        return;
      }
      const err = new Failed(`${what} on ${origin} failed before the instance answered: ${code}.`);
      if (connected || allBytesSent || bytesSent() > 0) {
        err.transport = {
          kind: 'network-error',
          requestSent: true,
          ...(reqErr && reqErr.code ? { code: reqErr.code } : {}),
        };
      }
      rejectOnce(err);
    };

    req = transport.request(url, { method, headers });
    req.on('socket', (sock) => {
      if (!sock.connecting) connected = true;
      sock.on('connect', () => {
        connected = true;
        timer.bump();
      });
    });
    req.on('finish', () => { bodyFinished = true; });

    req.on('error', (err) => {
      reqErr = err;
      stopUpload();
      if (gotResponse || settled) return;
      if (isPreSendErr(err)) failFromReqErr();
      // For write-side EPIPE/ECONNRESET, wait for 'response' or 'close' so an early JSON refusal in the receive buffer
      // is never lost.
    });

    req.on('close', () => {
      if (!settled && !gotResponse) failFromReqErr();
    });

    req.on('response', async (res) => {
      gotResponse = true;
      stopUpload();
      timer.bump();
      try {
        if (res.statusCode >= 300 && res.statusCode < 400) {
          res.destroy();
          rejectOnce(redirectError(origin, what, res));
          return;
        }
        const text = await readResponseText(res, origin, what, MAX_JSON_RESPONSE_BYTES, timer);
        const reportedBytes = typeof contentLength === 'number' ? contentLength : bytesSent();
        resolveOnce(parseJsonBody(origin, what, res.statusCode, text, cookiesOf(res), reportedBytes));
      } catch (e) {
        rejectOnce(e);
      }
    });

    try {
      source = open();
    } catch (e) {
      if (!req.destroyed) req.destroy();
      rejectOnce(e instanceof Usage || e instanceof Failed ? e : new Failed(`Couldn't read ${label}: ${(e && e.message) || e}.`));
      return;
    }

    counter = new Transform({
      highWaterMark: 64 * 1024,
      transform(raw, _enc, cb) {
        if (gotResponse || settled || timedOut) { cb(); return; }
        const chunk = Buffer.isBuffer(raw) ? raw : Buffer.from(raw);
        if (!chunk.length) { cb(); return; }
        bytesRead += chunk.length;
        if (typeof contentLength === 'number' && bytesRead > contentLength) {
          cb(new Failed(`${label} changed size while uploading (read more than the ${commas(contentLength)} bytes it held when checked).`));
          return;
        }
        if (typeof maxBytes === 'number' && bytesRead > maxBytes) {
          cb(new Usage(`${label} holds more than ${commas(maxBytes)} bytes, the most this operation takes.`));
          return;
        }
        timer.bump();
        // Sending this chunk would give the instance a whole body. Hold it until the read finds the file's end here:
        // a file that grew meanwhile fails above with it unsent (story test-suite-hermeticity #9).
        if (typeof contentLength === 'number' && bytesRead === contentLength) {
          held = chunk;
          cb();
          return;
        }
        cb(null, chunk);
      },
      flush(cb) {
        if (!gotResponse && !settled && !timedOut && typeof contentLength === 'number' && bytesRead !== contentLength) {
          cb(new Failed(`${label} changed size while uploading (sent ${commas(bytesSent())} of ${commas(contentLength)} bytes).`));
          return;
        }
        timer.bump();
        // The file ends where it was checked: send its last chunk.
        const last = held;
        held = null;
        cb(null, last);
      },
    });

    // Pipe source -> counter -> req manually (not pipeline(source, counter, req)) so an early server response destroys
    // source/counter without destroying req before 'response' is delivered.
    source.on('error', (err) => {
      if (gotResponse || settled || timedOut) return;
      if (!req.destroyed) req.destroy();
      rejectOnce(err instanceof Usage || err instanceof Failed ? err : new Failed(`Couldn't read ${label} while uploading: ${(err && err.message) || err}.`));
    });
    counter.on('error', (err) => {
      if (gotResponse || settled || timedOut) return;
      stopUpload();
      if (!req.destroyed) req.destroy();
      rejectOnce(err instanceof Usage || err instanceof Failed ? err : new Failed(`Couldn't read ${label} while uploading: ${(err && err.message) || err}.`));
    });
    source.pipe(counter).pipe(req);
  });
}

/**
 * Stream a file result from an operation route to `output` (via temp file + byte check + atomic rename) or to `stdout`.
 * A non-2xx JSON response returns `{ status, json, cookies }` without creating any file.
 *
 * @param {string} origin
 * @param {string} method
 * @param {string} route
 * @param {{
 *   expectedContentType?: string,
 *   output: string|null,
 *   overwrite?: boolean,
 *   stdout?: import('stream').Writable|{ write: Function },
 *   cookie?: string,
 *   timeout: number,
 *   version: string,
 * }} opts
 * @returns {Promise<{ status: number, file?: { path: string|null, bytes: number, contentType: string, name: string|null }, json?: object, cookies: string[] }>}
 */
function receiveFile(origin, method, route, { expectedContentType, output, overwrite = false, stdout, cookie, timeout, version }) {
  const url = new URL(route, origin);
  const transport = url.protocol === 'https:' ? https : http;
  const what = `${method} ${route.split('?')[0]}`;
  const wantType = mediaType(expectedContentType);
  const headers = {
    'User-Agent': `tapestry-operations-cli/${version}`,
    Accept: wantType ? `${wantType}, application/json` : '*/*',
    'Accept-Encoding': 'identity',
  };
  if (cookie) headers.Cookie = cookie;

  return new Promise((resolve, reject) => {
    let settled = false;
    let timedOut = false;
    let activeRes = null;
    let activeCleanup = null;
    let req;

    const runCleanup = () => {
      const fn = activeCleanup;
      activeCleanup = null;
      if (fn) fn();
    };

    const timer = idleTimer(timeout, () => {
      timedOut = true;
      if (activeRes && !activeRes.destroyed) activeRes.destroy(new Error('timeout'));
      if (req && !req.destroyed) req.destroy();
      runCleanup();
      rejectOnce(new Failed(`${what} on ${origin} timed out after ${timeout / 1000} seconds (TAPESTRY_TIMEOUT).`));
    });

    const resolveOnce = (val) => {
      if (settled) return;
      settled = true;
      timer.stop();
      resolve(val);
    };
    const rejectOnce = (err) => {
      if (settled) return;
      settled = true;
      timer.stop();
      reject(err);
    };

    req = transport.request(url, { method, headers });
    req.on('socket', (sock) => { sock.on('connect', () => timer.bump()); });
    req.on('error', (err) => {
      if (settled || timedOut) return;
      const code = (err && err.code) || (err && err.message) || String(err);
      rejectOnce(new Failed(`Couldn't reach ${origin}: ${code}.`));
    });

    req.on('response', async (res) => {
      activeRes = res;
      timer.bump();
      try {
        const status = res.statusCode;
        const cookies = cookiesOf(res);
        if (status >= 300 && status < 400) {
          res.destroy();
          rejectOnce(redirectError(origin, what, res));
          return;
        }
        if (method === 'GET' && (status === 414 || status === 431)) {
          res.destroy();
          rejectOnce(new Failed(`${origin} answered ${what} with HTTP ${status}: its inputs are too long for a read's address, where a read's inputs travel.`));
          return;
        }
        if (status < 200 || status >= 300) {
          const text = await readResponseText(res, origin, what, MAX_ERROR_RESPONSE_BYTES, timer);
          resolveOnce(parseJsonBody(origin, what, status, text, cookies, null));
          return;
        }

        const actualType = mediaType(res.headers['content-type']);
        if (wantType && actualType !== wantType) {
          res.destroy();
          rejectOnce(new Failed(`${origin} answered ${what} with Content-Type ${JSON.stringify(actualType || 'none')}, expected ${JSON.stringify(wantType)}.`));
          return;
        }

        const clHeader = res.headers['content-length'];
        let declaredBytes = null;
        if (clHeader !== undefined) {
          const s = String(clHeader).trim();
          if (!/^\d+$/.test(s) || !Number.isSafeInteger(Number(s))) {
            res.destroy();
            rejectOnce(new Failed(`${origin} answered ${what} with an invalid Content-Length (${JSON.stringify(clHeader)}).`));
            return;
          }
          declaredBytes = Number(s);
        }
        // A close-delimited answer (no length, not chunked) cut off by a clean close looks whole, so it isn't saved.
        const chunked = /(^|,)\s*chunked\s*$/i.test(String(res.headers['transfer-encoding'] || ''));
        if (output !== null && declaredBytes === null && !chunked) {
          res.destroy();
          rejectOnce(new Failed(`${origin} answered ${what} with a file but declared no length and didn't send it chunked, so a cut-off answer couldn't be told from a whole one; nothing was saved.`));
          return;
        }

        const suggestedName = dispositionName(res.headers['content-disposition']);
        let resAborted = false;
        const onAborted = () => { resAborted = true; };
        res.once('aborted', onAborted);

        let bytesWritten = 0;
        const counter = new Transform({
          highWaterMark: 64 * 1024,
          transform(raw, _enc, cb) {
            timer.bump();
            const chunk = Buffer.isBuffer(raw) ? raw : Buffer.from(raw);
            if (!chunk.length) { cb(); return; }
            bytesWritten += chunk.length;
            if (declaredBytes !== null && bytesWritten > declaredBytes) {
              cb(new Failed(`${origin} sent more than the declared ${commas(declaredBytes)} bytes for ${what}.`));
              return;
            }
            cb(null, chunk);
          },
        });

        let tmpPath = null;
        let ws = null;
        let releaseSignals = () => {};
        let sink;
        if (output !== null) {
          tmpPath = path.join(path.dirname(output), `.${path.basename(output)}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`);
          const removeTemp = () => {
            if (ws) { try { ws.destroy(); } catch { /* best effort */ } ws = null; }
            try { fs.rmSync(tmpPath, { force: true }); } catch { /* best effort */ }
          };
          const signalsOff = removeOnSignal(removeTemp);
          activeCleanup = () => { signalsOff(); removeTemp(); };
          releaseSignals = signalsOff;
          ws = fs.createWriteStream(tmpPath, { flags: 'wx', mode: 0o600, highWaterMark: 64 * 1024 });
          sink = ws;
        } else {
          sink = stdoutSink(stdout);
        }

        pipeline(res, counter, sink, (err) => {
          res.removeListener('aborted', onAborted);
          if (timedOut || settled) { runCleanup(); return; }
          if (err) {
            runCleanup();
            if (err instanceof Usage || err instanceof Failed) { rejectOnce(err); return; }
            if (resAborted || !res.complete) {
              const ofPart = declaredBytes !== null ? ` of ${commas(declaredBytes)}` : '';
              rejectOnce(new Failed(`${what} on ${origin} dropped before the file finished (${commas(bytesWritten)}${ofPart} bytes received).`));
              return;
            }
            const where = output !== null ? `saving ${output}` : 'writing standard output';
            rejectOnce(new Failed(`${what} on ${origin} failed while ${where}: ${(err && err.message) || err}.`));
            return;
          }
          if (resAborted || !res.complete) {
            runCleanup();
            const ofPart = declaredBytes !== null ? ` of ${commas(declaredBytes)}` : '';
            rejectOnce(new Failed(`${what} on ${origin} dropped before the file finished (${commas(bytesWritten)}${ofPart} bytes received).`));
            return;
          }
          if (declaredBytes !== null && bytesWritten !== declaredBytes) {
            runCleanup();
            rejectOnce(new Failed(`${what} on ${origin} ended after ${commas(bytesWritten)} bytes, expected ${commas(declaredBytes)}.`));
            return;
          }
          if (output !== null) {
            ws = null;
            try {
              placeFile(tmpPath, output, overwrite);
              activeCleanup = null;
              releaseSignals();
            } catch (placeErr) {
              runCleanup();
              rejectOnce(placeErr instanceof Usage || placeErr instanceof Failed
                ? placeErr
                : new Failed(`${what} on ${origin} failed while saving ${output}: ${(placeErr && placeErr.message) || placeErr}.`));
              return;
            }
          }
          resolveOnce({
            status,
            file: { path: output, bytes: bytesWritten, contentType: actualType || wantType, name: suggestedName },
            cookies,
          });
        });
      } catch (e) {
        runCleanup();
        rejectOnce(e);
      }
    });

    req.end();
  });
}

module.exports = { sendFile, receiveFile };
