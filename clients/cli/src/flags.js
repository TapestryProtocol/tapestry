'use strict';
/**
 * The flag rules (ADR graph-operations-foundation/0006 Decisions 1 and 2).
 *
 * parseFlags is a copy of the internal command's (src/operations/cli.js), so an operation's inputs are given the same
 * way inside and outside the instance: --name value or --name=value, a flag with no value is true, a repeated flag
 * makes a list, and a stray word is a usage error. A test (test/external-cli.test.js K10) holds the two to each other.
 *
 * resolveValues, called after parseFlags, reads the file form (ADR graph-operations-first-slice/0115):
 * --<input>-file <path> gives the input's value as the text of that file, and --<input>-file - as the text on standard
 * input (or /dev/stdin, /dev/fd/0 and /proc/self/fd/0, which name it), for an input the operation declares. A typed
 * value is never read as anything but text, and the CLI's home and every key file it is given are never sent.
 * resolveValues is a copy of the internal command's too, and test/external-cli.test.js K13 holds the two to each other,
 * as text and on the same argument lists.
 *
 * parseGlobal takes the CLI's own flags, which come before the command words, so they never meet an operation's inputs.
 */

const fs = require('fs');
const path = require('path');
const { GLOBAL_FLAGS, FLAG_VALUES, FILE_FORM } = require('./commands');

/** The flags after `<group> <operation>`: { inputs, help } or { usage } for a stray word. */
function parseFlags(args) {
  const values = new Map();
  let help = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--help' || a === '-h') { help = true; continue; }
    if (!a.startsWith('--') || a === '--') return { usage: `Unexpected '${a}': give inputs as --name value.` };
    let key = a.slice(2);
    let value;
    const eq = key.indexOf('=');
    if (eq >= 0) { value = key.slice(eq + 1); key = key.slice(0, eq); }
    else if (i + 1 < args.length && !args[i + 1].startsWith('--')) value = args[++i];
    else value = true;
    values.set(key, values.has(key) ? [].concat(values.get(key), value) : value);
  }
  return { inputs: Object.fromEntries(values), help };
}

/** The most one value may hold, in bytes, counted before decoding (ADR graph-operations-first-slice/0115 Decision 5). */
const MAX_VALUE_BYTES = 16777216;
const MAX_VALUE_WORDS = '16,777,216 bytes';
const READ_CHUNK = 1024 * 1024;
/** The paths that name standard input: a file form that gives one reads standard input, as - does (ADR 0115 Amendment 8). */
const STDIN_PATHS = new Set(['/dev/stdin', '/dev/fd/0', '/proc/self/fd/0']);
const OWN_FILE = "is in this CLI's home or is its key file, and the CLI sends neither.";

/** Why a file couldn't be opened or read, in a few words. */
function reasonOf(e) {
  if (e && e.code === 'ENOENT') return 'no such file';
  if (e && e.code === 'EACCES') return 'permission denied';
  if (e && e.code === 'EISDIR') return 'it is a folder';
  return e && e.code ? `${e.code}, ${e.message}` : String((e && e.message) || e);
}

/** The text of a value's bytes: strict UTF-8, a byte order mark dropped, and one line ending at the end; null if not UTF-8. */
function textOf(bytes) {
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return null; }
  if (text.endsWith('\r\n')) return text.slice(0, -2);
  if (text.endsWith('\n')) return text.slice(0, -1);
  return text;
}

/**
 * Every file under a folder. A linked folder is followed too (ADR 0115 Amendment 7), and each folder is walked once,
 * by its real path, so a link that loops ends.
 */
function filesIn(dir, seen = new Set()) {
  let real;
  try { real = fs.realpathSync(dir); } catch { return []; }
  if (seen.has(real)) return [];
  seen.add(real);
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return []; }
  return entries.flatMap((e) => {
    const p = path.join(dir, e.name);
    let folder = e.isDirectory();
    if (e.isSymbolicLink()) { try { folder = fs.statSync(p).isDirectory(); } catch { folder = false; } }
    return folder ? filesIn(p, seen) : [p];
  });
}

/**
 * Whether an opened file is the CLI's own. `abs` is the path as typed, made absolute with no link followed, or null for
 * standard input; `stat` is the opened file's. It is the CLI's own when that path or its real path is the home or under
 * it, the home taken as given and as it resolves (ADR 0115 Amendment 7); when its real path is a key file; or when it
 * is one of those files by another name, the same device and inode, as a hard link is (Amendment 2). `guarded` is
 * { home, keyFiles }, either left out (Amendment 6); the command inside the instance gives none.
 */
