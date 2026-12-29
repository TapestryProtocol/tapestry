'use strict';
/**
 * An answer that never came (J2):
 *   a. answerOf: no status with network error; 408; 500 with JSON code other than outcome-unknown; 502, 503, 504 with
 *      HTML body (null); and 200 with a body that is not an object -> { kind: 'unreached' }.
 *   b. answerOf: 200 { success: true } -> done; outcome-unknown -> unknown with server sentence; 409 refusal -> refused.
 *   c. Every surface drawing a failure of kind unreached (ChangeFailure, SetsList, PlaceAddCard, WordConcepts take-out
 *      and move, ConfirmDelete, RestoreCard, FirmwareSafetyGroup) shows the new title and sentence, none of "Nothing
 *      changed", "Not saved", "is not deleted", "did not change", no "Try again", and a "Reload" button that calls the
 *      reload function once and sends no request.
 *   d. The same surfaces with an answer of kind refused (and settings-unreadable for firmware safety): unchanged.
 *   e. "could not reach the graph" appears nowhere under src/lib or ui/src/pages/explorer.
 *   f. PLACE_WORDS copies in explorerChange.js equal WORDS, and explorerSetsWorkspace.js reads WORDS directly with no
 *      copied strings.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text, press } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const WORDS_JS = path.join(ROOT, 'src/lib/explorerWords.js');
const CHANGE_JS = path.join(ROOT, 'src/lib/explorerChange.js');
const SETS_JS = path.join(ROOT, 'src/lib/explorerSetsWorkspace.js');
const SAFETY_JS = path.join(ROOT, 'src/lib/explorerSafety.js');

const CHANGE_FAILURE = path.join(ROOT, 'ui/src/pages/explorer/ChangeFailure.jsx');
const CONFIRM_DELETE = path.join(ROOT, 'ui/src/pages/explorer/ConfirmDelete.jsx');
const RESTORE_FIRMWARE = path.join(ROOT, 'ui/src/pages/explorer/RestoreFirmware.jsx');
const PLACE_ADD_CARD = path.join(ROOT, 'ui/src/pages/explorer/PlaceAddCard.jsx');
const SETS_LIST = path.join(ROOT, 'ui/src/pages/explorer/SetsList.jsx');
const WORD_CONCEPTS = path.join(ROOT, 'ui/src/pages/explorer/WordConcepts.jsx');
const FIRMWARE_SAFETY_GROUP = path.join(ROOT, 'ui/src/pages/explorer/FirmwareSafetyGroup.jsx');

const WANT_TITLE = 'Not known if saved';
const WANT_SENTENCE = 'The Explorer got no clear answer, so this change may or may not be saved. Reload and look before you try again.';
const WANT_SAFETY_TITLE = 'Not known if firmware safety changed';
const WANT_SAFETY_SENTENCE = 'The Explorer got no clear answer, so firmware safety may or may not have changed. Reload to see.';
const FORBIDDEN = ['Nothing changed', 'Not saved', 'is not deleted', 'did not change'];

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (v) => JSON.stringify(v);
const flat = (s) => String(s || '').replace(/\s+/g, ' ').trim();

function fresh(p) {
  delete require.cache[require.resolve(p)];
  return require(p);
}

function buttonNamed(tree, label) {
  return all(tree, (n) => n.type === 'button' && (n.props['aria-label'] === label || flat(text(n)) === label))[0] || null;
}

function makeEnv(extraStubs = () => ({})) {
  return jsxEnv({
    stubs: (h) => ({
      'react-router-dom': {
        Link: ({ children, to, ...rest }) => h('a', { href: typeof to === 'string' ? to : '#', ...rest }, children),
        useLocation: () => ({ pathname: '/explorer/node/tk-rover', search: '' }),
      },
      'pages/explorer/ds/Button': {
        Button: ({ children, variant, size, ...rest }) => h('button', { type: rest.type || 'button', ...rest }, children),
      },
      'pages/explorer/ds/Card': {
        Card: ({ children, padding, ...rest }) => h('div', rest, children),
      },
      'pages/explorer/useTrail': {
        useTrailLinks: () => ({ link: (target) => ({ to: `/explorer/node/${target.node || target.concept || 'x'}` }) }),
      },
      'pages/explorer/readAll': {
        IN: 'in',
        FAILED: 'failed',
        READING: 'reading',
        useReadAll: () => ({ state: 'in', rows: [{ tapestryKey: 'tk-cat', name: 'cat', takes: true }], retry: () => {} }),
      },
      ...extraStubs(h),
    }),
  });
}

function checkUnreachedSurface(label, tree, { title = WANT_TITLE, sentence = WANT_SENTENCE } = {}) {
  const out = flat(text(tree));
  const wrong = [];
  if (!out.includes(title)) wrong.push(`missing title ${show(title)}`);
  if (!out.includes(sentence)) wrong.push(`missing sentence ${show(sentence)}`);
  for (const bad of FORBIDDEN) {
    if (out.includes(bad)) wrong.push(`must not hold ${show(bad)}`);
  }
  if (buttonNamed(tree, 'Try again')) wrong.push('must not show "Try again"');
  const reloadBtn = buttonNamed(tree, 'Reload');
  if (!reloadBtn) wrong.push('missing "Reload" button');
  if (wrong.length) throw new Error(`${label}: ${wrong.join('; ')}; got text ${show(out)}`);
  return reloadBtn;
}

function listFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full));
    else if (/\.(js|jsx|ts|tsx|mjs|cjs)$/.test(entry.name)) out.push(full);
  }
  return out;
}

test('J2-a: answerOf classifies network error, 408, 500 non-unknown, 502/503/504 HTML, and 200 non-object body as unreached', () => {
  const { answerOf } = fresh(CHANGE_JS);
  const cases = [
    ['network error, no status', 0, null, 'Failed to fetch'],
    ['408 timeout', 408, null, null],
    ['500 with JSON code failed', 500, { success: false, code: 'failed', error: 'boom' }, null],
    ['502 HTML (null body)', 502, null, null],
    ['503 HTML (null body)', 503, null, null],
    ['504 HTML (null body)', 504, null, null],
    ['200 null body', 200, null, null],
    ['200 string body', 200, '<html>ok</html>', null],
    ['200 array body', 200, [], null],
    ['200 number body', 200, 42, null],
  ];
  const wrong = [];
  for (const [what, status, body, err] of cases) {
    const got = answerOf(status, body, err);
    if (!got || got.kind !== 'unreached') wrong.push(`${what}: want unreached, got ${show(got)}`);
  }
  assert(wrong.length === 0, wrong.join('; '));
});

test('J2-b: answerOf keeps 200 success done, outcome-unknown unknown with server sentence, and 409 refused', () => {
  const { answerOf } = fresh(CHANGE_JS);
  const done = answerOf(200, { success: true, data: { x: 1 } }, null);
  assert(done && done.kind === 'done' && done.data && done.data.x === 1, `done: got ${show(done)}`);
  const unk = answerOf(500, { success: false, code: 'outcome-unknown', error: 'Check history.' }, null);
  assert(unk && unk.kind === 'unknown' && unk.code === 'outcome-unknown' && unk.message === 'Check history.', `unknown: got ${show(unk)}`);
  const ref = answerOf(409, { success: false, code: 'busy', error: 'Busy' }, null);
  assert(ref && ref.kind === 'refused' && ref.code === 'busy', `refused: got ${show(ref)}`);
});

test('J2-c: every failure surface on unreached shows new title and sentence, no forbidden words, Reload instead of Try again, and Reload sends zero requests', async () => {
  const prevFetch = global.fetch;
  const fetches = [];
  global.fetch = async (url, init) => {
    fetches.push({ url, method: (init && init.method) || 'GET' });
    return { status: 504, ok: false, json: async () => null };
  };
  try {
    // 1. ChangeFailure with a caller-passed custom title
    {
      let reloads = 0;
      let retries = 0;
      const env = makeEnv();
      const ChangeFailure = env.load(CHANGE_FAILURE).default;
      await env.mount(env.h(ChangeFailure, {
        answer: { kind: 'unreached' },
        title: 'Custom caller title',
        onTryAgain: () => { retries += 1; },
        onReload: () => { reloads += 1; },
      }));
      const btn = checkUnreachedSurface('ChangeFailure', env.tree);
      assert(!flat(text(env.tree)).includes('Custom caller title'), 'ChangeFailure must override caller title on unreached');
      await press(env, btn);
      assert(reloads === 1 && retries === 0 && fetches.length === 0, `ChangeFailure reload: reloads=${reloads} retries=${retries} fetches=${fetches.length}`);
    }

    // 2. SetsList (sets workspace) via refusalPanel for take-out, add, move
    {
      const { refusalPanel } = fresh(SETS_JS);
      for (const kind of ['take-out', 'add', 'move']) {
        const panel = refusalPanel(kind, { kind: 'unreached' }, { name: 'Rover', set: 'Puppies', conceptName: 'dog' });
        let reloads = 0;
        let retries = 0;
        const env = makeEnv();
        const SetsList = env.load(SETS_LIST).default;
        const el = { tapestryKey: 'tk-rover', name: 'Rover', sets: [{ tapestryKey: 'tk-puppies', name: 'Puppies' }] };
        await env.mount(env.h(SetsList, {
          selection: { kind: 'superset', keys: [] },
          names: ['Puppies'],
          conceptName: 'dog',
          conceptKey: 'tk-dog',
          elements: { state: 'in', rows: [el], retrying: false },
          tally: { total: () => 1, direct: () => 1, all: 1, none: 0, closureOf: () => new Set(['tk-puppies']), isNone: () => false },
          supersetKey: 'tk-sup',
          onSelectAlone: () => {},
          onToggleSet: () => {},
          onClear: () => {},
          link: (t) => ({ to: `/explorer/node/${t.node || 'x'}` }),
          narrow: false,
          openPreview: () => {},
          selectedPreviewKey: null,
          ctx: { role: 'owner', index: { superset: { tapestryKey: 'tk-sup' }, byKey: new Map(), kids: new Map(), others: new Map() } },
          change: {
            busy: false,
            change: null,
            panel: { ...panel, answer: { kind: 'unreached' }, element: el },
            panelTitleRef: { current: null },
            refFor: () => () => {},
            tryAgain: () => { retries += 1; },
            addTo: () => {},
            confirm: () => {},
            keep: () => {},
          },
          onReadStatus: () => {},
          onReload: () => { reloads += 1; },
        }));
        const btn = checkUnreachedSurface(`SetsList (${kind})`, env.tree);
        await press(env, btn);
        assert(reloads === 1 && retries === 0 && fetches.length === 0, `SetsList (${kind}) reload: reloads=${reloads} retries=${retries} fetches=${fetches.length}`);
      }
    }

    // 3. Place change: PlaceAddCard (addRefusal) + WordConcepts (takeOutRefusal) via ChangeFailure ways
    {
      const { addRefusal, takeOutRefusal } = fresh(CHANGE_JS);
      for (const [label, p] of [
        ['addRefusal', addRefusal({ kind: 'unreached' }, { name: 'Rover', concept: 'cat' })],
        ['takeOutRefusal', takeOutRefusal({ kind: 'unreached' }, { name: 'Rover', concept: 'dog' })],
      ]) {
        assert(p.title === WANT_TITLE, `${label}: want title ${show(WANT_TITLE)}, got ${show(p.title)}`);
        assert(p.sentence === WANT_SENTENCE, `${label}: want sentence ${show(WANT_SENTENCE)}, got ${show(p.sentence)}`);
        assert(Array.isArray(p.ways) && p.ways.length === 1 && p.ways[0].do === 'reload', `${label}: want ways [{ do: 'reload' }], got ${show(p.ways)}`);
      }
      // Mount PlaceAddCard and trigger submit returning unreached
      let reloads = 0;
      const env = makeEnv();
      const PlaceAddCard = env.load(PLACE_ADD_CARD).default;
      await env.mount(env.h(PlaceAddCard, {
        nodeKey: 'tk-rover',
        name: 'Rover',
        node: { own: true },
        lineKeys: ['tk-dog'],
        current: ['dog'],
        send: async () => ({ kind: 'unreached' }),
        sending: false,
        locked: false,
        onAdded: () => {},
        onUnknown: () => {},
        onCancel: () => {},
        onReadStatus: () => {},
        onReload: () => { reloads += 1; },
      }));
      const pickConcept = all(env.tree, (n) => n.type === 'button' && /Choose a concept/i.test(flat(text(n))))[0];
      if (pickConcept) {
        await press(env, pickConcept);
        const catBtn = all(env.tree, (n) => n.type === 'button' && flat(text(n)).includes('tk-cat'))[0];
        assert(catBtn, 'PlaceAddCard: expected cat option button');
        await press(env, catBtn);
      }
      const submitBtn = all(env.tree, (n) => n.type === 'button' && n.props.type === 'submit')[0];
      assert(submitBtn, 'PlaceAddCard: expected submit button');
      await press(env, submitBtn);
      const btn = checkUnreachedSurface('PlaceAddCard', env.tree);
      await press(env, btn);
      assert(reloads === 1 && fetches.length === 0, `PlaceAddCard reload: reloads=${reloads} fetches=${fetches.length}`);
    }

    // 3b. WordConcepts: take-out (remove-from-concept -> 504) and move (move-element -> 504)
    {
      const conceptsData = {
        takesMemberships: true,
        wordTypes: ['dog', 'cat'],
        concepts: [
          { tapestryKey: 'tk-dog', key: 'dog', name: 'dog', counts: true, sets: [{ tapestryKey: 'tk-dog-sup', name: 'superset for dogs' }] },
          { tapestryKey: 'tk-cat', key: 'cat', name: 'cat', counts: true, sets: [{ tapestryKey: 'tk-house', name: 'house cats' }] },
        ],
      };
      const movesData = {
        refused: null,
        concepts: [
          { concept: 'tk-cat', moves: [{ from: 'tk-house', refused: null, to: [{ tapestryKey: 'tk-barn', name: 'barn cats' }] }] },
        ],
      };
      const makeWordConceptsEnv = () => makeEnv(() => ({
        'pages/explorer/readAll': {
          IN: 'in',
          FAILED: 'failed',
          READING: 'reading',
          useReadOne: () => ({ state: 'in', value: conceptsData, refresh: () => {}, retry: () => {} }),
          readPageResult: async () => ({ data: movesData, refused: null }),
          readPage: async () => null,
        },
        'pages/explorer/ToastContext': {
          useToast: () => ({ show: () => {}, clear: () => {} }),
        },
      }));
      const flush = () => new Promise((r) => setTimeout(r, 0));

      // Take-out
      {
        const before = fetches.length;
        let reloads = 0;
        const env = makeWordConceptsEnv();
        const WordConcepts = env.load(WORD_CONCEPTS).default;
        await env.mount(env.h(WordConcepts, {
          nodeKey: 'tk-rover',
          name: 'Rover',
          order: conceptsData.concepts,
          role: 'owner',
          place: { as: 'element' },
          node: { own: true },
          placing: { refused: new Set(), refuse: () => {}, focus: { current: null } },
          onReadStatus: () => {},
          onReload: () => { reloads += 1; },
        }));
        await flush();
        const removeBtn = buttonNamed(env.tree, 'Remove Rover from cat');
        assert(removeBtn, 'WordConcepts take-out: expected "Remove Rover from cat" button');
        await press(env, removeBtn);
        await flush();
        const btn = checkUnreachedSurface('WordConcepts (take-out)', env.tree);
        const afterSend = fetches.length;
        assert(afterSend === before + 1, `WordConcepts take-out: expected 1 POST, got ${afterSend - before}`);
        await press(env, btn);
        assert(reloads === 1 && fetches.length === afterSend, `WordConcepts (take-out) reload: reloads=${reloads} extraFetches=${fetches.length - afterSend}`);
      }

      // Move
      {
        const before = fetches.length;
        let reloads = 0;
        const env = makeWordConceptsEnv();
        const WordConcepts = env.load(WORD_CONCEPTS).default;
        await env.mount(env.h(WordConcepts, {
          nodeKey: 'tk-rover',
          name: 'Rover',
          order: conceptsData.concepts,
          role: 'owner',
          place: { as: 'element' },
          node: { own: true },
          placing: { refused: new Set(), refuse: () => {}, focus: { current: null } },
          onReadStatus: () => {},
          onReload: () => { reloads += 1; },
        }));
        await flush();
        const moveOpen = buttonNamed(env.tree, 'Move Rover out of house cats to another set');
        assert(moveOpen, 'WordConcepts move: expected move opener button');
        await press(env, moveOpen);
        const pickDest = all(env.tree, (n) => n.type === 'button' && /Choose the set it moves to/i.test(flat(text(n))))[0];
        assert(pickDest, 'WordConcepts move: expected "Choose the set it moves to" button');
        await press(env, pickDest);
        const barnBtn = all(env.tree, (n) => n.type === 'button' && flat(text(n)).includes('tk-barn'))[0];
        assert(barnBtn, 'WordConcepts move: expected barn cats option button');
        await press(env, barnBtn);
        const submitMove = buttonNamed(env.tree, 'Move Rover to barn cats');
        assert(submitMove, 'WordConcepts move: expected "Move Rover to barn cats" button');
        await press(env, submitMove);
        await flush();
        const btn = checkUnreachedSurface('WordConcepts (move)', env.tree);
        const afterSend = fetches.length;
        assert(afterSend === before + 1, `WordConcepts move: expected 1 POST, got ${afterSend - before}`);
        await press(env, btn);
        assert(reloads === 1 && fetches.length === afterSend, `WordConcepts (move) reload: reloads=${reloads} extraFetches=${fetches.length - afterSend}`);
      }
      fetches.length = 0;
    }

    // 4. Delete: ConfirmDelete
    {
      let reloads = 0;
      let retries = 0;
      const env = makeEnv();
      const ConfirmDelete = env.load(CONFIRM_DELETE).default;
      await env.mount(env.h(ConfirmDelete, {
        name: 'Rover',
        phase: 'failed',
        outcome: { kind: 'unreached' },
        heldConcept: 'dog',
        titleRef: { current: null },
        placeRef: { current: null },
        onDelete: () => {},
        onKeep: () => {},
        onTryAgain: () => { retries += 1; },
        onReload: () => { reloads += 1; },
      }));
      const btn = checkUnreachedSurface('ConfirmDelete', env.tree);
      await press(env, btn);
      assert(reloads === 1 && retries === 0 && fetches.length === 0, `ConfirmDelete reload: reloads=${reloads} retries=${retries} fetches=${fetches.length}`);
    }

    // 5. Restore firmware: RestoreCard
    {
      let reloads = 0;
      let retries = 0;
      const env = makeEnv();
      const RestoreCard = env.load(RESTORE_FIRMWARE).default;
      await env.mount(env.h(RestoreCard, {
        name: 'Rover',
        card: { title: 'Restore', sentence: 'S', lines: [] },
        phase: 'failed',
        failure: { kind: 'unreached' },
        titleRef: { current: null },
        placeRef: { current: null },
        onRestore: () => {},
        onKeep: () => {},
        onTryAgain: () => { retries += 1; },
        onReload: () => { reloads += 1; },
      }));
      const btn = checkUnreachedSurface('RestoreCard', env.tree);
      await press(env, btn);
      assert(reloads === 1 && retries === 0 && fetches.length === 0, `RestoreCard reload: reloads=${reloads} retries=${retries} fetches=${fetches.length}`);
    }

    // 6. Firmware safety switch: explorerSafety + FirmwareSafetyGroup
    {
      const { changeDone } = fresh(SAFETY_JS);
      const start = { status: 'in', on: true, version: 1, change: { to: false, phase: 'sending' }, failure: null };
      const safetyCases = [
        ['network error', { status: 0, body: null, networkError: 'Offline' }],
        ['no status', { body: null, networkError: null }],
        ['408 timeout', { status: 408, body: null, networkError: null }],
        ['500 non-settings', { status: 500, body: { code: 'failed' }, networkError: null }],
        ['502 HTML', { status: 502, body: null, networkError: null }],
        ['503 HTML', { status: 503, body: null, networkError: null }],
        ['504 HTML', { status: 504, body: null, networkError: null }],
        ['200 unreadable', { status: 200, body: null, networkError: null }],
        ['200 non-object', { status: 200, body: 'ok', networkError: null }],
      ];
      for (const [what, ans] of safetyCases) {
        const next = changeDone(start, ans);
        assert(next.failure === 'unreached', `safety ${what}: want failure 'unreached', got ${show(next.failure)}`);
        let reloads = 0;
        let retries = 0;
        const env = makeEnv(() => ({
          'pages/explorer/FirmwareSafetyContext': {
            useFirmwareSafety: () => ({
              ...next,
              role: 'owner',
              ask: () => {},
              keep: () => {},
              confirm: () => {},
              tryAgain: () => { retries += 1; },
              openRequest: 0,
              focusHandled: { current: 0 },
            }),
          },
        }));
        const FirmwareSafetyGroup = env.load(FIRMWARE_SAFETY_GROUP).default;
        await env.mount(env.h(FirmwareSafetyGroup, { onReload: () => { reloads += 1; } }));
        const btn = checkUnreachedSurface(`FirmwareSafetyGroup (${what})`, env.tree, {
          title: WANT_SAFETY_TITLE,
          sentence: WANT_SAFETY_SENTENCE,
        });
        await press(env, btn);
        assert(reloads === 1 && retries === 0 && fetches.length === 0, `FirmwareSafetyGroup (${what}) reload: reloads=${reloads} retries=${retries} fetches=${fetches.length}`);
      }
    }
  } finally {
    global.fetch = prevFetch;
  }
});

test('J2-d: refused answers keep their caller title, CH54/CH328 refusal sentences, and existing controls', async () => {
  const { WORDS } = fresh(WORDS_JS);
  // ChangeFailure refused
  {
    const env = makeEnv();
    const ChangeFailure = env.load(CHANGE_FAILURE).default;
    await env.mount(env.h(ChangeFailure, { answer: { kind: 'refused', code: 'busy' }, title: 'Custom title' }));
    const out = flat(text(env.tree));
    assert(out.includes('Custom title'), `expected caller title kept on refused; got ${show(out)}`);
    assert(out.includes(WORDS.CH54), `expected CH54 on refused; got ${show(out)}`);
    assert(!buttonNamed(env.tree, 'Reload'), 'must not show Reload on refused');
  }
  // ConfirmDelete refused
  {
    const env = makeEnv();
    const ConfirmDelete = env.load(CONFIRM_DELETE).default;
    await env.mount(env.h(ConfirmDelete, {
      name: 'Rover',
      phase: 'failed',
      outcome: { kind: 'refused', code: 'busy' },
      heldConcept: 'dog',
      titleRef: { current: null },
      placeRef: { current: null },
      onDelete: () => {},
      onKeep: () => {},
      onTryAgain: () => {},
    }));
    const out = flat(text(env.tree));
    assert(out.includes('Rover is not deleted'), `expected CH50 title kept on refused delete; got ${show(out)}`);
    assert(out.includes(WORDS.CH54), `expected CH54 on refused delete; got ${show(out)}`);
  }
  // FirmwareSafetyGroup settings-unreadable and other
  {
    const { changeDone } = fresh(SAFETY_JS);
    const start = { status: 'in', on: true, version: 1, change: { to: false, phase: 'sending' }, failure: null };
    const settings = changeDone(start, { status: 500, body: { code: 'settings-unreadable' }, networkError: null });
    assert(settings.failure === 'settings', `want settings, got ${show(settings.failure)}`);
    const other = changeDone(start, { status: 400, body: { code: 'bad-request' }, networkError: null });
    assert(other.failure === 'other', `want other, got ${show(other.failure)}`);
    const env = makeEnv(() => ({
      'pages/explorer/FirmwareSafetyContext': {
        useFirmwareSafety: () => ({
          ...settings,
          role: 'owner',
          ask: () => {},
          keep: () => {},
          confirm: () => {},
          tryAgain: () => {},
          openRequest: 0,
          focusHandled: { current: 0 },
        }),
      },
    }));
    const FirmwareSafetyGroup = env.load(FIRMWARE_SAFETY_GROUP).default;
    await env.mount(env.h(FirmwareSafetyGroup, {}));
    const out = flat(text(env.tree));
    assert(out.includes(WORDS.CH328[0]), `expected CH328[0]; got ${show(out)}`);
    assert(out.includes(WORDS.CH328[2].replace('{state}', 'on')), `expected CH328[2]; got ${show(out)}`);
    assert(buttonNamed(env.tree, 'Try again'), 'expected Try again on settings-unreadable');
    assert(!buttonNamed(env.tree, 'Reload'), 'must not show Reload on settings-unreadable');
  }
});

test('J2-e: "could not reach the graph" appears nowhere in src/lib or ui/src/pages/explorer', () => {
  const hits = [];
  for (const dir of [path.join(ROOT, 'src/lib'), path.join(ROOT, 'ui/src/pages/explorer')]) {
    for (const file of listFiles(dir)) {
      const src = fs.readFileSync(file, 'utf8');
      if (/could not reach the graph/i.test(src)) hits.push(path.relative(ROOT, file));
    }
  }
  assert(hits.length === 0, `found "could not reach the graph" in: ${hits.join(', ')}`);
});

test('J2-f: PLACE_WORDS copies in explorerChange.js equal WORDS, and explorerSetsWorkspace.js reads WORDS directly', () => {
  const { WORDS } = fresh(WORDS_JS);
  const changeSrc = fs.readFileSync(CHANGE_JS, 'utf8');
  const m = changeSrc.match(/const PLACE_WORDS = \{([\s\S]*?)\n\};/);
  assert(m, 'could not locate PLACE_WORDS in explorerChange.js');
  // eslint-disable-next-line no-new-func
  const placeWords = new Function(`return ({${m[1]}});`)();
  assert(placeWords.CH43 === WORDS.CH43, `PLACE_WORDS.CH43 ${show(placeWords.CH43)} !== WORDS.CH43 ${show(WORDS.CH43)}`);
  assert(placeWords.CH52 === WORDS.CH52[0], `PLACE_WORDS.CH52 ${show(placeWords.CH52)} !== WORDS.CH52[0] ${show(WORDS.CH52[0])}`);
  assert(placeWords.CH54 === WORDS.CH54, `PLACE_WORDS.CH54 ${show(placeWords.CH54)} !== WORDS.CH54 ${show(WORDS.CH54)}`);
  assert(placeWords.CH506 === WORDS.CH506, `PLACE_WORDS.CH506 ${show(placeWords.CH506)} !== WORDS.CH506 ${show(WORDS.CH506)}`);

  const setsSrc = fs.readFileSync(SETS_JS, 'utf8');
  assert(/require\(['"]\.\/explorerWords['"]\)/.test(setsSrc), 'explorerSetsWorkspace.js must read WORDS from explorerWords.js');
  assert(!setsSrc.includes(WANT_TITLE), 'explorerSetsWorkspace.js must not copy CH506 literal');
  assert(!setsSrc.includes(WANT_SENTENCE), 'explorerSetsWorkspace.js must not copy CH52 literal');
  assert(!setsSrc.includes('The graph refused this change'), 'explorerSetsWorkspace.js must not copy CH54 literal');
});

async function run() {
  let pass = 0;
  let fail = 0;
  for (const { name, fn } of tests) {
    try {
      await fn();
      console.log(`  PASS ${name}`);
      pass += 1;
    } catch (err) {
      console.error(`  FAIL ${name}: ${err.message}`);
      fail += 1;
    }
  }
  console.log(`tapestry-explorer-unreached: ${pass} passed, ${fail} failed`);
  return { pass, fail, skipped: 0 };
}

if (require.main === module) {
  run().then((r) => process.exit(r.fail > 0 ? 1 : 0));
} else {
  module.exports = { run };
}
