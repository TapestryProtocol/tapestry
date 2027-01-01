'use strict';
/**
 * tapestry-explorer-finish #27 (ADR tapestry-explorer-finish/0017): the Picture page's arrangement and its phone form.
 *
 * Stack-free. The whole Explorer is rendered at a width of window as the tapestry suite renders it, and the sheets are
 * parsed with appearance-setting's parseCss. What only a browser can say (that nothing is wider than the window, that no
 * other page moved) is in the test plan.
 *
 *   PG1  [AC1]            the choice of picture
 *   PG2  [AC2, AC3]       what stands under each picture, in order
 *   PG3  [AC2, AC3]       the zoom's buttons
 *   PG4  [AC4]            the filter
 *   PG5  [AC5]            reading, could not read, empty, not found
 *   PG6  [AC6]            the mark of a page that fits a phone, and the filter's place in one column
 *   PG7  [AC7]            the preview as a sheet
 *   PG8  [AC8]            the pictures of a concept and a word
 *   PG9  [AC9]            no rule reaches another page
 *   PG10 [AC1, AC2, AC6]  the sheets
 *   PG11 [AC7]            what a sheet stands under
 */

const fs = require('fs');
const path = require('path');
const { parseCss } = require('./appearance-setting.test.js').helpers;
const { all, text, press } = require('./helpers/jsxRender');
const { mountExplorer, physicsPayload, jsonResp, keys } = require('./tapestry-explorer-tapestry.test.js').helpers;
const FX = require('./helpers/conceptHeadersFixture.js');
const { WORDS } = require('../src/lib/explorerWords.js');
const { GRAPHICAL_WORDS } = require('../src/lib/explorerConceptGraph.js');
const { INTEGRATION_WORDS } = require('../src/lib/explorerIntegrationGraph.js');
const { TRUST_WORDS } = require('../src/lib/explorerTrust.js');

const ROOT = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const show = (v) => JSON.stringify(v);
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const same = (got, want, what) => assert(show(got) === show(want), `${what}: want ${show(want)}, got ${show(got)}`);
const flat = (n) => text(n).replace(/\s+/g, ' ').trim();
const has = (n, c) => String((n.props && n.props.className) || '').split(/\s+/).includes(c);
const byClass = (tree, c) => all(tree, (n) => has(n, c));
const settle = async (app) => { await new Promise((r) => setTimeout(r, 10)); await app.env.settle(); };

const KINDS = ['supersets', 'headers', 'graphical'];
const NAMES = [WORDS.X248[0], WORDS.X248[1], GRAPHICAL_WORDS.tab];
const at = (kind, graph) => `/explorer/picture?${[graph && `graph=${graph}`, kind !== 'supersets' && `picture=${kind}`].filter(Boolean).join('&')}`;
const ok = (data) => jsonResp(200, { success: true, data });
/** The server: both of a graph's reads, unless `over` answers first. */
const server = (over = () => null) => (s) => {
  const given = over(s);
  if (given) return given;
  if (s.includes('/graph/concept-integration')) return ok(FX.answer(s.includes('tapestry=') ? 'physics' : 'whole'));
  if (s.includes('/graph/picture')) return ok(physicsPayload().picture);
  return null;
};
const isRead = (s) => s.includes('/graph/concept-integration') || s.includes('/graph/picture');
async function on(start, opts, fn) {
  const app = await mountExplorer({ start, width: 1440, answer: server(), ...opts });
  try { await settle(app); return await fn(app, () => app.env.tree); } finally { app.cleanup(); }
}
const main = (tree) => byClass(tree, 'explorer-columns-main')[0];
const side = (tree) => byClass(tree, 'explorer-side')[0];
const top = (tree) => byClass(tree, 'explorer-graph-picture-top')[0];
const group = (tree) => all(top(tree), (n) => n.props && n.props.role === 'group')[0];
const choices = (tree) => all(group(tree), (n) => n.type === 'button').map((b) => [flat(b), b.props['aria-pressed']]);
const button = (tree, words) => all(tree, (n) => n.type === 'button' && flat(n) === words)[0];
const filter = (tree) => all(tree, (n) => n.type === 'label' && flat(n) === WORDS.X79[0])[0];
/** Where each of `nodes` stands in the page's order. */
const order = (tree, nodes) => { const list = all(tree, () => true); return nodes.map((n) => list.indexOf(n)); };
const rising = (list) => list.every((v, i) => v >= 0 && (!i || v > list[i - 1]));
const canvas = (tree) => all(tree, (n) => n.type === 'section' && (has(n, 'explorer-picture-scroll') || has(n, 'explorer-whole-box')))[0];
const says = (tree, words) => all(tree, (n) => n.type === 'p' && flat(n).startsWith(words))[0];

