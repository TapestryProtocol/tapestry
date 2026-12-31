'use strict';
/** How passkey files are written: a folder and files that only their own user can read, each written whole. */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function makeFolder(dir) { fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); }

/** Flush a folder's own entries, so that a file made or renamed in it is still there after a power cut. */
function flushFolder(dir) {
  const fd = fs.openSync(dir, 'r');
  try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
}

/** Make a file that must not be there yet, and flush it. `wx` throws EEXIST when it is. */
function writeNew(file, text) {
  const fd = fs.openSync(file, 'wx', 0o600);
  try { fs.writeFileSync(fd, text); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
}

/** Write the file beside its place, flush it, and rename it in, so that a reader finds the old one or the new one. */
function writeWhole(file, value) {
  makeFolder(path.dirname(file));
  const beside = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}`;
  try {
    writeNew(beside, `${JSON.stringify(value, null, 2)}\n`);
    fs.renameSync(beside, file);
  } catch (err) {
    fs.rmSync(beside, { force: true });
    throw err;
  }
  flushFolder(path.dirname(file));
}

/** The file's text, or null when there is no such file. Any other failure throws. */
function readIfThere(file) {
  try { return fs.readFileSync(file, 'utf8'); } catch (err) { if (err.code === 'ENOENT') return null; throw err; }
}

/** An error with a code of this feature's own. */
function coded(code, message) { return Object.assign(new Error(message), { code }); }

module.exports = { makeFolder, flushFolder, writeNew, writeWhole, readIfThere, coded };
