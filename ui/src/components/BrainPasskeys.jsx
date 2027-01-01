import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { WORDS } from '@tapestry/brainHomeWords';
import { dayOf, refusalOf } from '@tapestry/passkeyPages';
import { useAuth } from '../context/AuthContext';
import { waitForNostr } from '../utils/nip07';
import { approveWithPasskey, askBrain, canUsePasskeys, makePasskey } from '../utils/passkeys';
import '../pages/brain-home/brain.css';

const C = WORDS.passkeys.card;
const HEADING = 'heading';
/** How long after it was asked a question for a new passkey can still wait for one more press. The server's own limit is
 * five minutes, and a passkey made after that would be on the device and not in the brain. */
const KEPT_FOR = 4 * 60 * 1000;

const canWait = (question) => Boolean(question) && Date.now() - question.askedAt < KEPT_FOR;

/** What an outcome says, and whether it goes in the line for what went wrong. */
const SAYS = {
  cancelled: C.cancelled,
  gone: C.cancelled,
  notFirst: C.notFirst,
  removed: C.cancelled,
  already: WORDS.passkeys.link.already,
  tooMany: C.tenAlready,
};
const WRONG = {
  signedOut: WORDS.admins.refusals.signedOut,
  notOwner: WORDS.admins.refusals.notOwner,
  notReached: WORDS.admins.refusals.notReached,
  unavailable: WORDS.passkeys.signIn.unavailable,
};

/** An approval for one thing, as { approval }, or { why } there is none. */
async function approve(asked) {
  const first = await askBrain('/approve/options', asked);
  const why = refusalOf(first);
  if (why) return { why };
  const approval = await approveWithPasskey(first.body.options);
  return approval ? { approval } : { why: 'cancelled' };
}

/** The owner's Nostr signature under the server's text for one thing, as { event }, or { why } there is none. */
async function sign(asked, ownerPubkey) {
  const first = await askBrain('/approve/options', asked);
  const why = refusalOf(first);
  if (why) return { why };
  try {
    if (await window.nostr.getPublicKey() !== ownerPubkey) return { why: 'cancelled' };
    const event = await window.nostr.signEvent({
      kind: 22242,
      created_at: Math.floor(Date.now() / 1000),
      tags: [['challenge', first.body.options.challenge]],
      content: first.body.text,
      pubkey: ownerPubkey,
    });
    return { event };
  } catch {
    return { why: 'cancelled' };
  }
}

/** One passkey: its name, dates and marks with Remove, or in their place the question that Remove asks. */
function PasskeyRow({ row, only, byPasskey, byNostr, busy, onRemove, placeFocus }) {
  const id = useId();
  const [asking, setAsking] = useState(false);
  const back = useRef(false);
  const question = useRef(null);
  const opener = useRef(null);

  // The question takes the focus when it opens, and Remove takes it back when the passkey is kept.
  useEffect(() => {
    if (asking) question.current?.focus();
    else if (back.current) opener.current?.focus();
    back.current = asking;
  }, [asking]);

  const keep = () => { if (!busy) setAsking(false); };
  const name = `${C.name}${row.n}`;

  if (!asking) {
    return (
      <li className="brain-lately-item brain-admin-row" data-passkey={row.n}>
        <div className="brain-admin-who">
          <div className="brain-lately-name" id={`${id}name`}>{name}</div>
          <div className="brain-lately-who brain-passkey-dates">
            <div>
              <span>{C.added}{dayOf(row.added)}</span>
              {row.lastUsed && <>{' '}<span>{C.lastUsed}{dayOf(row.lastUsed)}</span></>}
            </div>
          </div>
          <div className="brain-lately-who">{C.how[row.how]}</div>
          <div className="brain-lately-who">{row.synced ? C.syncs : C.stays}</div>
          {row.thisSession && <div className="brain-lately-who">{C.thisOne}</div>}
        </div>
        {(byPasskey || byNostr) && (
          <button
            type="button"
            id={`${id}remove`}
            ref={(el) => { opener.current = el; placeFocus(row.n, el); }}
            className="brain-connect-link brain-text-button"
            aria-labelledby={`${id}remove ${id}name`}
            aria-disabled={busy || undefined}
            onClick={() => { if (!busy) setAsking(true); }}
          >
            {C.remove}
          </button>
        )}
      </li>
    );
  }
  return (
    <li className="brain-lately-item brain-admin-row" data-passkey={row.n}>
      <div
        className="brain-admin-ask"
        role="group"
        tabIndex={-1}
        ref={(el) => { question.current = el; placeFocus(row.n, el); }}
        aria-labelledby={`${id}question`}
        aria-describedby={`${id}effect`}
        onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); keep(); } }}
      >
        <p className="brain-lately-name" id={`${id}question`}>{C.questionBefore}<span id={`${id}name`}>{name}</span>{C.questionAfter}</p>
        <div id={`${id}effect`}>
          <p className="brain-lately-who">{C.effect}</p>
          {only && <p className="brain-lately-who">{byNostr && byPasskey ? C.only : C.onlyAskLink}</p>}
        </div>
        <div className="brain-admin-choices">
          {byPasskey && (
            <button
              type="button"
              id={`${id}yes`}
              className="brain-connect-copy"
              aria-labelledby={`${id}yes ${id}name`}
              aria-disabled={busy || undefined}
              onClick={() => onRemove(row.n, () => approve({ to: 'remove', passkey: row.n }))}
            >
              {C.remove}
            </button>
          )}
          <button
            type="button"
            id={`${id}keep`}
            className="brain-connect-link brain-text-button"
            aria-labelledby={`${id}keep ${id}name`}
            aria-disabled={busy || undefined}
            onClick={keep}
          >
            {C.keep}
          </button>
          {byNostr && (
            <button
              type="button"
              className="brain-connect-link brain-text-button"
              aria-disabled={busy || undefined}
              onClick={() => onRemove(row.n, (owner) => sign({ to: 'remove', passkey: row.n }, owner))}
            >
              {C.useNostr}
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

/** A one-time link with Copy, under the sentence that says what it can do. It takes the focus when it is made. */
function LinkMade({ url }) {
  const id = useId();
  const box = useRef(null);
  const [copy, setCopy] = useState(null); // null, 'copied' or 'failed'

  useEffect(() => { box.current?.focus(); }, []);

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopy('copied');
    } catch {
      setCopy('failed');
    }
  }

  return (
    <div className="brain-admin-ask" role="group" tabIndex={-1} ref={box} aria-labelledby={`${id}sentence`}>
      <p className="brain-lately-who" id={`${id}sentence`}>{C.linkSentence}</p>
      <p><code className="brain-connect-address">{url}</code></p>
      <div className="brain-admin-choices">
        <button type="button" className="brain-connect-copy" onClick={onCopy}>
          {copy === 'copied' ? WORDS.connect.copied : WORDS.connect.copy}
        </button>
        {copy === 'failed' && <span className="brain-inline-error" role="alert">{C.copyFailed}</span>}
      </div>
    </div>
  );
}

