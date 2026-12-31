import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { WORDS, fill } from '@tapestry/explorerWords';
import { holdsWords, setOutcome } from '@tapestry/explorerChange';
import { lockSentence } from '@tapestry/explorerSafety';
import ChangeFailure from './ChangeFailure';
import LockLine from './LockLine';
import SetChooser from './SetChooser';
import failureOf from './relationshipFailure';
import { useToast } from './ToastContext';
import useChange from './useChange';
import { useTrailLinks } from './useTrail';

/**
 * The card "Where {name} sits" (CH112), in a row of its own under a set's row (tapestry-explorer-change #9; ADR
 * tapestry-explorer-change/0009 Decision 4). Its title, an h3, takes focus when it opens. One line for each set the
 * row's set sits in directly, its name a link, ending with "Take {name} out of {parent}" (CH113) where the facts allow
 * it (`outOf`, less the links the operation has refused as firmware's or a peer's, `refused`); then "Put {name} in
 * another set" (CH114), the set chooser less the set itself and the sets it sits in, unless the set takes no link
 * (`canPut`; ADR node-reduction-verdict/0002 Amendment 1, point 4).
 *
 * Each sends at once, asking nothing: CH113 unlink-set { set, parent }, a choice link-set { set, parent }. While one
 * goes every control of the card is aria-disabled, keeping focus, and a press sends nothing. Linked, CH115; taken out,
 * CH116, or CH117 when the set now sits in no set (onLeft keeps its row); already linked, CH159, and already taken
 * out, CH160, each with Close alone. Each reads the tab again (onChanged) and keeps the card open; after a take-out
 * focus moves to the card's title, since the line it was on goes. A set that sits in no set has one line, "No set"
 * (X148). A refusal turns the card into the panel alone, titled CH118, which takes
 * focus: CH119 with what the set holds and CH114 as its way on for not-empty, CH333 for firmware-link, in a LockLine
 * (story firmware-safety-switch #3; ADR firmware-safety-switch/0003 § 5), CH121 for peer-link (both then leave that
 * line without CH113, onRefusedLink, with the code), CH47 for a held change, CH52 with "Try again" when the graph was
 * not reached, and CH54 with the code otherwise. A 401 or a 403 goes to the gate.
 */

const LINK = '/api/tapestry/graph/link-set';
const UNLINK = '/api/tapestry/graph/unlink-set';
const cut8 = (s) => `${String(s || '').slice(0, 8)}…`;

