'use strict';
/**
 * A reader for bash source, for story security-auth-exposure #16's sweep and stand-in runs. It runs no code.
 *
 * lex(src) walks the text the way bash splits it into words: quotes ('…', "…", $'…'), escapes, ${…}, $(…), $((…)),
 * backticks, process substitution, comments (a # that starts a word), line continuations and here-documents. It
 * returns { tokens, comments }:
 *   tokens   { t: 'word' | 'op' | 'fd' | 'heredoc', v, s, e, group, depth }, in source order. A $(…) or `…` opens a
 *            group of its own, one deeper; its tokens lie inside the span of the word that holds it.
 *   comments [s, e] spans of comment text.
 * It throws on an unterminated quote or substitution, so a file it can't read fails rather than passing unread.
 *
 * Known limits: a case pattern's ")" inside $(…) ends the substitution early; arithmetic is skipped as a unit.
 */

const SPACE = new Set([' ', '\t', '\r']);
const META = new Set([' ', '\t', '\r', '\n', ';', '&', '|', '(', ')', '<', '>']);
const OPS = [';;&', '<<<', '&>>', ';;', ';&', '&&', '||', '|&', '>>', '<<', '&>', '>&', '<&', '>|', '<>', ';', '&', '|', '(', ')', '<', '>'];

