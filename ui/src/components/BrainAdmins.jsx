import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { nip19 } from 'nostr-tools';
import { WORDS } from '@tapestry/brainHomeWords';
import { hexOf, refusedBeforeSending, refusalOf, rowsOf, rowNear } from '@tapestry/brainAdmins';
import { useAuth } from '../context/AuthContext';
import '../pages/brain-home/brain.css';

const A = WORDS.admins;
const FIELD = 'field';
const HEADING = 'heading';

/** One call as { reached, status, body }. An answer that is not JSON comes from something in front of the brain. */
async function ask(url, body) {
  try {
    const res = await fetch(url, body && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    if (!json || typeof json !== 'object') return { reached: false };
    return { reached: true, status: res.status, body: json };
  } catch {
    return { reached: false };
  }
}

/** One admin: the name and the short key with Remove, or in their place the question that Remove asks. */
function AdminRow({ row, onRemove, placeFocus }) {
  const id = useId();
  const [asking, setAsking] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [refusal, setRefusal] = useState(null);
  const back = useRef(false);
  const question = useRef(null);
  const opener = useRef(null);

  // The question takes the focus when it opens, and Remove takes it back when the admin is kept.
  useEffect(() => {
    if (asking) question.current?.focus();
    else if (back.current) opener.current?.focus();
    back.current = asking;
  }, [asking]);

  function keep() {
    if (removing) return;
    setRefusal(null);
    setAsking(false);
  }

  async function remove() {
    if (removing) return;
    setRefusal(null);
    setRemoving(true);
    const why = await onRemove(row.pubkey);
    setRemoving(false);
    if (why) setRefusal(why);
  }

  const name = row.name
    ? <bdi>{row.name}</bdi>
    : <span className="brain-admin-key">{row.short}</span>;

  if (!asking) {
    return (
      <li className="brain-lately-item brain-admin-row" data-admin={row.pubkey}>
        <div className="brain-admin-who">
          <div className="brain-lately-name" id={`${id}name`}>{name}</div>
          {row.name && <div className="brain-lately-who brain-admin-key" id={`${id}key`}>{row.short}</div>}
        </div>
        <button
          type="button"
          id={`${id}remove`}
          ref={(el) => { opener.current = el; placeFocus(row.pubkey, el); }}
          className="brain-connect-link brain-text-button"
          aria-labelledby={`${id}remove ${id}name`}
          aria-describedby={row.name ? `${id}key` : undefined}
          onClick={() => setAsking(true)}
        >
          {A.remove}
        </button>
      </li>
    );
  }
  return (
    <li className="brain-lately-item brain-admin-row" data-admin={row.pubkey}>
      <div
        className="brain-admin-ask"
        role="group"
        tabIndex={-1}
        ref={(el) => { question.current = el; placeFocus(row.pubkey, el); }}
        aria-labelledby={`${id}question`}
        aria-describedby={`${id}effect`}
        onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); keep(); } }}
      >
        <p className="brain-lately-name" id={`${id}question`}>{A.questionBefore}<span id={`${id}name`}>{name}</span>{A.questionAfter}</p>
        {row.name && <p className="brain-lately-who brain-admin-key">{row.short}</p>}
        <p className="brain-lately-who" id={`${id}effect`}>{A.effect}</p>
        {refusal && <p className="brain-inline-error" role="alert">{A.refusals[refusal]}</p>}
        <div className="brain-admin-choices">
          <button
            type="button"
            id={`${id}yes`}
            className="brain-connect-copy"
            aria-labelledby={`${id}yes ${id}name`}
            aria-disabled={removing || undefined}
            onClick={remove}
          >
            {removing ? A.removing : A.remove}
          </button>
          <button
            type="button"
            id={`${id}keep`}
            className="brain-connect-link brain-text-button"
            aria-labelledby={`${id}keep ${id}name`}
            aria-disabled={removing || undefined}
            onClick={keep}
          >
            {A.keep}
          </button>
        </div>
      </div>
    </li>
  );
}

