'use strict';
/**
 * The static half of story security-auth-exposure #14's test (ADR security-auth-exposure/0008 Decision 8): a scan for
 * response calls whose arguments name an error binding, `stderr` or `stdout`. Test-only; it reads files and runs
 * nothing from them.
 *
 *   scanSource(rel, src)  the flagged sites of one file: [{ line, call, names, stack, whole }]
 *                           names  what the arguments name: an error binding (by its name), 'stderr', 'stdout'
 *                           stack  the arguments read `.stack`
 *                           whole  the arguments hold an error binding itself (not one of its properties), or its
 *                                  string form (`${err}`, String(err), err.toString())
 *   scanFiles(files)      { byFile: { rel: count }, sites: [{ rel, line, ... }] } for [{ rel, src }]
 *   sourceFiles()         the scanned files: .js, .mjs and .cjs under src/api/, src/middleware/ and src/operations/,
 *                         and src/firmware/install.js; node_modules, dot folders, .bak and .backup files skipped
 *   codeOnly(src)         the source with comments blanked and the text of every string, template and regex literal
 *                         blanked (quotes and `${}` code kept), newlines kept, so offsets and lines are the source's
 *
 * What it calls a response call: `res.json(`, `res.send(`, `res.write(`, `res.end(` on `res` or `response`, after any
 * chain of `.status(…)`, `.set(…)`, `.type(…)`, `.header(…)` or `.setHeader(…)`; and the body of
 * `answerFailure(res, err, body)`, which is every argument after the second. A call to `answerOutput(…)` is not a
 * response call here: it is the one place stdout may be answered (Decision 5).
 *
 * What it calls an error binding, in scope from its declaration to the end of the block or function it belongs to:
 *   - a `catch (x)` parameter;
 *   - the first parameter of a function given to `.catch(…)`;
 *   - the first parameter of an error-first callback: a function literal given as an argument (after `(` or `,`)
 *     whose first parameter is named e, err, error, ex, or ends in Err or Error.
 * An object key spelled like a binding (`{ error: 'Could not…' }`) does not name it.
 *
 * Known limits, as story 13's scan lists its own: text that reaches an answer through a variable, a returned object,
 * a helper or a local send function is not flagged (the runtime walk is the check for those); a binding shadowed in
 * an inner scope is still read as the binding; a regex literal right after `)`, `]` or `}` is read as code.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const SCANNED_DIRS = ['src/api', 'src/middleware', 'src/operations'];
const SCANNED_FILES = ['src/firmware/install.js'];

/**
 * The source with comments blanked and literal text blanked, newlines kept. The tokenizer is story 13's
 * (test/one-helper-runs-cypher-shell.test.js, stripComments), extended to blank what is inside a literal.
 */
function codeOnly(src) {
  const out = src.split('');
  const n = src.length;
  const blank = (a, b) => { for (let k = a; k < b; k++) if (out[k] !== '\n') out[k] = ' '; };
  const KEYWORD = /(?:^|[^\w$])(?:return|typeof|instanceof|in|of|new|delete|void|throw|case|do|else|yield|await)$/;
  const regexAllowed = (i) => {
    let k = i - 1;
    while (k >= 0 && /\s/.test(src[k])) k--;
    if (k < 0) return true;
    const c = src[k];
    if (/[\w$]/.test(c)) return KEYWORD.test(src.slice(Math.max(0, k - 12), k + 1));
    return !/[)\]}'"`]/.test(c);
  };
  const quoted = (i, q) => {
    for (i++; i < n; i++) {
      if (src[i] === '\\') { i++; continue; }
      if (src[i] === q) return i + 1;
      if (src[i] === '\n') return i; // unterminated: stop at the line's end
    }
    return n;
  };
  const regex = (i) => {
    let cls = false;
    for (let k = i + 1; k < n; k++) {
      const c = src[k];
      if (c === '\n') return -1;
      if (c === '\\') { k++; continue; }
      if (cls) { if (c === ']') cls = false; } else if (c === '[') cls = true; else if (c === '/') {
        k++;
        while (k < n && /[a-z]/i.test(src[k])) k++;
        return k;
      }
    }
    return -1;
  };
  let template;
  const code = (i, inExpr) => {
    let depth = 0;
    while (i < n) {
      const c = src[i];
      const d = src[i + 1];
      if (c === '/' && d === '/') { const s0 = i; while (i < n && src[i] !== '\n') i++; blank(s0, i); continue; }
      if (c === '/' && d === '*') { const s0 = i; const e = src.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; blank(s0, i); continue; }
      if (c === "'" || c === '"') { const e = quoted(i, c); blank(i + 1, Math.max(i + 1, src[e - 1] === c ? e - 1 : e)); i = e; continue; }
      if (c === '`') { i = template(i + 1); continue; }
      if (c === '/' && regexAllowed(i)) { const e = regex(i); if (e > 0) { blank(i + 1, e); out[i] = '/'; i = e; continue; } }
      if (c === '{') depth++;
      else if (c === '}') { if (inExpr && depth === 0) return i + 1; depth--; }
      i++;
    }
    return n;
  };
  template = (i) => {
    let s0 = i;
    while (i < n) {
      if (src[i] === '\\') { i += 2; continue; }
      if (src[i] === '`') { blank(s0, i); return i + 1; }
      if (src[i] === '$' && src[i + 1] === '{') { blank(s0, i); i = code(i + 2, true); s0 = i; continue; }
      i++;
    }
    blank(s0, n);
    return n;
  };
  code(src.startsWith('#!') ? src.indexOf('\n') + 1 || n : 0, false);
  return out.join('');
}

