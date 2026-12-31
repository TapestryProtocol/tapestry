'use strict';
/**
 * Loaded into the app's own process before anything else (node --require), for test/passkey-sign-in.test.js. It moves the
 * clock by the number of milliseconds in the file PASSKEY_TEST_CLOCK names, and writes a line to the log when the passkey
 * library is loaded.
 */

const fs = require('fs');
const Module = require('module');

const realNow = Date.now;
Date.now = () => {
  let moved = 0;
  try { moved = Number(fs.readFileSync(process.env.PASSKEY_TEST_CLOCK, 'utf8')) || 0; } catch { /* the clock wasn't moved */ }
  return realNow() + moved;
};

const load = Module._load;
Module._load = function (request, ...rest) {
  if (String(request).startsWith('@simplewebauthn/')) console.log('passkey library loaded');
  return load.call(this, request, ...rest);
};
