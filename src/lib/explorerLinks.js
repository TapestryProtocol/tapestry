/**
 * Pure helpers for resolving and rendering `tapestry:<key>` links inside a word's fields
 * (tapestry-explorer-connections #4; ADR tapestry-explorer-connections/0004 Decision 2).
 *
 * Plain CommonJS with zero `require` and zero `import`. Exposed to `ui/` via `@tapestry/explorerLinks`.
 */

'use strict';

const WHOLE_LINK = /^tapestry:((?:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}|(?:[a-z][a-z0-9-]{0,62}#)?[1-9][0-9]{0,15}(?![0-9A-Za-z-])))$/;
const AUTOLINK = /^<(tapestry:((?:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}|(?:[a-z][a-z0-9-]{0,62}#)?[1-9][0-9]{0,15}(?![0-9A-Za-z-]))))>/;
const DEF_LINE = /^[ \t]{0,3}\[([^\]]+)\]:[ \t]*(?:<(tapestry:((?:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}|(?:[a-z][a-z0-9-]{0,62}#)?[1-9][0-9]{0,15}(?![0-9A-Za-z-]))))>|(tapestry:((?:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}|(?:[a-z][a-z0-9-]{0,62}#)?[1-9][0-9]{0,15}(?![0-9A-Za-z-])))))([ \t]+(?:"[^"]*"|'[^']*'|\([^)]*\)))?[ \t]*$/;

const normLabel = (s) => String(s || '').replace(/[\t\n\r ]+/g, ' ').trim().toLowerCase();
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

function parseValueLink(text) {
  if (typeof text !== 'string') return null;
  const m = WHOLE_LINK.exec(text);
  return m ? { key: m[1].toLowerCase() } : null;
}

/** Collect reference link definitions (`[label]: tapestry:<uuid>`) outside fenced code blocks. */
function collectDefs(raw) {
  const defs = new Map();
  const lines = String(raw).split('\n');
  let fence = null;
  for (const line of lines) {
    const f = /^[ \t]{0,3}(`{3,}|~{3,})/.exec(line);
    if (fence) {
      if (f && f[1][0] === fence[0] && f[1].length >= fence.length && line.trim().length === f[1].length) fence = null;
      continue;
    }
    if (f) { fence = f[1]; continue; }
    const d = DEF_LINE.exec(line);
    if (d) defs.set(normLabel(d[1]), (d[3] || d[5]).toLowerCase());
  }
  return defs;
}

/** Parse one non-fence text line for inline code spans, autolinks, inline links, and reference links. */
function parseLineLinks(line, defs, out) {
  let i = 0;
  let buf = '';
  const flush = () => { if (buf) { out.push({ type: 'text', text: buf }); buf = ''; } };
  while (i < line.length) {
    const ch = line[i];
    if (ch === '`') {
      let tick = i;
      while (tick < line.length && line[tick] === '`') tick += 1;
      const len = tick - i;
      const closer = line.indexOf('`'.repeat(len), tick);
      if (closer >= 0) {
        let after = closer + len;
        if (after === line.length || line[after] !== '`') {
          buf += line.slice(i, after);
          i = after;
          continue;
        }
      }
      buf += line.slice(i, tick);
      i = tick;
      continue;
    }
    if (ch === '<') {
      const am = AUTOLINK.exec(line.slice(i));
      if (am) {
        flush();
        out.push({ type: 'link', words: null, key: am[2].toLowerCase() });
        i += am[0].length;
        continue;
      }
    }
    if (ch === '[') {
      const close = line.indexOf(']', i + 1);
      if (close > i + 1 && line[close - 1] !== '\\') {
        const label = line.slice(i + 1, close);
        const rest = line.slice(close + 1);
        const im = /^\((?:<(tapestry:((?:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}|(?:[a-z][a-z0-9-]{0,62}#)?[1-9][0-9]{0,15}(?![0-9A-Za-z-]))))>|(tapestry:((?:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}|(?:[a-z][a-z0-9-]{0,62}#)?[1-9][0-9]{0,15}(?![0-9A-Za-z-])))))(?:[ \t]+(?:"[^"]*"|'[^']*'))?\)/.exec(rest);
        if (im) {
          flush();
          out.push({ type: 'link', words: label, key: (im[2] || im[4]).toLowerCase() });
          i = close + 1 + im[0].length;
          continue;
        }
        const rm = /^\[([^\]]*)\]/.exec(rest);
        if (rm) {
          const id = normLabel(rm[1] || label);
          if (defs.has(id)) {
            flush();
            out.push({ type: 'link', words: label, key: defs.get(id) });
            i = close + 1 + rm[0].length;
            continue;
          }
        } else if (defs.has(normLabel(label))) {
          flush();
          out.push({ type: 'link', words: label, key: defs.get(normLabel(label)) });
          i = close + 1;
          continue;
        }
      }
    }
    buf += ch;
    i += 1;
  }
  flush();
}

function parseTextLinks(raw) {
  if (typeof raw !== 'string' || !raw.includes('tapestry:')) return [{ type: 'text', text: typeof raw === 'string' ? raw : '' }];
  const defs = collectDefs(raw);
  const lines = raw.split('\n');
  const rawSegs = [];
  let fence = null;
  for (let idx = 0; idx < lines.length; idx += 1) {
    const line = lines[idx];
    if (idx > 0) rawSegs.push({ type: 'text', text: '\n' });
    const f = /^[ \t]{0,3}(`{3,}|~{3,})/.exec(line);
    if (fence) {
      rawSegs.push({ type: 'text', text: line });
      if (f && f[1][0] === fence[0] && f[1].length >= fence.length && line.trim().length === f[1].length) fence = null;
      continue;
    }
    if (f) {
      fence = f[1];
      rawSegs.push({ type: 'text', text: line });
      continue;
    }
    if (DEF_LINE.test(line)) {
      rawSegs.push({ type: 'text', text: line });
      continue;
    }
    parseLineLinks(line, defs, rawSegs);
  }
  const merged = [];
  for (const seg of rawSegs) {
    if (seg.type === 'text' && merged.length && merged[merged.length - 1].type === 'text') {
      merged[merged.length - 1] = { type: 'text', text: merged[merged.length - 1].text + seg.text };
    } else if (seg.type === 'link' || seg.text !== '') {
      merged.push(seg);
    }
  }
  return merged;
}

function collectStringKeys(s, out) {
  const whole = parseValueLink(s);
  if (whole) { out.add(whole.key); return; }
  for (const seg of parseTextLinks(s)) {
    if (seg.type === 'link') out.add(seg.key);
  }
}

function keysInFields(fields) {
  const out = new Set();
  for (const row of (fields && Array.isArray(fields.rows) ? fields.rows : [])) {
    const v = row && row.value;
    if (!v) continue;
    if (typeof v.text === 'string') collectStringKeys(v.text, out);
    else if (Array.isArray(v.items)) {
      for (const item of v.items) {
        if (item && typeof item.text === 'string') collectStringKeys(item.text, out);
      }
    }
  }
  return [...out].sort(byCode);
}

function accessibleName(words, targetName, WORDS) {
  if (typeof words !== 'string' || typeof targetName !== 'string' || !targetName) return null;
  if (words.trim().toLowerCase() === targetName.trim().toLowerCase()) return null;
  const tpl = (WORDS && WORDS.AN9) || '{words}: {name}';
  return tpl.replace('{words}', words).replace('{name}', targetName);
}

function enumeratedSource(enumerated, conceptKey, fieldName) {
  if (!Array.isArray(enumerated) || !conceptKey || !fieldName) return null;
  const hit = enumerated.find((e) => e && e.concept === conceptKey && e.field === fieldName);
  return hit && hit.source ? hit.source : null;
}

/** The element a readable value names, { value, tapestryKey, name }, in a field whose property names a format, or null. */
function namedElement(enumerated, conceptKey, fieldName, value) {
  if (!Array.isArray(enumerated) || !conceptKey || !fieldName) return null;
  const hit = enumerated.find((e) => e && e.concept === conceptKey && e.field === fieldName);
  return (hit && Array.isArray(hit.named) && hit.named.find((n) => n && n.value === value && typeof n.tapestryKey === 'string')) || null;
}

function captionForValue({ isLink, target, linkState, source }) {
  if (!isLink) {
    return source ? { id: 'X142', concept: source.name || source.tapestryKey } : null;
  }
  if (linkState !== 'in') return null;
  if (!target || target.exists !== true) return { id: 'X144' };
  if (source) {
    const held = Array.isArray(target.concepts) && target.concepts.includes(source.tapestryKey);
    if (!held) return { id: 'X143', concept: source.name || source.tapestryKey };
  }
  return null;
}

function linksOutcome(status, body) {
  if (status === 401 || status === 403) return 'refused';
  if (status !== 200) return 'failed';
  const d = body && body.data;
  if (!d || !Array.isArray(d.targets)) return 'failed';
  return 'in';
}

module.exports = {
  parseValueLink,
  parseTextLinks,
  keysInFields,
  accessibleName,
  enumeratedSource,
  namedElement,
  captionForValue,
  linksOutcome,
};