function lex(src) {
  const n = src.length;
  const tokens = [];
  const comments = [];
  let groups = 0;
  const lineOf = (i) => src.slice(0, i).split('\n').length;
  const fail = (what, i) => { throw new Error(`${what} from line ${lineOf(i)}`); };

  const single = (i) => { const e = src.indexOf("'", i + 1); if (e < 0) fail('an unterminated single quote', i); return e + 1; };
  const ansi = (i) => { // i at $'
    for (let k = i + 2; k < n; k++) { if (src[k] === '\\') { k++; continue; } if (src[k] === "'") return k + 1; }
    return fail("an unterminated $' quote", i);
  };
  const arith = (i) => { // i at $(( ; returns after the matching ))
    let bal = 0;
    for (let k = i + 1; k < n; k++) {
      if (src[k] === '(') bal++;
      else if (src[k] === ')') { bal--; if (bal === 0) return k + 1; }
    }
    return fail('an unterminated $((', i);
  };
  let list; // forward
  const sub = (i, depth, close) => { // i just after the opener
    const group = ++groups;
    return list(i, depth + 1, group, close);
  };
  const brace = (i, depth) => { // i at ${ ; returns after the matching }
    for (let k = i + 2; k < n;) {
      const c = src[k];
      if (c === '\\') { k += 2; continue; }
      if (c === '}') return k + 1;
      if (c === "'") { k = single(k); continue; }
      if (c === '"') { k = dquote(k, depth); continue; }
      if (c === '$' && src[k + 1] === '{') { k = brace(k, depth); continue; }
      if (c === '$' && src[k + 1] === '(') { k = src[k + 2] === '(' ? arith(k + 1) : sub(k + 2, depth, ')'); continue; }
      if (c === '`') { k = sub(k + 1, depth, '`'); continue; }
      k++;
    }
    return fail('an unterminated ${', i);
  };
  function dquote(i, depth) { // i at " ; returns after the closing "
    for (let k = i + 1; k < n;) {
      const c = src[k];
      if (c === '\\') { k += 2; continue; }
      if (c === '"') return k + 1;
      if (c === '$' && src[k + 1] === '{') { k = brace(k, depth); continue; }
      if (c === '$' && src[k + 1] === '(') { k = src[k + 2] === '(' ? arith(k + 1) : sub(k + 2, depth, ')'); continue; }
      if (c === '`') { k = sub(k + 1, depth, '`'); continue; }
      k++;
    }
    return fail('an unterminated double quote', i);
  }
  const word = (i, depth) => { // returns the end of the word starting at i
    let k = i;
    while (k < n) {
      const c = src[k];
      if (c === '\\') { k += 2; continue; }
      if (c === "'") { k = single(k); continue; }
      if (c === '"') { k = dquote(k, depth); continue; }
      if (c === '`') { k = sub(k + 1, depth, '`'); continue; }
      if (c === '$' && src[k + 1] === "'") { k = ansi(k); continue; }
      if (c === '$' && src[k + 1] === '{') { k = brace(k, depth); continue; }
      if (c === '$' && src[k + 1] === '(') { k = src[k + 2] === '(' ? arith(k + 1) : sub(k + 2, depth, ')'); continue; }
      if ((c === '<' || c === '>') && src[k + 1] === '(' && k === i) { k = sub(k + 2, depth, ')'); continue; }
      if (META.has(c)) break;
      k++;
    }
    return k;
  };

  const pending = [];
  const heredocs = (i) => { // i at the start of the line after a << operator's line
    while (pending.length) {
      const { delim, strip } = pending.shift();
      const s = i;
      for (;;) {
        if (i >= n) fail(`an unterminated here-document (${delim})`, s);
        let eol = src.indexOf('\n', i);
        if (eol < 0) eol = n;
        const line = src.slice(i, eol);
        if ((strip ? line.replace(/^\t+/, '') : line) === delim) {
          tokens.push({ t: 'heredoc', v: src.slice(s, i), s, e: i, group: 0, depth: 0 });
          i = Math.min(eol + 1, n);
          break;
        }
        i = eol + 1;
      }
    }
    return i;
  };

  list = (i, depth, group, close) => {
    let bal = 0;
    while (i < n) {
      const c = src[i];
      if (SPACE.has(c)) { i++; continue; }
      if (c === '\\' && src[i + 1] === '\n') { i += 2; continue; }
      if (c === '\n') {
        tokens.push({ t: 'op', v: 'nl', s: i, e: i + 1, group, depth });
        i++;
        if (pending.length) i = heredocs(i);
        continue;
      }
      if (c === '#') { let e = src.indexOf('\n', i); if (e < 0) e = n; comments.push([i, e]); i = e; continue; }
      if (close === ')' && c === ')' && bal === 0) return i + 1;
      if (close === '`' && c === '`') return i + 1;
      if (!((c === '<' || c === '>') && src[i + 1] === '(')) {
        const op = OPS.find((o) => src.startsWith(o, i));
        if (op) {
          if (op === '(') bal++;
          if (op === ')') bal--;
          tokens.push({ t: 'op', v: op, s: i, e: i + op.length, group, depth });
          i += op.length;
          if (op === '<<') {
            const strip = src[i] === '-';
            if (strip) i++;
            while (SPACE.has(src[i])) i++;
            const e = word(i, depth);
            pending.push({ delim: src.slice(i, e).replace(/["'\\]/g, ''), strip });
            tokens.push({ t: 'word', v: src.slice(i, e), s: i, e, group, depth });
            i = e;
          }
          continue;
        }
      }
      const e = word(i, depth);
      if (e === i) fail(`an unreadable character ${JSON.stringify(c)}`, i);
      const v = src.slice(i, e);
      tokens.push({ t: /^\d+$/.test(v) && (src[e] === '<' || src[e] === '>') ? 'fd' : 'word', v, s: i, e, group, depth });
      i = e;
    }
    if (close) fail(`an unterminated ${close === ')' ? '$(' : '`'}`, i);
    return i;
  };

  list(0, 0, 0, null);
  if (pending.length) fail('a here-document with no body', n);
  tokens.sort((a, b) => a.s - b.s);
  return { tokens, comments };
}

/** The source with every comment blanked to spaces, newlines kept. */
function blankComments(src, comments) {
  const out = src.split('');
  for (const [s, e] of comments) for (let k = s; k < e; k++) out[k] = ' ';
  return out.join('');
}

/**
 * Logical lines of code: comments blanked, a line ending in \ joined to the next, empty lines dropped. Each is
 * { n: the first physical line, text }.
 */
function codeLines(src) {
  const { comments } = lex(src);
  const lines = blankComments(src, comments).split('\n');
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const n = i + 1;
    let text = lines[i];
    while (/\\\s*$/.test(text) && !/\\\\\s*$/.test(text) && i + 1 < lines.length) text = `${text.replace(/\\\s*$/, ' ')}${lines[++i]}`;
    if (text.trim() !== '') out.push({ n, text });
  }
  return out;
}

const SEPARATORS = new Set(['nl', ';', ';;', ';&', ';;&', '&&', '||', '|', '|&', '&', '(', ')']);
const RESERVED = new Set(['if', 'then', 'else', 'elif', 'fi', 'do', 'done', 'while', 'until', 'case', 'esac', '{', '}', '!', 'time', 'function']);

/**
 * Every simple command in the source, per group: { words: [token], group, line, s, e }. Redirections and their targets
 * are left out of words; a reserved word in command position is not a word of the command. s and e span the command's
 * source from its first word to its last word or redirection target.
 */
function simpleCommands(src, lexed) {
  const { tokens } = lexed || lex(src);
  const byGroup = new Map();
  for (const t of tokens) { if (!byGroup.has(t.group)) byGroup.set(t.group, []); byGroup.get(t.group).push(t); }
  const lineOf = (i) => src.slice(0, i).split('\n').length;
  const cmds = [];
  for (const [group, list] of byGroup) {
    let cur = [];
    let skip = false;
    let end = 0;
    const flush = () => { if (cur.length) cmds.push({ words: cur, group, line: lineOf(cur[0].s), s: cur[0].s, e: Math.max(end, cur[cur.length - 1].e) }); cur = []; end = 0; };
    for (const t of list) {
      if (t.t === 'heredoc' || t.t === 'fd') continue;
      if (t.t === 'op') {
        if (SEPARATORS.has(t.v)) { flush(); skip = false; } else skip = true; // a redirection: its target is next
        continue;
      }
      if (skip) { skip = false; if (cur.length) end = t.e; continue; }
      if (cur.length === 0 && RESERVED.has(t.v)) continue;
      cur.push(t);
    }
    flush();
  }
  return cmds.sort((a, b) => a.words[0].s - b.words[0].s);
}

const ASSIGNMENT = /^[A-Za-z_][A-Za-z0-9_]*=/;
/** A word's name as a program: quotes dropped and any directory taken off (/usr/bin/cypher-shell is cypher-shell). */
const nameOf = (word) => word.v.replace(/["']/g, '').split('/').pop();

/**
 * The wrappers stepped over in front of a program, each with the options that take a value. timeout's duration is
 * stepped over after its options; env and sudo's NAME=value words are stepped over too.
 */
const WRAPPERS = {
  sudo: { valued: ['-u', '-g', '-U', '-C', '-D', '-R', '-T', '-p', '-h'], assignments: true },
  env: { valued: ['-u', '-C', '-S', '--unset', '--chdir', '--split-string'], assignments: true },
  timeout: { valued: ['-s', '-k', '--signal', '--kill-after'], operand: true },
  nice: { valued: ['-n', '--adjustment'] },
  nohup: { valued: [] },
  exec: { valued: ['-a'] },
  command: { valued: [] },
};

/**
 * The command's words after leading assignments and the wrappers in front of the program (sudo, env, timeout with its
 * duration, nice, nohup, exec, command): [program, ...args]. Empty for command -v and command -V, which run nothing.
 */
function programOf(words) {
  let k = 0;
  while (k < words.length && ASSIGNMENT.test(words[k].v)) k++;
  for (;;) {
    const w = words[k] && nameOf(words[k]);
    const wrapper = Object.prototype.hasOwnProperty.call(WRAPPERS, w) ? WRAPPERS[w] : null;
    if (!wrapper) break;
    k++;
    while (words[k] && /^-/.test(words[k].v)) {
      const opt = words[k].v;
      if (w === 'command' && /^-[vV]$/.test(opt)) return [];
      k += wrapper.valued.includes(opt) ? 2 : 1;
    }
    if (wrapper.assignments) while (words[k] && ASSIGNMENT.test(words[k].v)) k++;
    if (wrapper.operand) k++;
  }
  return words.slice(k);
}

/** Does a quoted word hold program text that runs cypher-shell (as in bash -c "… cypher-shell …")? */
const RUNS_IN_TEXT = /(^|[\s;&|("'])cypher-shell(\s|$)/;

/**
 * The simple commands that start cypher-shell: { cmd, kind: 'direct' | 'inline' | 'docker', line } where 'inline' is a
 * bash -c or sh -c whose text runs it and 'docker' is a docker exec that runs it in a container.
 */
function cypherShellCommands(src, lexed) {
  const out = [];
  for (const cmd of simpleCommands(src, lexed)) {
    const prog = programOf(cmd.words);
    if (!prog.length) continue;
    const at = cmd.words.find((w) => nameOf(w) === 'cypher-shell');
    const name = nameOf(prog[0]);
    if (name === 'cypher-shell') out.push({ cmd, kind: 'direct', line: cmd.line, at: prog[0] });
    else if (name === 'docker' && at) out.push({ cmd, kind: 'docker', line: src.slice(0, at.s).split('\n').length, at });
    else if (/^(bash|sh)$/.test(name) && prog[1] && prog[1].v === '-c' && prog[2] && RUNS_IN_TEXT.test(prog[2].v)) {
      const off = prog[2].v.search(/cypher-shell/);
      out.push({ cmd, kind: 'inline', line: src.slice(0, prog[2].s + off).split('\n').length, at: prog[2] });
    }
  }
  return out;
}

/** The command's text without its redirections: its words' source joined by spaces. */
const commandText = (src, cmd) => cmd.words.map((w) => src.slice(w.s, w.e)).join(' ');

/** The command's source as written, redirections included, from its first word to its last word or target. */
const commandSource = (src, cmd) => src.slice(cmd.s, cmd.e);

/**
 * Top-level statements: { s, e, text, line, isFunction } split at a newline, ; or & outside any compound command and
 * not after && || or |.
 */
function topLevelStatements(src, lexed) {
  const { tokens } = lexed || lex(src);
  const top = tokens.filter((t) => t.group === 0 && t.t !== 'heredoc');
  const out = [];
  const stack = [];
  let start = null;
  let last = null;
  let atCommand = true;
  let prev = null;
  const open = new Set(['if', 'case', 'do', '{']);
  const shut = new Set(['fi', 'esac', 'done', '}']);
  for (const t of top) {
    if (t.t === 'op' && t.v === 'nl' && start === null) { atCommand = true; prev = t; continue; }
    if (start === null) start = t;
    if (t.t === 'word' && atCommand) {
      if (open.has(t.v)) stack.push(t.v);
      else if (shut.has(t.v)) stack.pop();
    }
    // A ")" closes a "(" only; inside a case it ends a pattern and closes nothing.
    if (t.t === 'op' && t.v === '(') stack.push('(');
    if (t.t === 'op' && t.v === ')' && stack[stack.length - 1] === '(') stack.pop();
    const ends = t.t === 'op' && (t.v === 'nl' || t.v === ';' || t.v === '&') && stack.length === 0
      && !(t.v === 'nl' && prev && prev.t === 'op' && ['&&', '||', '|'].includes(prev.v));
    if (ends) {
      if (last) out.push({ s: start.s, e: last.e, text: src.slice(start.s, last.e) });
      start = null;
      last = null;
    } else if (!(t.t === 'op' && t.v === 'nl')) last = t;
    atCommand = t.t === 'op' || (t.t === 'word' && ['then', 'else', 'do', 'elif', 'if', 'while', 'until', '{', '!'].includes(t.v));
    prev = t;
  }
  if (start && last) out.push({ s: start.s, e: last.e, text: src.slice(start.s, last.e) });
  for (const st of out) {
    st.line = src.slice(0, st.s).split('\n').length;
    st.isFunction = /^(function\s+[\w-]+|[\w-]+\s*\(\s*\))/.test(st.text);
  }
  return out;
}

module.exports = { lex, blankComments, codeLines, simpleCommands, nameOf, programOf, cypherShellCommands, commandText, commandSource, topLevelStatements };
