'use strict';
/**
 * The passkey routes, under /api/auth/passkey (ADRs security-auth-exposure/0016 and 0017).
 *
 *   POST /sign-in/options, /sign-in     the owner signs in with a passkey
 *   POST /setup/options, /setup         a one-time link adds a passkey, and signs the owner in
 *   GET  /list                          the owner's passkeys
 *   POST /approve/options               what is asked before one thing: `first`, `add`, `link` or `remove`
 *   POST /add/options, /add             after an approval to add, or the owner's Nostr signature for a first one, a new
 *                                       passkey is made here
 *   POST /link                          an approval, for a one-time link for another device
 *   POST /remove                        an approval, or the owner's Nostr signature, removes one passkey
 *
 * Each question is kept in the session with what it is for, and an answer is good for that alone. It is taken
 * out before the answer is looked at. With passkeys off, every route here is passed over, as if it were not there.
 */

const crypto = require('crypto');
const express = require('express');
const { answerFailure } = require('../../lib/answer-failure');
const { isOwnOrigin } = require('../../lib/instance-access');
const { address, isOn } = require('../../lib/passkeys/setting');
const { files, ownerKey } = require('../../lib/passkeys');
const { MOST } = require('../../lib/passkeys/store');
const { verifyLoginEvent, finalizeAuthenticatedSession, refusedWithoutHttps } = require('../../middleware/auth');
const { requireOwnerOnly } = require('../admin');

const AT = '/api/auth/passkey';
const WAITS = 5 * 60 * 1000;
/** Larger than an answer can be. */
const LARGEST_BODY = '64kb';

const verify = () => require('../../lib/passkeys/verify');

// ── Refusals ──────────────────────────────────────────────────────────────────────────────────────────────────────────

const SAID = Object.freeze({
  'not-accepted': [400, 'The passkey was not accepted.'],
  'removed-passkey': [400, 'This passkey was removed.'],
  'link-not-good': [400, 'This link does not work.'],
  'no-passkey': [409, 'There is no such passkey.'],
  'not-first': [409, 'The owner has a passkey already.'],
  'already-saved': [409, 'This passkey is already saved.'],
  'too-many': [409, `An owner can have ${MOST} passkeys.`],
  unavailable: [503, 'Passkeys can\'t be used right now.'],
});
/** What the store throws, as what the caller is told. Every other word it throws is told as it is. */
const FROM_STORE = { damaged: 'unavailable', counter: 'not-accepted', 'not-live': 'removed-passkey', 'link-used': 'link-not-good' };
const AUDITED = new Set(['not-accepted', 'link-not-good', 'removed-passkey', 'too-many']);

class Refusal extends Error {
  constructor(code) { super(code); this.code = code; }
}

function refuse(res, code) {
  const [status, error] = SAID[code];
  return res.status(status).json({ success: false, code, error });
}

/** A route's handler: passed over with passkeys off, and every refusal answered here. */
function route(handler) {
  return async function passkeyRoute(req, res, next) {
    if (!isOn()) return next('route');
    if (refusedWithoutHttps(req, res)) return undefined;
    res.set('Cache-Control', 'no-store');
    try {
      return await handler(req, res);
    } catch (err) {
      const code = Object.hasOwn(FROM_STORE, err.code) ? FROM_STORE[err.code] : err.code;
      if (!Object.hasOwn(SAID, code)) return answerFailure(res, err, { label: 'passkey route', body: { success: false, error: 'The passkey step failed.' } });
      if (AUDITED.has(code)) files().audit.refused({ reason: err.code === 'counter' ? 'counter' : code });
      return refuse(res, code);
    }
  };
}

/** Reads the body of a passkey route: JSON, whatever it says it is, and no larger than an answer can be. */
function passkeyBody() {
  const read = express.json({ limit: LARGEST_BODY, type: () => true });
  return function readPasskeyBody(req, res, next) {
    if (!isOn()) return next();
    return read(req, res, (err) => (err ? refuse(res, 'not-accepted') : next()));
  };
}

// ── The one question that waits for an answer ─────────────────────────────────────────────────────────────────────────

/** The questions answered in the last five minutes, so that two requests at the same moment can't both use one. */
const answered = new Map();

/** Keep the question in the session. A request from another origin has no session, so its question isn't kept. */
function wait(req, question) {
  if (isOwnOrigin(req)) req.session.passkeyQuestion = { ...question, until: Date.now() + WAITS };
}

