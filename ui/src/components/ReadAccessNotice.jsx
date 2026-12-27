import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { onReadAccessSaved, sayReadAccessSaved } from '../utils/readAccessSaved';
import './ReadAccessNotice.css';

/**
 * The owner's notice on a brain that an upgrade left public (ADR security-auth-exposure/0012), with the one thing to do
 * about it. Mounted once, in main.jsx, so it stands on every page. It asks the server only for the owner, shows only
 * while the server says that the mark stands, and can't be dismissed: saving either choice ends the mark. After a save it
 * goes by the mode in force. When the save's answer doesn't come, or names no mode, it asks for the mode once, since the
 * save may have gone through. A save in Settings (pages/settings/ReadAccessSwitch.jsx) ends the notice at once, and the
 * control there hears of a save made here (ADR security-auth-exposure/0015).
 */

const ROUTE = '/api/read-access';
const WORDS = {
  open: 'This brain is open to anyone with its address.',
  saved: 'This brain is now private.',
  failed: "That didn't work. The brain is still open.",
};

/** The server's answer about who may read. A refusal holds neither a mode nor a mark; no answer throws. */
async function ask(options) {
  return (await fetch(ROUTE, { cache: 'no-store', ...options })).json();
}

/** The mode an answer names, or undefined when there is no answer or it names none. */
async function modeFrom(options) {
  try { return (await ask(options)).mode; } catch { return undefined; }
}

export default function ReadAccessNotice() {
  const { user } = useAuth();
  const isOwner = user?.classification === 'owner';
  const [says, setSays] = useState(null); // a key of WORDS, or null while there is nothing to say
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOwner) return undefined;
    let current = true;
    ask()
      .then((answer) => { if (current) setSays(answer.leftPublicByUpgrade === true ? 'open' : null); })
      .catch(() => { /* no answer, so nothing to say; the next page load asks again */ });
    // Either choice ends the mark, so an answer that is still on its way is out of date.
    const stop = onReadAccessSaved(() => { current = false; setSays(null); });
    return () => { current = false; stop(); };
  }, [isOwner]);

  async function makePrivate() {
    setSaving(true);
    const answered = await modeFrom({
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'private' }),
    });
    const saved = (answered ?? await modeFrom()) === 'private';
    if (saved) sayReadAccessSaved(); // this notice hears it too, so its own words come after
    setSays(saved ? 'saved' : 'failed');
    setSaving(false);
  }

  if (!isOwner || !says) return null;
  return (
    <div className="bs-read-access-notice" role="status">
      <span>{WORDS[says]}</span>
      {says !== 'saved' && (
        <button type="button" className="bs-read-access-notice-btn" disabled={saving} onClick={makePrivate}>Make it private</button>
      )}
    </div>
  );
}