test('PG1 [AC1]: the choice is one group of three buttons at the right of the title, one pressed, over the picture; a press pushes its address and the group stays', async () => {
  for (const graph of [null, keys.physics]) {
    await on(at('supersets', graph), {}, async (app, tree) => {
      for (const [i, kind] of KINDS.entries()) {
        if (i) {
          const before = app.router.entries.length;
          await press(app.env, button(group(tree()), NAMES[i])); await settle(app);
          same([app.router.entries.length, app.router.here()], [before + 1, at(kind, graph)], `${kind}: one entry more, and its address`);
        }
        same(choices(tree()), NAMES.map((n, j) => [n, i === j]), `${kind}: the buttons`);
        const g = group(tree());
        const title = all(top(tree()), (n) => n.type === 'h2')[0];
        same([flat(title), g.props['aria-labelledby'] === title.props.id, has(g, 'explorer-several')], [WORDS.X172[2], true, true], `${kind}: the group's name and shape`);
        assert(rising(order(tree(), [title, g, canvas(tree())])), `${kind}: title, choice, picture`);
        same(all(main(tree()), (n) => n.type === 'h2' && flat(n) === WORDS.X172[2]).length, 1, `${kind}: the title stands once`);
        same(all(main(tree()), (n) => n.type === 'a' && NAMES.includes(flat(n))).length, 0, `${kind}: no link of the old choice`);
        const line = { supersets: graph ? '' : WORDS.X185, headers: WORDS.X249, graphical: '' }[kind];
        same(flat(top(tree())), [WORDS.X172[2], line, ...NAMES].filter(Boolean).join(''), `${kind}: the picture's line`);
      }
      const before = app.router.entries.length;
      await press(app.env, button(group(tree()), NAMES[2])); await settle(app);
      same(app.router.entries.length, before, 'a press on the one that is pressed goes nowhere');
    });
  }
  // The row is the page's own: it is not drawn anew with the picture, so focus stays on the button.
  const src = read('ui/src/pages/explorer/PicturePage.jsx');
  same((src.match(/<PageColumns\b/g) || []).length, 1, 'one frame for the three pictures');
  assert(!/<PictureTop[^>]*key=/.test(src), 'the row has no key');
});

const ZOOM = WORDS.X180;
function underneath(tree, kind) {
  const m = main(tree);
  const types = kind === 'graphical' ? null : all(m, (n) => n.type === 'h3' && flat(n) === WORDS.L9)[0];
  const legend = kind === 'graphical' ? byClass(m, 'explorer-whole-kinds')[0] : byClass(m, 'explorer-picture-legend')[0];
  return [
    ['the picture', canvas(m)],
    ['its legend', legend],
    ...ZOOM.map((w) => [w, button(m, w)]),
    ...(kind === 'graphical' ? [['Put back', button(m, GRAPHICAL_WORDS.putBack)]] : [['the types', types]]),
    ...(kind === 'supersets' ? [['the trust controls', byClass(m, 'explorer-trust-lens')[0]]] : []),
    ['how to use it', says(m, kind === 'graphical' ? INTEGRATION_WORDS.help : WORDS.X181)],
    ['the table', byClass(m, 'explorer-picture-table-link')[0]],
  ];
}

