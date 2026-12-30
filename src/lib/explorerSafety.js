/**
 * Firmware safety in the Explorer (story firmware-safety-switch #3; ADR firmware-safety-switch/0003 § 1 and Amendment
 * 1): the state the Explorer holds of the switch, how each answer of GET and PUT /api/firmware-safety moves it, what
 * the menu group draws from it, and the sentence and follow-up a firmware lock's refusal shows.
 *
 *   safetyStart()                         { status: 'reading', on: true, version: 0, change: null, failure: null }
 *   locked(state)                         true unless the switch was read off: while reading, and after a failed
 *                                         read, safety counts as on (AC-4)
 *   safetyRead(state, answer)             the GET's raw result, { status, body, networkError }: in with its `on`, or
 *                                         failed and on; version rises when locked changes; a gate answer changes
 *                                         nothing; `change` is never touched. A read that answers drops an unreached
 *                                         `failure`: the switch is known again
 *   gateStatus(answer)                    401 or 403 for a gate answer, which the provider hands to onReadStatus;
 *                                         else null
 *   changeAsked(state, to)                safety on, asked off: the confirm; safety off, asked on: sending at once
 *                                         (AC-3). Nothing unless the switch was read, no change is sending, and `to`
 *                                         differs from `on`. It clears `failure`
 *   changeKept(state)                     Esc, or "Keep safety on": the confirm closes
 *   changeSent(state)                     the confirm's change is sending
 *   changeDone(state, answer)             the PUT's raw result: a 200 with a boolean `on` takes it; a refusal leaves
 *                                         `on` as the graph holds it and `failure` says why: settings or other. With
 *                                         no readable answer `failure` is unreached and nobody knows the switch, so
 *                                         the state is a failed read's, on, until it is read (Amendment 3).
 *                                         A gate answer closes the change with no failure
 *   groupView(state, role, WORDS)         what the menu group draws, every word from WORDS
 *   LOCK_CODES                            the four codes of a firmware lock
 *   lockSentence(code, place, fills, WORDS)  a lock refusal's sentence, in explorerChange.fillRuns' runs; null for
 *                                         any other code
 *   lockFollow({ role, sentOff }, WORDS)  what follows a lock sentence: CH340 when the change was sent while the
 *                                         page read safety off, then CH330 as a control for the owner, or CH331 as
 *                                         text for an admin
 *
 * Every function gives a new state and never changes the one it was given. Pure CJS, zero requires, like the other
 * Explorer libraries. Imported by the browser through the `@tapestry/explorerSafety` alias in ui/vite.config.js.
 */

'use strict';

const LOCK_CODES = ['firmware-concept', 'firmware-membership', 'firmware-link', 'firmware-node'];

// CH328's {state}, as its "Fill slots" cell gives it: "on" · "off", as the graph holds it. Copied here as
// explorerChange's PLACE_WORDS copies its words: this module has no requires, and groupView takes WORDS alone.
const STATE_WORDS = { on: 'on', off: 'off' };

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function safetyStart() {
  return { status: 'reading', on: true, version: 0, change: null, failure: null };
}

function locked(state) {
  return !(isObject(state) && state.status === 'in' && state.on === false);
}

function gateStatus(answer) {
  const status = isObject(answer) ? answer.status : null;
  return status === 401 || status === 403 ? status : null;
}

/** The `on` of the route's own answer (ADR firmware-safety-switch/0002 § 1), or null for any other answer. */
function answeredOn(answer) {
  if (!isObject(answer) || answer.networkError || answer.status !== 200 || !isObject(answer.body)) return null;
  return typeof answer.body.on === 'boolean' ? answer.body.on : null;
}

/** `next`, its version one past `prev`'s when locked changed between them; pages follow a change of version. */
function versioned(prev, next) {
  return locked(prev) === locked(next) ? next : { ...next, version: prev.version + 1 };
}

function safetyRead(state, answer) {
  if (gateStatus(answer)) return state;
  const on = answeredOn(answer);
  return versioned(state, on === null ? { ...state, status: 'failed', on: true } : { ...state, status: 'in', on, failure: state.failure === 'unreached' ? null : state.failure });
}

function changeAsked(state, to) {
  if (!isObject(state) || state.status !== 'in' || typeof to !== 'boolean' || to === state.on) return state;
  if (isObject(state.change) && state.change.phase === 'sending') return state;
  return { ...state, change: { to, phase: to ? 'sending' : 'confirm' }, failure: null };
}

function changeKept(state) {
  if (!isObject(state.change) || state.change.phase !== 'confirm') return state;
  return { ...state, change: null };
}

function changeSent(state) {
  if (!isObject(state.change) || state.change.phase !== 'confirm') return state;
  return { ...state, change: { ...state.change, phase: 'sending' } };
}

/** Why a change was not made, as CH328's three sentences tell it. */
function failureOf(answer) {
  const a = isObject(answer) ? answer : {};
  if (a.status === 500 && isObject(a.body) && a.body.code === 'settings-unreadable') return 'settings';
  if (a.networkError || !a.status || a.status === 408 || a.status >= 500 || (a.status >= 200 && a.status <= 299) || !isObject(a.body)) return 'unreached';
  return 'other';
}

