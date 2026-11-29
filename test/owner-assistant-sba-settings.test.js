'use strict';
/**
 * owner-assistant #4 (Loom G5.9.d): the SBA's page in Settings, built from My Assistant's parts — an assistant target,
 * the four pages' panels and the profile editor, and a second attention provider (ADR owner-assistant/0004 decisions 3
 * and 4).
 *
 * Story: engineering-team/stories/owner-assistant/4-give-the-sbas-own-events-an-owner-only-page.md
 * ADR:   engineering-team/decisions/owner-assistant/0004-the-sbas-own-routes-and-a-settings-tab-that-reuses-my-assistants-parts.md
 * Plan:  engineering-team/stories/owner-assistant/4-give-the-sbas-own-events-an-owner-only-page.test-plan.md
 *
 * Stack-free. The JSX can't run under this runner, so it is read in source: through the TypeScript parser (the root
 * "typescript" dependency, as test/my-assistant-page.test.js reads JSX) where a check needs structure, and with comments
 * blanked where a string will do. The three publish helpers are plain ESM and are called, over a stand-in fetch.
 *
 *   U1..U3    the assistant target: its exports, its default (today's five endpoints, the person's own assistant,
 *             today's page paths), and no TA pubkey typed into the new files (CLAUDE.md "never hardcode")
 *   U4..U7    the SBA's Settings page: the SBA's target and a second provider at /api/sba/attention; its five sections in
 *             My Assistant's order inside both; its name and its pubkey; and never the ask (AC-1..AC-5, AC-6)
 *   U8..U11   the profile editor and the four pages read the target: the editor's status and publish; each page renders
 *             its panel under the default target; each panel publishes to the target's endpoint and links through the
 *             target's paths (AC-2..AC-5, AC-8)
 *   U12       AssistantAttentionProvider takes endpoint and assistantPubkey; without them, today's request (AC-8)
 *   U13       the three publish helpers post to the endpoint they are given, and to today's without one
 *   U14..U17  Settings: the tab beside Assistant Duties at path 'sba', listed only for the owner, its body rendered only
 *             for the owner, an owner's-only line for anyone else, and the router's child (AC-1, AC-6)
 *
 * EXPECTED NOW (pre-implementation): every test FAILS except U13's without-an-endpoint half, which is a guard inside a
 * test that fails on its with-an-endpoint half.
 */

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const UI = (p) => path.join(ROOT, 'ui/src', p);
const TARGET = UI('context/AssistantTargetContext.jsx');
const PROVIDER = UI('context/AssistantAttentionContext.jsx');
const SBA_PAGE = UI('pages/settings/SbaSettings.jsx');
const SETTINGS = UI('pages/settings/Index.jsx');
const APP = UI('App.jsx');
const EDITOR = UI('components/AssistantProfileEditor.jsx');
const PAGES = {
  outbox: { file: UI('pages/assistant/OutboxRelays.jsx'), panel: 'OutboxRelaysPanel' },
  duty: { file: UI('pages/assistant/DutyMenu.jsx'), panel: 'DutyMenuPanel' },
  map: { file: UI('pages/assistant/AssistantTreasureMap.jsx'), panel: 'TreasureMapPanel' },
  checklist: { file: UI('pages/assistant/ProfileChecklist.jsx'), panel: 'ProfileChecklistPanel' },
};
const HELPERS = {
  relayList: UI('utils/publishAssistantRelayList.js'),
  dutyMenu: UI('utils/publishAssistantDutyMenu.js'),
  selfMap: UI('utils/setAssistantSelfMap.js'),
};

/** Today's endpoints, the target's default (ADR decision 3), and the SBA's (ADR decision 1). */
const OWN_API = {
  status: '/api/assistant/status',
  publishProfile: '/api/assistant/publish-profile',
  outboxRelays: '/api/assistant/outbox-relays/publish',
  dutyMenu: '/api/assistant/duty-menu/publish',
  selfMap: '/api/assistant/self-map',
};
const SBA_API = {
  status: '/api/sba/status',
  publishProfile: '/api/sba/publish-profile',
  outboxRelays: '/api/sba/outbox-relays/publish',
  dutyMenu: '/api/sba/duty-menu/publish',
  selfMap: '/api/sba/self-map',
};
const SBA_ATTENTION = '/api/sba/attention';
const SECTIONS = ['ProfileChecklistPanel', 'AssistantProfileEditor', 'OutboxRelaysPanel', 'DutyMenuPanel', 'TreasureMapPanel'];
const ASK = /Get a Tapestry Assistant of my own/;

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const rel = (p) => path.relative(ROOT, p);
function safeRead(p) { try { return fs.readFileSync(p, 'utf8'); } catch { return ''; } }

/** Source with comments blanked, so a structural check can't be satisfied (or tripped) by prose. */
function code(s) {
  let out = '';
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    const d = s[i + 1];
    if (c === '/' && d === '*') { const e = s.indexOf('*/', i + 2); const stop = e === -1 ? s.length : e + 2; for (let k = i; k < stop; k++) out += s[k] === '\n' ? '\n' : ' '; i = stop; }
    else if (c === '/' && d === '/' && s[i - 1] !== ':') { while (i < s.length && s[i] !== '\n') { out += ' '; i++; } }
    else { out += c; i++; }
  }
  return out;
}

// ── JSX, through the TypeScript parser ─────────────────────────────────────────────────────────────────────────────

