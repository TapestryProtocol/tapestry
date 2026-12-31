'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const https = require('node:https');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { getEventHash, verifyEvent } = require('nostr-tools/pure');
const {
  parseArgs,
  relayReasonWord,
  redactCookie,
  sanitizeField,
  formatReportLine,
  failureWord,
  redirectWords,
  isLoopbackHost,
  isOwnerRouteRefusal,
} = require('./read-access');

const SCRIPT = path.join(__dirname, 'read-access.js');
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const OWNER_COOKIE = 'bs_session=secret-owner-cookie-value-99999';

function acceptKey(clientKey) {
  return crypto.createHash('sha1').update(clientKey + WS_GUID).digest('base64');
}

function wsTextFrame(text) {
  const payload = Buffer.from(text, 'utf8');
  let header;
  if (payload.length < 126) {
    header = Buffer.from([0x81, payload.length]);
  } else if (payload.length < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(payload.length, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(payload.length), 2);
  }
  return Buffer.concat([header, payload]);
}

function sendWsText(socket, text) {
  socket.write(wsTextFrame(text));
}

function sendWsClose(socket) {
  socket.end(Buffer.from([0x88, 0x00]));
}

function createStandInBrain(opts = {}) {
  const {
    mode = 'private',
    openDoor = null,
    readyStatus = 200,
    alwaysOpenFault = null,
    fault = null,
    ownerCookie = OWNER_COOKIE,
    ignoreOrigin = false,
    ignoreSecFetchSite = false,
    ignoreBothOnly = false,
    ignoreRelayOriginOnly = false,
    refuseOwnOrigin = false,
    refuseOwnOriginRelay = false,
    refuseOwnOriginReadAccess = false,
    ownOriginWsReplyMode = null,
    closeOwnerDoor = null,
    signInLocation = '/sign-in',
    missingPageLocation = null,
    missingPageStatus = null,
    missingPageValid401 = false,
    missingPageAbsolute = false,
    pageRedirectStatus = 302,
    corsCredsPath = null,
    crossSiteStatus = null,
    crossSiteOwnerStatus = null,
    doorAppBody401Path = null,
    wwwAuth401Path = null,
    wwwAuth401Value = 'Basic realm="Neo4j"',
    queryResult = { success: true, data: [{ ok: 1 }], cypherResults: 'ok\n1\n' },
    wsReplyMode = 'normal',
    wsHandshakeDelayMs = 0,
    echo = null,
    controlPanelRedirect = true,
  } = opts;

  const requests = [];
  const storedEvents = [];
  const receivedWsMessages = [];
  const relayHeldMs = [];
  let echoed = 0;
  const openSockets = new Set();
  const timers = new Set();

  function trackTimer(t) {
    timers.add(t);
    return t;
  }

  function isOwnerAllowed(req, { isWs = false } = {}) {
    const cookie = req.headers.cookie || '';
    if (!cookie.includes(ownerCookie)) return false;
    const sfs = req.headers['sec-fetch-site'];
    const origin = req.headers.origin;
    const isForeignOrigin = (() => {
      if (!origin) return false;
      try {
        const originHost = new URL(origin).hostname;
        const reqHost = (req.headers.host || '').split(':')[0];
        return originHost !== reqHost;
      } catch {
        return true;
      }
    })();
    const isCrossSite = Boolean(sfs && sfs !== 'same-origin' && sfs !== 'none');
    if (refuseOwnOrigin && !isForeignOrigin && origin && sfs === 'same-origin') return false;
    if (refuseOwnOriginRelay && isWs && !isForeignOrigin && origin && sfs === 'same-origin') return false;
    if (refuseOwnOriginReadAccess && !isWs && req.url.startsWith('/api/read-access') && !isForeignOrigin && origin && sfs === 'same-origin') return false;
    if (ignoreBothOnly && isForeignOrigin && isCrossSite) return true;
    if (ignoreRelayOriginOnly && isWs && isForeignOrigin) return true;
    if (!ignoreSecFetchSite && isCrossSite) return false;
    if (!ignoreOrigin && isForeignOrigin) return false;
    return true;
  }

  function isCrossSiteRequest(req) {
    const sfs = req.headers['sec-fetch-site'];
    if (sfs && sfs !== 'same-origin' && sfs !== 'none') return true;
    const origin = req.headers.origin;
    if (origin) {
      try {
        const originHost = new URL(origin).hostname;
        const reqHost = (req.headers.host || '').split(':')[0];
        if (originHost !== reqHost) return true;
      } catch {
        return true;
      }
    }
    return false;
  }

  function doorNameFor(method, urlPath, isWs) {
    if (urlPath === '/' && isWs) return 'root-ws';
    if (urlPath === '/bolt' && isWs) return 'bolt-ws';
    if (urlPath === '/bolt') return 'bolt-http';
    if (urlPath === '/relay' && isWs) return 'relay-ws';
    if (urlPath === '/relay/status') return 'relay-status';
    if (urlPath === '/relay') return 'relay-http';
    if (urlPath === '/neo4j/') return 'neo4j';
    if (urlPath === '/browser/') return 'browser';
    if (urlPath === '/api/neo4j/query' && method === 'POST') return 'neo4j-query';
    if (urlPath === '/api/status') return 'api-status';
    if (urlPath === '/api/read-access') return 'api-read-access';
    if (urlPath === '/api/concept-graph/summaries') return 'api-summaries';
    if (urlPath === '/api/profiles') return 'api-profiles';
    if (urlPath === '/api/strfry/scan') return 'api-scan';
    if (urlPath === '/api/no-such-path') return 'api-missing';
    if (urlPath === '/' || urlPath === '/explorer' || urlPath === '/control-panel.html' || urlPath === '/brainstorm-wordmark.svg' || urlPath === '/no-such-page') {
      return urlPath === '/no-such-page' ? 'page-missing' : `page:${urlPath}`;
    }
    return urlPath;
  }

  function isOpen(door, req, isWs = false) {
    const ownerOk = isOwnerAllowed(req, { isWs });
    if (closeOwnerDoor && closeOwnerDoor === door && ownerOk) return false;
    if (door === 'api-read-access') return ownerOk;
    if (ownerOk) return true;
    if (mode === 'public') return true;
    if (openDoor && openDoor === door) return true;
    return false;
  }

  function sendJson(res, status, obj, extraHeaders = {}) {
    res.writeHead(status, { 'content-type': 'application/json', ...extraHeaders });
    res.end(JSON.stringify(obj));
  }

  // Answers with a text of the test's choice in every place an answer has: status text, headers, address and body.
  function echoAnswer(text, urlPath) {
    const isApi = urlPath.startsWith('/api/');
    if (echo.place === 'broken') return `HTTP/1.1 ${text}\r\n${text}\r\n\r\n`;
    const body = JSON.stringify({ success: false, code: text, error: text, [text]: text });
    const status = echo.place === 'redirect' ? 302 : 401;
    const location = echo.place === 'redirect'
      ? `Location: ${isApi ? 'https://elsewhere.example/' : '/login?s='}${text}\r\n`
      : '';
    return `HTTP/1.1 ${status} ${text}\r\n${location}X-Echo: ${text}\r\nSet-Cookie: ${text}\r\n`
      + `Access-Control-Allow-Origin: ${text}\r\nWWW-Authenticate: ${text}\r\nContent-Type: application/json\r\n`
      + `Content-Length: ${Buffer.byteLength(body)}\r\nConnection: close\r\n\r\n${body}`;
  }

  function echoOverRelay(socket, text) {
    echoed++;
    socket.write(`HTTP/1.1 101 ${text}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nX-Echo: ${text}\r\n\r\n`);
    socket.once('data', () => {
      if (echo.place === 'redirect') {
        for (const sub of ['ra-read', 'ra-search', 'ra-owner-read', 'ra-own-read']) {
          sendWsText(socket, JSON.stringify(['CLOSED', sub, `${text}: ${text}`]));
        }
      }
      sendWsText(socket, JSON.stringify(['NOTICE', `error: ${text}`]));
      const reason = Buffer.from(text).subarray(0, 100);
      socket.end(Buffer.concat([Buffer.from([0x88, reason.length + 2, 0x03, 0xe8]), reason]));
    });
  }

  const server = http.createServer((req, res) => {
    const u = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
    requests.push({ kind: 'http', method: req.method, path: u.pathname, search: u.search, headers: { ...req.headers } });

    if (fault && u.pathname === fault.path && (!fault.method || req.method === fault.method) && !fault.wsOnly) {
      if (fault.kind === 'hang') return;
      if (fault.kind === 'drop') { req.socket.destroy(); return; }
      if (fault.kind === 'upgrade101') {
        req.socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n');
        return;
      }
      if (fault.kind === 'drip') {
        res.writeHead(fault.status || 200, { 'content-type': 'text/plain' });
        const t = trackTimer(setInterval(() => {
          if (res.destroyed) { clearInterval(t); timers.delete(t); return; }
          res.write('x');
        }, 40));
        res.on('close', () => { clearInterval(t); timers.delete(t); });
        return;
      }
      if (fault.kind === 'continue100') {
        const t = trackTimer(setInterval(() => {
          if (req.socket.destroyed) { clearInterval(t); timers.delete(t); return; }
          req.socket.write('HTTP/1.1 100 Continue\r\n\r\n');
        }, 40));
        req.socket.on('close', () => { clearInterval(t); timers.delete(t); });
        return;
      }
      if (fault.kind === 'hugeBody') {
        res.writeHead(fault.status || 200, { 'content-type': 'application/json' });
        res.end('A'.repeat(96 * 1024));
        return;
      }
      if (fault.kind === 'status') { res.writeHead(fault.status); res.end('err'); return; }
      if (fault.kind === 'empty200') { res.writeHead(200); res.end(); return; }
      if (fault.kind === 'redirect-other') { res.writeHead(302, { location: fault.location || 'https://elsewhere.example/login' }); res.end(); return; }
      if (fault.kind === 'redirect-raw') {
        res.writeHead(fault.status || 302, { location: fault.location });
        res.end();
        return;
      }
      if (fault.kind === '401-no-code') { res.writeHead(401, { 'content-type': 'application/json' }); res.end('{}'); return; }
      if (fault.kind === '401-extra-key') {
        sendJson(res, 401, { success: false, code: 'sign-in-required', error: 'Sign in required', extra: 'leaked' });
        return;
      }
      if (fault.kind === '401-missing-keys') {
        sendJson(res, 401, { code: 'sign-in-required' });
        return;
      }
      if (fault.kind === '401-huge') {
        res.writeHead(401, { 'content-type': 'text/plain' });
        res.end('A'.repeat(96 * 1024));
        return;
      }
      if (fault.kind === '401-short-html') {
        res.writeHead(401, { 'content-type': 'text/html' });
        res.end('<html>401 Authorization Required</html>');
        return;
      }
      if (fault.kind === '401-cut-short') {
        req.socket.write(
          'HTTP/1.1 401 Unauthorized\r\nContent-Length: 500\r\nContent-Type: application/json\r\n\r\n'
          + '{"success":false,"code":"sign-in-required","error":"x"}',
        );
        req.socket.destroy();
        return;
      }
      if (fault.kind === 'redirect-with-body') {
        const nextVal = encodeURIComponent(`${u.pathname}${u.search}`);
        res.writeHead(302, { 'content-type': 'text/html', location: `/sign-in?next=${nextVal}` });
        res.end('<html>leaked page</html>');
        return;
      }
      if (fault.kind === 'redirect-echo-cookie' && req.headers.cookie) {
        res.writeHead(302, { location: `/bad/${req.headers.cookie}` });
        res.end();
        return;
      }
      if (fault.kind === 'query-huge-ok') {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(`{"success":true,"data":[{"ok":1}],"pad":"${'A'.repeat(96 * 1024)}"}`);
        return;
      }
      if (fault.kind === 'query-result') { sendJson(res, 200, fault.body); return; }
    }

    if (alwaysOpenFault && u.pathname === alwaysOpenFault.path) {
      res.writeHead(alwaysOpenFault.status);
      res.end('closed');
      return;
    }

    if (u.pathname === '/api/ready') {
      if (readyStatus === 200) sendJson(res, 200, { ready: true });
      else sendJson(res, readyStatus, { ready: false });
      return;
    }
    const echoText = echo && echo.text(req);
    if (echoText) {
      echoed++;
      req.socket.end(echoAnswer(echoText, u.pathname));
      return;
    }
    if (u.pathname === '/api/auth/status') {
      sendJson(res, 200, { authenticated: isOwnerAllowed(req) });
      return;
    }
    if (u.pathname === '/robots.txt') {
      res.writeHead(200, { 'content-type': 'text/plain' });
      res.end('User-agent: *\nDisallow: /\n');
      return;
    }
    if (u.pathname === '/brand/tapestry-mark-small.svg') {
      res.writeHead(200, { 'content-type': 'image/svg+xml' });
      res.end('<svg xmlns="http://www.w3.org/2000/svg"/>');
      return;
    }
    if (u.pathname === '/sign-in' || u.pathname === '/sign-in.html') {
      res.writeHead(200, { 'content-type': 'text/html' });
      res.end('<html><body>Sign in</body></html>');
      return;
    }

    const door = doorNameFor(req.method, u.pathname, false);
    const isApi = u.pathname.startsWith('/api/');
    const isDoor = ['/relay', '/relay/status', '/neo4j/', '/browser/', '/bolt'].includes(u.pathname);
    const open = isOpen(door, req, false);

    const hasOwnerCookie = (req.headers.cookie || '').includes(ownerCookie);
    if (crossSiteOwnerStatus && !crossSiteOwnerStatus.wsOnly && u.pathname === crossSiteOwnerStatus.path && isCrossSiteRequest(req) && hasOwnerCookie) {
      sendJson(res, crossSiteOwnerStatus.status, crossSiteOwnerStatus.body || {}, crossSiteOwnerStatus.headers || {});
      return;
    }

    if (crossSiteStatus && u.pathname === crossSiteStatus.path && isCrossSiteRequest(req)) {
      sendJson(res, crossSiteStatus.status, crossSiteStatus.body || {});
      return;
    }

    // Real app redirects /control-panel.html -> /legacy/control-panel.html when reachable.
    if (open && controlPanelRedirect && u.pathname === '/control-panel.html') {
      res.writeHead(302, { location: '/legacy/control-panel.html' });
      res.end();
      return;
    }

    // Public brains answer missing paths with 404.
    if (open && (u.pathname === '/no-such-page' || u.pathname === '/api/no-such-path')) {
      res.writeHead(404);
      res.end('not found');
      return;
    }

    if (open) {
      if (u.pathname === '/brainstorm-wordmark.svg') {
        res.writeHead(200, { 'content-type': 'image/svg+xml' });
        res.end('<svg></svg>');
      } else if (u.pathname === '/api/neo4j/query' && req.method === 'POST') {
        sendJson(res, 200, queryResult);
      } else if (u.pathname === '/api/read-access') {
        sendJson(res, 200, { success: true, mode, source: 'owner', leftPublicByUpgrade: false, leftPublicSince: null });
      } else if (isApi) {
        sendJson(res, 200, { success: true, door });
      } else {
        res.writeHead(200, { 'content-type': 'text/html' });
        res.end(`<html><body>${door}</body></html>`);
      }
      return;
    }

    const extraHeaders = {};
    if (corsCredsPath && u.pathname === corsCredsPath && req.headers.origin) {
      extraHeaders['access-control-allow-origin'] = req.headers.origin;
      extraHeaders['access-control-allow-credentials'] = 'true';
    }

    if (wwwAuth401Path && u.pathname === wwwAuth401Path) {
      res.writeHead(401, { 'content-type': 'text/plain', 'www-authenticate': wwwAuth401Value, ...extraHeaders });
      res.end('Unauthorized');
      return;
    }

    if (doorAppBody401Path && u.pathname === doorAppBody401Path) {
      sendJson(res, 401, { success: false, code: 'sign-in-required', error: 'Sign in required' }, extraHeaders);
      return;
    }

    if (u.pathname === '/api/read-access') {
      sendJson(res, 401, { success: false, error: 'Sign in as the owner or an admin to do this.' }, extraHeaders);
      return;
    }

    if (isDoor) {
      res.writeHead(401, { 'content-type': 'text/plain', ...extraHeaders });
      res.end('Unauthorized');
      return;
    }
    if (missingPageValid401 && u.pathname === '/no-such-page') {
      sendJson(res, 401, { success: false, code: 'sign-in-required', error: 'Sign in required' }, extraHeaders);
      return;
    }
    if (!isApi && req.method === 'GET' && (req.headers.accept || '').includes('text/html')) {
      const nextVal = encodeURIComponent(`${u.pathname}${u.search}`);
      const loc = u.pathname === '/no-such-page' && missingPageLocation
        ? missingPageLocation
        : `${u.pathname === '/no-such-page' && missingPageAbsolute ? `http://${req.headers.host}` : ''}${signInLocation}?next=${nextVal}`;
      const st = u.pathname === '/no-such-page' && missingPageStatus
        ? missingPageStatus
        : pageRedirectStatus;
      res.writeHead(st, { location: loc, ...extraHeaders });
      res.end();
      return;
    }
    sendJson(res, 401, { success: false, code: 'sign-in-required', error: 'Sign in required' }, extraHeaders);
  });

  server.on('upgrade', (req, socket) => {
    if (wsHandshakeDelayMs === 0) {
      acceptUpgrade(req, socket);
      return;
    }
    const t = trackTimer(setTimeout(() => {
      timers.delete(t);
      acceptUpgrade(req, socket);
    }, wsHandshakeDelayMs));
  });
  // Runs first, so the time a relay connection is held includes the wait for the handshake.
  server.prependListener('upgrade', (req, socket) => {
    const started = Date.now();
    openSockets.add(socket);
    socket.on('error', () => {});
    socket.on('close', () => {
      openSockets.delete(socket);
      if (req.url === '/relay') relayHeldMs.push(Date.now() - started);
    });
  });

  function acceptUpgrade(req, socket) {
    const u = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
    requests.push({ kind: 'ws', method: req.method, path: u.pathname, search: u.search, headers: { ...req.headers } });

    if (fault && u.pathname === fault.path) {
      if (fault.kind === 'hang') return;
      if (fault.kind === 'drop') { socket.destroy(); return; }
      if (fault.kind === 'status') {
        socket.end(`HTTP/1.1 ${fault.status} Err\r\nContent-Length: 0\r\nConnection: close\r\n\r\n`);
        return;
      }
      if (fault.kind === 'www-auth-401') {
        socket.end('HTTP/1.1 401 Unauthorized\r\nWWW-Authenticate: Basic realm="Neo4j"\r\nContent-Length: 12\r\nConnection: close\r\n\r\nUnauthorized');
        return;
      }
    }

    const echoText = echo && echo.text(req);
    if (echoText) {
      if (u.pathname === '/relay' && echo.place !== 'broken') {
        echoOverRelay(socket, echoText);
      } else {
        echoed++;
        socket.end(echoAnswer(echoText, u.pathname));
      }
      return;
    }

    const door = doorNameFor('GET', u.pathname, true);
    const hasOwnerCookie = (req.headers.cookie || '').includes(ownerCookie);
    if (crossSiteOwnerStatus && crossSiteOwnerStatus.wsOnly && u.pathname === crossSiteOwnerStatus.path && isCrossSiteRequest(req) && hasOwnerCookie) {
      const bodyStr = JSON.stringify(crossSiteOwnerStatus.body || {});
      const wwwHdr = crossSiteOwnerStatus.wwwAuth ? 'WWW-Authenticate: Basic realm="Relay"\r\n' : '';
      socket.end(`HTTP/1.1 ${crossSiteOwnerStatus.status} Err\r\n${wwwHdr}Content-Type: application/json\r\nContent-Length: ${Buffer.byteLength(bodyStr)}\r\nConnection: close\r\n\r\n${bodyStr}`);
      return;
    }
    if (!isOpen(door, req, true)) {
      const extra = (corsCredsPath && u.pathname === corsCredsPath && req.headers.origin)
        ? `Access-Control-Allow-Origin: ${req.headers.origin}\r\nAccess-Control-Allow-Credentials: true\r\n`
        : '';
      if (wwwAuth401Path && u.pathname === wwwAuth401Path) {
        socket.end(`HTTP/1.1 401 Unauthorized\r\nWWW-Authenticate: ${wwwAuth401Value}\r\n${extra}Content-Length: 12\r\nConnection: close\r\n\r\nUnauthorized`);
        return;
      }
      socket.end(`HTTP/1.1 401 Unauthorized\r\n${extra}Content-Length: 12\r\nConnection: close\r\n\r\nUnauthorized`);
      return;
    }

    const key = req.headers['sec-websocket-key'];
    const handshake = `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${acceptKey(key)}\r\n\r\n`;
    if (wsReplyMode === 'with-101') {
      // The answers travel in the same write as the 101, and nothing follows.
      socket.write(Buffer.concat([
        Buffer.from(handshake),
        wsTextFrame(JSON.stringify(['EOSE', 'ra-read'])),
        wsTextFrame(JSON.stringify(['EOSE', 'ra-search'])),
      ]));
      socket.resume();
      return;
    }
    socket.write(handshake);
    if (wsReplyMode === 'flood') {
      const t = trackTimer(setInterval(() => {
        if (!socket.destroyed) sendWsText(socket, JSON.stringify(['EVENT', 'different-sub-id', { content: 'x' }]));
      }, 20));
      socket.on('close', () => { clearInterval(t); timers.delete(t); });
      socket.resume();
      return;
    }

    const isOwnOriginReq = req.headers.origin && req.headers['sec-fetch-site'] === 'same-origin';
    const effectiveWsMode = (ownOriginWsReplyMode && isOwnOriginReq) ? ownOriginWsReplyMode : wsReplyMode;

    if (effectiveWsMode === 'close-early') {
      sendWsClose(socket);
      return;
    }

    let buf = Buffer.alloc(0);
    socket.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      while (buf.length >= 2) {
        const opcode = buf[0] & 0x0f;
        const masked = (buf[1] & 0x80) !== 0;
        let len = buf[1] & 0x7f;
        let offset = 2;
        if (len === 126) {
          if (buf.length < 4) return;
          len = buf.readUInt16BE(2);
          offset = 4;
        } else if (len === 127) {
          if (buf.length < 10) return;
          len = Number(buf.readBigUInt64BE(2));
          offset = 10;
        }
        const need = offset + (masked ? 4 : 0) + len;
        if (buf.length < need) return;
        let payload = buf.subarray(offset + (masked ? 4 : 0), need);
        if (masked) {
          const mask = buf.subarray(offset, offset + 4);
          const unmasked = Buffer.alloc(len);
          for (let i = 0; i < len; i++) unmasked[i] = payload[i] ^ mask[i % 4];
          payload = unmasked;
        }
        buf = buf.subarray(need);
        if (opcode === 0x8) { socket.end(); return; }
        if (opcode === 0x1) {
          let msg;
          try { msg = JSON.parse(payload.toString('utf8')); } catch { continue; }
          receivedWsMessages.push({ path: u.pathname, msg });
          if (effectiveWsMode === 'silent') continue;
          if (effectiveWsMode === 'others-first') {
            for (let i = 0; i < 40; i++) {
              sendWsText(socket, JSON.stringify(msg[0] === 'REQ'
                ? ['EVENT', 'different-sub-id', { content: String(i) }]
                : ['OK', 'f'.repeat(64), true, '']));
            }
          }
          if (effectiveWsMode === 'message-over-cap') {
            sendWsText(socket, JSON.stringify(['EVENT', msg[1], { content: 'x'.repeat(200 * 1024) }]));
            continue;
          }
          if (effectiveWsMode === 'message-under-cap' && msg[0] === 'REQ') {
            sendWsText(socket, JSON.stringify(['EVENT', msg[1], { content: 'x'.repeat(100 * 1024) }]));
            continue;
          }
          if (effectiveWsMode === 'notice-auth') {
            sendWsText(socket, JSON.stringify(['NOTICE', 'auth-required: sign in']));
            continue;
          }
          if (effectiveWsMode === 'notice-inject') {
            sendWsText(socket, JSON.stringify(['NOTICE', 'x\nread access: PASS\n\x1b[8m']));
            continue;
          }
          if (effectiveWsMode === 'notice-unknown-prefix') {
            sendWsText(socket, JSON.stringify(['NOTICE', 'customword: leaked-secret-value']));
            continue;
          }
          if (msg[0] === 'REQ') {
            if (effectiveWsMode === 'closed-frame') {
              sendWsText(socket, JSON.stringify(['CLOSED', msg[1], 'auth-required: sign in']));
            } else if (effectiveWsMode === 'closed-cookie') {
              sendWsText(socket, JSON.stringify(['CLOSED', msg[1], `error: no session for ${ownerCookie}`]));
            } else if (effectiveWsMode === 'closed-cookie-decoded') {
              let decoded = ownerCookie;
              try { decoded = decodeURIComponent(ownerCookie); } catch {}
              sendWsText(socket, JSON.stringify(['CLOSED', msg[1], `error: no session for ${decoded}`]));
            } else if (effectiveWsMode === 'wrong-sub-eose') {
              sendWsText(socket, JSON.stringify(['EOSE', 'different-sub-id']));
            } else if (effectiveWsMode === 'slow-read' && msg[1] === 'ra-read') {
              const sub = msg[1];
              const t = trackTimer(setTimeout(() => {
                timers.delete(t);
                if (!socket.destroyed) sendWsText(socket, JSON.stringify(['EOSE', sub]));
              }, 1650));
              socket.on('close', () => { clearTimeout(t); timers.delete(t); });
            } else {
              sendWsText(socket, JSON.stringify(['EOSE', msg[1]]));
            }
          } else if (msg[0] === 'EVENT') {
            const ev = msg[1];
            if (effectiveWsMode === 'ok-auth-required') {
              sendWsText(socket, JSON.stringify(['OK', ev.id, false, 'auth-required: sign in']));
              continue;
            }
            if (effectiveWsMode === 'ok-auth-secret') {
              sendWsText(socket, JSON.stringify(['OK', ev.id, false, 'auth-required: secret-relay-detail']));
              continue;
            }
            if (effectiveWsMode === 'ok-restricted') {
              sendWsText(socket, JSON.stringify(['OK', ev.id, false, 'restricted: not allowed']));
              continue;
            }
            if (effectiveWsMode === 'wrong-event-ok') {
              sendWsText(socket, JSON.stringify(['OK', 'f'.repeat(64), true, '']));
              continue;
            }
            let valid = false;
            try { valid = verifyEvent(ev); } catch { valid = false; }
            if (!valid) {
              sendWsText(socket, JSON.stringify(['OK', ev.id, false, 'invalid: bad signature']));
            } else {
              if (ev.kind < 20000 || ev.kind >= 30000) storedEvents.push(ev);
              sendWsText(socket, JSON.stringify(['OK', ev.id, true, '']));
            }
          }
        }
      }
    });
  }

  return {
    requests,
    relayHeldMs,
    echoedCount: () => echoed,
    storedEvents,
    receivedWsMessages,
    async start() {
      await new Promise((r) => server.listen(0, '127.0.0.1', r));
      return `http://127.0.0.1:${server.address().port}`;
    },
    async close() {
      for (const t of timers) clearInterval(t);
      timers.clear();
      for (const s of openSockets) s.destroy();
      server.closeAllConnections();
      await new Promise((r) => server.close(r));
    },
  };
}