function changeDone(state, answer) {
  if (gateStatus(answer)) return { ...state, change: null, failure: null };
  const on = answeredOn(answer);
  if (on === null) {
    const failure = failureOf(answer);
    const closed = { ...state, change: null, failure };
    return failure === 'unreached' ? versioned(state, { ...closed, status: 'failed', on: true }) : closed;
  }
  return versioned(state, { ...state, status: 'in', on, change: null, failure: null });
}

const FAILURE_SENTENCE = { unreached: 1, settings: 2, other: 3 };

/**
 * What the menu group draws (ADR § 1; the plan's "Names this plan fixes"): its head, then the skeleton while reading,
 * CH329's panel after a failed read, or the switch with its line, CH322 for an admin, the confirm for the owner, and
 * CH328's panel when a change was not made. After a change with no readable answer the panel stands alone, since the
 * switch's state is not known until it is read. An admin's switch is disabled and opens no confirm.
 */
function groupView(state, role, WORDS) {
  const [head, onWord, offWord] = WORDS.CH320;
  const view = { head, body: 'switch', unread: null, switch: null, line: null, ownerOnly: null, confirm: null, failure: null };
  if (state.status === 'reading') return { ...view, body: 'reading' };
  if (state.failure === 'unreached') {
    return { ...view, body: 'unknown', failure: { title: WORDS.CH508, sentence: WORDS.CH328[FAILURE_SENTENCE.unreached], tryAgain: null, reload: WORDS.CH507 } };
  }
  if (state.status !== 'in') return { ...view, body: 'unread', unread: { title: WORDS.CH329[0], sentence: WORDS.CH329[1], tryAgain: WORDS.X33 } };
  const owner = role === 'owner';
  const change = owner && isObject(state.change) ? state.change : null;
  const sending = !!change && change.phase === 'sending';
  const on = state.on === true;
  view.switch = {
    name: head,
    checked: on,
    halves: [onWord, offWord],
    pressed: on ? onWord : offWord,
    disabled: !owner || sending,
    label: sending && change.to === true ? WORDS.CH327 : null,
  };
  view.line = on ? WORDS.CH321[0] : WORDS.CH321[1];
  if (!owner) view.ownerOnly = WORDS.CH322;
  if (change && change.to === false) {
    view.confirm = { title: WORDS.CH323, sentence: WORDS.CH324, confirm: sending ? WORDS.CH325[1] : WORDS.CH325[0], keep: WORDS.CH326, sending };
  }
  if (state.failure && FAILURE_SENTENCE[state.failure]) {
    const sentence = WORDS.CH328[FAILURE_SENTENCE[state.failure]].split('{state}').join(on ? STATE_WORDS.on : STATE_WORDS.off);
    view.failure = { title: WORDS.CH328[0], sentence, tryAgain: state.failure === 'settings' ? WORDS.X33 : null, reload: null };
  }
  return view;
}

/**
 * A template's runs, [{ text, bold, mono }], as explorerChange.fillRuns gives them with no mono slot: **bold** and
 * `code` marks read first, then each {slot} filled. Copied here since this module has no requires;
 * test/tapestry-explorer-firmware-safety-lib.test.js FL11 holds the two to the same runs.
 */
function runs(template, values) {
  const out = [];
  const push = (text, bold, mono) => {
    if (text === '') return;
    const last = out[out.length - 1];
    if (last && last.bold === bold && last.mono === mono) last.text += text;
    else out.push({ text, bold, mono });
  };
  String(template).split('**').forEach((boldPart, bi) => {
    boldPart.split('`').forEach((codePart, ci) => {
      codePart.split(/(\{[^{}]+\})/).forEach((piece) => {
        const m = /^\{([^{}]+)\}$/.exec(piece);
        push(m && m[1] in values ? String(values[m[1]]) : piece, bi % 2 === 1, ci % 2 === 1);
      });
    });
  });
  return out;
}

/** A lock refusal's sentence by its code (ADR § 1's table): `place` is 'move' or 'take-out' for firmware-membership. */
function lockSentence(code, place, fills, WORDS) {
  const values = isObject(fills) ? fills : {};
  if (code === 'firmware-link') return runs(WORDS.CH333, values);
  if (code === 'firmware-membership') return runs(place === 'take-out' ? WORDS.CH336 : WORDS.CH334, values);
  if (code === 'firmware-node') return runs(WORDS.CH339[0], values);
  if (code === 'firmware-concept') return runs(WORDS.CH339[1], values);
  return null;
}

/** What follows a lock sentence, each part { text } or { control }. A lock line on a page passes sentOff false. */
function lockFollow({ role, sentOff } = {}, WORDS) {
  const out = sentOff ? [{ text: WORDS.CH340 }] : [];
  out.push(role === 'owner' ? { control: WORDS.CH330 } : { text: WORDS.CH331 });
  return out;
}

/** Whether a word's describe-section refusal should offer the firmware safety switch (never for the installed-firmware record). */
function sectionOffersSwitch(section) {
  return isObject(section) && section.fields === 'firmware-node' && section.installedRecord !== true;
}

module.exports = {
  safetyStart, locked, safetyRead, gateStatus, changeAsked, changeKept, changeSent, changeDone, groupView,
  LOCK_CODES, lockSentence, lockFollow, sectionOffersSwitch,
};