/**
 * The admins of a brain, for its owner: a field that adds a key, and the list with Remove. Connect has it in step 2,
 * with the field first and the steps that follow, its children, before the list; Settings has it as a card, where the
 * heading comes first.
 */
export default function BrainAdmins({ onConnect = false, children = null }) {
  const { user } = useAuth() || {};
  const isOwner = Boolean(user && user.classification === 'owner');
  return isOwner ? <Admins ownerPubkey={user.pubkey} onConnect={onConnect}>{children}</Admins> : null;
}

function Admins({ ownerPubkey, onConnect, children }) {
  const id = useId();
  const [value, setValue] = useState('');
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const [refusal, setRefusal] = useState(null);
  const [rows, setRows] = useState(null); // null until the list has been read
  const [reading, setReading] = useState(true);
  const [unread, setUnread] = useState(null); // why the last read failed
  const [listSays, setListSays] = useState(null);
  const now = useRef(null); // the rows on screen, for answers that come back later
  const latest = useRef(0);
  const busy = useRef(false);
  const field = useRef(null);
  const heading = useRef(null);
  const places = useRef(new Map());
  const wanted = useRef(null); // where the focus goes once the next rows are drawn

  const placeFocus = useCallback((pubkey, el) => {
    if (el) places.current.set(pubkey, el);
    else places.current.delete(pubkey);
  }, []);

  /** Draws `next`. If the row that holds the focus is not in it, the focus goes to a neighbour, or to the field. */
  const draw = useCallback((next) => {
    const before = now.current || [];
    const held = document.activeElement?.closest?.('[data-admin]')?.getAttribute('data-admin');
    if (held && before.some((r) => r.pubkey === held) && !next.some((r) => r.pubkey === held)) {
      wanted.current = rowNear(before, next, held) || FIELD;
    }
    now.current = next;
    setRows(next);
  }, []);

  useEffect(() => {
    const to = wanted.current;
    if (!to) return;
    wanted.current = null;
    const el = to === FIELD ? field.current : to === HEADING ? heading.current : places.current.get(to);
    el?.focus();
  }, [rows]);

  /** Reads the list. Only the newest read is drawn; each caller gets the rows its own read found, or null. */
  const read = useCallback(async () => {
    const mine = (latest.current += 1);
    setReading(true);
    const answer = await ask('/api/admin/list');
    const why = refusalOf(answer);
    const list = why === null && Array.isArray(answer.body.admins)
      ? rowsOf(answer.body.admins, { ownerPubkey, encodeNpub: nip19.npubEncode })
      : null;
    if (mine === latest.current) {
      setReading(false);
      setUnread(list ? null : ['signedOut', 'notOwner'].includes(why) ? A.refusals[why] : A.unread);
      if (list) draw(list);
    }
    return list;
  }, [ownerPubkey, draw]);

  useEffect(() => {
    read();
    return () => { latest.current += 1; };
  }, [read]);

  async function onLookAgain() {
    if (reading) return;
    setListSays(null);
    if (document.activeElement?.closest?.('[data-look-again]')) wanted.current = HEADING;
    if (!(await read())) wanted.current = null;
  }

  async function onAdd(e) {
    e.preventDefault();
    field.current?.focus(); // first, because a second click on the button has taken the focus
    if (busy.current) return;
    setAdded(false);
    setRefusal(null);
    setListSays(null);
    const early = refusedBeforeSending(value);
    if (early) {
      setRefusal(early);
      return;
    }
    busy.current = true;
    setAdding(true);
    const answer = await ask('/api/admin/add', { identifier: value.trim() });
    let why = refusalOf(answer);
    // A launched brain has its owner's key on the list already, so for that key too the server says "already an admin".
    if (why === 'alreadyAdmin' && hexOf(value, nip19.decode) === String(ownerPubkey).toLowerCase()) why = 'ownKey';
    busy.current = false;
    setAdding(false);
    if (why) {
      setRefusal(why);
      if (why === 'alreadyAdmin') read();
      return;
    }
    setValue('');
    setAdded(true);
    if (now.current) {
      const seen = new Set(now.current.map((r) => r.pubkey));
      const extra = rowsOf([{ pubkey: answer.body.pubkey }], { ownerPubkey, encodeNpub: nip19.npubEncode });
      draw([...now.current, ...extra.filter((r) => !seen.has(r.pubkey))]);
    }
    read(); // brings the name
  }

  /** Answers why the admin is still there, or null when it is gone and its row with it. */
  async function onRemove(pubkey) {
    setAdded(false);
    setListSays(null);
    const why = refusalOf(await ask('/api/admin/remove', { pubkey }));
    if (why && why !== 'alreadyRemoved') return why;
    const list = await read();
    if (list && list.some((r) => r.pubkey === pubkey)) return 'stillAdmin';
    if (now.current?.some((r) => r.pubkey === pubkey)) draw(now.current.filter((r) => r.pubkey !== pubkey));
    setListSays(why ? A.refusals.alreadyRemoved : A.removed);
    return null;
  }

  // Connect with a line has steps left after the add. Settings has none, nor does Connect where no line is given.
  const stepsLeft = onConnect && Boolean(children);
  const wrong = refusal && !['signedOut', 'notOwner', 'notSaved', 'notReached'].includes(refusal);
  const form = (
    <form className="brain-search-form brain-key-form" onSubmit={onAdd} noValidate>
      <label className="brain-search-label" htmlFor={`${id}key`}>{onConnect ? WORDS.connect.keyLabel : A.keyLabel}</label>
      <div className="brain-search-row">
        <input
          id={`${id}key`}
          ref={field}
          type="text"
          className="brain-search-input"
          value={value}
          onChange={(e) => { setValue(e.target.value); setRefusal(null); setAdded(false); }}
          readOnly={adding}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={wrong ? true : undefined}
          aria-describedby={refusal ? `${id}why` : undefined}
        />
        <button type="submit" className="brain-action" aria-disabled={adding || undefined}>
          {adding ? A.adding : WORDS.connect.addKey}
        </button>
      </div>
      <div className="brain-key-said">
        {refusal && <p className="brain-inline-error" id={`${id}why`} role="alert">{A.refusals[refusal]}</p>}
        <p className={added && stepsLeft ? 'brain-status brain-key-next' : 'brain-status'} role="status">
          {added ? (stepsLeft ? WORDS.connect.addedNext : A.added) : ''}
        </p>
      </div>
    </form>
  );

  const head = (
    <>
      <h2 className={onConnect ? 'brain-lately-heading' : 'bss-card-header'} id={`${id}heading`} ref={heading} tabIndex={-1}>{A.heading}</h2>
      <p className={onConnect ? 'brain-lead brain-admins-sentence' : 'bss-card-body brain-admins-sentence'}>{A.sentence}</p>
    </>
  );

  const list = (
    <>
      {unread && (
        <div className="brain-admins-unread">
          <p className="brain-inline-error" role="alert">{reading ? A.reading : unread}</p>
          <button type="button" className="brain-connect-copy" data-look-again="" aria-disabled={reading || undefined} onClick={onLookAgain}>{WORDS.lookAgain}</button>
        </div>
      )}
      {rows && rows.length > 0 && (
        <ul className="brain-lately-list" aria-labelledby={`${id}heading`}>
          {rows.map((row) => <AdminRow key={row.pubkey} row={row} onRemove={onRemove} placeFocus={placeFocus} />)}
        </ul>
      )}
      {rows && rows.length === 0 && <p className="brain-status">{A.none}</p>}
      <p className="brain-status" role="status">{!rows && reading && !unread ? A.reading : listSays}</p>
    </>
  );

  return onConnect ? (
    <>
      {form}
      {children}
      <section className="brain-admins" aria-labelledby={`${id}heading`}>{head}{list}</section>
    </>
  ) : (
    <section className="bss-card brain-admins" aria-labelledby={`${id}heading`}>{head}{form}{list}</section>
  );
}
