'use strict';
/**
 * Stack-free tests for /explorer/health-audit frame: HealthAuditPage.jsx.
 *
 * Story: engineering-team/stories/tapestry-explorer-finish/24-tests-for-explorer-pages.md
 * Plan:  engineering-team/stories/tapestry-explorer-finish/24-tests-for-explorer-pages.test-plan.md
 *
 * Queries by role, accessible name, heading, link href, and words from src/lib/explorerWords.js.
 */

const { all, text, press } = require('./helpers/jsxRender');
const { mountExplorer, physicsPayload, jsonResp, keys } = require('./tapestry-explorer-tapestry.test.js').helpers;
const { HEALTH_AUDIT_PARTS, healthAuditPath } = require('../src/lib/explorerAddress.js');
const { WORDS, fill } = require('../src/lib/explorerWords.js');

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const show = (v) => JSON.stringify(v);
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const same = (got, want, what) => assert(show(got) === show(want), `${what}: want ${show(want)}, got ${show(got)}`);
const flat = (n) => text(n).replace(/\s+/g, ' ').trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const settle = async (app) => { await sleep(10); await app.env.settle(); };

const LONG_NAME = 'h'.repeat(120);
const NAV_LABEL = fill(WORDS.L4, { name: WORDS.X172[3] });
const headings = (tree, tag) => all(tree, (n) => n.type === tag);
const navOf = (tree) => all(tree, (n) => n.type === 'nav' && n.props && n.props['aria-label'] === NAV_LABEL);
const buttonsNamed = (tree, label) => all(tree, (n) => n.type === 'button' && flat(n) === label);

function subTabAnswer(s) {
  if (s.includes('/graph/check-json-schemas')) return jsonResp(200, { success: true, data: { pov: { name: 'everyone' }, total: 0, concepts: [], cursor: null } });
  if (s.includes('/graph/list-node-status')) {
    return jsonResp(200, {
      success: true,
      data: {
        pov: { name: 'everyone' }, total: 0, words: 0, reduced: 0,
        orphans: { total: 0, tags: 0, changes: 0, people: 0, cards: 0, others: 0 },
        keys: { outcome: 'passes', missing: 0, shared: 0, sharers: 0 },
        listed: true, concepts: [], rows: [],
      },
    });
  }
  return null;
}

async function onAudit(start, opts, fn) {
  const app = await mountExplorer({ start, answer: opts.answer || subTabAnswer, physics: opts.physics || physicsPayload() });
  try {
    await settle(app);
    return await fn(app, () => app.env.tree);
  } finally {
    app.cleanup();
  }
}

test('HAP1: all four whole-graph sub-tab routes render one h1, a named nav with four links, mark only the active link current, and switch on click', async () => {
  for (let i = 0; i < HEALTH_AUDIT_PARTS.length; i += 1) {
    const part = HEALTH_AUDIT_PARTS[i];
    await onAudit(healthAuditPath(null, part), {}, (app, tree) => {
      const t = tree();
      same(headings(t, 'h1').map(flat), [WORDS.X172[3]], `${part}: single h1`);
      const navs = navOf(t);
      same(navs.length, 1, `${part}: one named nav`);
      const links = all(navs[0], (n) => n.type === 'a');
      same(links.map(flat), WORDS.HA2, `${part}: four link labels`);
      same(links.map((a) => a.props.href), HEALTH_AUDIT_PARTS.map((p) => healthAuditPath(null, p)), `${part}: four hrefs`);
      same(links.filter((a) => a.props['aria-current'] === 'page').map(flat), [WORDS.HA2[i]], `${part}: active link`);
      assert(headings(t, 'h2').map(flat).includes(WORDS.HA2[i]), `${part}: sub-tab h2`);
    });
  }

  await onAudit(healthAuditPath(null, 'overview'), {}, async (app, tree) => {
    const nodeStatusLink = all(navOf(tree())[0], (n) => n.type === 'a')[1];
    await press(app.env, nodeStatusLink);
    await settle(app);
    same(app.router.here(), healthAuditPath(null, 'node-status'), 'click switches route');
    same(all(navOf(tree())[0], (n) => n.type === 'a' && n.props['aria-current'] === 'page').map(flat), [WORDS.HA2[1]], 'aria-current moves');
  });
});