/** Take the question out of the session, whatever comes of it. Throws unless it still waits and was asked `purpose`. */
function take(req, purpose) {
  const question = req.session.passkeyQuestion;
  delete req.session.passkeyQuestion;
  const now = Date.now();
  for (const [challenge, until] of answered) if (until <= now) answered.delete(challenge);
  if (!question || question.until <= now || answered.has(question.challenge)) throw new Refusal('not-accepted');
  answered.set(question.challenge, question.until);
  if (question.purpose !== purpose) throw new Refusal('not-accepted');
  return question;
}

// ── The steps the routes share ────────────────────────────────────────────────────────────────────────────────────────

const here = () => ({ ...address(), owner: ownerKey() });
const live = () => files().store.live(ownerKey(), address().origin);

/** The passkey that gave this approval, its use noted. Throws a refusal when the approval isn't good. */
async function approvedBy(answer, question) {
  const { origin, siteId, owner } = here();
  const { store } = files();
  const passkey = answer && typeof answer.id === 'string' ? store.byId(answer.id) : null;
  if (!passkey || passkey.owner !== owner || passkey.address !== origin) throw new Refusal('not-accepted');
  const good = await verify().approval(answer, { passkey, origin, siteId, challenge: question.challenge, named: question.purpose !== 'sign-in' });
  if (!good) throw new Refusal('not-accepted');
  // Only the holder of a removed passkey gets this far with it, and is told.
  store.used(passkey.id, good.counter);
  return passkey;
}

function roomForOneMore() {
  if (live().length >= MOST) throw new Refusal('too-many');
}

/** A first passkey, by the Nostr key, is for an owner who has none. Later ones take an approval with one of them. */
function noneYet() {
  if (live().length > 0) throw new Refusal('not-first');
}

/** Ask for a new passkey; the address and `more` go with the question. → the options for the device. */
async function askForNew(req, more) {
  roomForOneMore();
  const { origin, siteId, owner } = here();
  const handle = files().store.handleFor(owner) || crypto.randomBytes(32).toString('base64url');
  const options = await verify().newPasskeyOptions({ siteId, handle, known: live() });
  wait(req, { ...more, challenge: options.challenge, handle, address: origin });
  return options;
}

/** How a passkey came, in the words of the audit file. One with no link and no passkey behind it came by the Nostr key. */
function howAdded({ link, by }) {
  if (link !== null) return 'by-link';
  return by === null ? 'by-nostr-key' : 'by-passkey';
}

/**
 * Save the new passkey in this answer; → its { n, mark }. `link` is the name of the link it came by, or null, and `by` the
 * number of the passkey that approved it, or null. What approved it was for one address, so the question is good for that
 * one alone. `stillGood` is asked after the answer is checked, in the same step that
 * saves. The audit line is written first, and nothing is saved without it.
 */
async function saveNew(answer, question, { link, by, stillGood }) {
  const { origin, siteId, owner } = here();
  const made = question.address === origin && await verify().newPasskey(answer, { origin, siteId, challenge: question.challenge });
  if (!made) throw new Refusal('not-accepted');
  stillGood();
  const { store, audit } = files();
  const line = { ...(by === null ? {} : { by }), reason: howAdded({ link, by }) };
  return store.add({ ...made, address: origin, owner, handle: question.handle, link, by }, (n) => audit.write('added', { passkey: n, ...line }));
}

// ── Signing in ────────────────────────────────────────────────────────────────────────────────────────────────────────

const signInOptions = route(async (req, res) => {
  const options = await verify().approvalOptions({ siteId: address().siteId });
  wait(req, { purpose: 'sign-in', challenge: options.challenge });
  res.json({ success: true, options });
});

const signIn = route(async (req, res) => {
  const passkey = await approvedBy(req.body.answer, take(req, 'sign-in'));
  await finalizeAuthenticatedSession(req, ownerKey(), { passkey });
  files().audit.note('signed-in', { passkey: passkey.n });
  res.json({ success: true });
});

// ── Setting up with a link ────────────────────────────────────────────────────────────────────────────────────────────

/** The link whose secret the request brings, { name, by }. */
function linkIn(req) {
  const { origin, owner } = here();
  const link = files().links.check(req.body.secret, { owner, address: origin });
  if (!link) throw new Refusal('link-not-good');
  return link;
}

const setupOptions = route(async (req, res) => {
  const options = await askForNew(req, { purpose: 'setup', link: linkIn(req) });
  res.json({ success: true, options });
});

const setup = route(async (req, res) => {
  const question = take(req, 'setup');
  const passkey = await saveNew(req.body.answer, question, {
    link: question.link.name, by: question.link.by,
    stillGood: () => { if (linkIn(req).name !== question.link.name) throw new Refusal('link-not-good'); },
  });
  await finalizeAuthenticatedSession(req, ownerKey(), { passkey });
  res.json({ success: true, passkey: passkey.n });
});