/** The index just past the bracket that closes the one at `open` ('(', '{' or '['), in code-only text. */
function closing(code, open) {
  const pairs = { '(': ')', '{': '}', '[': ']' };
  const stack = [pairs[code[open]]];
  for (let i = open + 1; i < code.length; i++) {
    const c = code[i];
    if (pairs[c]) stack.push(pairs[c]);
    else if (c === ')' || c === '}' || c === ']') {
      stack.pop();
      if (stack.length === 0) return i + 1;
    }
  }
  return code.length;
}

/** Where an expression body that starts at `i` ends: the first ',', ')', ']', '}' or ';' at its own depth. */
function expressionEnd(code, i) {
  let depth = 0;
  for (; i < code.length; i++) {
    const c = code[i];
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') { if (depth === 0) return i; depth--; } else if ((c === ',' || c === ';') && depth === 0) return i;
  }
  return code.length;
}

const ERROR_NAME = /^(e|err|error|ex|\w*Err|\w*Error)$/;
const IDENT = '[A-Za-z_$][\\w$]*';

/** The body of a function literal whose parameter list ends at `afterParams`: { start, end }. */
function bodyAfter(code, afterParams) {
  let i = afterParams;
  while (i < code.length && /\s/.test(code[i])) i++;
  if (code.startsWith('=>', i)) { i += 2; while (i < code.length && /\s/.test(code[i])) i++; }
  if (code[i] === '{') return { start: i, end: closing(code, i) };
  return { start: i, end: expressionEnd(code, i) };
}