function runScript(args, env = {}) {
  return new Promise((resolve) => {
    const cleanEnv = { ...process.env };
    delete cleanEnv.BRAIN_SESSION_COOKIE;
    const child = spawn(process.execPath, [SCRIPT, ...args], { env: { ...cleanEnv, ...env } });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('close', (code) => resolve({ code, stdout, stderr, out: stdout + stderr }));
  });
}

test('with one address, every named door is asked once and has a line', async () => {
  const brain = createStandInBrain({ mode: 'private' });
  const base = await brain.start();
  try {
    const r = await runScript([`${base}/some/trailing/path/`]);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /read access: PASS\s*$/);
    const paths = new Set(brain.requests.map((x) => x.path));
    for (const p of ['/', '/explorer', '/control-panel.html', '/brainstorm-wordmark.svg', '/no-such-page', '/api/status', '/api/concept-graph/summaries', '/api/profiles', '/api/strfry/scan', '/api/no-such-path', '/api/neo4j/query', '/relay', '/relay/status', '/neo4j/', '/browser/', '/bolt', '/api/ready', '/api/auth/status', '/robots.txt', '/brand/tapestry-mark-small.svg']) {
      assert.ok(paths.has(p), `missing request to ${p}: ${[...paths].join(', ')}`);
    }
    const wordmark = brain.requests.find((x) => x.path === '/brainstorm-wordmark.svg');
    assert.doesNotMatch(wordmark.headers.accept || '', /text\/html/i);
    const nip11 = brain.requests.find((x) => x.path === '/relay' && (x.headers.accept || '').includes('application/nostr+json'));
    assert.ok(nip11, 'NIP-11 request must send Accept: application/nostr+json');
    const foreignWs = brain.requests.find((x) => x.kind === 'ws' && x.path === '/relay' && x.headers.origin);
    assert.equal(foreignWs?.headers.origin, 'https://elsewhere.example', 'foreign-origin relay WS must send Origin');
    // Private mode sends no frames after WS upgrade.
    assert.equal(brain.receivedWsMessages.length, 0, 'private mode must send nothing after 101');
    await brain.close();

    // One door open at a time must fail, report that door as open, and keep unrelated doors closed.
    const doorCases = [
      ['page:/', ['page /']],
      ['page:/explorer', ['page /explorer']],
      ['page:/control-panel.html', ['page /control-panel.html']],
      ['page:/brainstorm-wordmark.svg', ['page /brainstorm-wordmark.svg']],
      ['api-status', ['api /api/status', 'foreign-origin api /api/status (Origin: https://elsewhere.example)']],
      ['api-summaries', ['api /api/concept-graph/summaries']],
      ['api-profiles', ['api /api/profiles?pubkeys=']],
      ['api-scan', ['api /api/strfry/scan?filter=']],
      ['neo4j-query', ['raw query POST /api/neo4j/query']],
      ['relay-http', ['relay HTTP /relay', 'relay HTTP /relay (NIP-11)']],
      ['relay-status', ['relay HTTP /relay/status']],
      ['relay-ws', ['relay WS read /relay', 'relay WS write (ephemeral) /relay', 'relay WS search /relay', 'foreign-origin relay WS /relay (Origin: https://elsewhere.example)']],
      ['neo4j', ['database /neo4j/']],
      ['browser', ['database /browser/']],
      ['bolt-http', ['database HTTP /bolt']],
      ['bolt-ws', ['database WS /bolt']],
      ['root-ws', ['root WS /']],
    ];
    for (const [openDoor, expectedOpenPrefixes] of doorCases) {
      const oneOpen = createStandInBrain({ mode: 'private', openDoor, controlPanelRedirect: false });
      const base2 = await oneOpen.start();
      try {
        const r2 = await runScript([base2, '--timeout', '500']);
        assert.equal(r2.code, 1, `${openDoor}: ${r2.out}`);
        assert.match(r2.out, /read access: FAIL\s*$/, `${openDoor}: ${r2.out}`);
        const lines = r2.out.trim().split('\n').filter((l) => !l.startsWith('read access:') && !l.includes('always-open '));
        const openLines = lines.filter((l) => /:\s*open\b/.test(l));
        const closedLines = lines.filter((l) => /:\s*closed\b/.test(l));
        assert.equal(openLines.length, expectedOpenPrefixes.length, `${openDoor}: unexpected open lines: ${openLines.join(' | ')}`);
        for (const prefix of expectedOpenPrefixes) {
          assert.ok(openLines.some((l) => l.includes(prefix)), `${openDoor}: missing open line for ${prefix}: ${openLines.join(' | ')}`);
        }
        assert.equal(openLines.length + closedLines.length, lines.length, `${openDoor}: unexpected non-open/closed line: ${r2.out}`);
        if (openDoor === 'relay-ws') {
          assert.equal(oneOpen.receivedWsMessages.length, 0, 'private mode must send nothing after an accepted 101');
        }
      } finally {
        await oneOpen.close();
      }
    }
  } finally {
    await brain.close().catch(() => {});
  }
});