function isGuarded(abs, stat, guarded) {
  const keyFiles = (guarded && guarded.keyFiles) || [];
  if (!guarded || (!guarded.home && !keyFiles.length)) return false;
  const real = (p) => { try { return fs.realpathSync(p); } catch { return null; } };
  const within = (p, root) => !!p && (p === root || p.startsWith(root.endsWith(path.sep) ? root : root + path.sep));
  const homes = guarded.home ? [path.resolve(guarded.home), real(guarded.home)].filter(Boolean) : [];
  const target = abs ? real(abs) : null;
  if (homes.some((h) => within(abs, h) || within(target, h))) return true;
  if (target && keyFiles.some((k) => real(k) === target)) return true;
  if (!stat.isFile()) return false;
  const sameFile = (p) => { try { const s = fs.statSync(p); return s.dev === stat.dev && s.ino === stat.ino; } catch { return false; } };
  return keyFiles.some(sameFile) || (guarded.home ? filesIn(guarded.home).some(sameFile) : false);
}

/** A file's bytes, read to its end or one byte past the cap: { bytes } or { problem }. */
async function readFileValue(abs, guarded) {
  let fh;
  try { fh = await fs.promises.open(abs, 'r'); } catch (e) { return { problem: `can't read ${abs} (${reasonOf(e)}).` }; }
  try {
    const stat = await fh.stat();
    if (stat.isDirectory()) return { problem: `can't read ${abs} (it is a folder).` };
    if (isGuarded(abs, stat, guarded)) return { problem: `${abs} ${OWN_FILE}` };
    const chunks = [];
    let total = 0;
    for (;;) {
      const want = Math.min(READ_CHUNK, MAX_VALUE_BYTES + 1 - total);
      const buf = Buffer.alloc(want);
      const { bytesRead } = await fh.read(buf, 0, want, null);
      if (!bytesRead) break;
      chunks.push(bytesRead === want ? buf : buf.subarray(0, bytesRead));
      total += bytesRead;
      if (total > MAX_VALUE_BYTES) return { problem: `${abs} holds more than ${MAX_VALUE_WORDS}, the most this command reads for one value.` };
    }
    return { bytes: Buffer.concat(chunks, total), where: abs };
  } catch (e) {
    return { problem: `can't read ${abs} (${reasonOf(e)}).` };
  } finally {
    await fh.close().catch(() => {});
  }
}

/**
 * Standard input's bytes, read to its end or one byte past the cap: { bytes } or { problem }. When standard input is
 * a regular file, as a shell's < gives, it is checked as a path is, by device and inode, before a byte is read (ADR
 * 0115 Amendment 6). A pipe or a socket has nothing to compare.
 */
async function readStdinValue(stream, guarded) {
  if (guarded && typeof stream.fd === 'number') {
    let stat = null;
    try { stat = fs.fstatSync(stream.fd); } catch { stat = null; }
    if (stat && stat.isFile() && isGuarded(null, stat, guarded)) return { problem: `standard input ${OWN_FILE}` };
  }
  const chunks = [];
  let total = 0;
  try {
    for await (const chunk of stream) {
      const b = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += b.length;
      if (total > MAX_VALUE_BYTES) return { problem: `standard input holds more than ${MAX_VALUE_WORDS}, the most this command reads for one value.` };
      chunks.push(b);
    }
  } catch (e) {
    return { problem: `can't read standard input (${reasonOf(e)}).` };
  }
  return { bytes: Buffer.concat(chunks, total), where: 'standard input' };
}

/**
 * The file form (ADR graph-operations-first-slice/0115): after parseFlags, each key that ends in -file and whose base
 * is a declared input is read, from the file it names or from standard input for - (or a path that names standard
 * input, Amendment 8), and its text put under the base name, where the key stood. Every other key goes as it came; one
 * that ends in -file but whose base isn't declared adds a note. All the checks run before anything is read, and none
 * touches opts.stdin; then the files are read in the order typed, then standard input. The first problem ends the call.
 *
 * @param {object} inputs  parseFlags' inputs
 * @param {{ declared: string[], stdin?: import('stream').Readable, cwd: string, fileBody?: boolean,
 *           guarded?: { home?: string, keyFiles?: string[] }, words: string, operation: string }} opts
 * @returns {Promise<{ inputs: object, notes: string[] } | { usage: string }>}
 */