test('PG2 [AC2, AC3]: under each picture stand its legend, the zoom, the types, the trust controls, how to use it and the link to the table, in this order', async () => {
  for (const graph of [null, keys.physics]) {
    for (const kind of KINDS) {
      await on(at(kind, graph), {}, (app, tree) => {
        const list = underneath(tree(), kind);
        same(list.filter(([, n]) => !n).map(([name]) => name), [], `${kind} ${graph ? 'of a tapestry' : 'of the whole graph'}: all there`);
        const places = order(tree(), list.map(([, n]) => n));
        assert(rising(places), `${kind} ${graph ? 'of a tapestry' : 'of the whole graph'}: in order, got ${show(list.map(([n], i) => [n, places[i]]))}`);
      });
    }
  }
  await on(at('supersets'), {}, (app, tree) => assert(button(byClass(tree(), 'explorer-trust-lens')[0], TRUST_WORDS.toggle), 'the trust control'));
});

test('PG3 [AC2, AC3]: the four buttons of the zoom are always there, the view in effect is marked, and pressing it sets that view afresh', async () => {
  const host = (tree) => all(tree, (n) => n.props && n.props['data-zoom'] !== undefined)[0];
  for (const kind of ['supersets', 'headers']) {
    await on(at(kind), {}, async (app, tree) => {
      const state = () => ZOOM.map((w) => { const b = button(main(tree()), w); return b && [b.props.variant, b.props['aria-current'] || null]; });
      const four = (a, b) => [['secondary', null], ['secondary', null], ['secondary', a], ['secondary', b]];
      same(state(), four(null, 'true'), `${kind}: at reading size`);
      const start = host(tree()).props['data-zoom'];
      await press(app.env, button(main(tree()), ZOOM[0])); await settle(app);
      assert(host(tree()).props['data-zoom'] > start, `${kind}: "${ZOOM[0]}"`);
      await press(app.env, button(main(tree()), ZOOM[3])); await settle(app);
      same(host(tree()).props['data-zoom'], start, `${kind}: "${ZOOM[3]}" while it is in effect`);
      await press(app.env, button(main(tree()), ZOOM[2])); await settle(app);
      same(state(), four('true', null), `${kind}: all of it`);
      await press(app.env, button(main(tree()), ZOOM[3])); await settle(app);
      same(state(), four(null, 'true'), `${kind}: back at reading size`);
    });
  }
  await on(at('graphical'), {}, async (app, tree) => {
    const zoom = () => host(tree()).props['data-zoom'];
    same(ZOOM.map((w) => button(main(tree()), w).props.variant), ['secondary', 'secondary', 'secondary', 'secondary'], 'graphical: the four');
    assert(has(button(main(tree()), GRAPHICAL_WORDS.putBack), 'explorer-text-control'), '"Put back" keeps its look');
    await press(app.env, button(main(tree()), ZOOM[2])); await settle(app);
    assert(zoom() !== 1, 'graphical: all of it is not full size');
    await press(app.env, button(main(tree()), ZOOM[3])); await settle(app);
    same(zoom(), 1, 'graphical: reading size is full size');
  });
});

test('PG4 [AC4]: the filter stands in the left column under the words while a picture that takes one is drawn, and is empty when another opens', async () => {
  for (const graph of [null, keys.physics]) {
    await on(at('supersets', graph), {}, async (app, tree) => {
      const box = () => all(tree(), (n) => n.type === 'input' && n.props.id === filter(tree()).props.htmlFor)[0];
      for (const kind of ['supersets', 'headers']) {
        if (kind === 'headers') { await press(app.env, button(group(tree()), NAMES[1])); await settle(app); }
        assert(filter(side(tree())), `${kind}: in the left column`);
        same(box().props.value, '', `${kind}: empty`);
        box().props.onChange({ target: { value: 'manuscript' } }); await settle(app);
        same(box().props.value, 'manuscript', `${kind}: what was typed`);
        const muted = all(tree(), (n) => has(n, 'explorer-picture-node-muted') || has(n, 'is-muted'));
        assert(muted.length > 0 && muted.every((n) => !/manuscript/.test(flat(n).toLowerCase())), `${kind}: the others are muted, ${muted.length}`);
      }
      await press(app.env, button(group(tree()), NAMES[2])); await settle(app);
      same(filter(tree()), undefined, 'none for "Graphical View"');
    });
  }
  for (const state of ['held', 'failed']) {
    await on(at('headers'), { answer: server((s) => (isRead(s) ? (state === 'held' ? new Promise(() => {}) : jsonResp(500, { success: false })) : null)) }, (app, tree) => same(filter(tree()), undefined, `none while ${state}`));
  }
});