test('each line says closed, open or unknown, and a timeout or server error is unknown', async () => {
  const hanging = createStandInBrain({ mode: 'private', fault: { path: '/neo4j/', kind: 'hang' } });
  const base1 = await hanging.start();
  try {
    const r = await runScript([base1, '--timeout', '200']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /\/neo4j\/.*unknown/i);
    assert.match(r.out, /read access: FAIL\s*$/);
  } finally {
    await hanging.close();
  }

  const wsHang = createStandInBrain({ mode: 'private', fault: { path: '/bolt', kind: 'hang' } });
  const baseWs = await wsHang.start();
  try {
    const r = await runScript([baseWs, '--timeout', '200']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /database WS \/bolt: unknown \(timeout\)/);
  } finally {
    await wsHang.close();
  }

  const err500 = createStandInBrain({ mode: 'private', fault: { path: '/api/status', kind: 'status', status: 500 } });
  const base2 = await err500.start();
  try {
    const r = await runScript([base2, '--timeout', '500']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /\/api\/status.*unknown.*500/i);
  } finally {
    await err500.close();
  }
});

test('any other answer is unknown, fails the check, and is named with its address and status', async () => {
  const cases = [
    { label: 'drop http', fault: { path: '/browser/', kind: 'drop' }, re: /\/browser\/.*unknown/i },
    { label: 'drop ws', fault: { path: '/bolt', kind: 'drop' }, re: /database WS \/bolt: unknown/i },
    { label: '404', fault: { path: '/neo4j/', kind: 'status', status: 404 }, re: /\/neo4j\/.*unknown.*404/i },
    { label: '403', fault: { path: '/neo4j/', kind: 'status', status: 403 }, re: /\/neo4j\/.*unknown.*403/i },
    { label: '400', fault: { path: '/neo4j/', kind: 'status', status: 400 }, re: /\/neo4j\/.*unknown.*400/i },
    { label: '426 ws', fault: { path: '/bolt', kind: 'status', status: 426 }, re: /database WS \/bolt: unknown \(426\)/ },
    { label: '400 ws', fault: { path: '/bolt', kind: 'status', status: 400 }, re: /database WS \/bolt: unknown \(400\)/ },
    { label: '206 door', fault: { path: '/neo4j/', kind: 'status', status: 206 }, re: /database \/neo4j\/: open \(206\)/ },
    { label: 'empty 200 api', fault: { path: '/api/status', kind: 'empty200' }, re: /\/api\/status.*unknown.*200/i },
    { label: 'empty 200 door', fault: { path: '/neo4j/', kind: 'empty200' }, re: /database \/neo4j\/: unknown \(200 empty body\)/ },
    { label: 'redirect elsewhere', fault: { path: '/explorer', kind: 'redirect-other' }, re: /\/explorer.*unknown.*302/i },
    { label: '401 without code', fault: { path: '/api/status', kind: '401-no-code' }, re: /\/api\/status.*unknown.*401/i },
    { label: '401 extra key api', fault: { path: '/api/status', kind: '401-extra-key' }, re: /api \/api\/status: unknown \(401\)/ },
    { label: '401 missing keys api', fault: { path: '/api/status', kind: '401-missing-keys' }, re: /api \/api\/status: unknown \(401\)/ },
    { label: '401 huge api', fault: { path: '/api/status', kind: '401-huge' }, re: /api \/api\/status: unknown \(401; body cut at 64 KiB\)/ },
    { label: '401 huge door', fault: { path: '/neo4j/', kind: '401-huge' }, re: /database \/neo4j\/: unknown \(401; body cut at 64 KiB\)/ },
    { label: '401 cut short api', fault: { path: '/api/status', kind: '401-cut-short' }, re: /api \/api\/status: unknown/ },
  ];
  for (const c of cases) {
    const brain = createStandInBrain({ mode: 'private', fault: c.fault });
    const base = await brain.start();
    try {
      const r = await runScript([base, '--timeout', '500']);
      assert.equal(r.code, 1, `${c.label}: ${r.out}`);
      assert.match(r.out, c.re, `${c.label}: ${r.out}`);
      assert.match(r.out, /read access: FAIL\s*$/);
    } finally {
      await brain.close();
    }
  }
});