async function resolveValues(inputs, opts) {
  const { declared, cwd, fileBody, guarded, words, operation } = opts;
  const { suffix, stdin: mark } = FILE_FORM;
  const known = new Set(declared || []);
  const readsStdin = (v) => v === mark || (typeof v === 'string' && v !== '' && STDIN_PATHS.has(path.resolve(cwd, v)));
  const out = {};
  const notes = [];
  const forms = [];
  for (const [key, value] of Object.entries(inputs)) {
    const base = key.endsWith(suffix) ? key.slice(0, -suffix.length) : '';
    if (base && known.has(base)) {
      forms.push({ base, flag: `--${key}`, list: Array.isArray(value), values: [].concat(value) });
      out[base] = undefined;
      continue;
    }
    if (base) notes.push(`${operation} declares no input '${base}', so --${key} is sent as typed and no file is read.`);
    out[key] = value;
  }
  if (!forms.length) return { inputs: out, notes };

  for (const f of forms) {
    if (f.values.some((v) => typeof v !== 'string' || v === '')) return { usage: `${f.flag} needs a path: ${f.flag} <path>, or ${f.flag} ${mark} for standard input.` };
  }
  for (const f of forms) {
    if (Object.prototype.hasOwnProperty.call(inputs, f.base)) return { usage: `--${f.base} and ${f.flag} are both given. Give the input one way, so its values keep their order.` };
  }
  const fromStdin = forms.filter((f) => f.values.some(readsStdin));
  const twice = fromStdin.find((f) => f.values.filter(readsStdin).length > 1);
  if (twice) return { usage: `${twice.flag} reads standard input (${mark}) twice, and it is read once.` };
  if (fromStdin.length > 1) return { usage: `${fromStdin[0].flag} and ${fromStdin[1].flag} both read standard input (${mark}), which is read once. Give one of them a file.` };
  const reader = fromStdin[0];
  const typedIn = reader ? reader.values.find(readsStdin) : undefined;
  if (reader && fileBody) return { usage: `${operation} takes a file as its body, and standard input is kept for it, so ${reader.flag} can't read ${typedIn}. Give it a file: ${reader.flag} <path>.` };
  // opts.stdin is read here and no sooner, so a call that reads no standard input never touches it.
  const stdin = reader ? opts.stdin : undefined;
  if (reader && (!stdin || stdin.isTTY)) return { usage: `${reader.flag} ${typedIn} reads standard input, not from a terminal. Send the text in:\n  ${words} < <file>` };

  const texts = forms.map((f) => f.values.map(() => undefined));
  const take = (fi, vi, got) => {
    const f = forms[fi];
    const typed = f.values[vi];
    if (got.problem) return `${f.flag} ${typed}: ${got.problem}`;
    const text = textOf(got.bytes);
    if (text === null) return `${f.flag} ${typed}: ${got.where} isn't UTF-8 text.`;
    texts[fi][vi] = text;
    return null;
  };
  for (let fi = 0; fi < forms.length; fi++) {
    for (let vi = 0; vi < forms[fi].values.length; vi++) {
      const typed = forms[fi].values[vi];
      if (readsStdin(typed)) continue;
      const problem = take(fi, vi, await readFileValue(path.resolve(cwd, typed), guarded));
      if (problem) return { usage: problem };
    }
  }
  if (reader) {
    const fi = forms.indexOf(reader);
    const problem = take(fi, reader.values.findIndex(readsStdin), await readStdinValue(stdin, guarded));
    if (problem) return { usage: problem };
  }
  forms.forEach((f, fi) => { out[f.base] = f.list ? texts[fi] : texts[fi][0]; });
  return { inputs: out, notes };
}

/**
 * The global flags at the front of argv: { instance, keyFile, profile, version, help, words } or { usage }.
 * `--version`, `--help` and `-h` count there too.
 */
function parseGlobal(argv) {
  const out = { instance: undefined, keyFile: undefined, profile: undefined, version: false, help: false, words: [] };
  let i = 0;
  for (; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--version') { out.version = true; continue; }
    if (a === '--help' || a === '-h') { out.help = true; continue; }
    const eq = a.indexOf('=');
    const name = eq >= 0 ? a.slice(0, eq) : a;
    if (!GLOBAL_FLAGS.includes(name)) break;
    let value;
    if (eq >= 0) value = a.slice(eq + 1);
    else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) value = argv[++i];
    if (!value) return { usage: `${name} needs a value: ${name} <${FLAG_VALUES[name]}>.` };
    if (name === '--instance') out.instance = value;
    else if (name === '--profile') {
      // Two values that differ are refused, as key new refuses them (review finding 13); the same one twice is one.
      if (out.profile !== undefined && out.profile !== value) return { usage: `--profile is given twice, as '${out.profile}' and '${value}'. Give one.` };
      out.profile = value;
    }
    else out.keyFile = value;
  }
  out.words = argv.slice(i);
  return out;
}

module.exports = { parseFlags, resolveValues, parseGlobal, MAX_VALUE_BYTES };