test('PG5 [AC5]: a picture that is read, could not be read or is empty keeps the title, the choice and its words, and a tapestry that is not found has its own', async () => {
  const held = server((s) => (isRead(s) || s.includes('describe-tapestry') ? new Promise(() => {}) : null));
  const failed = server((s) => (isRead(s) ? jsonResp(500, { success: false }) : null));
  const empty = server((s) => (s.includes('/graph/concept-integration') ? ok({ pov: FX.POV, kept: 0, leftOut: 0, concepts: [], lines: [] }) : s.includes('/graph/picture') ? ok({ pairs: [], relationships: [], joins: [] }) : null));
  for (const [i, kind] of KINDS.entries()) {
    const kept = (tree, what) => {
      same(choices(tree).map(([, p]) => p), KINDS.map((k) => k === kind), `${kind}, ${what}: the choice`);
      same(canvas(tree), undefined, `${kind}, ${what}: no picture`);
      same(ZOOM.filter((w) => button(tree, w)), [], `${kind}, ${what}: no zoom`);
    };
    for (const graph of [null, keys.physics]) {
      await on(at(kind, graph), { answer: held }, (app, tree) => {
        kept(tree(), 'being read');
        same(byClass(tree(), 'explorer-picture-skeleton').length, 1, `${kind}: the waiting form`);
      });
    }
    await on(at(kind), { answer: failed }, (app, tree) => {
      kept(tree(), 'not read');
      const alert = all(main(tree()), (n) => n.props && n.props.role === 'alert')[0];
      const words = i ? WORDS.X262 : WORDS.X45[0].replace('{table}', WORDS.X172[0]);
      assert(alert && flat(alert).startsWith(words) && button(alert, WORDS.X33), `${kind}: the failure's words and "Try again", ${alert && flat(alert)}`);
    });
    await on(at(kind), { answer: empty }, (app, tree) => {
      kept(tree(), 'empty');
      assert(flat(main(tree())).includes(WORDS.L16.title), `${kind}: the empty words`);
    });
    await on(at(kind, keys.missing), {}, (app, tree) => assert(!main(tree()) && flat(tree()).includes('No node in this graph has this tapestryKey.'), `${kind}: not found`));
  }
});

const marks = (tree) => all(tree, (n) => n.props && n.props['data-explorer-phone'] !== undefined).length;
test('PG6 [AC6]: every state of the page has the mark once, and in one column the filter stands between the choice and the picture', async () => {
  const held = server((s) => (isRead(s) || s.includes('describe-tapestry') ? new Promise(() => {}) : null));
  const not = (status) => server((s) => (isRead(s) ? jsonResp(status, { success: false, error: 'no', code: status === 503 ? 'service-unavailable' : 'failed' }) : null));
  const states = {
    'not found': [keys.missing, server()], 'a tapestry not read': [keys.error, server()], 'a tapestry whose graph is not reached': [keys.down, server()],
    'a tapestry being read': [keys.physics, held], 'an empty tapestry': [keys.empty, server((s) => (isRead(s) ? ok({ concepts: [], lines: [] }) : null))],
    'being read': [null, held], 'not read': [null, not(500)], 'graph not reached': [null, not(503)],
  };
  for (const kind of KINDS) {
    for (const [name, [graph, answer]] of Object.entries(states)) await on(at(kind, graph), { width: 390, answer }, (app, tree) => same(marks(tree()), 1, `${kind}, ${name}`));
    for (const graph of [null, keys.physics]) {
      for (const width of [390, 861, 1440]) {
        await on(at(kind, graph), { width }, (app, tree) => {
          same(marks(tree()), 1, `${kind} at ${width}`);
          if (kind === 'graphical') return;
          const inside = Boolean(filter(main(tree())));
          same([inside, Boolean(filter(side(tree())))], width === 390 ? [true, false] : [false, true], `${kind} at ${width}: where the filter is`);
          if (inside) assert(rising(order(tree(), [group(tree()), filter(tree()), canvas(tree())])), `${kind}: choice, filter, picture`);
        });
      }
    }
  }
  const F = '.explorer .explorer-graph-picture-filter .explorer-filter';
  same([decl(EX, F, 'display'), decl(EX, `${F} input`, 'width'), decl(EX, '.explorer .explorer-graph-picture-top', 'align-items', '@media (max-width: 860px)')], ['grid', '100%', 'start'], 'the label over a box as wide as the column, and the choice under the title');
});