/** The owner's passkeys, as a card in a brain's Settings, while the install takes passkeys (story #36). */
export default function BrainPasskeys() {
  const { user, passkeys } = useAuth() || {};
  return passkeys && user && user.classification === 'owner' ? <Passkeys ownerPubkey={user.pubkey} /> : null;
}

function Passkeys({ ownerPubkey }) {
  const id = useId();
  const [list, setList] = useState(null); // { rows, most }, null until it has been read
  const [reading, setReading] = useState(true);
  const [unread, setUnread] = useState(null); // why the last read failed
  const [busy, setBusy] = useState(false);
  const [says, setSays] = useState(null);
  const [wrong, setWrong] = useState(null);
  const [link, setLink] = useState(null); // { url, expires }
  const [signer, setSigner] = useState(null); // whether this browser has a Nostr signer, null until it is known
  const latest = useRef(0);
  const running = useRef(false);
  const kept = useRef(null); // a question for a new passkey that waits for one more press: { options, askedAt }
  const heading = useRef(null);
  const places = useRef(new Map());
  const wanted = useRef(null); // where the focus goes once the next rows are drawn
  const byPasskey = canUsePasskeys();
  const isFirst = list?.rows.length === 0;

  const placeFocus = useCallback((n, el) => {
    if (el) places.current.set(n, el);
    else places.current.delete(n);
  }, []);

  /** Reads the list; → whether it was read. Only the newest read is drawn. */
  const read = useCallback(async () => {
    const mine = (latest.current += 1);
    const answer = await askBrain('/list');
    const why = refusalOf(answer);
    if (mine === latest.current) {
      setReading(false);
      setUnread(why && (WRONG[why] || WRONG.unavailable));
      if (!why) setList({ rows: answer.body.passkeys, most: answer.body.most });
    }
    return !why;
  }, []);

  useEffect(() => {
    read();
    return () => { latest.current += 1; };
  }, [read]);

  useEffect(() => {
    let here = true;
    waitForNostr().then((nostr) => { if (here) setSigner(Boolean(nostr)); });
    return () => { here = false; };
  }, []);

  useEffect(() => {
    const to = wanted.current;
    if (!to) return;
    wanted.current = null;
    (to === HEADING ? heading.current : places.current.get(to))?.focus();
  }, [list]);

  // A link that has run out leaves the page.
  useEffect(() => {
    if (!link) return undefined;
    const timer = setTimeout(() => setLink(null), Math.max(0, Date.parse(link.expires) - Date.now()));
    return () => clearTimeout(timer);
  }, [link]);

  /** Runs one step at a time. `step` answers why it did not work, or null. */
  async function run(waiting, step) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setWrong(null);
    setSays(waiting);
    const why = await step();
    running.current = false;
    setBusy(false);
    if (!why) return;
    setSays(WRONG[why] ? null : SAYS[why]);
    setWrong(WRONG[why] || null);
    if (why === 'gone' || why === 'notFirst' || why === 'tooMany') read();
  }

  /**
   * The question for a new passkey as { options, askedAt }: the one that waits, or a new one after an approval. With no
   * passkey to approve it, the owner's Nostr key does.
   */
  async function askForNew() {
    const waits = kept.current;
    kept.current = null;
    if (canWait(waits)) return waits;
    const { why, ...proof } = await (isFirst ? sign({ to: 'first' }, ownerPubkey) : approve({ to: 'add' }));
    if (why) return { why };
    const askedAt = Date.now();
    const next = await askBrain('/add/options', proof);
    const refused = refusalOf(next);
    return refused ? { why: refused } : { options: next.body.options, askedAt };
  }

  let none = C.none;
  if (!byPasskey) none = C.browserCant;
  else if (signer === false) none = C.noSigner;
  const askedToAdd = isFirst ? C.signThenMake : C.approveThenMake;
  const onAdd = () => run(canWait(kept.current) ? WORDS.passkeys.signIn.waiting : askedToAdd, async () => {
    const { options, askedAt, why } = await askForNew();
    if (why) return why;
    // The device waits no longer than the server does.
    const made = await makePasskey({ ...options, timeout: options.timeout - (Date.now() - askedAt) });
    if (made.why) {
      // Some browsers let a page ask only right after a press, and refuse this second ask. The question has not been
      // answered, so the next press on the button can still answer it.
      if (made.why === 'cancelled') kept.current = { options, askedAt };
      return made.why;
    }
    const refused = refusalOf(await askBrain('/add', { answer: made.answer }));
    if (refused) return refused;
    setSays(WORDS.admins.added);
    await read();
    return null;
  });

  const onMakeLink = () => run(WORDS.passkeys.signIn.waiting, async () => {
    kept.current = null; // the server holds one question at a time
    const { approval, why } = await approve({ to: 'link' });
    if (why) return why;
    const answer = await askBrain('/link', { approval });
    const refused = refusalOf(answer);
    if (refused) return refused;
    setSays(null);
    setLink({ url: answer.body.url, expires: answer.body.expires });
    return null;
  });

  const onRemove = (n, prove) => run(WORDS.passkeys.signIn.waiting, async () => {
    kept.current = null;
    const { why, ...proof } = await prove(ownerPubkey);
    const refused = why || refusalOf(await askBrain('/remove', { passkey: n, ...proof }));
    // One that was removed elsewhere in the meantime is as gone as one removed here.
    if (refused && refused !== 'gone') return refused;
    const at = list.rows.findIndex((r) => r.n === n);
    const rows = list.rows.filter((r) => r.n !== n);
    wanted.current = (rows[at] || rows[at - 1])?.n ?? HEADING;
    setList({ ...list, rows });
    setLink(null); // a link doesn't outlive the passkey that approved it
    setSays(C.removed);
    // One that opened this session took it along. A full page load, so that every provider asks again as a visitor.
    if (list.rows[at]?.thisSession) window.location.replace('/sign-in');
    return null;
  });

  async function onLookAgain() {
    if (reading) return;
    setReading(true);
    wanted.current = HEADING;
    if (!(await read())) wanted.current = null;
  }

  const rows = list?.rows;
  const full = Boolean(rows) && rows.length >= list.most;
  return (
    <section className="bss-card brain-admins brain-passkeys" aria-labelledby={`${id}heading`}>
      <h2 className="bss-card-header" id={`${id}heading`} ref={heading} tabIndex={-1}>{C.heading}</h2>
      <p className="bss-card-body brain-admins-sentence">{C.sentence}</p>
      {unread && (
        <div className="brain-admins-unread">
          <p className="brain-inline-error" role="alert">{unread}</p>
          <button type="button" className="brain-connect-copy" aria-disabled={reading || undefined} onClick={onLookAgain}>{WORDS.lookAgain}</button>
        </div>
      )}
      {rows?.length > 0 && (
        <ul className="brain-lately-list" aria-labelledby={`${id}heading`}>
          {rows.map((row) => (
            <PasskeyRow
              key={row.n}
              row={row}
              only={rows.length === 1}
              byPasskey={byPasskey}
              byNostr={signer}
              busy={busy}
              onRemove={onRemove}
              placeFocus={placeFocus}
            />
          ))}
        </ul>
      )}
      {isFirst && <p className="brain-status">{none}</p>}
      {full && <p className="brain-status">{C.tenAlready}</p>}
      <p className="brain-status" role="status">{says}</p>
      {wrong && <p className="brain-inline-error" role="alert">{wrong}</p>}
      {link && <LinkMade key={link.url} url={link.url} />}
      {byPasskey && rows && !full && (signer || !isFirst) && (
        <div className="brain-admin-choices">
          <button type="button" className="brain-action" aria-disabled={busy || undefined} onClick={onAdd}>{C.add}</button>
          {!isFirst && <button type="button" className="brain-connect-copy" aria-disabled={busy || undefined} onClick={onMakeLink}>{C.makeLink}</button>}
        </div>
      )}
    </section>
  );
}