/** Every error binding in code-only text: [{ name, start, end, form }]. */
function bindings(code) {
  const found = [];
  // catch (x) { … }
  for (const m of code.matchAll(new RegExp(`\\bcatch\\s*\\(\\s*(${IDENT})\\s*\\)\\s*\\{`, 'g'))) {
    if (code[m.index - 1] === '.') continue;
    const open = m.index + m[0].length - 1;
    found.push({ name: m[1], start: open, end: closing(code, open), form: 'catch parameter' });
  }
  // .catch(x => …), .catch((x) => …), .catch(function (x) { … })
  for (const m of code.matchAll(/\.\s*catch\s*\(/g)) {
    const open = m.index + m[0].length - 1;
    const end = closing(code, open);
    const inner = code.slice(open + 1, end - 1);
    const p = new RegExp(`^\\s*(?:async\\s+)?(?:function\\s*(?:${IDENT})?\\s*\\(\\s*(${IDENT})|\\(\\s*(${IDENT})|(${IDENT})\\s*=>)`).exec(inner);
    if (p) found.push({ name: p[1] || p[2] || p[3], start: open, end, form: '.catch parameter' });
  }
  // error-first callbacks: a function literal given as an argument, its first parameter named for an error
  const literal = new RegExp(`([(,])\\s*(?:async\\s+)?(?:function\\s*(?:${IDENT})?\\s*\\(\\s*(${IDENT})[^)]*\\)|\\(\\s*(${IDENT})\\s*(?:,[^()]*)?\\)\\s*(?==>)|(${IDENT})\\s*(?==>))`, 'g');
  for (const m of code.matchAll(literal)) {
    const name = m[2] || m[3] || m[4];
    if (!ERROR_NAME.test(name)) continue;
    const before = code.slice(0, m.index).replace(/\s+$/, '');
    if (m[1] === '(' && /\.\s*catch\s*$/.test(before)) continue; // the .catch form, above
    if (m[1] === '(' && /\bcatch\s*$/.test(before)) continue; // a catch clause, above
    const body = bodyAfter(code, m.index + m[0].length);
    found.push({ name, start: m.index, end: body.end, form: 'error-first callback' });
  }
  return found;
}

const RESPONSE = /\b(?:res|response)\b(?:\s*\.\s*(?:status|set|type|header|setHeader)\s*\([^()]*(?:\([^()]*\)[^()]*)*\))*\s*\.\s*(json|send|write|end)\s*\(/g;
const ANSWER_FAILURE = /\banswerFailure\s*\(/g;

/** The text after the second top-level comma of an argument list (answerFailure's body), or ''. */
function afterSecondArgument(args) {
  let depth = 0;
  let commas = 0;
  for (let i = 0; i < args.length; i++) {
    const c = args[i];
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') depth--;
    else if (c === ',' && depth === 0 && ++commas === 2) return args.slice(i + 1);
  }
  return '';
}

/** Each occurrence of `name` as a word in `args` that is not a property (`x.name`) or an object key (`{ name: …`). */
function uses(args, name) {
  const out = [];
  // A spread (`...err`) is a use; any other `.` before the name makes it a property.
  const re = new RegExp(`(?:(?<=\\.\\.\\.)|(?<![\\w$.]))${name.replace(/\$/g, '\\$')}(?![\\w$])`, 'g');
  for (const m of args.matchAll(re)) {
    const before = args.slice(0, m.index).replace(/\s+$/, '');
    const after = args.slice(m.index + m[0].length);
    const key = /[{,]$/.test(before) && /^\s*:(?!:)/.test(after);
    if (key) continue;
    out.push({ index: m.index, after });
  }
  return out;
}

// A call whose result is the error's text: its argument counts as the error answered whole.
const STRING_FORM = /(?:^|[^\w$.])(?:String|JSON\s*\.\s*stringify|util\s*\.\s*inspect|inspect|util\s*\.\s*format|format)\s*$/;

/**
 * Whether a use of a binding puts the error itself into the answer: not one of its properties, not a test of it
 * (`!err`, `err ? … : …`, `err && …`, `err instanceof …`, a comparison), and not an argument to a call other than one
 * that gives its string form (that call's result is out of the scan's sight; the runtime walk reads it).
 */
function wholeUse(args, use) {
  const after = use.after;
  if (/\.\.\.\s*$/.test(args.slice(0, use.index))) return true; // { ...err } copies the error's own properties
  if (/^\s*(\?\.|\.(?!\s*toString\s*\()|\[|instanceof\b|&&|\?(?![.?])|[=!]==?)/.test(after)) return false;
  const before = args.slice(0, use.index);
  if (/(!|\btypeof\s+|\binstanceof\s+|[=!]==?\s*)$/.test(before.replace(/\s+$/, ''))) return false;
  // The innermost bracket still open before the use: a call's '(' decides by the call's name.
  let depth = 0;
  for (let i = before.length - 1; i >= 0; i--) {
    const c = before[i];
    if (c === ')' || c === ']' || c === '}') depth++;
    else if (c === '(' || c === '[' || c === '{') {
      if (depth > 0) { depth--; continue; }
      if (c !== '(') return true;
      const callee = before.slice(0, i).replace(/\s+$/, '');
      if (!/[\w$]$/.test(callee)) continue; // a grouping paren: look further out
      if (/(?:^|[^\w$.])(?:if|while|for|switch|return|typeof|await)$/.test(callee)) continue;
      return STRING_FORM.test(callee);
    }
  }
  return true;
}

/** One file's flagged sites. */
function scanSource(rel, src) {
  const code = codeOnly(src);
  const lineAt = (i) => code.slice(0, i).split('\n').length;
  const binds = bindings(code);
  const sites = [];
  const consider = (at, call, args) => {
    const inScope = binds.filter((b) => at > b.start && at < b.end);
    const names = new Set();
    let whole = false;
    for (const b of inScope) {
      for (const u of uses(args, b.name)) {
        names.add(b.name);
        if (wholeUse(args, u)) whole = true;
      }
    }
    for (const word of ['stderr', 'stdout']) {
      if (uses(args, word).length) names.add(word);
      // a child's output read as a property: result.stderr, r.stdout
      if (new RegExp(`\\.\\s*${word}\\b`).test(args)) names.add(word);
    }
    const stack = /\.\s*stack\b/.test(args);
    if (names.size || stack) sites.push({ line: lineAt(at), call, names: [...names].sort(), stack, whole });
  };
  for (const m of code.matchAll(RESPONSE)) {
    const open = m.index + m[0].length - 1;
    consider(m.index, `res.${m[1]}`, code.slice(open + 1, closing(code, open) - 1));
  }
  for (const m of code.matchAll(ANSWER_FAILURE)) {
    if (/function\s*$/.test(code.slice(0, m.index))) continue; // its own definition
    const open = m.index + m[0].length - 1;
    const body = afterSecondArgument(code.slice(open + 1, closing(code, open) - 1));
    if (body) consider(m.index, 'answerFailure body', body);
  }
  return sites.sort((a, b) => a.line - b.line);
}

function scanFiles(files) {
  const byFile = {};
  const sites = [];
  for (const { rel, src } of files) {
    const s = scanSource(rel, src);
    if (s.length) byFile[rel] = s.length;
    for (const x of s) sites.push({ rel, ...x });
  }
  return { byFile, sites };
}

function sourceFiles() {
  const out = [];
  const add = (p) => out.push({ rel: path.relative(ROOT, p), src: fs.readFileSync(p, 'utf8') });
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(js|mjs|cjs)$/.test(e.name)) add(p);
    }
  };
  for (const d of SCANNED_DIRS) walk(path.join(ROOT, d));
  for (const f of SCANNED_FILES) if (fs.existsSync(path.join(ROOT, f))) add(path.join(ROOT, f));
  return out.sort((a, b) => (a.rel < b.rel ? -1 : 1));
}

module.exports = { codeOnly, closing, scanSource, scanFiles, sourceFiles, bindings, SCANNED_DIRS, SCANNED_FILES };