test('PG7 [AC7]: in one column a press opens the preview as a sheet, which takes focus and gives it back; in a wider window it is not a sheet', async () => {
  const pressed = (app) => {
    const box = { getBoundingClientRect: () => ({ top: 200, bottom: 500 }) };
    const dom = { isConnected: true, focus() { app.doc.activeElement = dom; }, getBoundingClientRect: () => ({ top: 700, bottom: 760 }) };
    dom.closest = (s) => (/scroll|whole-box/.test(s) ? box : /button/.test(s) ? dom : null);
    return dom;
  };
  const node = (tree) => all(main(tree), (n) => n.type === 'button' && (has(n, 'explorer-picture-node-btn') || has(n, 'explorer-whole-node')))[0];
  const panel = (tree) => byClass(tree, 'explorer-preview-panel')[0];
  for (const kind of KINDS) {
    for (const width of [390, 1440]) {
      await on(at(kind), { width }, async (app, tree) => {
        const dom = pressed(app);
        app.win.dispatch('click', { target: dom });
        await press(app.env, node(tree())); await settle(app);
        same([Boolean(panel(tree())), has(panel(tree()), 'explorer-preview-sheet')], [true, width === 390], `${kind} at ${width}: a sheet or not`);
        if (width !== 390) return;
        const { endOf } = app.env.load(path.join(ROOT, 'ui/src/pages/explorer/useSheet.js'));
        same([endOf(dom), endOf({ ...dom, getBoundingClientRect: () => ({ bottom: 400 }) }), endOf({ ...dom, getBoundingClientRect: () => ({ bottom: 90 }) })], [500, 400, 200], `${kind}: it stands under what was pressed, and never outside the picture's box`);
        assert(app.doc.activeElement !== dom, `${kind}: focus went to the sheet`);
        app.win.dispatch('keydown', { key: 'Escape' }); await settle(app);
        same([panel(tree()), app.doc.activeElement === dom], [undefined, true], `${kind}: Escape closes it and gives focus back`);
      });
    }
  }
});

/** `node` of the rendered tree as an element that knows what it is in: closest() walks up the tree for tags and classes. */
function inPage(tree, node) {
  const chain = (n) => { if (n === node) return [n]; for (const c of [].concat((n && n.children) || [])) { const found = c && typeof c === 'object' && chain(c); if (found) return [...found, n]; } return null; };
  const els = chain(tree).map((n) => ({ node: n }));
  els.forEach((el, i) => { el.closest = (list) => els.slice(i).find(({ node: n }) => list.split(',').map((s) => s.trim()).some((s) => (s[0] === '.' ? has(n, s.slice(1)) : n.type === s))) || null; });
  return els[0];
}