// ── Settings: the owner alone ─────────────────────────────────────────────────────────────────────────────────────────

const list = route((req, res) => {
  res.json({
    success: true,
    most: MOST,
    passkeys: live().map(({ n, by, link: cameBy, added, lastUsed, synced, keptIn }) => ({
      n, by, how: howAdded({ link: cameBy, by }), added, lastUsed, synced, keptIn,
      thisSession: Boolean(req.session.passkey) && req.session.passkey.n === n,
    })),
  });
});

/** What the owner's Nostr key signs, for the two things it can approve. The server compares the text whole. */
const TEXTS = {
  first: () => `Add a passkey to ${address().origin}`,
  remove: ({ passkey }) => `Remove passkey ${passkey} from ${address().origin}`,
};

/** Whether this is the owner's Nostr signature for what this question asked, under the text that says so. */
function signedFor(question, event) {
  return verifyLoginEvent(event, { challenge: question.challenge, expectedPubkey: ownerKey() }).ok && event.content === TEXTS[question.purpose](question);
}

const APPROVALS = new Set(['first', 'add', 'link', 'remove']);

const approveOptions = route(async (req, res) => {
  const { to, passkey } = req.body;
  if (!APPROVALS.has(to)) throw new Refusal('not-accepted');
  const known = live();
  if (to === 'first') noneYet();
  else if (to === 'remove' ? !known.some((p) => p.n === passkey) : known.length === 0) throw new Refusal('no-passkey');
  const options = await verify().approvalOptions({ siteId: address().siteId, known });
  const question = { purpose: to, challenge: options.challenge, ...(to === 'remove' ? { passkey } : {}) };
  wait(req, question);
  res.json({ success: true, options, ...(Object.hasOwn(TEXTS, to) ? { text: TEXTS[to](question) } : {}) });
});

/** An approval adds another passkey, and the owner's Nostr signature a first one. `by` is null for the signature. */
const addOptions = route(async (req, res) => {
  const { approval, event } = req.body;
  let by = null;
  if (event === undefined) {
    const { n, mark } = await approvedBy(approval, take(req, 'add'));
    by = { n, mark };
  } else {
    if (!signedFor(take(req, 'first'), event)) throw new Refusal('not-accepted');
    noneYet();
  }
  res.json({ success: true, options: await askForNew(req, { purpose: 'new', by }) });
});

const add = route(async (req, res) => {
  const question = take(req, 'new');
  const { by } = question;
  const { n } = await saveNew(req.body.answer, question, {
    link: null, by: by === null ? null : by.n,
    stillGood: () => {
      if (by === null) noneYet();
      else if (!files().store.stands(by, ownerKey(), address().origin)) throw new Refusal('not-accepted');
    },
  });
  res.json({ success: true, passkey: n });
});

const link = route(async (req, res) => {
  const by = await approvedBy(req.body.approval, take(req, 'link'));
  roomForOneMore();
  const { origin, owner } = here();
  const { links, audit } = files();
  audit.write('link-made', { by: by.n, reason: 'by-passkey' });
  const { url, expires } = links.make({ owner, address: origin, by });
  res.json({ success: true, url, expires });
});

const remove = route(async (req, res) => {
  const { passkey, approval, event } = req.body;
  const question = take(req, 'remove');
  if (question.passkey !== passkey) throw new Refusal('not-accepted');
  let how = { reason: 'by-nostr-key' };
  if (event === undefined) how = { by: (await approvedBy(approval, question)).n, reason: 'by-passkey' };
  else if (!signedFor(question, event)) throw new Refusal('not-accepted');
  const { store, audit } = files();
  if (store.remove(passkey)) audit.note('removed', { passkey, ...how });
  res.json({ success: true, passkey, left: live().length });
});

/** With passkeys off the owner's guard is passed over too, so the route answers as one that isn't there. */
const ownerOnly = (req, res, next) => (isOn() ? requireOwnerOnly(req, res, next) : next('route'));

function register(app) {
  app.post(`${AT}/sign-in/options`, signInOptions);
  app.post(`${AT}/sign-in`, signIn);
  app.post(`${AT}/setup/options`, setupOptions);
  app.post(`${AT}/setup`, setup);
  app.get(`${AT}/list`, ownerOnly, list);
  app.post(`${AT}/approve/options`, ownerOnly, approveOptions);
  app.post(`${AT}/add/options`, ownerOnly, addOptions);
  app.post(`${AT}/add`, ownerOnly, add);
  app.post(`${AT}/link`, ownerOnly, link);
  app.post(`${AT}/remove`, ownerOnly, remove);
}

module.exports = { AT, register, passkeyBody };