export default function SetWhere({
  row, name, outOf, refused, canPut, choices, childCount, concept, conceptName, colSpan, deleteShown,
  onChanged, onLeft, onRefusedLink, onDelete, onReadStatus,
}) {
  const linkSet = useChange(LINK);
  const unlinkSet = useChange(UNLINK);
  const toast = useToast();
  const { link } = useTrailLinks();
  const [panel, setPanel] = useState(null);
  const [focusTo, setFocusTo] = useState('title');
  const titleRef = useRef(null);
  const placeRef = useRef(null);
  const last = useRef(null);
  const busy = linkSet.sending || unlinkSet.sending;
  const holders = Array.isArray(row.inside) ? row.inside : [];
  const holderName = (key) => (holders.find((h) => h.tapestryKey === key) || {}).name
    || (choices.find((c) => c.tapestryKey === key) || {}).name || WORDS.X84;

  useEffect(() => {
    if (!focusTo) return;
    const target = focusTo === 'place' ? placeRef.current : titleRef.current;
    if (target && typeof target.focus === 'function') target.focus();
    setFocusTo(null);
  }, [focusTo, panel]);

  const changeToast = (template, parent, o, action = null) => toast.show({
    template,
    name,
    values: { parent },
    change: o.change ? link({ node: o.change.id }, { name: WORDS.CH34 }) : null,
    action,
  });

  async function send(kind, parent) {
    if (busy) return;
    last.current = { kind, parent };
    const a = await (kind === 'link' ? linkSet : unlinkSet).send({ set: row.tapestryKey, parent });
    if (a === null) return;
    const o = setOutcome(a);
    if (o.kind === 'gate') { onReadStatus(o.status); return; }
    const parentName = holderName(parent);
    if (['linked', 'unlinked', 'left', 'same'].includes(o.kind)) {
      setPanel(null);
      // A take-out's line goes once the tab is read again, so focus moves to the card's title; a put-in's button stays.
      if (kind === 'unlink') setFocusTo('title');
      if (o.kind === 'linked') changeToast(WORDS.CH115, parentName, o);
      if (o.kind === 'unlinked') changeToast(WORDS.CH116, parentName, o);
      if (o.kind === 'same') changeToast(kind === 'link' ? WORDS.CH159 : WORDS.CH160, parentName, o);
      if (o.kind === 'left') {
        onLeft(parent);
        changeToast(WORDS.CH117, parentName, o, deleteShown ? { label: fill(WORDS.CH111, { name }), onPress: onDelete } : null);
      }
      onChanged();
      return;
    }
    if (o.kind === 'refused' && (o.code === 'firmware-link' || o.code === 'peer-link')) onRefusedLink(parent, o.code);
    // The change may be saved: the tab is read again under the panel. A set that may now sit in no set keeps its row.
    if (o.kind === 'unknown') {
      if (kind === 'unlink' && holders.length === 1) onLeft(parent);
      onChanged();
    }
    const shown = await failureOf(o, [{ tapestryKey: concept.key, name: conceptName }]);
    setPanel({ ...shown, code: o.kind === 'refused' ? o.code : null, lock: a.lock || null, parent, parentName });
    setFocusTo('place');
  }
  const retry = () => { if (last.current) send(last.current.kind, last.current.parent); };

  const put = canPut && (
    <SetChooser
      label={fill(WORDS.CH114, { name })}
      choices={choices.filter((c) => c.tapestryKey !== row.tapestryKey && !holders.some((h) => h.tapestryKey === c.tapestryKey))}
      conceptName={conceptName}
      off={busy}
      onChoose={(c) => send('link', c.tapestryKey)}
    />
  );

  let body;
  if (panel) {
    const values = { name, parent: panel.parentName };
    let sentence = null;
    let more = null;
    if (panel.code === 'not-empty') {
      const holds = holdsWords(row.elements, childCount, WORDS);
      if (holds) { sentence = fill(WORDS.CH119, { ...values, count: holds }); more = put; }
    } else if (panel.code === 'firmware-link') {
      sentence = <LockLine sentence={lockSentence(panel.code, null, values, WORDS)} sentOff={!!(panel.lock && panel.lock.sentOff)} />;
    } else if (panel.code === 'peer-link') sentence = fill(WORDS.CH121, { ...values, author: cut8(row.author) });
    body = (
      <ChangeFailure answer={panel.answer} concept={panel.concept} name={name} title={fill(WORDS.CH118, { name })} sentence={sentence} onTryAgain={retry} off={busy}>
        {more}
      </ChangeFailure>
    );
  } else {
    body = (
      <>
        <h3 ref={titleRef} tabIndex={-1} className="h4 explorer-set-where-title">{fill(WORDS.CH112, { name })}</h3>
        <ul className="explorer-set-where-list">
          {holders.length === 0 ? <li className="body-small explorer-set-where-line">{WORDS.X148}</li> : null}
          {holders.map((h) => (
            <li key={h.tapestryKey || h.name} className="body-small explorer-set-where-line">
              {h.tapestryKey ? <Link {...link({ node: h.tapestryKey }, { name: h.name })} className="explorer-link">{h.name || WORDS.X84}</Link> : <span>{h.name || WORDS.X84}</span>}
              {h.tapestryKey && outOf.includes(h.tapestryKey) && !refused.includes(h.tapestryKey) ? (
                <button
                  type="button"
                  className="explorer-text-control body-small"
                  aria-disabled={busy || undefined}
                  onClick={() => send('unlink', h.tapestryKey)}
                >
                  {fill(WORDS.CH113, { name, parent: h.name || WORDS.X84 })}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
        {put}
      </>
    );
  }
  return (
    <tr className="explorer-set-where-row">
      <td colSpan={colSpan} className="explorer-row-under">
        <section className="explorer-set-where" tabIndex={-1} ref={placeRef}>
          {body}
        </section>
      </td>
    </tr>
  );
}
