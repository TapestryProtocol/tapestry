import { useEffect, useRef, useState } from 'react';
import { WORDS, FILLS, fill } from '@tapestry/explorerWords';
import { LOOKUP_PAUSE, graphChoices } from '@tapestry/explorerChange';
import { resultKindParts } from '@tapestry/explorerSearch';
import { ChooserFrame, ChooserShell } from './Chooser';
import Parts from './Parts';
import Skeleton from './Skeleton';
import { readAnswer } from './readAll';

/**
 * The chooser over the whole graph (story tapestry-explorer-change #8; ADR tapestry-explorer-change/0008 Decision 5): a
 * chooser's button and card whose rows are the concepts and words search-explorer finds by name, from everyone's point
 * of view. Nothing is read while the filter box is empty (CH75); the read goes LOOKUP_PAUSE after the last keystroke,
 * and an answer for words no longer in the box is dropped. A row is the node's name, its kind line and its key cut to 8;
 * past 10 rows, CH76 says how many more match; none, CH77, which bad-query reads as too. A 401 or a 403 goes to the
 * gate; any other failure reads X43 with "the whole graph". Choosing gives onChoose the search result.
 */

const SEARCH = '/api/tapestry/graph/search-explorer';
const nameOf = (row) => (typeof row.name === 'string' && row.name !== '' ? row.name : WORDS.X84);

function GraphChoices({ onChoose, onClose, onReadStatus }) {
  const [filter, setFilter] = useState('');
  const [found, setFound] = useState({ state: 'empty', words: '', rows: [], more: 0 });
  const asked = useRef(0);
  const words = filter.trim();
  useEffect(() => {
    asked.current += 1;
    const mine = asked.current;
    if (!words) { setFound({ state: 'empty', words: '', rows: [], more: 0 }); return undefined; }
    const timer = setTimeout(async () => {
      setFound((f) => ({ ...f, state: f.state === 'in' ? 'in' : 'reading' }));
      const { status, body } = await readAnswer(SEARCH, { q: words, limit: '10', offset: '0', pov: 'everyone' });
      if (mine !== asked.current) return;
      if (status === 401 || status === 403) { onReadStatus(status); return; }
      if (status >= 200 && status <= 299 && body && body.success === true) {
        const c = graphChoices(body.data, words);
        setFound({ state: c.none ? 'none' : 'in', words, rows: c.rows, more: c.more });
        return;
      }
      if (status === 400 && body && body.code === 'bad-query') { setFound({ state: 'none', words, rows: [], more: 0 }); return; }
      setFound({ state: 'failed', words, rows: [], more: 0 });
    }, LOOKUP_PAUSE);
    return () => clearTimeout(timer);
  }, [words, onReadStatus]);
  const caption = found.state === 'empty' ? WORDS.CH75 : found.state === 'none' ? fill(WORDS.CH77, { words: found.words }) : null;
  let list = null;
  if (found.state === 'in') {
    list = (
      <>
        <ul className="explorer-chooser-rows">
          {found.rows.map((r) => (
            <li key={r.tapestryKey}>
              <button type="button" className="explorer-chooser-row body-small" onClick={() => onChoose(r)}>
                <span>{nameOf(r)}</span>
                <span className="caption"><Parts of={resultKindParts(r, WORDS)} /></span>
                <span className="mono explorer-chooser-key">{String(r.tapestryKey).slice(0, 8)}</span>
              </button>
            </li>
          ))}
        </ul>
        {found.more > 0 ? <p className="body-small">{fill(WORDS.CH76, { n: found.more })}</p> : null}
      </>
    );
  } else if (found.state === 'failed') {
    list = <p className="body-small">{fill(WORDS.X43, { name: FILLS.theWholeGraph })}</p>;
  } else if (found.state === 'reading') {
    list = <Skeleton />;
  }
  return (
    <ChooserShell filter={filter} onFilter={setFilter} onClose={onClose} caption={caption}>
      {list}
    </ChooserShell>
  );
}

export default function GraphChooser({ label, chosen, onChoose, disabled, buttonProps, onReadStatus }) {
  return (
    <ChooserFrame
      label={chosen ? nameOf(chosen) : label}
      name={chosen ? label : null}
      disabled={disabled}
      buttonProps={buttonProps}
      card={(close) => (
        <GraphChoices
          onClose={close}
          onReadStatus={onReadStatus}
          onChoose={(r) => { onChoose(r); close(); }}
        />
      )}
    />
  );
}
