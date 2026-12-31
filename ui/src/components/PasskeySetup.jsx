import { useEffect, useRef, useState } from 'react';
import { WORDS } from '@tapestry/brainHomeWords';
import { refusalOf } from '@tapestry/passkeyPages';
import { askBrain, canUsePasskeys, makePasskey } from '../utils/passkeys';

const L = WORDS.passkeys.link;
const SAYS = {
  cancelled: L.cancelled,
  deadLink: L.dead,
  already: L.already,
  tooMany: WORDS.passkeys.card.tenAlready,
  notReached: WORDS.admins.refusals.notReached,
};

/** What the sign-in page shows at the address of a one-time link: one press adds a passkey, and signs the owner in.
 * `onSaved` is for a passkey that was saved when the answer that says so, and signs in, was lost. */
export default function PasskeySetup({ secret, host, onDone, onSaved }) {
  const can = canUsePasskeys();
  const [busy, setBusy] = useState(false);
  const [says, setSays] = useState(null);
  const [dead, setDead] = useState(false);
  const button = useRef(null);
  const message = useRef(null);
  const unanswered = useRef(false); // the last step was sent, and nothing came back

  // A button that is off loses the focus. It takes it back when the press is over, or the message does when it is gone.
  useEffect(() => { if (says && !busy) (dead ? message : button).current?.focus(); }, [says, busy, dead]);

  /** Why no passkey was added, or null. */
  async function add() {
    const first = await askBrain('/setup/options', { secret });
    const refused = refusalOf(first);
    if (refused) return refused;
    const { answer, why } = await makePasskey(first.body.options);
    if (why) return why;
    const last = refusalOf(await askBrain('/setup', { secret, answer }));
    unanswered.current = last === 'notReached';
    return last;
  }

  async function onAdd() {
    setBusy(true);
    setSays(WORDS.passkeys.signIn.waiting);
    const why = await add();
    // In both the page is left, so the button stays off.
    if (!why) { onDone(); return; }
    if (why === 'deadLink' && unanswered.current) { onSaved(); return; } // What used the link up was that last step.
    setBusy(false);
    setDead(why === 'deadLink');
    setSays(SAYS[why] || WORDS.passkeys.signIn.unavailable);
  }

  return (
    <>
      <h1 className="bs-login-error-title">{L.heading}</h1>
      <p className="bs-login-error-message">{L.sentenceBefore}<strong>{host}</strong>{L.sentenceAfter}</p>
      {!can && <p className="bs-login-error-message">{L.browserCant}</p>}
      {says && <p ref={message} className="bs-login-error-message" role="status" tabIndex={dead ? -1 : undefined}>{says}</p>}
      {can && !dead && <button ref={button} className="bs-login-error-btn" disabled={busy} onClick={onAdd}>{L.button}</button>}
    </>
  );
}