let tsLib = null;
function ts() {
  if (!tsLib) {
    try { tsLib = require('typescript'); } catch (err) { throw new Error(`this suite parses JSX with the root "typescript" dependency and could not load it (${err.message})`); }
  }
  return tsLib;
}
function parse(file) {
  const src = safeRead(file);
  return src ? ts().createSourceFile(file, src, ts().ScriptTarget.Latest, true, ts().ScriptKind.JSX) : null;
}
function must(file, why) {
  const sf = parse(file);
  assert(sf, `${rel(file)} does not exist yet (${why})`);
  return sf;
}
function walk(node, visit) { visit(node); ts().forEachChild(node, (child) => walk(child, visit)); }
function all(sf, pred) { const out = []; walk(sf, (n) => { if (pred(n)) out.push(n); }); return out; }
/** An expression's text, normalised: no `?.`, no whitespace, single quotes. */
const norm = (text) => text.replace(/\?\./g, '.').replace(/\s+/g, '').replace(/"/g, "'");
const strip = (e) => { const t = ts(); while (e && (t.isParenthesizedExpression(e) || t.isAsExpression?.(e))) e = e.expression; return e; };
const textOf = (n) => (n ? n.getText() : '');
function stringOf(node) {
  const t = ts();
  const e = strip(node);
  return e && (t.isStringLiteral(e) || t.isNoSubstitutionTemplateLiteral(e)) ? e.text : null;
}
function declOf(sf, name) {
  let found = null;
  walk(sf, (n) => { if (!found && ts().isVariableDeclaration(n) && ts().isIdentifier(n.name) && n.name.text === name) found = n; });
  return found;
}
/**
 * The object literal an expression stands for: itself; a const's initializer; Object.freeze(x) or useMemo(() => x);
 * an arrow's returned object. null when it is none of these.
 */
function objectOf(sf, expr, depth = 0) {
  const t = ts();
  const e = strip(expr);
  if (!e || depth > 6) return null;
  if (t.isObjectLiteralExpression(e)) return e;
  if (t.isIdentifier(e)) { const d = declOf(sf, e.text); return d && d.initializer ? objectOf(sf, d.initializer, depth + 1) : null; }
  if (t.isCallExpression(e) && e.arguments.length) return objectOf(sf, e.arguments[0], depth + 1);
  if (t.isArrowFunction(e) || t.isFunctionExpression(e)) {
    if (!t.isBlock(e.body)) return objectOf(sf, e.body, depth + 1);
    const ret = all(e.body, (n) => t.isReturnStatement(n) && n.expression).pop();
    return ret ? objectOf(sf, ret.expression, depth + 1) : null;
  }
  return null;
}
/** The value of `name` in an object literal: its initializer, or (shorthand) the identifier itself. */
function propOf(obj, name) {
  const t = ts();
  if (!obj) return null;
  for (const p of obj.properties) {
    if (!p.name || p.name.getText().replace(/['"]/g, '') !== name) continue;
    if (t.isPropertyAssignment(p)) return p.initializer;
    if (t.isShorthandPropertyAssignment(p)) return p.name;
  }
  return null;
}
/** What an expression says, following one shorthand or identifier to its declaration. */
function meaning(sf, expr) {
  const e = strip(expr);
  if (e && ts().isIdentifier(e)) { const d = declOf(sf, e.text); if (d && d.initializer) return norm(d.initializer.getText()); }
  return norm(textOf(e));
}
function jsxTags(sf, name) {
  const t = ts();
  return all(sf, (n) => (t.isJsxOpeningElement(n) || t.isJsxSelfClosingElement(n)) && n.tagName.getText() === name);
}
function attrOf(tag, name) {
  return (tag.attributes.properties || []).find((a) => ts().isJsxAttribute(a) && a.name.getText() === name) || null;
}
function attrValue(attr) {
  if (!attr || !attr.initializer) return null;
  const init = attr.initializer;
  if (ts().isStringLiteral(init)) return { string: init.text, expr: null };
  if (ts().isJsxExpression(init)) return { string: stringOf(init.expression), expr: init.expression };
  return null;
}
/** Is `node` inside a <name>…</name> element — directly, or inside a capitalised helper component rendered there? */
function inside(sf, node, name) {
  const t = ts();
  const direct = (n) => {
    for (let p = n.parent; p; p = p.parent) if (t.isJsxElement(p) && p.openingElement.tagName.getText() === name) return true;
    return false;
  };
  if (direct(node)) return true;
  for (let p = node.parent; p; p = p.parent) {
    let fn = null;
    if (t.isFunctionDeclaration(p) && p.name) fn = p.name.text;
    else if ((t.isArrowFunction(p) || t.isFunctionExpression(p)) && t.isVariableDeclaration(p.parent)) fn = p.parent.name.getText();
    if (fn) return /^[A-Z]/.test(fn) && jsxTags(sf, fn).some((u) => direct(u));
  }
  return false;
}
/** A function declared or assigned to a const under `name`, or null. */
function fnNamed(sf, name) {
  const t = ts();
  let found = null;
  walk(sf, (n) => {
    if (found) return;
    if (t.isFunctionDeclaration(n) && n.name && n.name.text === name) found = n;
    else if (t.isVariableDeclaration(n) && t.isIdentifier(n.name) && n.name.text === name && n.initializer && (t.isArrowFunction(n.initializer) || t.isFunctionExpression(n.initializer))) found = n.initializer;
  });
  return found;
}
const isExported = (sf, name) => {
  const t = ts();
  const mod = (n) => (n.modifiers || []).some((m) => m.kind === t.SyntaxKind.ExportKeyword);
  return all(sf, (n) => (t.isFunctionDeclaration(n) && n.name && n.name.text === name && mod(n))
    || (t.isVariableStatement(n) && mod(n) && n.declarationList.declarations.some((d) => d.name.getText() === name))
    || (t.isExportDeclaration(n) && n.exportClause && n.exportClause.elements && n.exportClause.elements.some((e) => e.name.text === name))).length > 0;
};
function defaultExportFn(sf) {
  const t = ts();
  const mod = (n, k) => (n.modifiers || []).some((m) => m.kind === k);
  return all(sf, (n) => t.isFunctionDeclaration(n) && mod(n, t.SyntaxKind.ExportKeyword) && mod(n, t.SyntaxKind.DefaultKeyword))[0] || null;
}
const calls = (node, name) => all(node, (n) => ts().isCallExpression(n) && n.expression.getText() === name);

// The guard reader of test/my-assistant-page.test.js: is a node reached only when one of `guards` holds?
function asserts(expr, guards) {
  const t = ts();
  expr = strip(expr);
  if (t.isBinaryExpression(expr)) {
    const op = expr.operatorToken.kind;
    if (op === t.SyntaxKind.AmpersandAmpersandToken) return asserts(expr.left, guards) || asserts(expr.right, guards);
    if ((op === t.SyntaxKind.EqualsEqualsEqualsToken || op === t.SyntaxKind.EqualsEqualsToken) && expr.right.kind === t.SyntaxKind.TrueKeyword) return asserts(expr.left, guards);
    if (op === t.SyntaxKind.BarBarToken) return false;
    return guards.includes(norm(expr.getText()));
  }
  if (t.isCallExpression(expr) && expr.expression.getText() === 'Boolean' && expr.arguments.length === 1) return asserts(expr.arguments[0], guards);
  if (t.isPrefixUnaryExpression(expr) && expr.operator === t.SyntaxKind.ExclamationToken) {
    const inner = expr.operand;
    if (t.isPrefixUnaryExpression(inner) && inner.operator === t.SyntaxKind.ExclamationToken) return asserts(inner.operand, guards);
    return guards.includes(norm(expr.getText()));
  }
  return guards.includes(norm(expr.getText()));
}
function refutes(expr, guards) {
  const t = ts();
  expr = strip(expr);
  if (t.isPrefixUnaryExpression(expr) && expr.operator === t.SyntaxKind.ExclamationToken) return asserts(expr.operand, guards);
  if (t.isBinaryExpression(expr) && expr.operatorToken.kind === t.SyntaxKind.BarBarToken) return refutes(expr.left, guards) || refutes(expr.right, guards);
  return false;
}
const endsInReturn = (stmt) => {
  const t = ts();
  if (t.isReturnStatement(stmt)) return true;
  return t.isBlock(stmt) && stmt.statements.length > 0 && t.isReturnStatement(stmt.statements[stmt.statements.length - 1]);
};
function withAliases(sf, guards) {
  const out = [...guards];
  for (let round = 0; round < 3; round++) {
    walk(sf, (n) => {
      if (ts().isVariableDeclaration(n) && ts().isIdentifier(n.name) && n.initializer && !out.includes(n.name.text) && asserts(n.initializer, out)) out.push(n.name.text);
    });
  }
  return out;
}
function guardedHere(node, guards) {
  const t = ts();
  for (let child = node, p = node.parent; p; child = p, p = p.parent) {
    if (t.isBinaryExpression(p) && p.operatorToken.kind === t.SyntaxKind.AmpersandAmpersandToken && p.right === child && asserts(p.left, guards)) return true;
    if (t.isConditionalExpression(p) && p.whenTrue === child && asserts(p.condition, guards)) return true;
    if (t.isConditionalExpression(p) && p.whenFalse === child && refutes(p.condition, guards)) return true;
    if (t.isIfStatement(p) && p.thenStatement === child && asserts(p.expression, guards)) return true;
    if (t.isIfStatement(p) && p.elseStatement === child && refutes(p.expression, guards)) return true;
    if (t.isBlock(p) || t.isSourceFile(p)) {
      const before = p.statements.slice(0, Math.max(p.statements.indexOf(child), 0));
      if (before.some((s) => t.isIfStatement(s) && refutes(s.expression, guards) && endsInReturn(s.thenStatement))) return true;
    }
    if (t.isFunctionDeclaration(p) || t.isMethodDeclaration(p)) return false;
    if ((t.isArrowFunction(p) || t.isFunctionExpression(p)) && t.isVariableDeclaration(p.parent)) return false;
  }
  return false;
}
const OWN_GUARDS = ["target.which==='own'", "which==='own'", "assistantTarget.which==='own'"];
const OWNER_GUARDS = ["user.classification==='owner'"];

// ── U1..U3: the assistant target ───────────────────────────────────────────────────────────────────────────────────

test('U1: ui/src/context/AssistantTargetContext.jsx exports AssistantTargetProvider and useAssistantTarget (ADR decision 3; Implementation notes)', () => {
  const sf = must(TARGET, 'ADR owner-assistant/0004 decision 3: the assistant target, in a small context');
  const missing = ['AssistantTargetProvider', 'useAssistantTarget'].filter((n) => !isExported(sf, n));
  assert(missing.length === 0, `${rel(TARGET)} must export ${show(missing)}`);
});

test('U2: the target\'s default is the person\'s own — which \'own\', today\'s five /api/assistant/ endpoints, user.ownAssistantPubkey || user.assistantPubkey, and today\'s page paths for the Duty Menu and the profile editor, not retyped (ADR decision 3)', () => {
  const sf = must(TARGET, 'ADR decision 3');
  const own = all(sf, (n) => ts().isObjectLiteralExpression(n) && stringOf(propOf(n, 'which')) === 'own')[0];
  assert(own, `${rel(TARGET)}: no default target — an object with which: 'own'`);
  const wrong = [];
  const api = objectOf(sf, propOf(own, 'api'));
  if (!api) wrong.push('its api is not an object of endpoints');
  else for (const [k, v] of Object.entries(OWN_API)) if (stringOf(propOf(api, k)) !== v) wrong.push(`api.${k} must be '${v}', got ${show(textOf(propOf(api, k)) || null)}`);
  const pk = propOf(own, 'assistantPubkey');
  if (!pk || !meaning(sf, pk).includes('user.ownAssistantPubkey||user.assistantPubkey')) wrong.push(`assistantPubkey must be user.ownAssistantPubkey || user.assistantPubkey (ADR owner-assistant/0003); got ${show(textOf(pk) || null)}`);
  if (!propOf(own, 'hasAssistant')) wrong.push('no hasAssistant');
  const paths = objectOf(sf, propOf(own, 'paths'));
  if (!paths) wrong.push('its paths is not an object');
  else {
    for (const k of ['dutyMenu', 'editProfile']) {
      const v = propOf(paths, k);
      if (!v) wrong.push(`paths.${k} is missing`);
      else if (stringOf(v) !== null) wrong.push(`paths.${k} is typed out as ${show(stringOf(v))}; take it from the page's path constant (ASSISTANT_ACTIONS, MY_ASSISTANT_PATH)`);
    }
  }
  assert(wrong.length === 0, wrong.join('; '));
});

test('U3: no TA pubkey is typed into the new files, and the SBA\'s page reads the SBA\'s pubkey at runtime, from useConfig().taPubkey (CLAUDE.md "Per-deployment TA pubkey — NEVER hardcode")', () => {
  const wrong = [];
  for (const f of [TARGET, SBA_PAGE]) {
    const src = code(safeRead(f));
    if (!src) { wrong.push(`${rel(f)} does not exist yet`); continue; }
    if (/['"`][0-9a-f]{64}['"`]/i.test(src)) wrong.push(`${rel(f)} holds a 64-hex literal`);
  }
  const page = code(safeRead(SBA_PAGE));
  if (page && !(/import\s*\{[^}]*\buseConfig\b[^}]*\}\s*from\s*['"][./]*context\/ConfigContext(?:\.jsx)?['"]/.test(page) && /\btaPubkey\b/.test(page) && /\buseConfig\s*\(/.test(page))) {
    wrong.push(`${rel(SBA_PAGE)} must read the SBA's pubkey as const { taPubkey } = useConfig() (ui/src/context/ConfigContext.jsx)`);
  }
  assert(wrong.length === 0, wrong.join('; '));
});

// ── U4..U7: the SBA's Settings page ────────────────────────────────────────────────────────────────────────────────

test('U4: SbaSettings.jsx mounts an AssistantAttentionProvider with endpoint "/api/sba/attention" and the SBA\'s pubkey, and an AssistantTargetProvider with the SBA\'s target — which \'sba\', the five /api/sba/ endpoints, paths to its own sections (ADR decisions 3, 4)', () => {
  const sf = must(SBA_PAGE, 'ADR owner-assistant/0004 Implementation notes: the tab\'s body');
  const wrong = [];
  const providers = jsxTags(sf, 'AssistantAttentionProvider');
  if (providers.length !== 1) wrong.push(`one AssistantAttentionProvider, got ${providers.length}`);
  else {
    const endpoint = attrValue(attrOf(providers[0], 'endpoint'));
    if (!endpoint || endpoint.string !== SBA_ATTENTION) wrong.push(`its endpoint must be "${SBA_ATTENTION}", got ${show(endpoint)}`);
    const pk = attrValue(attrOf(providers[0], 'assistantPubkey'));
    if (!pk || !pk.expr) wrong.push('it must be given assistantPubkey={…}, the SBA\'s');
    else if (!/\btaPubkey\b/.test(meaning(sf, pk.expr))) wrong.push(`its assistantPubkey must be the SBA's (taPubkey); got ${show(textOf(pk.expr))}`);
  }
  const targets = jsxTags(sf, 'AssistantTargetProvider');
  if (targets.length !== 1) wrong.push(`one AssistantTargetProvider, got ${targets.length}`);
  else {
    const v = attrValue(attrOf(targets[0], 'value'));
    const obj = v && v.expr ? objectOf(sf, v.expr) : null;
    if (!obj) wrong.push('its value must be the SBA\'s target object');
    else {
      if (stringOf(propOf(obj, 'which')) !== 'sba') wrong.push(`which must be 'sba', got ${show(textOf(propOf(obj, 'which')) || null)}`);
      const api = objectOf(sf, propOf(obj, 'api'));
      if (!api) wrong.push('api is not an object of endpoints');
      else for (const [k, want] of Object.entries(SBA_API)) if (stringOf(propOf(api, k)) !== want) wrong.push(`api.${k} must be '${want}', got ${show(textOf(propOf(api, k)) || null)}`);
      const pk = propOf(obj, 'assistantPubkey');
      if (!pk || !/\btaPubkey\b/.test(meaning(sf, pk))) wrong.push(`assistantPubkey must be the SBA's (taPubkey); got ${show(textOf(pk) || null)}`);
      if (!propOf(obj, 'hasAssistant')) wrong.push('no hasAssistant');
      const paths = objectOf(sf, propOf(obj, 'paths'));
      if (!paths) wrong.push('paths is not an object');
      else for (const k of ['dutyMenu', 'editProfile']) {
        const s = stringOf(propOf(paths, k));
        if (!propOf(paths, k)) wrong.push(`paths.${k} is missing`);
        else if (s !== null && s.startsWith('/assistant')) wrong.push(`paths.${k} leads to the My Assistant page ${show(s)}; in the tab it leads to the tab's own section`);
      }
    }
  }
  assert(wrong.length === 0, wrong.join('; '));
});

test('U5: the page\'s sections are My Assistant\'s, in its order — the checklist panel, the profile editor, the relay list, the Duty Menu and the self-Map — each inside both providers (AC-2..AC-5; ADR decision 4)', () => {
  const sf = must(SBA_PAGE, 'ADR decision 4');
  const wrong = [];
  const at = [];
  for (const name of SECTIONS) {
    const tags = jsxTags(sf, name);
    if (tags.length !== 1) { wrong.push(`<${name}> once, got ${tags.length}`); continue; }
    if (!inside(sf, tags[0], 'AssistantAttentionProvider')) wrong.push(`<${name}> is not inside the SBA's AssistantAttentionProvider`);
    if (!inside(sf, tags[0], 'AssistantTargetProvider')) wrong.push(`<${name}> is not inside the SBA's AssistantTargetProvider`);
    at.push([name, tags[0].getStart()]);
  }
  const order = at.slice().sort((a, b) => a[1] - b[1]).map(([n]) => n);
  if (wrong.length === 0 && show(order) !== show(SECTIONS)) wrong.push(`the order must be ${show(SECTIONS)}, got ${show(order)}`);
  const src = code(safeRead(SBA_PAGE));
  for (const [name, from] of [['ProfileChecklistPanel', 'ProfileChecklist'], ['OutboxRelaysPanel', 'OutboxRelays'], ['DutyMenuPanel', 'DutyMenu'], ['TreasureMapPanel', 'AssistantTreasureMap']]) {
    if (!new RegExp(`import\\s*\\{[^}]*\\b${name}\\b[^}]*\\}\\s*from\\s*['"]\\.\\./assistant/${from}(?:\\.jsx)?['"]`).test(src)) wrong.push(`${name} is imported from '../assistant/${from}' (the page's own panel, not a copy)`);
  }
  if (!/import\s+AssistantProfileEditor\s+from\s+['"]\.\.\/\.\.\/components\/AssistantProfileEditor(?:\.jsx)?['"]/.test(src)) wrong.push('AssistantProfileEditor is imported from ../../components/AssistantProfileEditor (the one editor)');
  assert(wrong.length === 0, wrong.join('; '));
});

test('U6: the page names the Second Brain Assistant and shows its pubkey, so it can\'t be mistaken for the owner\'s own Tapestry Assistant (AC-1)', () => {
  const sf = must(SBA_PAGE, 'AC-1');
  const src = code(safeRead(SBA_PAGE));
  const wrong = [];
  if (!/Second Brain Assistant/.test(src)) wrong.push('it does not name the Second Brain Assistant');
  // Names that carry the SBA's pubkey: taPubkey and anything computed from it.
  const names = new Set(['taPubkey']);
  for (let round = 0; round < 4; round++) {
    walk(sf, (n) => {
      if (ts().isVariableDeclaration(n) && ts().isIdentifier(n.name) && n.initializer && [...names].some((x) => new RegExp(`\\b${x}\\b`).test(n.initializer.getText()))) names.add(n.name.text);
    });
  }
  const skip = new Set(['AssistantAttentionProvider', 'AssistantTargetProvider', ...SECTIONS]);
  const shown = all(sf, (n) => ts().isJsxExpression(n) && n.expression && [...names].some((x) => new RegExp(`\\b${x}\\b`).test(n.expression.getText()))
    && !(ts().isJsxAttribute(n.parent) && skip.has(n.parent.parent.parent.tagName.getText())));
  if (shown.length === 0) wrong.push(`it never renders the SBA's pubkey (taPubkey, or ${show([...names].filter((x) => x !== 'taPubkey'))})`);
  assert(wrong.length === 0, wrong.join('; '));
});

test('U7: the SBA\'s page never offers the ask — it gives the editor no canCreateAssistant and names no /api/assistant/ route, and the editor offers "Get a Tapestry Assistant of my own" only for the person\'s own target (AC-6; ADR decision 3)', () => {
  const page = must(SBA_PAGE, 'ADR decision 3');
  const wrong = [];
  for (const tag of jsxTags(page, 'AssistantProfileEditor')) {
    const v = attrValue(attrOf(tag, 'canCreateAssistant'));
    if (attrOf(tag, 'canCreateAssistant') && !(v && v.expr && v.expr.kind === ts().SyntaxKind.FalseKeyword)) wrong.push(`the SBA's editor is given canCreateAssistant=${show(textOf(attrOf(tag, 'canCreateAssistant').initializer))}`);
  }
  if (/['"`]\/api\/assistant\//.test(code(safeRead(SBA_PAGE)))) wrong.push(`${rel(SBA_PAGE)} names an /api/assistant/ route — the SBA's are all /api/sba/`);
  const editor = must(EDITOR, 'the one editor');
  const guards = withAliases(editor, OWN_GUARDS);
  const labels = all(editor, (n) => (ts().isJsxText(n) || ts().isStringLiteral(n) || ts().isNoSubstitutionTemplateLiteral(n)) && ASK.test(n.text));
  if (labels.length === 0) wrong.push(`the editor no longer offers ${ASK} at all`);
  for (const n of labels) {
    if (!guardedHere(n, guards)) wrong.push(`the editor offers ${ASK} at ${rel(EDITOR)}:${editor.getLineAndCharacterOfPosition(n.getStart()).line + 1} without a target.which === 'own' guard`);
  }
  assert(wrong.length === 0, wrong.join('; '));
});

// ── U8..U11: the editor and the four pages read the target ─────────────────────────────────────────────────────────

/** fetch(…) calls whose first argument mentions `word` as a property or identifier. */
const fetchesOf = (sf, re) => calls(sf, 'fetch').filter((c) => c.arguments.length && re.test(c.arguments[0].getText()));
const STATUS_READ = /\$\{\s*[\w$.?]*\bstatus\s*\}\?customerPubkey=/;

test('U8: the profile editor reads the target — its status from the target\'s status endpoint with ?customerPubkey=, its publish to the target\'s publishProfile with { customerPubkey, content: form } — and names neither of today\'s two endpoints itself (AC-2; ADR decision 3)', () => {
  const sf = must(EDITOR, 'the one editor');
  const src = code(safeRead(EDITOR));
  const wrong = [];
  if (!/\buseAssistantTarget\s*\(/.test(src)) wrong.push('it does not call useAssistantTarget()');
  if (fetchesOf(sf, STATUS_READ).length !== 1) wrong.push('one status read, fetch(`${…status}?customerPubkey=${customerPubkey}`)');
  const pubs = fetchesOf(sf, /\bpublishProfile\b/);
  if (pubs.length !== 1) wrong.push(`one publish, fetch(….publishProfile, …); found ${pubs.length}`);
  else if (!/JSON\.stringify\(\{customerPubkey,content:form\}\)/.test(norm(pubs[0].getText()))) wrong.push(`the publish sends { customerPubkey, content: form }; got ${norm(pubs[0].getText()).slice(0, 200)}`);
  for (const s of [OWN_API.status, OWN_API.publishProfile]) if (src.includes(s)) wrong.push(`it still names ${s} — the endpoint lives in the target's default`);
  assert(wrong.length === 0, wrong.join('; '));
});

test('U9: each of the four My Assistant pages still renders its panel, under the default target — the panel is a named export of the page\'s own file and reads useAssistantTarget(), and no page mounts an AssistantTargetProvider (AC-8; ADR decision 3)', () => {
  const wrong = [];
  for (const [key, { file, panel }] of Object.entries(PAGES)) {
    const sf = parse(file);
    if (!sf) { wrong.push(`${rel(file)} does not exist`); continue; }
    if (!isExported(sf, panel)) { wrong.push(`${rel(file)} must export ${panel}`); continue; }
    const fn = fnNamed(sf, panel);
    if (!fn || calls(fn, 'useAssistantTarget').length === 0) wrong.push(`${key}: ${panel} must read useAssistantTarget()`);
    const page = defaultExportFn(sf);
    if (!page || jsxTags(page, panel).length !== 1) wrong.push(`${key}: the page (its default export) must render <${panel} /> once`);
    if (jsxTags(sf, 'AssistantTargetProvider').length) wrong.push(`${key}: the page must not mount an AssistantTargetProvider — it uses the default target`);
  }
  assert(wrong.length === 0, wrong.join('; '));
});

test('U10: each panel publishes to the target\'s endpoint — publishAssistantRelayList(draft, ….outboxRelays), publishAssistantDutyMenu(….dutyMenu), setAssistantSelfMap(on, ….selfMap), and the checklist\'s fixes read the target\'s status and post to its publishProfile (AC-2..AC-5; ADR decision 3)', () => {
  const wrong = [];
  const arg = (sf, name, i, re) => {
    const cs = calls(sf, name);
    if (cs.length === 0) return `no ${name}(…) call`;
    const bad = cs.filter((c) => !(c.arguments[i] && re.test(c.arguments[i].getText())));
    return bad.length ? `${name}(…) must pass the target's endpoint as argument ${i + 1}; got ${show(bad.map((c) => c.getText()))}` : null;
  };
  const sfs = Object.fromEntries(Object.entries(PAGES).map(([k, v]) => [k, parse(v.file)]));
  for (const [k, sf] of Object.entries(sfs)) if (!sf) wrong.push(`${rel(PAGES[k].file)} does not exist`);
  if (sfs.outbox) { const w = arg(sfs.outbox, 'publishAssistantRelayList', 1, /\boutboxRelays\b/); if (w) wrong.push(`Outbox Relays: ${w}`); }
  if (sfs.duty) { const w = arg(sfs.duty, 'publishAssistantDutyMenu', 0, /\bdutyMenu\b/); if (w) wrong.push(`Duty Menu: ${w}`); }
  if (sfs.map) { const w = arg(sfs.map, 'setAssistantSelfMap', 1, /\bselfMap\b/); if (w) wrong.push(`Treasure Map: ${w}`); }
  if (sfs.checklist) {
    const src = code(safeRead(PAGES.checklist.file));
    if (fetchesOf(sfs.checklist, STATUS_READ).length < 1) wrong.push('the checklist reads the target\'s status, fetch(`${…status}?customerPubkey=…`)');
    if (fetchesOf(sfs.checklist, /\bpublishProfile\b/).length < 1) wrong.push('the checklist posts to the target\'s publishProfile');
    for (const s of [OWN_API.status, OWN_API.publishProfile]) if (src.includes(s)) wrong.push(`the checklist still names ${s}`);
  }
  assert(wrong.length === 0, wrong.join('; '));
});

test('U11: links that lead to another My Assistant page come from the target\'s paths — the Treasure Map panel\'s Duty Menu link and the checklist\'s editor link (ADR decision 3)', () => {
  const wrong = [];
  for (const [key, want] of [['map', /\bpaths\b[\w$.?]*\.dutyMenu\b|\bdutyMenu\b/], ['checklist', /\bpaths\b[\w$.?]*\.editProfile\b|\beditProfile\b/]]) {
    const sf = parse(PAGES[key].file);
    if (!sf) { wrong.push(`${rel(PAGES[key].file)} does not exist`); continue; }
    const links = jsxTags(sf, 'Link').map((tag) => attrValue(attrOf(tag, 'to'))).filter((v) => v && v.expr);
    if (!links.some((v) => /\bpaths\b/.test(meaning(sf, v.expr)) && want.test(meaning(sf, v.expr)))) {
      wrong.push(`${key}: no <Link to={…paths.${key === 'map' ? 'dutyMenu' : 'editProfile'}}>; links: ${show(links.map((v) => textOf(v.expr)))}`);
    }
  }
  assert(wrong.length === 0, wrong.join('; '));
});

// ── U12..U13: the provider and the helpers ─────────────────────────────────────────────────────────────────────────

test('U12: AssistantAttentionProvider takes optional endpoint and assistantPubkey — it fetches the endpoint, \'/api/assistant/attention\' by default, with no parameters, and falls back to the person\'s own assistant (ADR decision 3)', () => {
  const sf = must(PROVIDER, 'the attention provider');
  const fn = fnNamed(sf, 'AssistantAttentionProvider');
  assert(fn && fn.parameters.length >= 1, `${rel(PROVIDER)}: no AssistantAttentionProvider({ … })`);
  const t = ts();
  const param = fn.parameters[0].name;
  assert(t.isObjectBindingPattern(param), 'its props are destructured: ({ children, endpoint, assistantPubkey })');
  const local = {};
  const dflt = {};
  for (const el of param.elements) {
    const key = (el.propertyName || el.name).getText();
    local[key] = el.name.getText();
    if (el.initializer) dflt[key] = stringOf(el.initializer);
  }
  const wrong = [];
  for (const k of ['endpoint', 'assistantPubkey']) if (!local[k]) wrong.push(`it takes no ${k} prop`);
  const fetches = calls(fn, 'fetch');
  if (fetches.length !== 1) wrong.push(`one fetch, got ${fetches.length}`);
  else if (local.endpoint) {
    const a = fetches[0].arguments;
    const text = a.length === 1 ? norm(a[0].getText()) : '';
    const usesProp = new RegExp(`\\b${local.endpoint}\\b`).test(text);
    const defaulted = dflt.endpoint === '/api/assistant/attention' || text.includes("'/api/assistant/attention'");
    if (a.length !== 1 || !usesProp) wrong.push(`fetch must be given the endpoint alone; got fetch(${fetches[0].arguments.map((x) => x.getText()).join(', ')})`);
    if (!defaulted) wrong.push('without an endpoint it must ask \'/api/assistant/attention\', as today');
    if (/\?[\w$]+=|`/.test(text)) wrong.push(`no parameters in the request; got ${text}`);
  }
  if (local.assistantPubkey) {
    const falls = all(fn, (n) => t.isVariableDeclaration(n) && n.initializer
      && new RegExp(`\\b${local.assistantPubkey}\\b`).test(n.initializer.getText())
      && norm(n.initializer.getText()).includes('user.ownAssistantPubkey||user.assistantPubkey'));
    if (falls.length === 0) wrong.push(`the assistant it asks about is the ${local.assistantPubkey} prop, else user.ownAssistantPubkey || user.assistantPubkey`);
  }
  assert(wrong.length === 0, wrong.join('; '));
});

async function withFetch(answer, fn) {
  const had = Object.prototype.hasOwnProperty.call(globalThis, 'fetch');
  const saved = globalThis.fetch;
  const seen = [];
  globalThis.fetch = async (url, init) => { seen.push({ url, init: init || {} }); return { status: 200, json: async () => answer }; };
  try { return await fn(seen); } finally { if (had) globalThis.fetch = saved; else delete globalThis.fetch; }
}
async function esm(abs) {
  assert(fs.existsSync(abs), `${rel(abs)} does not exist`);
  try { return await import(pathToFileURL(abs).href); } catch (err) { throw new Error(`${rel(abs)} must load in Node as ESM: ${err.message}`); }
}
const bodyOf = (init) => { try { return JSON.parse(init.body); } catch { return init.body === undefined ? undefined : init.body; } };

test('U13: the three publish helpers post to the endpoint they are given, with the same body as today — and to today\'s endpoint without one (ADR decision 3: "Their default is today\'s string")', async () => {
  const ok = { success: true, result: { ok: true } };
  const { publishAssistantRelayList } = await esm(HELPERS.relayList);
  const { publishAssistantDutyMenu } = await esm(HELPERS.dutyMenu);
  const { setAssistantSelfMap } = await esm(HELPERS.selfMap);
  const cases = [
    ['publishAssistantRelayList', (e) => publishAssistantRelayList(['wss://relay.example.com'], e), OWN_API.outboxRelays, SBA_API.outboxRelays, { relays: ['wss://relay.example.com'] }],
    ['publishAssistantDutyMenu', (e) => publishAssistantDutyMenu(e), OWN_API.dutyMenu, SBA_API.dutyMenu, undefined],
    ['setAssistantSelfMap', (e) => setAssistantSelfMap(true, e), OWN_API.selfMap, SBA_API.selfMap, { on: true }],
  ];
  const wrong = [];
  for (const [name, call, today, sba, body] of cases) {
    for (const [given, want] of [[undefined, today], [sba, sba]]) {
      await withFetch(ok, async (seen) => {
        const got = await call(given);
        if (seen.length !== 1 || seen[0].url !== want) wrong.push(`${name}(${given ? `…, '${given}'` : '…'}): one POST to ${want}, got ${show(seen.map((s) => s.url))}`);
        else {
          if (String(seen[0].init.method || '').toUpperCase() !== 'POST') wrong.push(`${name}: POST, got ${show(seen[0].init.method)}`);
          if (show(bodyOf(seen[0].init)) !== show(body)) wrong.push(`${name}: the body ${show(body)}, got ${show(seen[0].init.body)}`);
        }
        if (!got || got.status !== 200 || got.success !== true) wrong.push(`${name}: answers { status, ...json }, got ${show(got)}`);
      });
    }
  }
  assert(wrong.length === 0, wrong.join('; '));
});

// ── U14..U17: Settings and the router ──────────────────────────────────────────────────────────────────────────────

function tabsOf(sf) {
  const d = declOf(sf, 'TABS');
  const arr = d && d.initializer && strip(d.initializer);
  assert(arr && ts().isArrayLiteralExpression(arr), `${rel(SETTINGS)} has no const TABS = [ … ]`);
  return arr.elements.filter((e) => ts().isObjectLiteralExpression(e));
}

test('U14: Settings\' TABS gains { key: \'sba\', path: \'sba\', ownerOnly: true } right after Assistant Duties, its label naming the Second Brain Assistant — never path \'assistant\', which the old settings/assistant redirect holds (AC-1; ADR decision 4)', () => {
  const sf = must(SETTINGS, 'the Settings page');
  const tabs = tabsOf(sf);
  const keyOf = (o) => stringOf(propOf(o, 'key'));
  const iDuties = tabs.findIndex((o) => keyOf(o) === 'assistant-duties');
  const iSba = tabs.findIndex((o) => keyOf(o) === 'sba');
  const wrong = [];
  if (iSba < 0) wrong.push('no TABS entry with key \'sba\'');
  else {
    const o = tabs[iSba];
    if (stringOf(propOf(o, 'path')) !== 'sba') wrong.push(`its path must be 'sba', got ${show(textOf(propOf(o, 'path')) || null)}`);
    if (!propOf(o, 'ownerOnly') || propOf(o, 'ownerOnly').kind !== ts().SyntaxKind.TrueKeyword) wrong.push('it must carry ownerOnly: true');
    if (!/Second Brain Assistant/.test(stringOf(propOf(o, 'label')) || '')) wrong.push(`its label must name the Second Brain Assistant (G5.9.e owns the final words); got ${show(textOf(propOf(o, 'label')) || null)}`);
    if (iSba !== iDuties + 1) wrong.push(`it must come right after the assistant-duties entry (index ${iDuties}), got index ${iSba}`);
  }
  const assistantPaths = tabs.filter((o) => stringOf(propOf(o, 'path')) === 'assistant');
  if (assistantPaths.length) wrong.push('a TABS entry has path \'assistant\' — that path is the old settings/assistant redirect (ui/src/App.jsx)');
  assert(wrong.length === 0, wrong.join('; '));
});

test('U15: the tab bar lists an ownerOnly tab only for classification \'owner\' — an admin, who may open Settings, does not see the SBA\'s tab (AC-6; ADR decision 4)', () => {
  const sf = must(SETTINGS, 'the Settings page');
  const t = ts();
  const buttons = all(sf, (n) => (t.isJsxOpeningElement(n) || t.isJsxSelfClosingElement(n)) && /\btab-btn\b/.test(textOf(attrOf(n, 'className'))));
  assert(buttons.length >= 1, 'no tab button (className tab-btn) in the Settings page');
  const ownerAliases = withAliases(sf, OWNER_GUARDS).filter((g) => !OWNER_GUARDS.includes(g));
  const wrong = [];
  for (const b of buttons) {
    let map = null;
    for (let p = b.parent; p && !map; p = p.parent) if (t.isCallExpression(p) && t.isPropertyAccessExpression(p.expression) && p.expression.name.text === 'map') map = p;
    if (!map) { wrong.push('the tab buttons are not drawn by a .map(…)'); continue; }
    const recv = map.expression.expression;
    const said = meaning(sf, recv);
    if (norm(recv.getText()) === 'TABS') { wrong.push('the tab bar maps over TABS itself, so every tab is listed for everyone'); continue; }
    const ownerOnly = /\bownerOnly\b/.test(said);
    const byOwner = said.includes("classification==='owner'") || ownerAliases.some((a) => new RegExp(`\\b${a}\\b`).test(said));
    if (!ownerOnly || !byOwner) wrong.push(`the tab bar's list must leave out ownerOnly tabs unless user.classification === 'owner' (not isOwner, which admits admins); it maps over ${show(textOf(recv))} = ${said.slice(0, 160)}`);
  }
  assert(wrong.length === 0, wrong.join('; '));
});

test('U16: the Settings page renders <SbaSettings /> only for the \'sba\' tab and only for the owner; anyone else who opens it sees a line saying it is the owner\'s, and the Settings page itself asks nothing of /api/sba/ (AC-6; ADR decision 4)', () => {
  const sf = must(SETTINGS, 'the Settings page');
  const src = code(safeRead(SETTINGS));
  const wrong = [];
  if (!/import\s+SbaSettings\s+from\s+['"]\.\/SbaSettings(?:\.jsx)?['"]/.test(src)) wrong.push('import SbaSettings from \'./SbaSettings\'');
  const tabGuards = withAliases(sf, ["activeTab==='sba'"]);
  const ownerGuards = withAliases(sf, OWNER_GUARDS);
  const tags = jsxTags(sf, 'SbaSettings');
  if (tags.length !== 1) wrong.push(`<SbaSettings /> once, got ${tags.length}`);
  for (const tag of tags) {
    if (!guardedHere(tag, tabGuards)) wrong.push('<SbaSettings /> is rendered outside activeTab === \'sba\'');
    if (!guardedHere(tag, ownerGuards)) wrong.push('<SbaSettings /> is rendered without a user.classification === \'owner\' guard (isOwner admits admins)');
  }
  const lines = all(sf, (n) => (ts().isJsxText(n) || ts().isStringLiteral(n) || ts().isNoSubstitutionTemplateLiteral(n)) && /owner/i.test(n.text)
    && guardedHere(n, tabGuards) && !guardedHere(n, ownerGuards));
  if (lines.length === 0) wrong.push('for the \'sba\' tab, someone who is not the owner sees no line saying it is the owner\'s');
  if (/['"`]\/api\/sba\//.test(src)) wrong.push('the Settings page itself names an /api/sba/ route — only the SBA\'s page asks, and only for the owner');
  assert(wrong.length === 0, wrong.join('; '));
});

test('U17: the router gives Settings an \'sba\' child before its "*" child, and no \'assistant\' child (AC-1; ADR decision 4: a child named assistant would collide with the old redirect)', () => {
  const src = code(safeRead(APP));
  const block = src.match(/path:\s*['"]settings['"],\s*element:\s*<SettingsIndex\s*\/>[\s\S]*?children:\s*\[([\s\S]*?)\]\s*,?\s*\}/);
  assert(block, `${rel(APP)}: the settings route with its children was not found`);
  const children = block[1];
  const iSba = children.search(/path:\s*['"]sba['"]/);
  const iStar = children.search(/path:\s*['"]\*['"]/);
  const wrong = [];
  if (iSba < 0) wrong.push('no { path: \'sba\', … } child');
  else if (iStar >= 0 && iSba > iStar) wrong.push('the sba child must come before the * child, or the * redirect takes it');
  if (/path:\s*['"]assistant['"]/.test(children)) wrong.push('a settings child named \'assistant\'');
  assert(wrong.length === 0, wrong.join('; '));
});

// ── runner ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log('\nowner-assistant #4 — the SBA\'s page in Settings, built from My Assistant\'s parts\n');
  for (const t of tests) {
    try {
      await t.fn();
      pass++;
      console.log(`  ✓ ${t.name}`);
    } catch (err) {
      fail++;
      failures.push({ name: t.name, message: err.message });
      console.log(`  ✗ ${t.name}\n      ${err.message}`);
    }
  }
  console.log(`\n  ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}
