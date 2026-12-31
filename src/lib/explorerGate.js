/**
 * The Explorer's own role check, the gate (story tapestry-explorer-read/1, ADR tapestry-explorer-read/0001 Decision 3).
 *
 * The gate is a plain value. Each transition is a pure function: it returns a new gate and leaves the one it was given
 * as it was. A check starts exactly when `checkNumber` rises, so the page keys the effect that sends the role check on
 * that number alone.
 *
 * Its fields:
 * - `state`: checking, failed, signed-out, refused, owner, admin or signed-out-during-visit. The page shows X21 in
 *   checking, X212 in failed, X26 in signed-out and X29 in signed-out-during-visit.
 * - `pubkey` and `classification`: what the last answered check named, or null.
 * - `stood`: whether the reader last stood in the page as the owner or an admin.
 * - `checkNumber`: the number of the latest check started, 1 at the start. `checkRunning`: whether that check runs.
 *   `checkWaiting`: whether one more check waits for it.
 * - `signIn`: none, pending while login() runs, then waiting or running for the sign-in's own check.
 *
 * Pure CJS, zero requires. Imported by the browser through the `@tapestry/explorerGate` alias in ui/vite.config.js.
 */

'use strict';

// The two roles that open the Explorer.
const ENTERS = ['owner', 'admin'];

function initialGate() {
  return {
    state: 'checking',
    pubkey: null,
    classification: null,
    stood: false,
    checkNumber: 1,
    checkRunning: true,
    checkWaiting: false,
    signIn: 'none',
  };
}

// Reads one answer of the role check for onCheckDone. A network failure passes a null status. A private instance answers
// a visitor's check with 401, as it answers their every read, where a public one says `unauthenticated`.
function classify(status, body, parseFailed) {
  const failed = { state: 'failed', pubkey: null, classification: null };
  const signedOut = { state: 'signed-out', pubkey: null, classification: null };
  if (status === 401) return signedOut;
  if (status !== 200 || parseFailed || !body || typeof body !== 'object' || body.success !== true) return failed;
  const { classification, pubkey } = body;
  if (typeof classification !== 'string' || !classification) return failed;
  if (classification === 'unauthenticated') return signedOut;
  if (typeof pubkey !== 'string' || !pubkey) return failed;
  return { state: ENTERS.includes(classification) ? classification : 'refused', pubkey, classification };
}

// Starts a check. One that starts while the state is failed shows X21, so the state moves to checking.
function startCheck(gate) {
  return {
    ...gate,
    state: gate.state === 'failed' ? 'checking' : gate.state,
    checkNumber: gate.checkNumber + 1,
    checkRunning: true,
    checkWaiting: false,
  };
}

// Starts a check, or makes it the one waiting check while another runs.
function askCheck(gate) {
  return gate.checkRunning ? { ...gate, checkWaiting: true } : startCheck(gate);
}

// A check that fails while the gate holds a classification says nothing against it, so the page stays as it was. That is
// a sign-out's check, or one that waited and started on the answer the check before it gave (ADR Amendment 3).
function unlessItFailed(gate, answer) {
  if (answer.state !== 'failed' || !gate.classification) return answer;
  return { state: gate.state, pubkey: gate.pubkey, classification: gate.classification };
}

// Applies the answer of check `number`, ends the sign-in whose check this was, and starts the waiting check. An answer
// whose number is not the running check's changes nothing.
function onCheckDone(gate, number, answered) {
  if (!gate.checkRunning || number !== gate.checkNumber) return gate;
  const answer = unlessItFailed(gate, answered);
  const stood = answer.state === 'refused' ? false : ENTERS.includes(answer.state) || gate.stood;
  const state = answer.state === 'signed-out' && gate.stood ? 'signed-out-during-visit' : answer.state;
  const signIn = gate.signIn === 'running' ? 'none' : gate.signIn;
  const next = { ...gate, state, pubkey: answer.pubkey, classification: answer.classification, stood, checkRunning: false, signIn };
  if (!gate.checkWaiting) return next;
  return { ...startCheck(next), signIn: signIn === 'waiting' ? 'running' : signIn };
}

// X212's "Try again" and the frame's "Sign out" once logout() settles, which it does only when it failed. Either reason asks for one check.
function onTrigger(gate, reason) {
  return askCheck(gate);
}

// The page's "Sign in" was pressed and login() runs. No check starts yet.
function onSignInStart(gate) {
  return gate.signIn === 'none' ? { ...gate, signIn: 'pending' } : gate;
}

// login() resolved (ok) or threw. A resolved sign-in asks for its own check. A thrown one ends and starts none.
function onSignInEnd(gate, ok) {
  if (gate.signIn !== 'pending') return gate;
  if (!ok) return { ...gate, signIn: 'none' };
  return { ...askCheck(gate), signIn: gate.checkRunning ? 'waiting' : 'running' };
}

// An Explorer read's HTTP status. The gate reads the status alone. A 401 moves the page to X29. A 403 refuses the
// reader, keeps the pubkey so "Sign out" stays, and asks for one check. A status counts only while the state is owner or
// admin, since the page drops an answer that arrives after it left those states.
function onReadStatus(gate, status) {
  if (!ENTERS.includes(gate.state)) return gate;
  if (status === 401) return { ...gate, state: 'signed-out-during-visit', pubkey: null, classification: null };
  if (status === 403) return askCheck({ ...gate, state: 'refused', classification: null, stood: false });
  return gate;
}

// True exactly when the state moves into owner or admin from another state. The names read starts then.
function opensTable(before, after) {
  return ENTERS.includes(after.state) && after.state !== before.state;
}

// The account menu's user: AuthContext's user when it holds the gate's pubkey, else the pubkey with no profile. Either
// way it carries the gate's classification. Null while the gate holds no pubkey, so no account control shows.
function menuUser(gate, authUser) {
  if (!gate.pubkey) return null;
  const user = authUser && authUser.pubkey === gate.pubkey ? authUser : { pubkey: gate.pubkey, profile: null };
  return { ...user, classification: gate.classification };
}

module.exports = {
  initialGate,
  classify,
  onCheckDone,
  onTrigger,
  onSignInStart,
  onSignInEnd,
  onReadStatus,
  opensTable,
  menuUser,
};