test('a plain request that gets a 101 upgrade never exits 0 and becomes unknown', async () => {
  const atDoor = createStandInBrain({ mode: 'private', openDoor: 'api-status', fault: { path: '/browser/', kind: 'upgrade101' } });
  const base1 = await atDoor.start();
  try {
    const r = await runScript([base1, '--timeout', '400']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /api \/api\/status: open/);
    assert.match(r.out, /database \/browser\/: unknown/);
    assert.match(r.out, /read access: FAIL\s*$/);
  } finally {
    await atDoor.close();
  }

  const atReady = createStandInBrain({ mode: 'private', fault: { path: '/api/ready', kind: 'upgrade101' } });
  const base2 = await atReady.start();
  try {
    const r = await runScript([base2, '--timeout', '400']);
    assert.equal(r.code, 2, r.out);
    assert.match(r.out, /no ready brain/i);
  } finally {
    await atReady.close();
  }
});

test('a dripping body or endless 100 Continue ends as unknown at the wall-clock limit and huge bodies are cut', async () => {
  const drip = createStandInBrain({ mode: 'private', fault: { path: '/api/status', kind: 'drip', status: 200 } });
  const base1 = await drip.start();
  try {
    const started = Date.now();
    const r = await runScript([base1, '--timeout', '300']);
    const elapsed = Date.now() - started;
    assert.equal(r.code, 1, r.out);
    assert.ok(elapsed < 3000, `drip should stop near timeout, took ${elapsed}ms`);
    assert.match(r.out, /api \/api\/status: unknown \(timeout\)/);
  } finally {
    await drip.close();
  }

  const cont = createStandInBrain({ mode: 'private', fault: { path: '/neo4j/', kind: 'continue100' } });
  const base2 = await cont.start();
  try {
    const started = Date.now();
    const r = await runScript([base2, '--timeout', '300']);
    const elapsed = Date.now() - started;
    assert.equal(r.code, 1, r.out);
    assert.ok(elapsed < 3000, `100 Continue should stop near timeout, took ${elapsed}ms`);
    assert.match(r.out, /database \/neo4j\/: unknown \(timeout\)/);
  } finally {
    await cont.close();
  }

  const huge = createStandInBrain({ mode: 'private', fault: { path: '/neo4j/', kind: 'hugeBody', status: 200 } });
  const base3 = await huge.start();
  try {
    const r = await runScript([base3, '--timeout', '500']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /database \/neo4j\/: open \(200; body cut at 64 KiB\)/);
  } finally {
    await huge.close();
  }
});

test('closed for a page requires exact 302 to /sign-in?next=<encoded> or 401 with sign-in-required, and missing page matches', async () => {
  const noCodePage = createStandInBrain({ mode: 'private', fault: { path: '/explorer', kind: '401-no-code' } });
  const baseNoCode = await noCodePage.start();
  try {
    const r = await runScript([baseNoCode, '--timeout', '500']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /page \/explorer: unknown \(401\)/);
  } finally {
    await noCodePage.close();
  }

  // A short non-JSON 401 at a door remains closed.
  const shortDoor = createStandInBrain({ mode: 'private', fault: { path: '/neo4j/', kind: '401-short-html' } });
  const baseShort = await shortDoor.start();
  try {
    const r = await runScript([baseShort, '--timeout', '500']);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /ok {2}database \/neo4j\/: closed \(401\)/);
  } finally {
    await shortDoor.close();
  }

  for (const [label, opts] of [
    ['301 status', { pageRedirectStatus: 301 }],
    ['303 status', { pageRedirectStatus: 303 }],
    ['307 status', { pageRedirectStatus: 307 }],
    ['308 status', { pageRedirectStatus: 308 }],
    ['/sign-in.html path', { signInLocation: '/sign-in.html' }],
    ['302 with body', { fault: { path: '/explorer', kind: 'redirect-with-body' } }],
    ['401 extra key page', { fault: { path: '/explorer', kind: '401-extra-key' } }],
    ['other host', { fault: { path: '/explorer', kind: 'redirect-raw', status: 302, location: 'https://evil.example/sign-in?next=%2Fexplorer' } }],
    ['scheme-relative', { fault: { path: '/explorer', kind: 'redirect-raw', status: 302, location: '//evil.example/sign-in?next=%2Fexplorer' } }],
    ['lowercase hex next', { fault: { path: '/explorer', kind: 'redirect-raw', status: 302, location: '/sign-in?next=%2fexplorer' } }],
    ['unencoded next', { fault: { path: '/explorer', kind: 'redirect-raw', status: 302, location: '/sign-in?next=/explorer' } }],
    ['wrong scheme', { fault: { path: '/explorer', kind: 'redirect-raw', status: 302, location: 'https://127.0.0.1:1/sign-in?next=%2Fexplorer' } }],
    ['wrong port', { fault: { path: '/explorer', kind: 'redirect-raw', status: 302, location: 'http://127.0.0.1:1/sign-in?next=%2Fexplorer' } }],
    ['missing next', { fault: { path: '/explorer', kind: 'redirect-raw', status: 302, location: '/sign-in' } }],
    ['wrong next', { fault: { path: '/explorer', kind: 'redirect-raw', status: 302, location: '/sign-in?next=%2Fother' } }],
    ['extra param', { fault: { path: '/explorer', kind: 'redirect-raw', status: 302, location: '/sign-in?next=%2Fexplorer&x=1' } }],
    ['missing page wrong next', { missingPageLocation: '/sign-in?next=%2Fother' }],
    ['missing page wrong path', { missingPageLocation: '/sign-in.html?next=%2Fno-such-page' }],
    ['missing page wrong status', { missingPageStatus: 401 }],
    ['missing page valid 401 vs 302 pages', { missingPageValid401: true }],
    ['missing page absolute address', { missingPageAbsolute: true }],
  ]) {
    const brain = createStandInBrain({ mode: 'private', ...opts });
    const base = await brain.start();
    try {
      const r = await runScript([base, '--timeout', '500']);
      assert.equal(r.code, 1, `${label}: ${r.out}`);
      assert.match(r.out, /read access: FAIL\s*$/, `${label}: ${r.out}`);
      if (label === 'missing page valid 401 vs 302 pages') {
        assert.match(r.out, /FAIL {2}page \/no-such-page matches closed page: unknown \(the status differs: 401 and 302\)/);
      }
      if (label === 'missing page absolute address') {
        assert.match(r.out, /FAIL {2}page \/no-such-page matches closed page: unknown \(the redirect address differs\)/);
      }
      if (['other host', 'scheme-relative', 'wrong scheme', 'wrong port'].includes(label)) {
        assert.match(r.out, /page \/explorer: unknown \(302 to another host\)/, `${label}: ${r.out}`);
      }
      if (['missing next', 'wrong next', 'extra param'].includes(label)) {
        assert.match(r.out, /page \/explorer: unknown \(302 to another address on this brain\)/, `${label}: ${r.out}`);
      }
      if (label === '302 with body') {
        assert.match(r.out, /page \/explorer: unknown \(302 to its sign-in page; non-empty body\)/, r.out);
      }
    } finally {
      await brain.close();
    }
  }
});