test('PG11 [AC7]: a sheet stands under the whole card of the node that was pressed, and under a line, a count, a row or the line of the trail as before', async () => {
  const find = (tree, c) => all(main(tree), (n) => n.type === 'button' && has(n, c))[0];
  const under = (app, button) => app.env.load(path.join(ROOT, 'ui/src/pages/explorer/useSheet.js')).anchorOf(inPage(app.env.tree, button)).node;
  for (const graph of [null, keys.physics]) {
    for (const [kind, button, card] of [['supersets', 'explorer-picture-node-btn', 'explorer-picture-node'], ['headers', 'explorer-picture-node-btn', 'explorer-headers-card'], ['graphical', 'explorer-whole-node', 'explorer-whole-node']]) {
      await on(at(kind, graph), { width: 390 }, (app, tree) => {
        const got = under(app, find(tree(), button));
        assert(has(got, card), `${kind}: under the card, got ${got.type}.${got.props.className}`);
        if (kind !== 'graphical') assert(byClass(got, 'explorer-picture-node-role').length === 1, `${kind}: the card's second line is over the sheet`);
      });
    }
  }
  for (const [kind, button, graph] of [['supersets', 'explorer-picture-line-target', keys.physics], ['headers', 'explorer-headers-target'], ['headers', 'explorer-headers-count']]) {
    await on(at(kind, graph), { width: 390 }, (app, tree) => { const b = find(tree(), button); assert(b, `${kind}: no ${button}`); assert(under(app, b) === b, `${kind}: under ${button} itself`); });
  }
  await on(at('supersets'), { width: 390 }, (app) => {
    const { anchorOf } = app.env.load(path.join(ROOT, 'ui/src/pages/explorer/useSheet.js'));
    const b = { type: 'button', props: {}, children: [] };
    for (const [type, className] of [['tr', ''], ['p', 'explorer-page-line']]) {
      const holder = { type, props: { className }, children: [{ type: 'td', props: {}, children: [b] }] };
      assert(anchorOf(inPage(holder, b)).node === holder, `a control of a page that is no picture: under its ${className || 'row'}`);
    }
  });
});

