'use strict';
(function launcherPage() {
  const POLL_MS = 3000;
  const CLOCK_MS = 5000;
  const SAY_WAIT_MS = 400; // a quick signature should not flash a sentence
  const STATUS_LIMIT_MS = 5 * 1000; // a status read that takes longer is given up, and the next one is made
  const CALL_LIMIT_MS = 30 * 1000;
  const KIND = 27235; // NIP-98
  const SIGNATURE_S = 60; // the launcher takes a signature for this long after its date: WINDOW_SECONDS in lib/nip98.js
  const DAY_MS = 24 * 60 * 60 * 1000;
  const MINUTE_MS = 60 * 1000;
  const HOUR_MS = 60 * MINUTE_MS;
  const NAME = /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/;
  const $ = (id) => document.getElementById(id);
  const HOST = window.LAUNCHER_HOST || location.host;

  const TICK = '<svg viewBox="0 0 12 12" width="13" height="13" aria-hidden="true"><path d="M1.5 6.5 4.6 9.6 10.5 2.6"/></svg>';
  const CROSS = '<svg viewBox="0 0 12 12" width="13" height="13" aria-hidden="true"><path d="M2 2 10 10M10 2 2 10"/></svg>';
  const EDGE = '<svg class="edge" aria-hidden="true"></svg>';
  /* Two threads that are cut just below the heading: what they led to is about to go. */
  const STUBS = `<svg class="stubs" aria-hidden="true"><defs><clipPath id="cutA"><path d="M0 0H70V80L0 92Z" /></clipPath><clipPath id="cutB"><path d="M0 0H70V74L0 86Z" /></clipPath></defs><g clip-path="url(#cutA)"><path d="M27 0C27 24 35 38 35 60S31 80 31 96" stroke="var(--tp-thread-1)" /></g><g clip-path="url(#cutB)"><path d="M47 0C47 24 55 38 55 60S51 80 51 96" stroke="var(--tp-thread-2)" /></g><svg y="16" height="46" width="70" style="overflow:hidden"><g transform="translate(0 -16)"><path class="cut" d="M27 0C27 24 35 38 35 60S31 80 31 96" /><path class="cut" d="M47 0C47 24 55 38 55 60S51 80 51 96" /><path d="M27 0C27 24 35 38 35 60S31 80 31 96" stroke="var(--tp-thread-1-on-block)" /><path d="M47 0C47 24 55 38 55 60S51 80 51 96" stroke="var(--tp-thread-2-on-block)" /></g></svg></svg>`;

  let me = null;
  let brains = [];
  let pollTimer = null;
  let clockTimer = null;
  const openDetails = new Map(); // slug -> { detail, state }: the signed detail, and the state the brain was in when it was read
  const asking = new Map(); // slug -> 'destroy' or 'fresh', while the page asks before doing it
  const asked = new Map(); // slug -> the last question it had, whose control gets the focus back
  const refused = new Map(); // slug -> why the last thing asked of it did not happen, as whyNot gives it
  const waiting = new Map(); // slug -> what its row says while a signed call is out: '' at first
  let launchRefused = null; // the same for the launch form
  let starting = null; // the signed call that hold is starting now
  let reading = null; // the read of the list that is out. There is never more than one
  let asks = 0; // every signature the page asks for has a number
  let decided = 0; // the number of the last one when a session ended. What it and older ones bring is not used
  const calls = new Set(); // the signed calls that are out, as hold makes them
  const requests = new Set(); // what gives up each request that is out
  let accepted = 0; // things the launcher took from this page. An answer asked for before the last one is out of date

  /* When this page started a launch. The launcher keeps a brain's first date through a retry, so that date alone would give
     a retry the time of the attempt before it. Kept for the tab, so a reload does not lose it. */
  const STARTED = 'launch-started';
  let started = new Map();
  try { started = new Map(JSON.parse(sessionStorage.getItem(STARTED)) || []); } catch { /* no storage: the launcher's date is used */ }
  function noteStart(slug, at) {
    if (at ? started.get(slug) === at : !started.has(slug)) return;
    if (at) started.set(slug, at); else started.delete(slug);
    try { sessionStorage.setItem(STARTED, JSON.stringify([...started])); } catch { /* as above */ }
  }

  /* ---- the drawing: weave.js of skin 1, with one change: a thread stops at a row that is not there (tone 'none') ---- */
  /* Skin 1: draws the bars and the two threads behind the text of a list, as in the logo.
     svg   an empty <svg class="loom"> placed as the first child of the list's box
     rows  a selector for the rows inside that box
     over  for each row, which threads pass over its bar: [0] the first, [1] the second, [0, 1] both, [] neither.
           Everywhere else a thread runs behind the bar and shows only in the gaps.
     tone  for each row: 'white', 'black' or 'gold'
     head  how far above the first row the threads start
     ends  the row after which each thread stops; left out, a thread runs the whole list; -1, it is not drawn
     part  for each row, how much of it is filled with the strong colour, 0 to 1 (a step that is running)
     size  how much larger than usual the threads are, for the front door
           A tone of 'none' draws no bar and no thread: outline() draws that row's edge instead.
     The lean of the bars comes from the skin's --tp-slant.
     Returns nothing. Call it again when the rows, their size, the window or the skin change. */
  function weave(svg, { rows, over, tone, head = 14, ends = [], part = [], size = 1 }) {
    const box = svg.parentElement, o = box.getBoundingClientRect(), W = o.width, small = innerWidth <= 860;
    const from = head > 14 ? Math.min(head, small ? 12 : innerWidth <= 1300 ? 44 : head) : head;
    const S = parseFloat(getComputedStyle(svg).getPropertyValue('--tp-slant')) || 0, wd = (small ? 7 : 8.5) * size, X = (small ? [25, 41] : [31, 51]).map(x => x * size), sway = (small ? 2.5 : 4) * size;
    const R = [...box.querySelectorAll(rows)].map(e => { const r = e.getBoundingClientRect(); return [r.top - o.top, r.bottom - o.top]; });
    if (!R.length) return;
    const n = R.length, gap = i => i === 0 ? R[0][0] - 3 : i === n ? R[n - 1][1] + (small ? 9 : 12) : (R[i - 1][1] + R[i][0]) / 2;
    const at = (k, i) => X[k] + (i % 2 ? sway : -sway);
    /* beside a row that is not there, a thread keeps to its own bar, also when something is open between the two */
    const tail = small ? 9 : 12, top = i => i > 0 && tone[i - 1] === 'none' ? Math.max(gap(i), R[i][0] - tail) : gap(i), end = i => tone[i + 1] === 'none' ? Math.min(gap(i + 1), R[i][1] + tail) : gap(i + 1);
    const seg = (k, i) => { const a = top(i), b = end(i), m = b - a; return `C${at(k, i)} ${a + m * .5} ${at(k, i + 1)} ${b - m * .5} ${at(k, i + 1)} ${b}`; };
    const long = k => {
      const e = ends[k] ?? n - 1, x = from > 30 ? at(k, 1) : at(k, 0), y = R[0][0] - from;
      let d = '';
      for (let i = 0; i <= e; i++) {
        if (tone[i] === 'none') continue;
        if (i === 0) d += `M${x} ${y}C${x} ${y + from / 2} ${at(k, 0)} ${y + from / 2} ${at(k, 0)} ${gap(0)}`;
        else if (tone[i - 1] === 'none') d += `M${at(k, i)} ${top(i)}`;
        d += seg(k, i);
      }
      return d;
    };
    svg.setAttribute('viewBox', `0 0 ${W} ${o.height}`);
    const slab = (t, b, w, c) => `<path class="slab ${c}" d="M${S} ${t}H${w}L${w - S} ${b}H0Z"/>`;
    const thin = i => part[i] ? 'black' : tone[i];
    /* at a large size the thread's outline is held inside its bar, so it does not show in the gaps */
    const own = size > 1 ? 'weave' + Math.random().toString(36).slice(2, 8) : '', hold = i => own ? ` clip-path="url(#${own}${i})"` : '';
    svg.innerHTML = (own ? '<defs>' + R.map(([t, b], i) => `<clipPath id="${own}${i}"><path d="M${S} ${t}H${W}L${W - S} ${b}H0Z"/></clipPath>`).join('') + '</defs>' : '') + [0, 1].map(k => ends[k] === -1 ? '' : `<path class="t${k + 1}" stroke-width="${wd}" d="${long(k)}"/>`).join('') +
      R.map(([t, b], i) => tone[i] === 'none' ? '' : slab(t, b, W, tone[i]) + (part[i] ? slab(t, b, Math.max(X[1] + 22, S + part[i] * (W - S)), 'black') : '')).join('') +
      R.map((_, i) => `<g${hold(i)}>` + over[i].map(k => `<path class="cut ${thin(i)}" stroke-width="${wd + 6 * size}" d="M${at(k, i)} ${top(i)}${seg(k, i)}"/>`).join('') +
        over[i].map(k => `<path class="t${k + 1} on-${thin(i)}" stroke-width="${wd}" d="M${at(k, i)} ${top(i) - .5}${seg(k, i)}v.5"/>`).join('') + '</g>').join('');
  }

  /* Draws the leaning outline of a box: a dashed one for what is not there, a solid one for what is chosen.
     svg   an empty <svg class="edge"> inside the box, stretched over it
     The lean comes from --tp-slant, the line from the stylesheet. Call it again when the box changes size. */
  function outline(svg) {
    const { width: w, height: h } = svg.getBoundingClientRect(), s = parseFloat(getComputedStyle(svg).getPropertyValue('--tp-slant')) || 0;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.innerHTML = `<path d="M${s + 1.5} 1.5H${w - 1.5}L${w - s - 1.5} ${h - 1.5}H1.5Z"/>`;
  }

  /* ---- the drawing of skin 2, Linen: weave-2.js, with the same change: a thread stops at a row that is not there ---- */
  /* Takes what weave takes. A thread is violet beside a row that belongs to it, and pale where it only runs past.
     tone  'none' leaves the row to outlineLinen(), and any other draws nothing: in this look a thing in a list is a plain row
     ends  a thread that has an end is being followed, so it stays violet, only lighter, between the rows it belongs to
     part  how much of the row is tinted, 0 to 1. A very small part gives a tinted start: under way, amount unknown
     size  above 1, the front door: the rows become white sheets and the threads run over and under them, as in the logo
     head is taken and not used. */
  function weaveLinen(svg, { rows, over, tone, ends = [], part = [], size = 1 }) {
    const box = svg.parentElement, o = box.getBoundingClientRect(), W = o.width, small = innerWidth <= 860, front = size > 1;
    const R = [...box.querySelectorAll(rows)].map(e => { const r = e.getBoundingClientRect(); return [r.top - o.top, r.bottom - o.top]; });
    if (!R.length) return;
    const n = R.length, X = front ? (small ? [19, 33] : [25, 43]).map(x => x * size) : small ? [11, 22] : [14, 25], sway = front ? 4 * size : 3, out = front ? (small ? 16 : 28) : 0;
    const y = i => i === 0 ? R[0][0] - out : i === n ? R[n - 1][1] + out : (R[i - 1][1] + R[i][0]) / 2, at = (k, i) => X[k] + (i % 2 ? sway : -sway);
    /* beside a row that is not there, a thread keeps to its own row, also when something is open between the two */
    const there = i => tone[i] !== 'none', tail = small ? 9 : 12, top = i => i > 0 && !there(i - 1) ? Math.max(y(i), R[i][0] - tail) : y(i), end = i => i < n - 1 && !there(i + 1) ? Math.min(y(i + 1), R[i][1] + tail) : y(i + 1);
    const seg = (k, i) => { const a = top(i), b = end(i), m = (a + b) / 2; return `C${at(k, i)} ${m} ${at(k, i + 1)} ${m} ${at(k, i + 1)} ${b}`; };
    const last = k => ends[k] ?? n - 1, on = (k, i) => over[i].includes(k);
    /* one line for each run of rows that touch */
    const line = (k, has) => { let d = '', open = false; for (let i = 0; i <= last(k); i++) { const go = there(i) && has(i); if (go) d += (open ? '' : `M${at(k, i)} ${top(i)}`) + seg(k, i); open = go; } return d; };
    const slab = (i, w, c, r) => `<rect class="slab ${c}" x="0" y="${R[i][0]}" width="${w}" height="${R[i][1] - R[i][0]}" rx="${r}"/>`;
    const wd = front ? ` style="stroke-width:${3.4 * size}px"` : '';
    svg.setAttribute('viewBox', `0 0 ${W} ${o.height}`);
    const seen = [0, 1].filter(k => ends[k] !== -1);
    const past = seen.map(k => `<path class="${front ? 't' + (k + 1) : 't0' + (ends[k] === undefined ? '' : ' way')}"${wd} d="${line(k, () => true)}"/>`).join('');
    const slabs = R.map((_, i) => (front ? slab(i, W, 'sheet', 14) : '') + (part[i] ? slab(i, Math.max(small ? 34 : 40, part[i] * W), 'part', 6) : '')).join('');
    const mine = seen.map(k => `<path class="t${k + 1}"${wd} d="${line(k, i => on(k, i))}"/>`).join('');
    svg.innerHTML = front ? past + slabs + mine : slabs + past + mine;
  }

  /* Skin 2: the outline of a box, with round corners. The line comes from the stylesheet. */
  function outlineLinen(svg) {
    const { width: w, height: h } = svg.getBoundingClientRect();
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.innerHTML = `<rect x="1" y="1" width="${Math.max(0, w - 2)}" height="${Math.max(0, h - 2)}" rx="7"/>`;
  }

  function element(tag, props = {}, ...children) {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...children);
    return el;
  }
  const drawing = (html, className = 'drawn') => element('span', { className, innerHTML: html, keep: html });
  /** An address or a name that breaks before a dot or after a hyphen, before it breaks inside a word. */
  const breakable = (text) => text.match(/\.?[^.-]+-*|[.-]+/g).flatMap((part, i) => (i || part[0] === '.' ? [element('wbr'), part] : [part]));

  /* ---- changing what is there ---- */

  /* A row is built afresh on every change, and the row on the page is then made to read like it. Whatever is the same stays
     the same element, so the focus, typed text and a scrolled log are left alone. `keep` marks a part that looks after
     itself: with the same `keep` it is not touched, with another it is replaced whole. */
  const alike = (a, b) => a.nodeType === b.nodeType && (a.nodeType === 3
    || (a.localName === b.localName && a.id === b.id && a.keep === b.keep && a.classList?.[0] === b.classList?.[0]));

  function patch(old, next) {
    if (old.nodeType === 3) {
      if (old.data !== next.data) old.data = next.data;
      return;
    }
    if (old.keep !== undefined) return;
    for (const { name } of [...old.attributes]) if (name !== 'data-ring' && !next.hasAttribute(name)) old.removeAttribute(name);
    for (const { name, value } of [...next.attributes]) if (old.getAttribute(name) !== value) old.setAttribute(name, value);
    old.onclick = next.onclick;
    patchChildren(old, [...next.childNodes]);
  }

  function patchChildren(box, wanted) {
    const left = [...box.childNodes];
    const nodes = wanted.map((next) => {
      const at = left.findIndex((old) => alike(old, next));
      if (at === -1) return next;
      const [old] = left.splice(at, 1);
      patch(old, next);
      return old;
    });
    // What goes, goes first. Then nothing that stays has to move, and moving is what loses the focus.
    left.forEach((old) => old.remove());
    nodes.forEach((node, i) => { if (box.childNodes[i] !== node) box.insertBefore(node, box.childNodes[i] ?? null); });
  }

  async function sha256Hex(text) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  function toBase64(text) {
    return btoa(String.fromCharCode(...new TextEncoder().encode(text)));
  }

  const failure = (why) => Object.assign(new Error(why), { why });

  const seconds = () => Math.floor(Date.now() / 1000);
  /** What waits for this waits for good: the session it belonged to has ended. */
  const NEVER = new Promise(() => {});

  /**
   * One request, given up after `ms`. Throws 'late answer' or 'unreached' when no whole answer came. `ahead` is how many
   * seconds this device's clock is ahead of the launcher's by this answer alone, or behind it when it is below 0. It is 0
   * unless the difference is by itself more than the launcher allows, however long the answer was under way.
   */
  async function answerOf(path, options, ms) {
    const session = decided;
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), ms);
    requests.add(stop);
    const sent = seconds();
    let answer = null;
    try {
      const res = await fetch(path, { ...options, signal: stop.signal });
      const got = seconds();
      const date = Date.parse(res.headers.get('date')) / 1000;
      const least = Math.min(sent, got) - date;
      const most = Math.max(sent, got) - date;
      const ahead = (least > SIGNATURE_S && least) || (most < -SIGNATURE_S && most) || 0;
      const json = (await res.json().catch(() => null)) ?? {};
      if (!stop.signal.aborted) answer = { status: res.status, json, ahead };
    } catch { /* no answer */ }
    clearTimeout(timer);
    requests.delete(stop);
    if (session !== decided) return NEVER;
    if (answer) return answer;
    throw failure(stop.signal.aborted ? 'late answer' : 'unreached');
  }
  const statusOf = (slug) => answerOf(`/api/brains/${slug}/status`, { cache: 'no-store' }, STATUS_LIMIT_MS);

  /** Asks the extension, for as long as the launcher would take the signature. */
  function signatureOf(event) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(failure('silent')), (SIGNATURE_S + 1) * 1000);
      (async () => window.nostr.signEvent(event))().then((signed) => {
        const whole = /^[0-9a-f]{64}$/.test(signed?.pubkey) && typeof signed.sig === 'string' && Number.isInteger(signed.created_at);
        if (whole) resolve(signed); else reject(failure('unsigned'));
      }, () => reject(failure('unsigned'))).finally(() => clearTimeout(timer));
    });
  }

  /**
   * Every call but the status read is signed for its exact URL and method, with the hash of its body, and dated by this
   * device's clock. Throws 'unsigned', 'silent', 'other', 'late' or 'date' when there was no signature the launcher would
   * take, so nothing was sent, and as answerOf does. The answer has `by`, the key that signed.
   *
   * This is the one place that sees a signature by another key than the one that signed in, and the session ends here.
   */
  async function signedFetch(method, path, body) {
    const call = starting;
    const n = ++asks;
    const text = body === undefined ? undefined : JSON.stringify(body);
    const tags = [['u', `${location.origin}${path}`], ['method', method]];
    if (text !== undefined) tags.push(['payload', await sha256Hex(text)]);
    if (n <= decided) return NEVER;
    const asked = performance.now(); // unlike the time of day, nobody can set this
    call.signing = true;
    let event;
    let failed = null;
    try {
      event = await signatureOf({ kind: KIND, created_at: seconds(), tags, content: '' });
    } catch (err) {
      failed = err;
    }
    if (n <= decided) return NEVER;
    call.signing = false;
    call.say();
    if (failed) throw failed;
    // The page says who is signed in, so nothing goes out under another key.
    if (me !== null && event.pubkey !== me) return endSession(`Your extension signed with another key, ${shortKey(event.pubkey)}, so you are signed out here. That signature was not sent, so ${call.undone}.`);
    throwIfOther(event, tags, performance.now() - asked);
    call.sent?.();
    call.went = true;
    const answer = await answerOf(path, {
      method,
      headers: { authorization: `Nostr ${toBase64(JSON.stringify(event))}`, ...(text ? { 'content-type': 'application/json' } : {}) },
      body: text,
    }, CALL_LIMIT_MS);
    call.went = false;
    // The launcher goes by the signature itself, and can find another key in it than the extension wrote down.
    const by = answer.json.you ?? event.pubkey;
    if (me !== null && by !== me) return endSession(`The launcher's answer came back under another key, ${shortKey(by)}, so you are signed out here, and this page does not know whether what you asked for was done.`);
    // With the launcher down, the web server in front of it answers, with nothing the page can show.
    if (answer.status >= 502 && answer.status <= 504 && !answer.json.message) throw failure('unreached');
    return { ...answer, by };
  }

  /** Lets a signed event through only when it is what the page asked for, in time, and dated by this device's clock. */
  function throwIfOther(event, tags, took) {
    const same = event.kind === KIND && Array.isArray(event.tags)
      && tags.every(([name, value]) => event.tags.find((t) => t?.[0] === name)?.[1] === value);
    if (!same) throw failure('other');
    if (took > SIGNATURE_S * 1000) throw failure('late');
    // Some extensions put in their own date, and the launcher goes by the date in the event.
    if (Math.abs(seconds() - event.created_at) > SIGNATURE_S) throw failure('date');
  }

  /* What an action on a row is called once it is done, and how the button names it that asks for a fresh signature. */
  const AGAIN = {
    retried: (slug) => `Sign again to retry ${slug}`,
    restored: (slug) => `Sign again to restore ${slug}`,
    destroyed: (slug) => `Sign again to destroy ${slug}`,
    'started fresh': (slug) => `Sign again to start ${slug} fresh`,
  };
  /**
   * A call came to be under another key. Everything that belongs to the first one goes, and the front door says `happened`.
   * Nobody is signed in by this. What was still waiting for the first key never goes on.
   */
  function endSession(happened) {
    const open = new Set([...[...calls].map((call) => call.went && call.may), ...[...refused.values(), launchRefused].map((why) => why?.unsure)].filter(Boolean));
    const unknown = open.size ? ` This page does not know what came of a request it sent before: ${[...open].join(' and ')}.` : '';
    decided = asks;
    calls.forEach((call) => call.drop());
    requests.forEach((stop) => stop.abort());
    calls.clear();
    requests.clear();
    clearTimeout(pollTimer);
    clearInterval(clockTimer);
    clockTimer = null;
    reading = null;
    me = null;
    brains = [];
    [openDetails, asking, asked, refused, waiting, started].forEach((of) => of.clear());
    try { sessionStorage.removeItem(STARTED); } catch { /* no storage */ }
    ['brains', 'others', 'said', 'list-wait', 'list-trouble', 'launch-wait', 'sign-in-wait', 'sign-in-error'].forEach((id) => $(id).replaceChildren());
    clearLaunch();
    showNameFault('');
    ['launch-button', 'sign-in'].forEach((id) => { $(id).ariaDisabled = null; });
    $('you').textContent = 'Signed out';
    $('who-reads').append(...$('who-reads-in').children);
    $('signed-in').hidden = true;
    $('front').hidden = false;
    $('ended').textContent = `${happened}${unknown} Press Sign in to go on with the key your extension uses now.`;
    $('ended').hidden = false;
    draw();
    // Both have to be in view: what happened, and what to press.
    $('sign-in').scrollIntoView({ block: 'nearest' });
    $('ended').focus({ preventScroll: true });
    $('ended').scrollIntoView({ block: 'nearest' });
    return NEVER;
  }

  /**
   * Runs a signed call. `show` gets what to say while it is out, '' at first, and null when it has settled. `undone` says
   * that nothing came of the call, as in 'harbor was not destroyed', and for an action `may` says that something may have.
   * `toSign` is said while the extension has not signed, and `sent` runs when the request goes out.
   */
  async function hold(show, { undone, may }, run, { toSign = 'Waiting for your extension to sign.', sent } = {}) {
    let slow = false;
    const timer = setTimeout(() => { slow = true; call.say(); }, SAY_WAIT_MS);
    const call = {
      undone, may, sent, signing: false, went: false,
      say() { if (slow) show(call.signing ? toSign : 'Waiting for the launcher to answer.'); },
      drop() { clearTimeout(timer); slow = false; },
    };
    calls.add(call);
    show('');
    starting = call; // signedFetch takes it before it waits for anything
    const going = run();
    starting = null;
    try {
      return await going;
    } finally {
      call.drop();
      calls.delete(call);
      show(null);
    }
  }
  const doing = (slug, was) => ({ undone: `${slug} was not ${was}`, may: `${slug} may have been ${was}` });
  const inRow = (slug) => (text) => {
    if (text === null) waiting.delete(slug); else waiting.set(slug, text);
    render();
  };
  /** For a button outside the rows, with its line of text. It keeps the focus, which a disabled button would lose. */
  const atButton = (id, line) => (text) => {
    if (!$(id)) return; // it went, as Read the list again does once the list is read
    $(id).ariaDisabled = text === null ? null : 'true';
    $(line).textContent = text ?? '';
  };

  /** For a read of the list that has no button of its own. It is said in the corner, so nothing on the page moves. */
  const atList = (text) => {
    patchChildren($('list-wait'), text ? [element('div', { className: 'toast' }, element('p', { textContent: text }))] : []);
    syncToastClear();
  };

  const ADD_KEY = 'Ask someone on the team to add it.';
  /* What each limit of lib/caps.js counts. The page cannot see the disk, but a brain has to be deleted to free any. */
  const FULL = {
    'owner-cap': () => brains.filter((b) => b.ownerPubkey === me && b.status !== 'stopped').length,
    'total-cap': () => brains.filter((b) => b.status !== 'stopped').length,
    'disk-floor': () => brains.length,
  };
  /** What the page says about something that did not happen, until `until` ends it. noteState fills in `state` and `count`. */
  const message = (words, until, more = {}) => ({ words, until, state: null, count: 0, ...more });
  /**
   * Why something did not happen, with what did not change, or what may have. `not` ends "so ..." when the launcher took
   * nothing. `maybe` stands for when it cannot be known. For an action `unsure` marks that, and is the `may` of doing.
   * The launcher's own sentence is shown as it comes. `until` is what ends it: a good 'read' of the list, a change of the 'row', the end of what is 'busy', or for a full
   * server, one brain fewer of the kind that FULL counts.
   */
  function whyNot(err, answer, { not, maybe, may }) {
    if (err && err.why === 'unsigned') return message(`The extension did not sign, so ${not}. Try again.`, 'row');
    if (err && err.why === 'other') return message(`Your extension did not sign what this page asked for, so ${not}. Try again.`, 'row');
    if (err && err.why === 'silent') return message(`Your extension did not answer within a minute, so ${not}.`, 'row', { late: true });
    if (err && err.why === 'late') return message(`Signing took longer than the minute the launcher allows, so ${not}.`, 'row', { late: true });
    if (err && err.why === 'date') return message(`The time in the signature is not this device's time, so it was not sent and ${not}. Try again.`, 'row');
    if (err) return message(`The launcher ${err.why === 'late answer' ? 'did not answer in time' : 'could not be reached'}. ${maybe}`, 'read', { unsure: may });
    const { status, json, ahead } = answer;
    if (json.error === 'not-allowlisted') return message(`This key is no longer on the list for this launcher, so ${not}. ${ADD_KEY}`, 'read');
    if (status === 401) {
      const n = Math.round(Math.abs(ahead) / 60);
      const clock = ` The clock on this device is ${n} ${n === 1 ? 'minute' : 'minutes'} ${ahead > 0 ? 'ahead of' : 'behind'} the launcher's. Set it and try again.`;
      return message(`The launcher did not accept the signature, so ${not}.${ahead ? clock : ' Try again.'}`, 'read');
    }
    if (status >= 500) return message(`${json.message || 'Something went wrong on the launcher.'} ${maybe}`, 'read', { unsure: may });
    const said = json.message || `The launcher refused and gave no reason, so ${not}. Try again.`;
    return message(said, FULL[json.error] ? json.error : json.error === 'busy' ? 'busy' : 'row');
  }

  /** What a message is about, as it is now. When this is no longer the same, the message is out of date. */
  const stateOf = (b) => (b ? `${b.status} ${isBusy(b)}` : 'gone');
  /** From here on a change ends the message. A read of the list that follows a refusal is part of it, so that comes first. */
  function noteState(why, slug) {
    why.state = stateOf(brains.find((b) => b.slug === slug));
    why.count = FULL[why.until]?.() ?? 0;
  }
  const outOfDate = (why, slug) => why.until !== 'busy' && why.state !== null
    && (why.state !== stateOf(brains.find((b) => b.slug === slug)) || FULL[why.until]?.() < why.count);

  /** Takes away what is no longer true. `settled` has the messages that a good read of the list has just answered. */
  function dropOld(settled = new Set()) {
    [...refused].forEach(([slug, why]) => {
      const b = brains.find((x) => x.slug === slug);
      if (why.until === 'busy' && b && isBusy(b)) why.seen = true;
      else if (why.until === 'busy' && why.seen) refused.delete(slug);
      else if (why.until === 'busy' && settled.has(why)) refused.set(slug, notBusy(slug, why));
      else if ((why.until === 'read' && settled.has(why)) || outOfDate(why, slug)) refused.delete(slug);
    });
    if (launchRefused && ((launchRefused.until === 'read' && settled.has(launchRefused)) || outOfDate(launchRefused, launchRefused.slug))) showNameFault('');
    // A list that was out of date had too few of them, so the count of a full server goes up with a later one.
    [...refused.values(), launchRefused].forEach((why) => { if (why && FULL[why.until]) why.count = Math.max(why.count, FULL[why.until]()); });
  }

  const shortKey = (key) => `${key.slice(0, 8)}…`;
  const whoIs = () => brains.find((b) => b.ownerPubkey === me)?.ownerLabel || shortKey(me);

  const count = (n, unit) => `${n} ${unit}${n === 1 ? '' : 's'}`;
  /** How long a stopped brain can still be restored, never more than there is, but for up to an hour of a last whole day. */
  function timeLeft(reapAfter) {
    const ms = Date.parse(reapAfter) - Date.now();
    const hours = Math.floor(ms / HOUR_MS);
    if (hours >= 24) return count(Math.floor((hours + 1) / 24), 'day');
    return hours >= 1 ? count(hours, 'hour') : count(Math.max(1, Math.floor(ms / MINUTE_MS)), 'minute');
  }
  const sentence = (text) => `${text[0].toUpperCase()}${text.slice(1)}${/[.…]$/.test(text) ? '' : '.'}`;

  function isBusy(b) {
    return Boolean(b.queued || b.phase) || b.status === 'creating';
  }
  /** Stopped, or still to be made. Its row is only an outline. */
  const isGone = (b) => b.status === 'stopped' || (b.queued && b.status === 'creating');
  /** The launcher deletes the data once a day, so a brain can be past its time and still be listed. It cannot be restored then. */
  const isOver = (b) => b.status === 'stopped' && Boolean(b.reapAfter) && Date.parse(b.reapAfter) <= Date.now();
  const CLEAN_UP = 'Its data is deleted at the next daily clean-up.';

  /** How long a launch has run: from when this page started it, or else from the date the launcher gives. */
  function minutesIn(b) {
    if (b.status !== 'creating' || b.queued) return null;
    const n = Math.floor((Date.now() - (started.get(b.slug) ?? Date.parse(b.createdAt))) / MINUTE_MS);
    return Number.isNaN(n) ? null : Math.max(0, n);
  }

  function minutesWord(n) {
    if (n < 1) return '<1 min';
    return n < 60 ? `${n} min` : `${Math.floor(n / 60)} h ${n % 60} min`;
  }
  /** No launch is expected to take 30 minutes, so a longer time may well be a retry of an older one, started elsewhere. */
  const sinceWord = (b, n) => (n < 30 || started.has(b.slug) ? 'so far' : 'since its first launch');

  /** What is happening to a brain, in a sentence. */
  function statusWords(b) {
    if (b.queued) return 'Queued, waiting for another brain to finish.';
    if (b.phase) return sentence(b.phase);
    if (b.status === 'creating') return 'Starting.';
    if (b.status === 'failed') return 'It did not start, or it stopped working.';
    if (b.status === 'stopped' && !b.reapAfter) return 'Stopped.';
    if (isOver(b)) return `Stopped. It can no longer be restored. ${CLEAN_UP}`;
    if (b.status === 'stopped') return `Stopped. Restore within ${timeLeft(b.reapAfter)}, or its data is deleted.`;
    return '';
  }

  function shortStatus(b) {
    if (b.queued) return 'Queued';
    if (b.phase) return sentence(b.phase.split('.')[0]);
    if (isOver(b)) return `Stopped. ${CLEAN_UP}`;
    if (b.status === 'stopped' && b.reapAfter) return `Stopped. Its data is kept for ${timeLeft(b.reapAfter)} more.`;
    return sentence(b.status);
  }

  /** Does one thing to a brain. `was` is what it is called once it is done, one of AGAIN. */
  async function act(slug, was, run) {
    if (waiting.has(slug)) return;
    refused.delete(slug);
    asking.delete(slug);
    $('said').replaceChildren();
    syncToastClear();
    const pressed = Date.now();
    let toRead = false;
    const about = doing(slug, was);
    await hold(inRow(slug), about, async () => {
      const words = { not: 'nothing changed', maybe: `${slug} may have changed. Reload the page to check.`, may: about.may };
      let answer = null;
      try {
        answer = await run();
        const { status, json } = answer;
        if (status < 400) accept(slug, json); else refused.set(slug, whyNot(null, answer, words));
        // To the launcher a name is taken for everyone, also for the owner of a brain that is no longer failed.
        if (was === 'retried' && json.error === 'slug-taken') refused.get(slug).words = `${slug} had already changed, so Retry did nothing.`;
      } catch (err) {
        refuseFor(slug, whyNot(err, null, words), AGAIN[was](slug), () => act(slug, was, run));
      }
      toRead = await follow(slug, answer, pressed);
    });
    if (toRead) await refresh();
    if (refused.has(slug)) noteState(refused.get(slug), slug);
  }
  /**
   * After a refusal, or no answer at all, the row can be out of date. The status read needs no signature, and tells. Only whose
   * a brain is, it does not tell. Answers whether the list has to be read.
   */
  async function follow(slug, answer, pressed) {
    const why = refused.get(slug);
    if (!why) return false;
    if (answer?.json.error === 'not-owner') return true;
    if (!why.unsure && !(answer && ['row', 'busy'].includes(why.until))) return false;
    const changed = await look(slug, pressed);
    if (changed && why.unsure) refused.delete(slug);
    if (changed === false && why.until === 'busy') refused.set(slug, notBusy(slug, why));
    const b = brains.find((x) => x.slug === slug);
    return Boolean(changed && b && lacks(b));
  }
  /** The launcher said that a brain was busy, and it no longer is. */
  const notBusy = (slug, why) => ({ ...why, words: `${slug} was busy, so nothing changed. Try again.`, until: 'row' });
  function refuseFor(slug, why, label, run) {
    refused.set(slug, why.late ? { ...why, label, run } : why);
  }

  /**
   * What the launcher says a brain is now. The list told more about it, and some of that no longer holds. While a brain is
   * made, its firmware in the list is not yet the one it gets.
   */
  function change(b, now) {
    Object.assign(b, now);
    if (b.status !== 'stopped') b.reapAfter = null;
    if (b.status === 'creating') b.firmware = null;
  }
  /** Whether the list has something to say on the row of a brain of yours that the status read has not. */
  const lacks = (b) => b.ownerPubkey === me && !isBusy(b)
    && ((b.status === 'stopped' && !b.reapAfter) || (b.status === 'running' && (!b.firmware || Boolean(b.closedByUpgrade && !b.closedByUpgradeDone))));

  /** Puts what the status read gave into the list. Answers whether it gave anything. */
  function take(b, { status, json }) {
    if (status === 404) {
      brains = brains.filter((x) => x !== b);
      return true;
    }
    if (status !== 200 || !json.status) return false;
    const before = { ...b };
    change(b, { status: json.status, phase: json.phase, queued: json.queued });
    // Whether the update of another person's brain has closed it is not known now, and not worth a signature.
    if (isBusy(before) && !isBusy(b) && b.ownerPubkey !== me && !b.closedByUpgradeDone) b.closedByUpgrade = null;
    noteDestroy(before, b);
    return true;
  }

  /** Reads the status of one brain. Answers whether that changed its row, or null when nothing came. */
  async function look(slug, pressed) {
    const b = brains.find((x) => x.slug === slug);
    const before = stateOf(b);
    try {
      if (!b || !take(b, await statusOf(slug))) return null;
    } catch {
      return null;
    }
    const after = brains.find((x) => x.slug === slug);
    if (stateOf(after) === before) return false;
    accepted += 1;
    if (after?.status === 'creating') noteStart(slug, pressed);
    schedulePoll();
    return true;
  }

  /** The launcher took something. Its answer is shown at once, and the status read follows it from there. */
  function accept(slug, { status, phase = null }) {
    accepted += 1;
    openDetails.delete(slug);
    let b = brains.find((x) => x.slug === slug);
    if (!b) {
      b = { slug, ownerPubkey: me, ownerLabel: '', createdAt: new Date().toISOString(), reapAfter: null, url: `${location.protocol}//${slug}.${HOST}` };
      brains.push(b);
    }
    change(b, { status: status ?? b.status ?? 'creating', phase, queued: false });
    if (b.status === 'creating') noteStart(slug, Date.now());
    schedulePoll();
  }

  function button(label, onClick, className = 'plain', ariaLabel = null) {
    return element('button', { type: 'button', className, textContent: label, onclick: onClick, ...(ariaLabel ? { ariaLabel } : {}) });
  }
  /** One of a brain's own controls. While a signed call for that brain is out it does nothing, and keeps the focus. */
  function control(kind, slug, label, onClick, className, ariaLabel, held = waiting.has(slug)) {
    return Object.assign(button(label, held ? null : onClick, className, ariaLabel), { id: `${kind}-${slug}`, ariaDisabled: held ? 'true' : null });
  }

  function ask(slug, what) {
    if (what) asking.set(slug, what);
    else asking.delete(slug);
    refused.delete(slug);
    render();
    if (!what) return;
    const title = $(`ask-${slug}`);
    title.focus({ preventScroll: true });
    title.closest('.sheet').scrollIntoView({ block: 'nearest' });
  }

  function focusOn(slug) {
    const el = $(`brain-${slug}`);
    if (el) el.focus({ preventScroll: true });
  }

  function facts(rows) {
    return element('dl', { className: 'facts2' }, ...rows.map(([k, v]) => element('div', { className: 'bar white' },
      element('dt', { textContent: k }), element('dd', {}, ...(/^\w+(\+s)?:\/\//.test(v) ? breakable(v) : [v ?? ''])))));
  }

  function detailPanel(d) {
    const rows = [
      ['Image', d.imageTag],
      ['Build', d.build ? d.build.slice(0, 9) : 'Not recorded yet'],
      ['On it since', d.updatedAt ? new Date(d.updatedAt).toLocaleString() : 'Not recorded yet'],
      ['Neo4j', d.url ? `${d.url}/browser/` : ''],
      ['Neo4j connect URL', d.url ? `bolt+s://${new URL(d.url).host}:443` : ''],
      ['Neo4j user', 'neo4j'],
      ['Neo4j password', d.neo4jPassword],
    ];
    if (d.lastError) rows.unshift(['Last error', d.lastError]);
    return element('div', { className: 'detail', keep: d }, facts(rows),
      element('h3', { textContent: 'Log' }),
      element('pre', { className: 'log', tabIndex: 0, ariaLabel: `Log of ${d.slug}`, role: 'region', textContent: d.logTail || 'No log yet.' }));
  }

  function readAccessNotice(b) {
    if (b.status === 'running' && b.firmware === null) return null; // it has just started, and only the list tells this
    if (b.readAccess === 'public') {
      if (b.status !== 'running' || isBusy(b)) return null; // nobody can open it now
      const base = 'Open to anyone with the address.';
      const dated = b.leftPublicByUpgrade ? ` The update of ${b.leftPublicByUpgrade} left it that way.` : '';
      return `${base}${dated} If its owner has since closed it in the brain's own settings, that setting wins.`;
    }
    if (b.closedByUpgrade) {
      if (b.closedByUpgradeDone) {
        return `The update of ${b.closedByUpgrade} set it to private. Its owner can change that in the brain's own settings.`;
      }
      if (isBusy(b)) return null; // it may be happening now
      if (b.status === 'failed') return 'This brain will be set to private when it is started again with Retry.';
      if (isOver(b)) return null;
      if (b.status === 'stopped') return 'This brain will be set to private when it is restored.';
      return 'This brain will be set to private at its next update.';
    }
    return null;
  }

  /** The page asks in place, above the thing it is about, and never in a window over the page. */
  function question({ slug, keep, title, lead, goes, note, yes, no, typed, onYes }) {
    const list = element('ul', { className: 'lost' }, ...goes.map((g) => element('li', {}, drawing(EDGE), element('span', {}, ...breakable(g)))));
    const form = element('form', { className: 'form', noValidate: true }, element('div', {},
      element('p', { className: 'asked', textContent: lead }), list, element('p', { textContent: note })));
    let input = null;
    const wrong = element('p', { className: 'wrong', id: `wrong-${slug}`, role: 'alert' });
    if (typed) {
      input = element('input', { className: 'in short', id: `type-${slug}`, autocomplete: 'off', spellcheck: false });
      input.setAttribute('aria-describedby', wrong.id);
      input.oninput = () => { say(wrong, ''); input.ariaInvalid = null; };
      form.append(element('div', { className: 'row' },
        element('label', { htmlFor: `type-${slug}`, textContent: `Type ${slug} to go ahead` }), input, wrong));
    }
    form.append(element('div', { className: 'acts' },
      element('button', { type: 'submit', className: 'btn', id: `yes-${slug}`, textContent: yes }), button(no, () => ask(slug, null))));
    form.onsubmit = (e) => {
      e.preventDefault();
      if (typed && input.value.trim() !== slug) {
        say(wrong, `the name to type is ${slug}. Nothing was deleted.`);
        input.ariaInvalid = 'true';
        input.focus();
        return;
      }
      onYes();
    };
    // It can take the focus, so that a press on its text leaves the focus, and Escape, inside it.
    return element('section', { className: 'sheet end', keep, tabIndex: -1, onkeydown: (e) => { if (e.key === 'Escape') ask(slug, null); } },
      element('div', { className: 'cutoff' },
        element('header', { className: 'bar black' }, element('h3', { id: `ask-${slug}`, tabIndex: -1, textContent: title })),
        drawing(STUBS)),
      form);
  }

  function name(b, tag = 'span') {
    const host = new URL(b.url).host;
    const parts = [element('span', {}, ...breakable(b.slug)), element('span', { className: 'rest' }, ...breakable(host.slice(b.slug.length)))];
    return b.status === 'running'
      ? element('a', { href: b.url, target: '_blank', rel: 'noopener noreferrer', className: 'brain-name' }, ...parts)
      : element(tag, { className: 'brain-name' }, ...parts);
  }

  function hideDetails(slug) {
    openDetails.delete(slug);
    render();
  }

  async function showDetails(slug) {
    if (waiting.has(slug)) return;
    refused.delete(slug);
    let toRead = false;
    await hold(inRow(slug), { undone: `the details of ${slug} were not read` }, async () => {
      const words = { not: 'the details are not shown', maybe: 'The details are not shown. Try again.' };
      let answer = null;
      try {
        answer = await signedFetch('GET', `/api/brains/${slug}`);
        if (answer.status !== 200) refused.set(slug, whyNot(null, answer, words));
        else if (!answer.json.slug) refused.set(slug, message('The launcher\'s answer could not be read, so the details are not shown. Try again.', 'row'));
        else openDetails.set(slug, { detail: answer.json, state: stateOf(brains.find((b) => b.slug === slug)) });
      } catch (err) {
        refuseFor(slug, whyNot(err, null, words), `Sign again for the details of ${slug}`, () => showDetails(slug));
      }
      toRead = await follow(slug, answer, Date.now());
    });
    if (toRead) await refresh();
    if (refused.has(slug)) noteState(refused.get(slug), slug);
  }

  /** What to do with a brain of yours, in the order you are likely to want it. */
  function actionsFor(b) {
    const { slug } = b;
    const main = [];
    const more = [];
    if (!isBusy(b)) {
      if (b.status === 'running') {
        main.push(element('a', { className: 'btn', href: b.url, target: '_blank', rel: 'noopener noreferrer', textContent: 'Open', ariaLabel: `Open ${slug}` }));
        if (b.firmware === 'v2') more.push(element('a', { className: 'plain', href: `${b.url}/explorer/setup`, target: '_blank', rel: 'noopener noreferrer', textContent: 'Set up page' }));
      }
      if (b.status === 'failed') main.push(control('retry', slug, 'Retry', () => act(b.slug, 'retried', () => signedFetch('POST', '/api/brains', { slug: b.slug })), 'btn', `Retry ${slug}`));
      if (b.status === 'stopped') {
        if (!isOver(b)) main.push(control('restore', slug, 'Restore', () => act(b.slug, 'restored', () => signedFetch('POST', `/api/brains/${b.slug}/restore`)), 'btn', `Restore ${slug}`));
        more.push(control('fresh', slug, 'Start fresh…', () => ask(slug, 'fresh'), 'plain', `Start fresh… ${slug}`));
      }
    }
    const shown = openDetails.has(slug);
    more.push(control('details', slug, shown ? 'Hide details' : 'Details and log', () => (shown ? hideDetails(slug) : showDetails(slug)),
      'plain', shown ? `Hide details of ${slug}` : `Details and log of ${slug}`, waiting.has(slug) && !shown));
    if (!isBusy(b) && (b.status === 'running' || b.status === 'failed')) more.push(control('destroy', slug, 'Destroy…', () => ask(slug, 'destroy'), 'plain', `Destroy ${slug}…`));
    return { main, more };
  }

  function questionFor(b) {
    const { slug } = b;
    if (asking.get(slug) === 'destroy') {
      // The launcher keeps the data of a brain that has run, and deletes a failed one that never ran at once. The list does
      // not say which a failed brain is, so its question gives both.
      const down = b.status === 'failed';
      return question({
        slug,
        keep: `destroy ${b.status}`,
        title: `Destroy ${slug}?`,
        lead: 'This goes now:',
        goes: [`the ${down ? 'failed' : 'running'} brain at ${new URL(b.url).host}`],
        note: down
          ? `If ${slug} has run since you launched it or last started it fresh, its data is kept for some days, and this page shows how many are left. In that time you can restore it, if there is room for it. If it has not run, its data is deleted at once.`
          : 'Its data is kept for some days, and this page shows how many are left. In that time you can restore it, if there is room for it.',
        yes: `Destroy ${slug}`,
        no: `Keep ${slug}`,
        onYes: () => act(b.slug, 'destroyed', () => signedFetch('DELETE', `/api/brains/${b.slug}`)),
      });
    }
    return question({
      slug,
      keep: 'fresh',
      title: `Start ${slug} fresh?`,
      lead: 'This is deleted for good:',
      goes: [`all the data ${slug} still holds`],
      note: `${slug} is then launched again, blank, under the same name.`,
      yes: `Delete the data and start ${slug} fresh`,
      no: 'Keep the data',
      typed: true,
      onYes: () => act(b.slug, 'started fresh', () => signedFetch('POST', `/api/brains/${b.slug}/fresh`)),
    });
  }

  function brainRow(b) {
    const notice = readAccessNotice(b);
    if (b.ownerPubkey !== me) {
      return element('li', { className: 'brain', id: `row-${b.slug}` }, element('div', { className: 'brain-bar' }, name(b),
        element('span', { textContent: b.ownerLabel }), element('span', { className: 'brain-now', textContent: shortStatus(b) }),
        ...(notice ? [element('p', { className: 'says', textContent: notice })] : [])));
    }

    const { main, more } = actionsFor(b);
    const gone = isGone(b);
    const minutes = minutesIn(b);
    const words = statusWords(b);
    const now = element('div', { className: 'brain-now' });
    if (minutes !== null) now.append(element('span', { className: 'pct', id: `minutes-${b.slug}`, textContent: minutesWord(minutes) }), element('span', { id: `since-${b.slug}`, textContent: sinceWord(b, minutes) }));
    else if (b.status === 'failed' && !isBusy(b)) now.append(element('span', { className: 'mark fail' }, drawing(CROSS), 'Failed'));
    else if (b.status === 'stopped' && b.reapAfter && !isOver(b) && !isBusy(b)) now.append(element('span', { className: 'pct', textContent: timeLeft(b.reapAfter) }), element('span', { textContent: 'left' }));
    now.append(...main);

    const bar = element('div', { className: 'brain-bar', id: `brain-${b.slug}`, tabIndex: -1 }, ...(gone ? [drawing(EDGE)] : []),
      element('div', {}, element('h3', {}, name(b)),
        ...(words ? [element('p', { className: 'says', textContent: words })] : []),
        ...(notice ? [element('p', { className: 'says', textContent: notice })] : []),
        element('div', { className: 'acts' }, ...more),
        element('p', { className: 'wait', role: 'status', textContent: waiting.get(b.slug) || '' })),
      now);
    const row = element('li', { className: gone ? 'brain gone' : 'brain', id: `row-${b.slug}` }, bar);
    const under = [];
    if (refused.has(b.slug)) {
      const why = refused.get(b.slug);
      under.push(element('div', { className: 'failbox strip' }, element('p', { role: 'alert', textContent: why.words }),
        ...(why.late ? [element('div', { className: 'acts' }, button(why.label, why.run))] : [])));
    }
    if (asking.has(b.slug)) under.push(questionFor(b));
    if (openDetails.has(b.slug)) {
      const { detail, state } = openDetails.get(b.slug);
      if (state !== stateOf(b)) {
        under.push(element('div', { className: 'acts stale' }, element('p', { textContent: `${b.slug} has changed since these details were read.` }),
          control('reread', b.slug, 'Read the details again', () => showDetails(b.slug))));
      }
      under.push(detailPanel(detail));
    }
    if (under.length) row.append(element('div', { className: 'under-bar' }, ...under));
    return row;
  }

  /* A white bar with a black start, in Linen a row with a tinted start, is under way: how much of it is done is not known, so the page gives the time instead. */
  function draw() {
    const skin = document.documentElement.dataset.skin === '2' ? { weave: weaveLinen, outline: outlineLinen } : { weave, outline };
    const front = document.querySelector('.banner');
    if (front.offsetParent) {
      front.style.setProperty('--tp-slant', `${Math.round(Math.max(11, Math.min(24, front.offsetWidth / 60)))}px`);
      skin.weave(front.querySelector('.loom'), {
        rows: 'h1 span', over: [[0, 1], [0], [1]], tone: ['black', 'white', 'black'], head: 30, size: Math.max(1.1, Math.min(1.8, front.offsetWidth / 816)),
      });
    }
    const mine = brains.filter((b) => b.ownerPubkey === me);
    if (mine.length) {
      const there = mine.map((b) => !isGone(b));
      skin.weave($('yours').querySelector('.loom'), {
        rows: '.brain-bar',
        head: 22,
        size: 0.82,
        over: there.map((t) => (t ? [0] : [])),
        tone: there.map((t) => (t ? 'white' : 'none')),
        part: mine.map((b, i) => (there[i] && isBusy(b) ? 0.001 : 0)),
        ends: [there.lastIndexOf(true), -1],
      });
    }
    document.querySelectorAll('.edge').forEach(skin.outline);
    syncToastClear();
  }

  /** Leaves room under the footer while a fixed message sits at the bottom of the window. */
  function syncToastClear() {
    const rootStyle = document.documentElement?.style;
    if (!rootStyle?.setProperty || !rootStyle?.removeProperty) return;
    const fixedBox = innerWidth > 860 ? document.querySelector?.('.corner') : $('list-wait');
    if (fixedBox && !fixedBox.closest?.('[hidden]') && fixedBox.querySelector?.('.toast')) {
      const toastHeight = fixedBox.getBoundingClientRect?.().height ?? 0;
      if (toastHeight > 0) {
        rootStyle.setProperty('--toast-clear', `${Math.ceil(toastHeight + 22)}px`);
        return;
      }
    }
    rootStyle.removeProperty('--toast-clear');
  }

  /** A question belongs to the state it was asked in. */
  const stillAsked = (b) => !isBusy(b) && (asking.get(b.slug) === 'fresh' ? b.status === 'stopped' : b.status !== 'stopped');

  function render() {
    const mine = brains.filter((b) => b.ownerPubkey === me);
    const others = brains.filter((b) => b.ownerPubkey !== me);
    const at = document.activeElement;
    const slug = at?.closest?.('.brain')?.id.slice('row-'.length);
    const opener = at?.closest?.('.sheet') && (asked.get(slug) ?? null);
    mine.forEach((b) => { if (asking.has(b.slug)) { if (stillAsked(b)) asked.set(b.slug, asking.get(b.slug)); else asking.delete(b.slug); } });
    dropOld();
    // A message without a row of its own to stand in is said in the corner.
    [...refused].filter(([name]) => !mine.some((b) => b.slug === name)).forEach(([name, { words }]) => {
      refused.delete(name);
      tell(words.includes(name) ? words : `${name}: ${words}`, name);
    });
    patchChildren($('brains'), mine.map(brainRow));
    // A question looks after itself, so its button is told here.
    mine.forEach((b) => { if ($(`yes-${b.slug}`)) $(`yes-${b.slug}`).ariaDisabled = waiting.has(b.slug) ? 'true' : null; });
    patchChildren($('others'), others.map(brainRow));
    $('yours').hidden = mine.length === 0;
    $('other-brains').hidden = others.length === 0;
    $('nightly').hidden = brains.length === 0;
    arrange(mine.length > 0);
    draw();
    if (slug && document.activeElement !== at) focusNear(slug, opener, mine.length > 0);
  }

  /** Someone with a brain comes to open it. Someone without one comes to launch it. The section that has the focus stays put. */
  function arrange(some) {
    const [first, second] = some ? [$('yours'), $('new-brain')] : [$('new-brain'), $('yours')];
    const sections = [...$('stack').children];
    if (sections.indexOf(first) < sections.indexOf(second) || $('new-brain').contains(document.activeElement)) return;
    if (first.contains(document.activeElement)) first.after(second); else second.before(first);
  }

  /** The control that had the focus is gone: the one that opened its question, or else its row, or else a heading. */
  function focusNear(slug, opener, some) {
    const back = opener && $(`${opener}-${slug}`);
    if (back) {
      // A press with the pointer would leave this focus without a ring, and the person has to see where they are.
      back.toggleAttribute('data-ring', true);
      back.addEventListener('blur', () => back.removeAttribute('data-ring'), { once: true });
      back.focus({ preventScroll: true });
    } else if ($(`brain-${slug}`)) focusOn(slug);
    else $(some ? 'yours-title' : 'new-title').focus({ preventScroll: true });
  }

  /** The minutes have a clock of their own, which no read or change of the page starts again. */
  function startClock() {
    const left = () => brains.filter((b) => b.reapAfter).map((b) => `${b.slug} ${isOver(b) || timeLeft(b.reapAfter)}`).join();
    let shown = left();
    clockTimer ??= setInterval(() => {
      if (shown !== left()) { shown = left(); render(); }
      brains.forEach((b) => {
        const at = $(`minutes-${b.slug}`);
        const n = minutesIn(b);
        if (!at || n === null) return;
        at.textContent = minutesWord(n);
        $(`since-${b.slug}`).textContent = sinceWord(b, n);
      });
    }, CLOCK_MS);
  }

  /** The launcher keeps a brain it could not destroy as it was, and its answers do not say that it tried. The page saw it try. */
  function noteDestroy(before, after) {
    if (before?.phase !== 'destroying' || isBusy(after) || after.status === 'stopped' || after.ownerPubkey !== me) return;
    const words = `${after.slug} was not destroyed. It is still on this server, though it may not open. Details and log shows the launcher's error, if there is one.`;
    refused.set(after.slug, message(words, 'row', { state: stateOf(after) }));
  }

  /** Busy brains are watched with the unsigned status read, so a create does not ask for a signature every few seconds. */
  function schedulePoll() {
    clearTimeout(pollTimer);
    if (!brains.some(isBusy)) return;
    pollTimer = setTimeout(async () => {
      const seen = accepted;
      let toRead = false;
      await Promise.all(brains.filter(isBusy).map(async (b) => {
        try {
          const answer = await statusOf(b.slug);
          if (seen !== accepted) return;
          const wasLaunching = b.status === 'creating';
          if (!take(b, answer)) return;
          if (answer.status !== 404 && !isBusy(b)) {
            if (lacks(b)) toRead = true;
            if (wasLaunching && b.status === 'running' && b.ownerPubkey === me) toast(b);
          }
        } catch {
          // The network dropped one read, or it took too long. The next one tries again.
        }
      }));
      forgetStarts();
      render();
      schedulePoll();
      // The list has more to say, but it needs a signature, so what the status read gave is shown first.
      if (toRead) refresh();
    }, POLL_MS);
  }

  /** A start is of use only while its launch runs. */
  function forgetStarts() {
    [...started.keys()].forEach((slug) => { if (brains.find((b) => b.slug === slug)?.status !== 'creating') noteStart(slug, null); });
  }

  function toast(b) {
    tell(`${b.slug} is running.`, b.slug, element('a', { className: 'plain', href: b.url, target: '_blank', rel: 'noopener noreferrer', textContent: `Open ${b.slug}` }));
  }
  /** Says something in the corner until it is closed. Closing it gives the focus to the brain it was about, or to a heading. */
  function tell(text, slug = null, link = null) {
    const box = element('div', { className: 'toast' });
    const close = () => {
      box.remove();
      syncToastClear();
      const at = $(`brain-${slug}`) ?? $($('yours').hidden ? 'new-title' : 'yours-title');
      at.focus({ preventScroll: true });
    };
    box.append(element('p', {}, ...(link ? [drawing(TICK)] : []), element('span', { textContent: text })),
      element('div', { className: 'acts' }, ...(link ? [link] : []), button('Close', close)));
    $('said').append(box);
    syncToastClear();
    if (!link) box.scrollIntoView({ block: 'nearest' }); // it answers a press, and on a narrow page it is above the rows
  }

  function say(el, text) {
    if (!text) { el.replaceChildren(); return; }
    el.replaceChildren(drawing(CROSS), element('span', {}, element('b', { textContent: 'Needs a change: ' }), text));
  }
  function fault(el, text) {
    if (!text) { el.replaceChildren(); return; }
    el.replaceChildren(drawing(CROSS), element('span', { textContent: text }));
  }

  /** Above rows that are still the last good ones. A failed read signs nobody out. */
  function trouble(why) {
    const again = element('button', { type: 'button', className: 'plain', id: 'read-again', textContent: 'Read the list again' });
    again.onclick = () => {
      if ($('read-again').ariaDisabled !== 'true') refresh(atButton('read-again', 'read-again-wait'), {});
    };
    patchChildren($('list-trouble'), [element('div', { className: 'failbox strip' },
      element('p', { role: 'alert', textContent: `${why} The rows below may be out of date.` }),
      element('div', { className: 'acts' }, again), element('p', { id: 'read-again-wait', className: 'wait', role: 'status' }))]);
  }

  function whyNoList(err, answer) {
    if (answer && answer.status < 400) return 'The launcher gave no list.';
    const { words } = whyNot(err, answer, { not: 'the list was not read again', maybe: 'The list was not read again.' });
    return words.replace(/ Try again\.$/, '');
  }

  /**
   * Reads the list. One read is out at a time, so the extension never has two of these to sign. A read that has not gone out
   * yet will bring what is asked for now. One that has gone out is followed by another.
   */
  function refresh(show = atList, words = { toSign: 'Waiting for your extension to sign, so this page can read the list again.' }) {
    if (reading) {
      reading.more = reading.sent;
      return reading.done;
    }
    const read = { sent: false, more: false };
    const shown = brains;
    reading = read;
    read.done = (async () => {
      let good;
      try {
        do {
          Object.assign(read, { sent: false, more: false });
          good = await hold(show, { undone: 'the list was not read' }, () => readList(read), { ...words, sent: () => { Object.assign(read, { sent: true, seen: accepted, asked: new Set([...refused.values(), launchRefused]) }); } });
        } while (good && read.more);
      } catch (err) {
        console.error(err);
        brains = shown;
        render();
        trouble('The list could not be shown.');
        fault($('sign-in-error'), 'The list could not be shown, so you are not signed in. Reload the page.');
      } finally {
        if (reading === read) reading = null;
      }
    })();
    return read.done;
  }

  /** Says itself what went wrong, at the front door or above the rows, and never throws. Answers whether the list came. */
  async function readList(read) {
    let answer = null;
    let err = null;
    try {
      answer = await signedFetch('GET', '/api/brains');
    } catch (e) {
      err = e;
    }
    const arriving = me === null;
    if (!answer || answer.status !== 200 || !Array.isArray(answer.json.brains)) {
      if (arriving) notSignedIn(err, answer); else trouble(whyNoList(err, answer));
      return false;
    }
    if (read.seen !== accepted) { // asked for before the launcher took something, so it would undo what the page shows
      read.more = true;
      return true;
    }
    const inTrouble = $('list-trouble').contains(document.activeElement);
    $('list-trouble').replaceChildren();
    const before = new Map(brains.map((b) => [b.slug, b]));
    brains = answer.json.brains;
    brains.forEach((b) => {
      change(b, {});
      noteDestroy(before.get(b.slug), b);
    });
    forgetStarts();
    if (arriving) me = answer.by;
    $('you').textContent = `Signed in as ${whoIs()}`;
    settleLaunch(read.asked);
    dropOld(read.asked);
    $('front').hidden = true;
    $('signed-in').hidden = false;
    $('who-reads-in').append(...$('who-reads').children);
    $('domain').replaceChildren(...breakable(`.${HOST}`));
    render();
    if (arriving || inTrouble) $('title').focus({ preventScroll: true });
    schedulePoll();
    startClock();
    return true;
  }

  function notSignedIn(err, answer) {
    if (answer && answer.status === 403) {
      $('signed-out').hidden = true;
      $('not-listed').hidden = false;
      $('key').textContent = answer.by;
      $('copy-key').textContent = 'Copy';
      $('not-listed-title').focus();
      return;
    }
    const words = { not: 'you are not signed in', maybe: 'You are not signed in. Try again.' };
    const why = answer && answer.status < 400 ? message('The launcher gave no list, so you are not signed in. Try again.') : whyNot(err, answer, words);
    const text = `${why.words}${why.late ? ' Press Sign in to sign again.' : ''}`;
    fault($('sign-in-error'), text);
  }

  async function signIn() {
    if ($('sign-in').ariaDisabled === 'true') return;
    fault($('sign-in-error'), '');
    if (!window.nostr) {
      fault($('sign-in-error'), 'No nostr extension found. Install one, such as Alby or nos2x, and reload this page.');
      return;
    }
    $('ended').hidden = true;
    $('ended').textContent = '';
    // The signature on the read of the list says who this is, so the extension is asked for nothing else.
    await refresh(atButton('sign-in', 'sign-in-wait'), {});
  }
  $('sign-in').addEventListener('click', signIn);
  $('sign-in-again').addEventListener('click', () => {
    $('not-listed').hidden = true;
    $('signed-out').hidden = false;
    $('sign-in').focus();
    signIn();
  });

  $('copy-key').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('key').textContent);
      $('copy-key').textContent = 'Copied';
    } catch {
      $('copy-key').textContent = 'Select the key to copy it';
    }
  });

  /** What the page can tell about a name before it asks the launcher, which has the last word. */
  function nameFault(slug) {
    if (!slug) return 'a brain needs a name.';
    if (!NAME.test(slug)) return 'a name is 3 to 30 characters: lowercase letters, digits and hyphens, with no hyphen at either end.';
    const b = brains.find((x) => x.slug === slug);
    if (b?.ownerPubkey === me && b.status === 'failed' && !isBusy(b)) return `${slug} is a brain of yours that failed. Retry on its row starts it again.`;
    if (b) return `the name ${slug} is taken. A name stays taken until its data is deleted.`;
    return '';
  }
  function showNameFault(text, plain = false) {
    launchRefused = null;
    (plain ? fault : say)($('launch-error'), text);
    $('namebar').className = text && !plain ? 'namebar bad' : 'namebar';
    $('slug').ariaInvalid = text && !plain ? 'true' : null;
  }

  /** The launcher's answer to a name, or why there is none. It goes with the name, or when it is no longer true. */
  function refuseLaunch(slug, why) {
    showNameFault(`${why.words}${why.late ? ` Press Launch ${slug} to sign again.` : ''}`, true);
    launchRefused = { ...why, slug };
    noteState(launchRefused, slug);
  }

  /** The list says whether a launch that got no answer was made. `asked` has the messages from before the list was read. */
  function settleLaunch(asked) {
    if (!launchRefused?.unsure) return;
    const { slug } = launchRefused;
    const b = brains.find((x) => x.slug === slug);
    if (!b && !asked.has(launchRefused)) return;
    if (!b) refuseLaunch(slug, message(`${slug} is not on the list, so it was not launched. Press Launch ${slug} to try again.`, 'row'));
    else if (b.ownerPubkey !== me) showNameFault(nameFault(slug));
    else {
      showNameFault('');
      clearLaunch();
    }
  }

  function clearLaunch() {
    $('slug').value = '';
    $('namein').dataset.value = '';
    $('launch-button').textContent = 'Launch';
    $('publish-outside').checked = false;
  }

  $('slug').addEventListener('input', () => {
    // The field is a text area only so that a long name can go on to a second line. A name has no line break and no space at
    // an end, and a pasted one often does.
    const clean = $('slug').value.replace(/[\r\n]+/g, '').trim();
    if ($('slug').value !== clean) $('slug').value = clean;
    const slug = $('slug').value.trim();
    $('namein').dataset.value = $('slug').value;
    $('launch-button').textContent = NAME.test(slug) ? `Launch ${slug}` : 'Launch';
    showNameFault('');
  });
  $('slug').addEventListener('change', () => {
    // What the launcher said about the name stays until the name changes.
    if ($('slug').value.trim() && !launchRefused) showNameFault(nameFault($('slug').value.trim()));
  });
  $('slug').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing) return;
    e.preventDefault();
    $('launch').requestSubmit();
  });
  $('namebar').addEventListener('click', () => $('slug').focus());

  $('launch').addEventListener('submit', async (e) => {
    e.preventDefault();
    if ($('launch-button').ariaDisabled === 'true') return;
    const slug = $('slug').value.trim();
    const publishOutside = $('publish-outside').checked;
    const known = nameFault(slug);
    if (known) {
      showNameFault(known);
      $('slug').focus();
      return;
    }
    showNameFault('');
    let taken = false;
    let there = false;
    await hold(atButton('launch-button', 'launch-wait'), doing(slug, 'launched'), async () => {
      const words = { not: 'nothing was launched', maybe: `${slug} may have been launched. Reload the page to check.`, may: `${slug} may have been launched` };
      try {
        const answer = await signedFetch('POST', '/api/brains', { slug, publishOutside });
        taken = answer.status < 400;
        if (taken) accept(slug, answer.json); else refuseLaunch(slug, whyNot(null, answer, words));
      } catch (err) {
        refuseLaunch(slug, whyNot(err, null, words));
      }
      // The status read needs no signature. When the name is there now, the list says whose it is.
      if (launchRefused?.unsure) there = (await statusOf(slug).catch(() => null))?.status === 200;
    });
    if (there) await refresh();
    if (!taken) return;
    const same = $('slug').value.trim() === slug;
    if (same) clearLaunch();
    render();
    // To the new row, unless the person has gone on to something else, such as the next name. Then the sections can change places.
    const at = document.activeElement;
    if (at === document.body || at === $('launch-button') || (at === $('slug') && same)) {
      focusOn(slug);
      arrange(true);
      draw();
      $(`brain-${slug}`).scrollIntoView({ block: 'nearest' });
    }
  });

  const LOOK_KEY = 'tapestry_look';
  const LOOK_SKINS = { linen: '2', kilim: '1' };
  const LOOK_CHOICES = ['linen', 'kilim'];
  const LOOK_FONTS = { linen: "400 15.5px 'Instrument Sans'", kilim: '400 16px Commissioner' };
  const LOOK_FONT_WAIT_MS = 120;
  const warmedFonts = new Map();
  let wantedLook = 'linen';
  let lookChange = 0;
  const normalizeLook = (value) => (Object.hasOwn(LOOK_SKINS, value) ? value : 'linen');
  function readStoredLook() {
    try {
      const stored = window.localStorage.getItem(LOOK_KEY);
      return Object.hasOwn(LOOK_SKINS, stored) ? stored : null;
    } catch {
      return null;
    }
  }
  function writeLook(look) {
    try { window.localStorage.setItem(LOOK_KEY, look); } catch { /* storage blocked: still apply for this page */ }
  }
  function cookieDomainFor(hostName) {
    const trimmed = String(hostName || '').trim().toLowerCase();
    if (!trimmed || trimmed.includes(':')) return null;
    const bare = trimmed.replace(/\.$/, '');
    if (!bare.includes('.') || /^\d+(?:\.\d+)*$/.test(bare)) return null;
    return bare;
  }
  function writeLookCookie(look) {
    if (!Object.hasOwn(LOOK_SKINS, look)) return;
    const attrs = [`${LOOK_KEY}=${look}`, 'Path=/', 'Max-Age=31536000', 'SameSite=Lax'];
    const domain = cookieDomainFor(location.hostname);
    if (domain) attrs.push(`Domain=${domain}`);
    if (location.protocol === 'https:') attrs.push('Secure');
    try { document.cookie = attrs.join('; '); } catch { /* cookie refused: choice still applies */ }
  }
  function syncLook(look) {
    LOOK_CHOICES.forEach((choice) => {
      const btn = $(`look-${choice}`);
      if (!btn || typeof btn.setAttribute !== 'function') return;
      const active = choice === look;
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
      btn.tabIndex = active ? 0 : -1;
    });
  }
  function warmLookFont(look) {
    const face = LOOK_FONTS[look];
    const fonts = document.fonts;
    if (!face || !fonts || typeof fonts.load !== 'function') return null;
    if (warmedFonts.get(look) === true) return null;
    try {
      if (typeof fonts.check === 'function' && fonts.check(face)) {
        warmedFonts.set(look, true);
        return null;
      }
    } catch { /* fall through to load */ }
    if (warmedFonts.has(look)) return warmedFonts.get(look);
    let loading;
    try {
      loading = Promise.resolve(fonts.load(face))
        .then(() => { warmedFonts.set(look, true); }, () => { warmedFonts.delete(look); });
    } catch {
      return null;
    }
    warmedFonts.set(look, loading);
    return loading;
  }
  function keepLookInPlace(beforeTop) {
    const control = $('look');
    if (beforeTop === null || !control?.getBoundingClientRect || typeof window.scrollBy !== 'function') return;
    const shift = control.getBoundingClientRect().top - beforeTop;
    if (Math.abs(shift) > 0.5) window.scrollBy(0, shift);
  }
  function applyLook(look, id, { redraw, focusChoice }) {
    const control = $('look');
    const beforeTop = redraw && control?.getBoundingClientRect ? control.getBoundingClientRect().top : null;
    document.documentElement?.setAttribute?.('data-skin', LOOK_SKINS[look]);
    syncLook(look);
    if (focusChoice) $(`look-${look}`)?.focus?.({ preventScroll: true });
    if (redraw) {
      draw();
      keepLookInPlace(beforeTop);
      document.fonts?.ready?.then?.(() => {
        if (id !== lookChange) return;
        draw();
        keepLookInPlace(beforeTop);
      });
    }
  }
  function chooseLook(value, opts = {}) {
    const options = { persist: true, redraw: true, focusChoice: false, ...opts };
    const look = normalizeLook(value);
    wantedLook = look;
    const id = ++lookChange;
    // Stored before the wait for the font, so a page left at once keeps the choice.
    if (options.persist) {
      writeLook(look);
      writeLookCookie(look);
    }
    const loading = options.redraw ? warmLookFont(look) : null;
    if (!loading) {
      applyLook(look, id, options);
      return;
    }
    let timer = null;
    const wait = new Promise((resolve) => {
      timer = setTimeout(resolve, LOOK_FONT_WAIT_MS);
      loading.then(resolve, resolve);
    });
    wait.then(() => {
      clearTimeout(timer);
      if (id !== lookChange) return;
      applyLook(look, id, options);
    });
  }
  LOOK_CHOICES.forEach((choice) => {
    const btn = $(`look-${choice}`);
    btn?.addEventListener?.('click', () => chooseLook(choice));
  });
  const lookGroup = $('look');
  lookGroup?.addEventListener?.('pointerenter', () => LOOK_CHOICES.forEach(warmLookFont));
  lookGroup?.addEventListener?.('pointerdown', () => LOOK_CHOICES.forEach(warmLookFont));
  lookGroup?.addEventListener?.('focusin', () => LOOK_CHOICES.forEach(warmLookFont));
  lookGroup?.addEventListener?.('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const delta = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!delta) return;
    e.preventDefault();
    const current = LOOK_CHOICES.indexOf(wantedLook);
    const next = LOOK_CHOICES[(Math.max(0, current) + delta + LOOK_CHOICES.length) % LOOK_CHOICES.length];
    chooseLook(next, { focusChoice: true });
  });
  const storedLook = readStoredLook();
  if (storedLook) writeLookCookie(storedLook);
  chooseLook(storedLook ?? 'linen', { persist: false, redraw: false });

  $('host').append(...breakable(HOST));
  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(draw).observe($('main'));
    const toastWatch = new ResizeObserver(syncToastClear);
    const cornerBox = document.querySelector?.('.corner');
    if (cornerBox) toastWatch.observe(cornerBox);
    if ($('list-wait')) toastWatch.observe($('list-wait'));
    document.fonts.ready.then(draw);
  }
}());