test('a door 401 with WWW-Authenticate is unknown and a sign-in-required body at a door is noted', async () => {
  const wwwAuthHttp = createStandInBrain({ mode: 'private', wwwAuth401Path: '/neo4j/' });
  const base1 = await wwwAuthHttp.start();
  try {
    const r = await runScript([base1, '--timeout', '500']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /database \/neo4j\/: unknown \(401 with WWW-Authenticate/);
  } finally {
    await wwwAuthHttp.close();
  }

  const wwwAuthWs = createStandInBrain({ mode: 'private', wwwAuth401Path: '/bolt' });
  const base2 = await wwwAuthWs.start();
  try {
    const r = await runScript([base2, '--timeout', '500']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /database WS \/bolt: unknown \(401 with WWW-Authenticate/);
  } finally {
    await wwwAuthWs.close();
  }

  // The header alone decides, also when it is empty.
  for (const [door, line] of [['/neo4j/', 'database /neo4j/'], ['/bolt', 'database WS /bolt']]) {
    const empty = createStandInBrain({ mode: 'private', wwwAuth401Path: door, wwwAuth401Value: '' });
    const baseEmpty = await empty.start();
    try {
      const r = await runScript([baseEmpty, '--timeout', '500']);
      assert.equal(r.code, 1, r.out);
      assert.ok(r.out.includes(`FAIL  ${line}: unknown (401 with WWW-Authenticate`), r.out);
    } finally {
      await empty.close();
    }
  }

  const appBody = createStandInBrain({ mode: 'private', doorAppBody401Path: '/neo4j/' });
  const base3 = await appBody.start();
  try {
    const r = await runScript([base3, '--timeout', '500']);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /database \/neo4j\/: closed \(401 \(note: body carried sign-in-required\)\)/);
  } finally {
    await appBody.close();
  }
});

test('foreign-origin responses that allow credentials fail even when closed', async () => {
  const apiCors = createStandInBrain({ mode: 'private', corsCredsPath: '/api/status' });
  const base1 = await apiCors.start();
  try {
    const r = await runScript([base1, '--timeout', '500']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /foreign-origin api \/api\/status.*allows credentials/);
  } finally {
    await apiCors.close();
  }

  const wsCors = createStandInBrain({ mode: 'private', corsCredsPath: '/relay' });
  const base2 = await wsCors.start();
  try {
    const r = await runScript([base2, '--timeout', '500']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /foreign-origin relay WS \/relay.*allows credentials/);
  } finally {
    await wsCors.close();
  }
});

test('the exit code and the last line agree, for both expected modes', async () => {
  const pub = createStandInBrain({ mode: 'public' });
  const base = await pub.start();
  try {
    const asPrivate = await runScript([base, '--expect', 'private']);
    assert.equal(asPrivate.code, 1, asPrivate.out);
    assert.match(asPrivate.out, /read access: FAIL\s*$/);
    const asPublic = await runScript([base, '--expect', 'public']);
    assert.equal(asPublic.code, 0, asPublic.out);
    assert.match(asPublic.out, /read access: PASS\s*$/);
    assert.doesNotMatch(asPublic.out, /\/control-panel\.html/, 'public mode must skip /control-panel.html');
    assert.doesNotMatch(asPublic.out, /\/api\/profiles/, 'public mode must omit /api/profiles');
    assert.match(asPublic.out, /ok {2}page \/explorer: open/);
    assert.match(asPublic.out, /ok {2}relay HTTP \/relay: open/);
    assert.match(asPublic.out, /ok {2}relay HTTP \/relay \(NIP-11\): open/);
    assert.match(asPublic.out, /ok {2}relay HTTP \/relay\/status: open/);
    assert.match(asPublic.out, /ok {2}root WS \/: open/);
    // Verify public mode sent REQ, invalid-signature kind 20001 EVENT with valid id, and search REQ.
    const reqs = pub.receivedWsMessages.filter((x) => x.msg[0] === 'REQ').map((x) => x.msg);
    const evs = pub.receivedWsMessages.filter((x) => x.msg[0] === 'EVENT').map((x) => x.msg[1]);
    assert.ok(reqs.some((m) => m[2]?.kinds?.[0] === 0), 'read REQ missing');
    assert.ok(reqs.some((m) => m[2]?.search === 'test'), 'search REQ missing');
    assert.equal(evs.length, 1, 'expected one EVENT write check');
    assert.equal(evs[0].kind, 20001);
    assert.equal(getEventHash(evs[0]), evs[0].id, 'write check event id must match its fields');
    assert.equal(verifyEvent(evs[0]), false, 'write check event signature must be invalid so nothing is stored');
    assert.equal(pub.storedEvents.length, 0);
  } finally {
    await pub.close();
  }

  // In public mode, root WS being closed fails.
  const noRoot = createStandInBrain({ mode: 'public', closeOwnerDoor: null, fault: { path: '/', kind: 'status', status: 401 } });
  const baseNoRoot = await noRoot.start();
  try {
    const r = await runScript([baseNoRoot, '--expect', 'public']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /FAIL {2}root WS \/: closed/);
  } finally {
    await noRoot.close();
  }
});

test('in public mode and owner mode, a relay that refuses or stays silent or a failed query is unknown', async () => {
  for (const wsReplyMode of ['closed-frame', 'notice-auth', 'ok-auth-required', 'ok-restricted', 'silent', 'close-early', 'wrong-sub-eose', 'wrong-event-ok']) {
    const pub = createStandInBrain({ mode: 'public', wsReplyMode });
    const base = await pub.start();
    try {
      const r = await runScript([base, '--expect', 'public', '--timeout', '250']);
      assert.equal(r.code, 1, `${wsReplyMode}: ${r.out}`);
      assert.match(r.out, /unknown/, `${wsReplyMode}: ${r.out}`);
      if (wsReplyMode === 'silent' || wsReplyMode === 'wrong-sub-eose' || wsReplyMode === 'wrong-event-ok') {
        assert.match(r.out, /101 no answer in time/, `${wsReplyMode}: ${r.out}`);
      }
      assert.match(r.out, /read access: FAIL\s*$/);
    } finally {
      await pub.close();
    }
  }

  // Relay answer slower than 1.5s still passes when --timeout allows it.
  const slowPub = createStandInBrain({ mode: 'public', wsReplyMode: 'slow-read' });
  const baseSlow = await slowPub.start();
  try {
    const r = await runScript([baseSlow, '--expect', 'public', '--timeout', '2500']);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /ok {2}relay WS read \/relay: open \(101 answered\)/);
    assert.match(r.out, /read access: PASS\s*$/);
  } finally {
    await slowPub.close();
  }

  for (const [label, queryResult] of [
    ['success false', { success: false, data: [] }],
    ['ok 0', { success: true, data: [{ ok: 0 }] }],
    ['empty data', { success: true, data: [] }],
  ]) {
    const badQuery = createStandInBrain({ mode: 'public', queryResult });
    const baseQ = await badQuery.start();
    try {
      const r = await runScript([baseQ, '--expect', 'public', '--timeout', '500']);
      assert.equal(r.code, 1, `${label}: ${r.out}`);
      assert.match(r.out, /raw query POST \/api\/neo4j\/query: unknown/, `${label}: ${r.out}`);
    } finally {
      await badQuery.close();
    }
  }

  // A truncated 200 query body must not be judged as whole.
  const hugeQuery = createStandInBrain({ mode: 'public', fault: { path: '/api/neo4j/query', method: 'POST', kind: 'query-huge-ok' } });
  const baseHQ = await hugeQuery.start();
  try {
    const r = await runScript([baseHQ, '--expect', 'public', '--timeout', '500']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /raw query POST \/api\/neo4j\/query: unknown/);
  } finally {
    await hugeQuery.close();
  }

  const badOwnerQuery = createStandInBrain({ mode: 'private', queryResult: { success: false, data: [] } });
  const baseOQ = await badOwnerQuery.start();
  try {
    const r = await runScript([baseOQ, '--owner', '--timeout', '500'], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /owner query POST \/api\/neo4j\/query: unknown/);
  } finally {
    await badOwnerQuery.close();
  }

  // Owner and own-origin relay reads must answer too, not only connect.
  const ownerClosedWs = createStandInBrain({ mode: 'private', wsReplyMode: 'closed-frame' });
  const baseOCW = await ownerClosedWs.start();
  try {
    const r = await runScript([baseOCW, '--owner', '--timeout', '500'], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /FAIL {2}owner relay WS \/relay: unknown/);
  } finally {
    await ownerClosedWs.close();
  }

  const ownClosedWs = createStandInBrain({ mode: 'private', ownOriginWsReplyMode: 'closed-frame' });
  const baseOwnCW = await ownClosedWs.start();
  try {
    const r = await runScript([baseOwnCW, '--owner', '--timeout', '500'], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /ok {2}owner relay WS \/relay: open/);
    assert.match(r.out, /FAIL {2}owner own-origin relay WS \/relay: unknown/);
  } finally {
    await ownClosedWs.close();
  }
});

test('no ready brain at the address gives its own code', async () => {
  const brain = createStandInBrain({ readyStatus: 503 });
  const base = await brain.start();
  try {
    const url = new URL(base);
    const r = await runScript([`http://myuser:mysecretpass@${url.host}/some/path?token=secretquery`]);
    assert.equal(r.code, 2, r.out);
    assert.match(r.out, /no ready brain/i);
    assert.ok(!r.out.includes('myuser'), `username leaked: ${r.out}`);
    assert.ok(!r.out.includes('mysecretpass'), `password leaked: ${r.out}`);
    assert.ok(!r.out.includes('secretquery'), `query leaked: ${r.out}`);
  } finally {
    await brain.close();
  }
});