test('HAP2: an unknown path under /explorer/health-audit redirects to Overview keeping its query', async () => {
  await onAudit(`/explorer/health-audit/unknown-sub?graph=${keys.physics}&foo=1`, {}, (app) => {
    same(app.router.here(), `${healthAuditPath(null, 'overview')}?graph=${keys.physics}&foo=1`, 'query kept on redirect');
    same(app.router.entries.length, 1, 'redirect uses replace');
  });
});

test('HAP3: tapestry placeholders preserve ?graph= in all four nav links, show nested Overview lists and single-line sub-tab plans, and handle a 120-character name', async () => {
  const longPhysics = physicsPayload();
  longPhysics.tapestry.name = LONG_NAME;
  const lines = { 'node-status': WORDS.HA8, 'json-schemas': WORDS.HA10, 'node-reduction': WORDS.HA9 };
  for (let i = 0; i < HEALTH_AUDIT_PARTS.length; i += 1) {
    const part = HEALTH_AUDIT_PARTS[i];
    await onAudit(healthAuditPath(keys.physics, part), { physics: longPhysics }, (app, tree) => {
      const t = tree();
      const links = all(navOf(t)[0], (n) => n.type === 'a');
      same(links.map((a) => a.props.href), HEALTH_AUDIT_PARTS.map((p) => healthAuditPath(keys.physics, p)), `${part}: ?graph= kept`);
      assert(headings(t, 'h2').map(flat).includes(WORDS.HA2[i]), `${part}: placeholder h2`);
      const body = flat(t);
      assert(body.includes(WORDS.HA1), `${part}: HA1 shown`);
      if (part === 'overview') {
        assert(body.includes(WORDS.HA3) && body.includes(WORDS.HA5) && body.includes(WORDS.HA6), 'overview plan text');
        for (const item of [...WORDS.HA4, ...WORDS.HA7]) assert(body.includes(item), `overview lists ${item}`);
        const nested = all(t, (n) => n.type === 'ul' && all(n, (c) => c !== n && c.type === 'ul').length > 0);
        assert(nested.length >= 1, 'overview has nested check list');
      } else {
        assert(body.includes(lines[part]), `${part}: single-line plan`);
      }
      assert(body.includes(LONG_NAME), `${part}: 120-char tapestry name shown`);
    });
  }
});

test('HAP4: tapestry not-found shows NoNode with no nav; graph failure shows GraphFailurePanel whose Try again retries describe-tapestry', async () => {
  await onAudit(healthAuditPath(keys.missing, 'overview'), {}, (app, tree) => {
    const t = tree();
    same(navOf(t).length, 0, 'no nav when tapestry not found');
    assert(flat(t).includes(keys.missing), 'missing key shown');
  });

  let attempts = 0;
  await onAudit(healthAuditPath(keys.down, 'overview'), {
    answer: (s) => {
      if (s.includes('/graph/describe-tapestry')) {
        attempts += 1;
        if (attempts === 1) return jsonResp(503, { success: false, error: 'neo4j unavailable', code: 'service-unavailable' });
        return jsonResp(200, { success: true, data: physicsPayload() });
      }
      return subTabAnswer(s);
    },
  }, async (app, tree) => {
    same(navOf(tree()).length, 0, 'no nav while graph unreachable');
    const retry = buttonsNamed(tree(), WORDS.X33);
    same(retry.length, 1, 'Try again button shown');
    await press(app.env, retry[0]);
    await settle(app);
    assert(attempts >= 2, 'Try again retries describe-tapestry');
    same(navOf(tree()).length, 1, 'nav renders after recovery');
  });
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  for (const t of tests) {
    try {
      await t.fn();
      pass += 1;
    } catch (err) {
      fail += 1;
      failures.push({ test: t.name, message: err.message || String(err) });
      console.error(`  FAIL: ${t.name}\n    ${err.message}`);
    }
  }
  console.log(`tapestry-explorer-health-audit-page: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures, skipped: 0 };
}

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}
module.exports = { run };