test('PG8 [AC8]: the pictures of one concept and of one word have the legend and then the zoom under the picture, and the zoom keeps its look there', () => {
  const src = (f) => read(`ui/src/pages/explorer/${f}.jsx`);
  const inOrder = (s, list, what) => assert(rising(list.map((x) => s.indexOf(x))), `${what}: ${show(list.map((x) => s.indexOf(x)))}`);
  inOrder(src('PictureFoot'), ['className="explorer-picture-legend"', '<PictureZoom', 'explorer-picture-types"', '{children}', '{WORDS.X181}', 'explorer-picture-table-link'], 'the foot of "Pictures"');
  const whole = src('WholePicture');
  inOrder(whole.slice(whole.indexOf('export default')), ['{note}', '<ConceptGraphCanvas', '{legend}', '<PictureZoom', '{status}', '{children}'], 'a whole picture');
  for (const f of ['ConceptGraphical', 'WordGraphical']) {
    const s = src(f);
    assert(/legend=\{<WholeKey\b/.test(s), `${f}: the key is its legend`);
    assert(!/\boutlined\b/.test(s) && !/explorer-graph-picture/.test(s), `${f}: no look of the Picture tab`);
  }
  assert(!/\boutlined\b/.test(src('ConceptPictures')), '"Pictures": no look of the Picture tab');
});

const EX = parseCss(read('ui/src/pages/explorer/explorer.css'));
const SKINS = { 1: parseCss(read('ui/src/skins/kilim.css')), 2: parseCss(read('ui/src/skins/linen.css')) };
const decl = (rules, selector, prop, context = '') => {
  let out;
  for (const r of rules) if (r.selector === selector && String(r.context || '') === context) for (const [p, v] of r.decls) if (p === prop) out = v;
  return out;
};

test('PG9 [AC9]: the card and the head that the Health Audit shares have the rules they had, and a rule of the Picture tab names its own class', () => {
  const health = read('ui/src/pages/explorer/HealthAuditPage.jsx');
  assert(/explorer-picture-card/.test(health) && !/explorer-graph-picture/.test(health), 'the Health Audit has the shared class and not the tab\'s');
  same(EX.filter((r) => /explorer-picture-card$/.test(r.selector)).map((r) => r.decls), [[['overflow', 'hidden']]], 'the card');
  same(EX.filter((r) => /explorer-picture-head( h2| p)?$/.test(r.selector)).map((r) => r.decls), [[['display', 'flex'], ['flex-direction', 'column'], ['gap', 'var(--space-1)'], ['padding', 'var(--space-4)']], [['margin', '0']], [['margin', '0']]], 'its head');
  for (const [n, rules] of Object.entries(SKINS)) {
    same(rules.filter((r) => /explorer-picture-card/.test(r.selector)).map((r) => r.selector), [`[data-skin="${n}"] .explorer .explorer-columns-main > :is(.explorer-table-card, .explorer-picture-card, .explorer-search-card, .explorer-mounted-card)`], `look ${n}: one shared rule of the card`);
  }
});

test('PG10 [AC1, AC2, AC6]: the row of the title, the frame round the picture, and what stands under it', () => {
  const P = '.explorer .explorer-graph-picture';
  same([decl(EX, `${P}-top`, 'display'), decl(EX, `${P}-top`, 'justify-content'), decl(EX, `${P}-top`, 'flex-wrap')], ['flex', 'space-between', 'wrap'], 'the title at the left and the choice at the right');
  same([decl(EX, `${P} .explorer-picture-foot`, 'padding-inline'), decl(EX, `${P} .explorer-picture-legend`, 'flex-flow')], ['0', 'row wrap'], 'the legend in one line, where the picture starts');
  for (const [what, sel, prop, want] of [
    ['a long title or choice wraps in the row', `${P}-top > *`, 'min-width', '0'],
    ['the row sets the space round the title', `${P}-top h2`, 'margin', '0'],
    ['the line stands off the title', `${P}-top p`, 'margin', '6px 0 0'],
    ['a focus ring at the edge is whole', P, 'overflow', 'visible'],
    ...['.explorer-picture-reading', '.explorer-picture-state', '.explorer-picture-empty-link', '.explorer-trust-lens'].map((c) => [`${c} starts where the picture starts`, `${P} ${c}`, 'padding-inline', '0']),
    ['the trust buttons have the whole line', `${P} .explorer-trust-lens`, 'align-self', 'stretch'],
    ['the samples stand off their words', `${P} .explorer-picture-legend-item`, 'gap', '10px'],
    ['the zoom buttons stand apart', `${P} .explorer-picture-controls`, 'gap', 'var(--space-2) 26px'],
  ]) same(decl(EX, sel, prop), want, what);
  same(decl(parseCss(read('ui/src/pages/explorer/explorer-graphical.css')), '.explorer .explorer-whole-bar', 'align-self'), 'stretch', 'the zoom buttons of a whole picture have the whole line');
  same([1, 2].map((n) => decl(SKINS[n], `[data-skin="${n}"] ${P} .explorer-picture-legend-item`, 'font-size')), ['15px', '13.5px'], 'the legend in each look');
  const frame = (n) => decl(SKINS[n], `[data-skin="${n}"] ${P} :is(.explorer-picture-scroll, .explorer-whole-box)`, 'border');
  same([frame(1), frame(2)], ['3px solid var(--tp-text)', '1px solid var(--tp-line)'], 'the frame in each look');
  assert(!SKINS[1].some((r) => /explorer-whole-kinds\.explorer-several/.test(r.selector) && r.decls.some(([, v]) => v === 'var(--tp-wash)')), 'on the ground the kinds of line need no ground of their own');
});

async function run() {
  console.log('\ntapestry-explorer-finish #27: the Picture page');
  let pass = 0;
  let fail = 0;
  const failures = [];
  for (const { name, fn } of tests) {
    try { await fn(); console.log(`  PASS  ${name}`); pass += 1; } catch (e) { console.log(`  FAIL  ${name}\n        ${e.message}`); failures.push({ name, message: e.message }); fail += 1; }
  }
  console.log(`\ntapestry-explorer-picture-page: ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