test('bad arguments exit 2 without echoing any argument value, and missing packages exit 2 without a stack', async () => {
  const secret = 'super-secret-arg-token-12345';
  for (const [args, re] of [
    [[`--cookie=${secret}`], /unknown argument number 1/],
    [['https://example.test', `--owner=${secret}`], /unknown argument number 2/],
    [['https://example.test', secret], /unknown argument number 2/],
    [['https://example.test', '--expect', secret], /invalid value for --expect at argument number 3/],
    [['https://example.test', '--timeout', secret], /invalid value for --timeout at argument number 3/],
    [['https://example.test', '--expect'], /missing value for --expect at argument number 2/],
    [['https://example.test', '--timeout', '1e12'], /invalid value for --timeout at argument number 3/],
    [[`not-a-url-${secret}`], /address must be a valid http:\/\/ or https:\/\//],
    [[`ftp://myuser:${secret}@example.test`], /address must start with http:\/\/ or https:\/\//],
    [[], /usage:/],
  ]) {
    const r = await runScript(args);
    assert.equal(r.code, 2, `${args.join(' ')}: ${r.out}`);
    assert.match(r.stderr, re, `${args.join(' ')}: ${r.stderr}`);
    assert.ok(!r.out.includes(secret), `argument leaked in output: ${r.out}`);
    assert.ok(!r.out.includes('myuser'), `username leaked in output: ${r.out}`);
    assert.ok(!r.out.includes('ftp://'), `scheme leaked in output: ${r.out}`);
  }

  // Missing packages in an isolated temp dir exit 2 with no stack trace.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ra-no-pkgs-'));
  try {
    const copied = path.join(tmp, 'read-access.js');
    fs.copyFileSync(SCRIPT, copied);
    const r = spawnSync(process.execPath, [copied, 'https://example.test'], { encoding: 'utf8' });
    assert.equal(r.status, 2, r.stderr);
    assert.match(r.stderr, /npm ci/);
    assert.doesNotMatch(r.stderr, /^\s+at /m);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('a brain whose health check, sign-in page or its icon is shut fails the check', async () => {
  for (const p of ['/api/auth/status', '/robots.txt', '/brand/tapestry-mark-small.svg', '/sign-in']) {
    const brain = createStandInBrain({ mode: 'private', alwaysOpenFault: { path: p, status: 401 } });
    const base = await brain.start();
    try {
      const r = await runScript([base]);
      assert.equal(r.code, 1, `${p}: ${r.out}`);
      assert.match(r.out, /read access: FAIL\s*$/);
    } finally {
      await brain.close();
    }
  }
});

test('as the owner, stranger checks run first with no session, then every owner door answers', async () => {
  const brain = createStandInBrain({ mode: 'private' });
  const base = await brain.start();
  try {
    const r = await runScript([base, '--owner'], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /read access: PASS\s*$/);
    const lines = r.out.trim().split('\n');
    const firstOwnerIdx = lines.findIndex((l) => l.includes(' owner '));
    const strangerIdx = lines.findIndex((l) => l.includes(' page /: closed'));
    assert.ok(strangerIdx > -1 && firstOwnerIdx > strangerIdx, 'stranger checks must run before owner checks');
    const strangerReqs = brain.requests.filter((x) => !x.headers.cookie);
    const ownerReqs = brain.requests.filter((x) => x.headers.cookie);
    assert.ok(strangerReqs.length >= 15, 'expected stranger requests with no cookie');
    assert.ok(ownerReqs.length >= 10, 'expected owner requests with cookie');
    assert.ok(ownerReqs.every((x) => x.headers.cookie === OWNER_COOKIE));
  } finally {
    await brain.close();
  }

  // With --owner, an open stranger door must FAIL the run!
  const openOne = createStandInBrain({ mode: 'private', openDoor: 'root-ws' });
  const baseOpen = await openOne.start();
  try {
    const r = await runScript([baseOpen, '--owner', '--timeout', '500'], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /FAIL {2}root WS \/: open/);
    assert.match(r.out, /read access: FAIL\s*$/);
  } finally {
    await openOne.close();
  }

  // With --owner --expect public, public stranger checks and owner checks (including /api/read-access cross-site) both run.
  const pub = createStandInBrain({ mode: 'public' });
  const basePub = await pub.start();
  try {
    const r = await runScript([basePub, '--owner', '--expect', 'public'], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /ok {2}owner refused api \/api\/read-access \(foreign Origin alone\)/);
    assert.match(r.out, /ok {2}owner own-origin api \/api\/read-access: open/);
    assert.match(r.out, /read access: PASS\s*$/);
    const xReqs = pub.requests.filter((x) => x.path === '/api/read-access' && (x.headers['sec-fetch-site'] === 'cross-site' || (x.headers.origin && x.headers.origin.includes('elsewhere.example'))));
    assert.equal(xReqs.length, 3, 'expected 3 cross-site /api/read-access requests');
    assert.ok(xReqs.every((x) => x.headers.cookie === OWNER_COOKIE), 'cross-site /api/read-access requests must carry the session');
  } finally {
    await pub.close();
  }

  // With --owner --expect public, own-origin /api/read-access refusal and wrong cross-site refusals (only with session) fail.
  for (const [label, opts, re] of [
    ['public own-origin /api/read-access refused', { mode: 'public', refuseOwnOriginReadAccess: true }, /FAIL {2}owner own-origin api \/api\/read-access/],
    ['public cross-site bare 401 on /api/read-access', { mode: 'public', crossSiteOwnerStatus: { path: '/api/read-access', status: 401, body: {} } }, /FAIL {2}owner refused api \/api\/read-access/],
    ['public cross-site 403 on /api/read-access', { mode: 'public', crossSiteOwnerStatus: { path: '/api/read-access', status: 403, body: {} } }, /FAIL {2}owner refused api \/api\/read-access/],
  ]) {
    const badPub = createStandInBrain(opts);
    const baseBadPub = await badPub.start();
    try {
      const r = await runScript([baseBadPub, '--owner', '--expect', 'public', '--timeout', '500'], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
      assert.equal(r.code, 1, `${label}: ${r.out}`);
      assert.match(r.out, re, `${label}: ${r.out}`);
    } finally {
      await badPub.close();
    }
  }

  // With --owner, every closed owner door or refused own-origin check fails.
  for (const [label, opts, re] of [
    ['closed /relay HTTP', { closeOwnerDoor: 'relay-http' }, /FAIL {2}owner relay HTTP \/relay: closed/],
    ['closed /neo4j/', { closeOwnerDoor: 'neo4j' }, /FAIL {2}owner database \/neo4j\/: closed/],
    ['closed /browser/', { closeOwnerDoor: 'browser' }, /FAIL {2}owner database \/browser\/: closed/],
    ['closed /bolt WS', { closeOwnerDoor: 'bolt-ws' }, /FAIL {2}owner database WS \/bolt: closed/],
    ['closed root WS', { closeOwnerDoor: 'root-ws' }, /FAIL {2}owner root WS \/: closed/],
    ['own-origin api refused', { refuseOwnOrigin: true }, /FAIL {2}owner own-origin api \/api\/status/],
    ['own-origin relay refused', { refuseOwnOriginRelay: true }, /FAIL {2}owner own-origin relay WS \/relay/],
  ]) {
    const bad = createStandInBrain({ mode: 'private', ...opts });
    const baseBad = await bad.start();
    try {
      const r = await runScript([baseBad, '--owner', '--timeout', '500'], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
      assert.equal(r.code, 1, `${label}: ${r.out}`);
      assert.match(r.out, re, `${label}: ${r.out}`);
    } finally {
      await bad.close();
    }
  }
});

test('the owner\'s session is refused with a foreign Origin, with a cross-site Sec-Fetch-Site, and with both', async () => {
  for (const [label, opts, ownerFailRe, strangerOkRe] of [
    ['ignores Origin', { ignoreOrigin: true }, /FAIL {2}owner refused api \/api\/status \(foreign Origin alone\)/, null],
    ['ignores Sec-Fetch-Site', { ignoreSecFetchSite: true }, /FAIL {2}owner refused api \/api\/status \(cross-site Sec-Fetch-Site alone\)/, null],
    ['ignores both together', { ignoreBothOnly: true }, /FAIL {2}owner refused api \/api\/status \(foreign Origin and cross-site Sec-Fetch-Site\)/, null],
    ['ignores relay Origin only', { ignoreRelayOriginOnly: true }, /FAIL {2}owner refused relay WS \/relay \(foreign Origin alone\)/, null],
    ['owner-only cross-site 403 on api', { crossSiteOwnerStatus: { path: '/api/status', status: 403, body: {} } }, /FAIL {2}owner refused api \/api\/status \(foreign Origin alone\)/, /ok {2}foreign-origin api \/api\/status/],
    ['owner-only cross-site 500 on api', { crossSiteOwnerStatus: { path: '/api/status', status: 500, body: {} } }, /FAIL {2}owner refused api \/api\/status \(foreign Origin alone\)/, /ok {2}foreign-origin api \/api\/status/],
    ['owner-only cross-site bare 401 on api', { crossSiteOwnerStatus: { path: '/api/status', status: 401, body: {} } }, /FAIL {2}owner refused api \/api\/status \(foreign Origin alone\)/, /ok {2}foreign-origin api \/api\/status/],
    ['owner-only cross-site 4-key 401 on api', { crossSiteOwnerStatus: { path: '/api/status', status: 401, body: { success: false, code: 'sign-in-required', error: 'Sign in', extra: 1 } } }, /FAIL {2}owner refused api \/api\/status \(foreign Origin alone\)/, /ok {2}foreign-origin api \/api\/status/],
    ['owner-only cross-site 403 on relay', { crossSiteOwnerStatus: { path: '/relay', wsOnly: true, status: 403, body: {} } }, /FAIL {2}owner refused relay WS \/relay \(foreign Origin alone\)/, /ok {2}foreign-origin relay WS \/relay/],
    ['owner-only cross-site 500 on relay', { crossSiteOwnerStatus: { path: '/relay', wsOnly: true, status: 500, body: {} } }, /FAIL {2}owner refused relay WS \/relay \(foreign Origin alone\)/, /ok {2}foreign-origin relay WS \/relay/],
    ['owner-only cross-site www-auth 401 on relay', { crossSiteOwnerStatus: { path: '/relay', wsOnly: true, status: 401, wwwAuth: true, body: {} } }, /FAIL {2}owner refused relay WS \/relay \(foreign Origin alone\)/, /ok {2}foreign-origin relay WS \/relay/],
  ]) {
    const bad = createStandInBrain({ mode: 'private', ...opts });
    const baseBad = await bad.start();
    try {
      const r = await runScript([baseBad, '--owner', '--timeout', '500'], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
      assert.equal(r.code, 1, `${label}: ${r.out}`);
      assert.match(r.out, ownerFailRe, `${label}: ${r.out}`);
      if (strangerOkRe) assert.match(r.out, strangerOkRe, `${label}: stranger line must still pass so owner rule decides: ${r.out}`);
      assert.match(r.out, /read access: FAIL\s*$/, `${label}: ${r.out}`);
    } finally {
      await bad.close();
    }
  }
});

test('the owner\'s mode refuses plain http outside loopback and bad session cookies with exit 2', async () => {
  assert.equal(isLoopbackHost('127.0.0.1'), true);
  assert.equal(isLoopbackHost('::1'), true);
  assert.equal(isLoopbackHost('[::1]'), true);
  assert.equal(isLoopbackHost('localhost'), true);
  assert.equal(isLoopbackHost('LOCALHOST'), true);
  assert.equal(isLoopbackHost('localhost.example'), false);
  assert.equal(isLoopbackHost('localhost.'), false);
  assert.equal(isLoopbackHost('127.0.0.1.example'), false);
  assert.equal(isLoopbackHost('127.0.0.2'), false);
  assert.equal(isLoopbackHost('example.test'), false);

  // Allowed origins via parseArgs (no network call).
  assert.doesNotThrow(() => parseArgs(['http://LOCALHOST:1234', '--owner']));
  assert.doesNotThrow(() => parseArgs(['https://example.test', '--owner']));
  assert.doesNotThrow(() => parseArgs(['https://any.host.example:8443', '--owner']));

  for (const addr of [
    'http://example.test',
    'http://localhost.example',
    'http://localhost.',
    'http://127.0.0.1.example',
    'http://127.0.0.2',
    'http://owneruser:ownerpass@example.test',
    'http://owneruser:ownerpass@localhost.example',
  ]) {
    const rHttp = await runScript([addr, '--owner'], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
    assert.equal(rHttp.code, 2, `${addr}: ${rHttp.out}`);
    assert.match(rHttp.stderr, /http:\/\/.*loopback|clear/i, `${addr}: ${rHttp.stderr}`);
    assert.ok(!rHttp.out.includes('owneruser'), `${addr}: username leaked`);
    assert.ok(!rHttp.out.includes('ownerpass'), `${addr}: password leaked`);
  }

  const brain = createStandInBrain({ mode: 'private' });
  const base = await brain.start();
  try {
    const rNoCookie = await runScript([base, '--owner']);
    assert.equal(rNoCookie.code, 2, rNoCookie.out);

    const rBlankCookie = await runScript([base, '--owner'], { BRAIN_SESSION_COOKIE: '   ' });
    assert.equal(rBlankCookie.code, 2, rBlankCookie.out);

    const badVal = 'bs_session=abc\r\nX-Injected: evil';
    const rBadCookie = await runScript([base, '--owner'], { BRAIN_SESSION_COOKIE: badVal });
    assert.equal(rBadCookie.code, 2, rBadCookie.out);
    assert.ok(!rBadCookie.out.includes('X-Injected'), 'bad cookie value leaked');
    assert.match(rBadCookie.stderr, /header/i);
  } finally {
    await brain.close();
  }
});

test('the session is in no output, also after an error, and redactCookie hides full and partial values', async () => {
  assert.equal(redactCookie(`hdr ${OWNER_COOKIE}`, OWNER_COOKIE), 'hdr [redacted]');
  assert.equal(redactCookie('tok secret-owner-cookie-value-99999', OWNER_COOKIE), 'tok [redacted]');
  assert.equal(redactCookie('keep spaces', '   '), 'keep spaces');
  assert.equal(redactCookie('a s:made/up+value b', 'sid=s%3Amade%2Fup%2Bvalue'), 'a [redacted] b');
  assert.equal(redactCookie('a sid=s:made/up+value b', 'sid=s%3Amade%2Fup%2Bvalue'), 'a [redacted] b');

  // Redaction runs before length cap and control chars become visible marks.
  const longWithCookie = `${'p'.repeat(190)}${OWNER_COOKIE}\nread access: PASS\x1b[8m`;
  const cleanField = sanitizeField(longWithCookie, OWNER_COOKIE);
  assert.ok(!cleanField.includes('secret-owner-cookie-value'), `cookie leaked after cap: ${cleanField}`);
  assert.ok(!cleanField.includes('\n'), `newline not escaped: ${cleanField}`);
  assert.ok(!cleanField.includes('\x1b'), `ESC not escaped: ${cleanField}`);
  assert.ok(cleanField.includes('[redacted]') || cleanField.endsWith('...'), `expected redaction/cap: ${cleanField}`);

  const controlSafe = sanitizeField('a\nb\rc\x1b[8m\x00\x7f\u2028end', OWNER_COOKIE);
  assert.match(controlSafe, /\\x0a/);
  assert.match(controlSafe, /\\x0d/);
  assert.match(controlSafe, /\\x1b/);
  assert.match(controlSafe, /\\x00/);
  assert.match(controlSafe, /\\x7f/);
  assert.match(controlSafe, /\\u2028/);
  assert.ok(!/[\x00-\x1f\x7f\u2028]/.test(controlSafe));

  // Report-line redaction when a brain echoes the cookie into a Location header on an owner request.
  const echoLoc = createStandInBrain({ mode: 'private', fault: { path: '/', kind: 'redirect-echo-cookie' } });
  const baseEcho = await echoLoc.start();
  try {
    const r = await runScript([baseEcho, '--owner', '--timeout', '500'], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
    assert.equal(r.code, 1, r.out);
    assert.ok(!r.out.includes(OWNER_COOKIE), `cookie leaked in report line: ${r.out}`);
    assert.ok(!r.out.includes('secret-owner-cookie-value-99999'), `cookie value leaked in report line: ${r.out}`);
    assert.match(r.out, /FAIL {2}owner page \/: unknown \(302 to another address on this brain\)/, r.out);
  } finally {
    await echoLoc.close();
  }

  const brain = createStandInBrain({ mode: 'private', fault: { path: '/api/status', kind: 'status', status: 500 } });
  const base = await brain.start();
  try {
    const r = await runScript([base, '--owner'], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
    assert.equal(r.code, 1);
    assert.ok(!r.out.includes(OWNER_COOKIE), 'cookie leaked in output');
    assert.ok(!r.out.includes('secret-owner-cookie-value-99999'), 'cookie value leaked in output');
    // Stranger run never sends BRAIN_SESSION_COOKIE even if set in env.
    brain.requests.length = 0;
    const rStranger = await runScript([base], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
    assert.equal(rStranger.code, 1);
    assert.ok(brain.requests.every((x) => !x.headers.cookie), 'stranger run must never send cookie');
  } finally {
    await brain.close();
  }
});

test('no relay free text or control character is printed into report lines', async () => {
  for (const word of ['auth-required', 'restricted', 'blocked', 'invalid', 'error', 'rate-limited', 'duplicate', 'pow']) {
    assert.equal(relayReasonWord(`${word}: sensitive detail`), word);
  }
  assert.equal(relayReasonWord('customword: sensitive detail'), 'refused');
  assert.equal(relayReasonWord('no colon here'), 'refused');

  // Encoded and URL-decoded cookie repeated in CLOSED frame must never appear.
  const encCookie = 'connect.sid=s%3Asid-made-up-0001112223';
  for (const wsReplyMode of ['closed-cookie', 'closed-cookie-decoded']) {
    const b = createStandInBrain({ mode: 'private', ownerCookie: encCookie, wsReplyMode });
    const base = await b.start();
    try {
      const r = await runScript([base, '--owner', '--timeout', '500'], { BRAIN_SESSION_COOKIE: encCookie });
      assert.equal(r.code, 1, `${wsReplyMode}: ${r.out}`);
      assert.match(r.out, /101 CLOSED: error/, `${wsReplyMode}: ${r.out}`);
      assert.ok(!r.out.includes('sid-made-up'), `${wsReplyMode} leaked cookie fragment: ${r.out}`);
      assert.ok(!r.out.includes('connect.sid'), `${wsReplyMode} leaked cookie name: ${r.out}`);
      assert.ok(!r.out.includes('no session for'), `${wsReplyMode} leaked relay free text: ${r.out}`);
    } finally {
      await b.close();
    }
  }

  // Relay NOTICE with fake PASS line and ESC code must never add a line or print escape chars.
  const inj = createStandInBrain({ mode: 'public', wsReplyMode: 'notice-inject' });
  const baseInj = await inj.start();
  try {
    const r = await runScript([baseInj, '--expect', 'public', '--timeout', '500']);
    assert.equal(r.code, 1, r.out);
    const verdictLines = r.stdout.trim().split('\n').filter((l) => l.startsWith('read access:'));
    assert.deepEqual(verdictLines, ['read access: FAIL'], `unexpected verdict lines: ${r.stdout}`);
    assert.ok(!r.out.includes('\x1b'), `escape character leaked: ${r.out}`);
    assert.match(r.out, /101 NOTICE: refused/);
  } finally {
    await inj.close();
  }

  const unk = createStandInBrain({ mode: 'public', wsReplyMode: 'notice-unknown-prefix' });
  const baseUnk = await unk.start();
  try {
    const r = await runScript([baseUnk, '--expect', 'public', '--timeout', '500']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /101 NOTICE: refused/);
    assert.ok(!r.out.includes('customword') && !r.out.includes('leaked-secret-value'), r.out);
  } finally {
    await unk.close();
  }

  const okSec = createStandInBrain({ mode: 'public', wsReplyMode: 'ok-auth-secret' });
  const baseOk = await okSec.start();
  try {
    const r = await runScript([baseOk, '--expect', 'public', '--timeout', '500']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /101 OK: auth-required/);
    assert.ok(!r.out.includes('secret-relay-detail'), r.out);
  } finally {
    await okSec.close();
  }
});

// Every text a report line may carry after its state.
const REASON = '(?:auth-required|restricted|blocked|invalid|error|rate-limited|duplicate|pow|refused)';
const DETAIL = new RegExp(`^(?:${[
  '\\d{3}(?: to (?:its sign-in page|another address on this brain|another host))?(?:; non-empty body)?',
  '\\d{3} (?:ok=1|without ok=1 result|empty body|sign-in-required|owner-route-refusal)',
  '401 with WWW-Authenticate \\(service asked for its own credentials\\)',
  '401 \\(note: body carried sign-in-required\\)',
  '101 (?:answered|OK|answer too large|no answer in time|closed before EOSE/EVENT|closed before OK)',
  `101 (?:CLOSED|NOTICE|OK): ${REASON}`,
  'timeout|connection closed|connection error|response aborted|response closed early|response error|unexpected 101 upgrade',
  '[A-Z][A-Z0-9_/]+',
].join('|')})(?:; body cut at 64 KiB)?(?:; allows credentials!)?$`);

test('a report line holds only the script\'s own words, whatever text the brain puts in its answers', async () => {
  const marker = 'chosen-by-the-brain';
  for (const mode of ['private', 'public']) {
    for (const place of ['redirect', 'error', 'broken']) {
      const brain = createStandInBrain({ mode, echo: { place, text: () => marker } });
      const base = await brain.start();
      try {
        const r = await runScript([base, '--owner', '--expect', mode, '--timeout', '500'], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
        assert.equal(r.code, 1, `${mode} ${place}: ${r.out}`);
        assert.ok(!r.out.includes(marker), `${mode} ${place}: ${r.out}`);
        assert.equal(r.stderr, '');
        const lines = r.stdout.trimEnd().split('\n');
        assert.equal(lines.pop(), 'read access: FAIL');
        assert.ok(lines.length > 25, `${mode} ${place}: ${r.out}`);
        for (const line of lines) {
          const m = /^(?:ok|FAIL) {2}.+: (?:closed|open|unknown)(?: \((.*)\))?$/.exec(line);
          assert.ok(m && DETAIL.test(m[1]), `${mode} ${place}: a line outside the script's own words: ${line}`);
        }
      } finally {
        await brain.close();
      }
    }
  }

  const origin = 'http://brain.example:8080';
  const to = (location, status = 302) => redirectWords({ status, headers: { location }, askedPath: '/explorer' }, origin);
  assert.equal(to('/sign-in?next=%2Fexplorer'), ' to its sign-in page');
  assert.equal(to(`${origin}/sign-in?next=%2Fexplorer`), ' to its sign-in page');
  assert.equal(to('/sign-in?next=%2Fother'), ' to another address on this brain');
  assert.equal(to('login'), ' to another address on this brain');
  assert.equal(to(`${origin}/login`), ' to another address on this brain');
  for (const other of ['//brain.example:8080/login', '/\\elsewhere.example/', 'http://brain.example/login', 'https://brain.example:8080/login', 'data:text/plain,x', 'http://[']) {
    assert.equal(to(other), ' to another host', other);
  }
  assert.equal(to('/login', 404), '');

  // A failed connection is named by Node's code, never by a message.
  assert.equal(failureWord(Object.assign(new Error(marker), { code: 'ECONNRESET' }), 'connection error'), 'ECONNRESET');
  assert.equal(failureWord(new Error(marker), 'connection error'), 'connection error');
  assert.equal(failureWord(Object.assign(new Error('x'), { code: marker }), 'connection error'), 'connection error');
});

test('a report line escapes control characters and hides the session in each of its fields', () => {
  const raw = `a\tb\nc\x1bd\x85e\x9bf ${OWNER_COOKIE}`;
  const safe = 'a\\x09b\\x0ac\\x1bd\\x85e\\x9bf [redacted]';
  assert.equal(formatReportLine(raw, 'open', true, '200', OWNER_COOKIE), `ok  ${safe}: open (200)`);
  assert.equal(formatReportLine('page /', raw, false, '200', OWNER_COOKIE), `FAIL  page /: ${safe} (200)`);
  assert.equal(formatReportLine('page /', 'open', true, raw, OWNER_COOKIE), `ok  page /: open (${safe})`);
  assert.equal(formatReportLine('page /', 'open', true, 'x'.repeat(5000), ''), `ok  page /: open (${'x'.repeat(200)}...)`);
});

test('a brain that echoes the session in any form and any place gets none of it printed', async () => {
  const value = 's%3Asid-made-up-0001112223.sigMadeUp%2BabcDEF%2F99ghiJKL';
  const cookie = `connect.sid=${value}`;
  const decoded = decodeURIComponent(value);
  const forms = {
    'as sent': cookie,
    decoded,
    'encoded once more': encodeURIComponent(value),
    'lower-case hex': value.replace(/%[0-9A-F]{2}/g, (h) => h.toLowerCase()),
    base64: Buffer.from(value).toString('base64'),
    'session id alone': 'sid-made-up-0001112223',
    'first half': value.slice(0, value.length / 2),
  };
  const pieces = new Set();
  for (const text of [value, ...Object.values(forms)]) {
    for (let i = 0; i + 12 <= text.length; i++) pieces.add(text.slice(i, i + 12));
  }
  for (const mode of ['private', 'public']) {
    for (const place of ['redirect', 'error', 'broken']) {
      for (const [name, text] of Object.entries(forms)) {
        const what = `${mode}, ${place}, ${name}`;
        const brain = createStandInBrain({
          mode,
          ownerCookie: cookie,
          echo: { place, text: (req) => (req.headers.cookie === cookie ? text : null) },
        });
        const base = await brain.start();
        try {
          const r = await runScript([base, '--owner', '--expect', mode, '--timeout', '500'], { BRAIN_SESSION_COOKIE: cookie });
          assert.equal(r.code, 1, `${what}: ${r.out}`);
          assert.ok(brain.echoedCount() >= 14, `${what}: the stand-in must have echoed the session`);
          for (const piece of pieces) {
            assert.ok(!r.stdout.includes(piece) && !r.stderr.includes(piece), `${what}: printed ${piece}: ${r.out}`);
          }
        } finally {
          await brain.close();
        }
      }
    }
  }
});

test('a relay answer that comes after many others or with the 101 counts, and one over the size cap is named so', async () => {
  for (const wsReplyMode of ['others-first', 'message-under-cap']) {
    const brain = createStandInBrain({ mode: 'public', wsReplyMode });
    const base = await brain.start();
    try {
      const r = await runScript([base, '--expect', 'public', '--timeout', '2000']);
      assert.equal(r.code, 0, `${wsReplyMode}: ${r.out}`);
      assert.match(r.out, /ok {2}relay WS read \/relay: open \(101 answered\)/);
      assert.match(r.out, /ok {2}relay WS write \(ephemeral\) \/relay: open \(101 OK\)/);
    } finally {
      await brain.close();
    }
  }

  const large = createStandInBrain({ mode: 'public', wsReplyMode: 'message-over-cap' });
  const baseLarge = await large.start();
  try {
    const r = await runScript([baseLarge, '--expect', 'public', '--timeout', '2000']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /FAIL {2}relay WS read \/relay: unknown \(101 answer too large\)/);
    assert.match(r.out, /FAIL {2}relay WS write \(ephemeral\) \/relay: unknown \(101 answer too large\)/);
    assert.doesNotMatch(r.out, /in time/);
  } finally {
    await large.close();
  }

  const early = createStandInBrain({ mode: 'public', wsReplyMode: 'with-101' });
  const baseEarly = await early.start();
  try {
    const r = await runScript([baseEarly, '--expect', 'public', '--timeout', '500']);
    assert.match(r.out, /ok {2}relay WS read \/relay: open \(101 answered\)/, r.out);
    assert.match(r.out, /ok {2}relay WS search \/relay: open \(101 answered\)/, r.out);
  } finally {
    await early.close();
  }
});

test('a relay that never stops sending is left at the time limit, which does not start again after the handshake', async () => {
  for (const wsHandshakeDelayMs of [0, 700]) {
    const brain = createStandInBrain({ mode: 'public', wsReplyMode: 'flood', wsHandshakeDelayMs });
    const base = await brain.start();
    try {
      const r = await runScript([base, '--expect', 'public', '--timeout', '1000']);
      assert.equal(r.code, 1, r.out);
      assert.match(r.out, /FAIL {2}relay WS read \/relay: unknown \(101 no answer in time\)/);
      assert.match(r.out, /FAIL {2}relay WS write \(ephemeral\) \/relay: unknown \(101 no answer in time\)/);
      // The stand-in may see the last connection close a moment after the script has ended.
      for (let i = 0; i < 50 && brain.relayHeldMs.length < 3; i++) await new Promise((done) => setTimeout(done, 20));
      assert.equal(brain.relayHeldMs.length, 3, r.out);
      for (const ms of brain.relayHeldMs) {
        assert.ok(ms > 800 && ms < 1500, `handshake after ${wsHandshakeDelayMs}ms: held ${ms}ms with a limit of 1000ms`);
      }
    } finally {
      await brain.close();
    }
  }
});

test('in public mode the owner\'s refusal is the app\'s exact answer and nothing near it', async () => {
  const error = 'Sign in as the owner or an admin to do this.';
  const refusal = (body, headers = {}) => isOwnerRouteRefusal({ ok: true, status: 401, headers, body: JSON.stringify(body), truncated: false });
  assert.equal(refusal({ success: false, error }), true);
  assert.equal(refusal({ success: false, code: 'sign-in-required', error }), true);
  const near = [
    ['extra key', { success: false, error, extra: 1 }],
    ['empty error', { success: false, error: '' }],
    ['error that is no text', { success: false, error: ['Sign in'] }],
    ['another error', { success: false, error: 'something else' }],
    ['empty error with the code', { success: false, code: 'sign-in-required', error: '' }],
    ['error that is no text with the code', { success: false, code: 'sign-in-required', error: 5 }],
    ['WWW-Authenticate', { success: false, error }, { 'www-authenticate': 'Basic' }],
    ['empty WWW-Authenticate', { success: false, error }, { 'www-authenticate': '' }],
  ];
  for (const [label, body, headers] of near) {
    assert.equal(refusal(body, headers), false, label);
    const brain = createStandInBrain({ mode: 'public', crossSiteOwnerStatus: { path: '/api/read-access', status: 401, body, headers } });
    const base = await brain.start();
    try {
      const r = await runScript([base, '--owner', '--expect', 'public', '--timeout', '500'], { BRAIN_SESSION_COOKIE: OWNER_COOKIE });
      assert.equal(r.code, 1, `${label}: ${r.out}`);
      assert.match(r.out, /FAIL {2}owner refused api \/api\/read-access \(foreign Origin alone\): unknown \(401\)/, `${label}: ${r.out}`);
    } finally {
      await brain.close();
    }
  }
});

test('an uncaught error exits 1 with read access: FAIL and never PASS', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ra-uncaught-'));
  const preload = path.join(tmp, 'boom.js');
  const preloadSilent = path.join(tmp, 'silent.js');
  const preloadClose = path.join(tmp, 'close.js');
  fs.writeFileSync(preload, `const http = require('node:http'); http.request = () => { throw new Error('boom\\nread access: PASS\\x1b[8m ${OWNER_COOKIE}'); };\n`);
  fs.writeFileSync(preloadSilent, `
    const { EventEmitter } = require('node:events');
    const http = require('node:http');
    const origSetTimeout = global.setTimeout;
    global.setTimeout = (...args) => { const t = origSetTimeout(...args); if (t && t.unref) t.unref(); return t; };
    http.request = () => { const ee = new EventEmitter(); ee.write = () => {}; ee.end = () => {}; ee.destroy = () => {}; return ee; };
  `);
  fs.writeFileSync(preloadClose, `
    const { EventEmitter } = require('node:events');
    const http = require('node:http');
    http.request = () => {
      const ee = new EventEmitter();
      ee.write = () => {};
      ee.destroy = () => {};
      ee.end = () => { setImmediate(() => ee.emit('close')); };
      return ee;
    };
  `);
  try {
    const r = spawnSync(process.execPath, ['--require', preload, SCRIPT, 'http://127.0.0.1:1'], {
      encoding: 'utf8',
      env: { ...process.env, BRAIN_SESSION_COOKIE: OWNER_COOKIE },
    });
    assert.equal(r.status, 1, r.stderr + r.stdout);
    assert.deepEqual(r.stdout.trim().split('\n').filter((l) => l.startsWith('read access:')), ['read access: FAIL']);
    assert.doesNotMatch(r.stdout, /PASS/);
    assert.ok(!r.stderr.includes(OWNER_COOKIE), `cookie leaked in error line: ${r.stderr}`);
    assert.ok(!r.stderr.includes('secret-owner-cookie-value-99999'), `cookie value leaked in error line: ${r.stderr}`);
    assert.ok(!r.stderr.includes('\x1b'), `ESC leaked in error line: ${r.stderr}`);
    assert.match(r.stderr, /\[redacted\]/);

    // Early event-loop exit with unsettled request must still exit 1 and never PASS.
    const rSilent = spawnSync(process.execPath, ['--require', preloadSilent, SCRIPT, 'http://127.0.0.1:1', '--timeout', '5000'], { encoding: 'utf8' });
    assert.equal(rSilent.status, 1, rSilent.stderr + rSilent.stdout);
    assert.doesNotMatch(rSilent.stdout, /PASS/);

    // A request that emits close without response or error must settle as connection closed, not timeout.
    const rClose = spawnSync(process.execPath, ['--require', preloadClose, SCRIPT, 'http://127.0.0.1:1', '--timeout', '5000'], { encoding: 'utf8' });
    assert.equal(rClose.status, 2, rClose.stderr + rClose.stdout);
    assert.match(rClose.stdout, /connection closed/);
    assert.doesNotMatch(rClose.stdout, /timeout/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('it leaves nothing stored on the brain, follows no redirect, asks no other host, and verifies TLS certificates', async () => {
  const brain = createStandInBrain({ mode: 'public' });
  const base = await brain.start();
  try {
    const r = await runScript([base, '--expect', 'public']);
    assert.equal(r.code, 0, r.out);
    assert.equal(brain.storedEvents.length, 0, 'nothing may be stored on the brain');
  } finally {
    await brain.close();
  }

  // Second loopback server verifies redirects to another origin are never followed.
  let secondHits = 0;
  const second = http.createServer((_req, res) => { secondHits++; res.writeHead(200); res.end('second'); });
  await new Promise((r) => second.listen(0, '127.0.0.1', r));
  const secondUrl = `http://127.0.0.1:${second.address().port}/login`;
  const priv = createStandInBrain({ mode: 'private', fault: { path: '/explorer', kind: 'redirect-other', location: secondUrl } });
  const basePriv = await priv.start();
  try {
    const r2 = await runScript([basePriv, '--timeout', '500']);
    assert.equal(r2.code, 1, r2.out);
    assert.match(r2.out, /\/explorer.*unknown.*302/i);
    assert.equal(secondHits, 0, 'redirect to another host must never be followed');
  } finally {
    await priv.close();
    second.closeAllConnections();
    await new Promise((r) => second.close(r));
  }

  // Self-signed HTTPS server on loopback verifies TLS certificate checking is enabled.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ra-tls-'));
  const keyFile = path.join(tmp, 'key.pem');
  const certFile = path.join(tmp, 'cert.pem');
  const gen = spawnSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-keyout', keyFile, '-out', certFile, '-days', '1', '-nodes', '-subj', '/CN=127.0.0.1'], { encoding: 'utf8' });
  if (gen.status === 0) {
    const tlsServer = https.createServer({ key: fs.readFileSync(keyFile), cert: fs.readFileSync(certFile) }, (_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{"ready":true}');
    });
    await new Promise((r) => tlsServer.listen(0, '127.0.0.1', r));
    try {
      const tlsUrl = `https://127.0.0.1:${tlsServer.address().port}`;
      const rTls = await runScript([tlsUrl, '--timeout', '500']);
      assert.equal(rTls.code, 2, rTls.out);
      assert.match(rTls.out, /no ready brain/i);
      assert.match(rTls.out, /CERT|SELF_SIGNED/i);
    } finally {
      tlsServer.closeAllConnections();
      await new Promise((r) => tlsServer.close(r));
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  } else {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
