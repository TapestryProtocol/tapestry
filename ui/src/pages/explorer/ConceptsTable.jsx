import { useCallback, useEffect, useState } from 'react';
import { WORDS, FILLS, fill } from '@tapestry/explorerWords';
import { NAMES, COUNTS, namesDone, cellState, stripShows, countText, mergeCounts } from '@tapestry/explorerConcepts';
import { Card } from './ds/Card';
import Skeleton from './Skeleton';
import FailurePanel from './FailurePanel';
import NothingToShow from './NothingToShow';

/**
 * The Concepts table: every concept of the whole graph, seen from everyone's point of view (tapestry-explorer-read #1,
 * ADR tapestry-explorer-read/0001 Decision 2, and States as the page shows them).
 *
 * The names read follows its cursor to the end. The counts read starts once the names are in, follows its own cursor,
 * and merges each page onto the rows by tapestryKey. A read that answers 401 or 403 goes to the gate, which then
 * leaves the table, so the table drops every answer that arrives after it left the page. Each "Try again" repeats its
 * own read: the names, then the counts, or the counts alone.
 */

const LIST = '/api/tapestry/graph/list-concepts';
const NAMES_QUERY = { pov: 'everyone', limit: '200' };
const COUNTS_QUERY = { counts: 'true', pov: 'everyone', limit: '50' };
const COUNT_KEYS = ['sets', 'properties', 'elements'];

// One page of a read: the answer's data, { refused: status } for a 401 or a 403, or null when the read failed.
async function readPage(query, cursor) {
  try {
    const res = await fetch(`${LIST}?${new URLSearchParams(cursor ? { ...query, cursor } : query)}`);
    if (res.status === 401 || res.status === 403) return { refused: res.status };
    if (!res.ok) return null;
    const body = await res.json();
    return body && body.success === true && body.data ? body.data : null;
  } catch {
    return null;
  }
}

function CountCell({ row, counts, k }) {
  const state = cellState(row, counts);
  if (state === COUNTS.in) return <td className="explorer-count body-small">{countText(row.counts[k])}</td>;
  if (state === COUNTS.pending) return <td className="explorer-count body-small"><span className="explorer-bar explorer-bar-count" aria-hidden="true" /></td>;
  return <td className="explorer-count body-small">{WORDS.X40}</td>;
}

export default function ConceptsTable({ onReadStatus }) {
  const [names, setNames] = useState(NAMES.reading);
  const [rows, setRows] = useState([]);
  const [counts, setCounts] = useState(COUNTS.pending);
  const [namesRun, setNamesRun] = useState(1);
  const [countsRun, setCountsRun] = useState(0);
  // The caption's status region stands in the card from its first render and takes X85 a render later, so a screen
  // reader hears X85 when the table opens and each time the names read starts again.
  const [captionOn, setCaptionOn] = useState(false);
  useEffect(() => { setCaptionOn(true); }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      const read = [];
      let cursor = null;
      do {
        const page = await readPage(NAMES_QUERY, cursor);
        if (!live) return;
        if (page && page.refused) { onReadStatus(page.refused); return; }
        if (!page) { setNames(NAMES.failed); return; }
        read.push(...page.concepts);
        cursor = page.cursor;
      } while (cursor);
      setRows(read);
      setNames(namesDone(read));
      if (read.length) setCountsRun((n) => n + 1);
    })();
    return () => { live = false; };
  }, [namesRun, onReadStatus]);

  useEffect(() => {
    if (!countsRun) return undefined;
    let live = true;
    (async () => {
      let cursor = null;
      do {
        const page = await readPage(COUNTS_QUERY, cursor);
        if (!live) return;
        if (page && page.refused) { onReadStatus(page.refused); return; }
        if (!page) { setCounts(COUNTS.failed); return; }
        const answered = page.concepts;
        setRows((before) => mergeCounts(before, answered));
        cursor = page.cursor;
      } while (cursor);
      setCounts(COUNTS.in);
    })();
    return () => { live = false; };
  }, [countsRun, onReadStatus]);

  const readNames = useCallback(() => {
    setNames(NAMES.reading);
    setNamesRun((n) => n + 1);
  }, []);
  const readCounts = useCallback(() => {
    setCounts(COUNTS.pending);
    setCountsRun((n) => n + 1);
  }, []);

  let body;
  if (names === NAMES.reading) {
    body = <Skeleton />;
  } else if (names === NAMES.failed) {
    body = <FailurePanel title={fill(WORDS.X43, { name: FILLS.concepts })} onTryAgain={readNames} />;
  } else if (names === NAMES.empty) {
    body = <NothingToShow title={WORDS.L16.title} body={fill(WORDS.L16.body, { graph: FILLS.graph })} />;
  } else {
    body = (
      <>
        {stripShows(rows, counts) && <FailurePanel strip title={fill(WORDS.X43, { name: FILLS.counts })} onTryAgain={readCounts} />}
        <div className="explorer-scroll">
          <table className="explorer-table">
            <thead>
              <tr>{WORDS.X86.map((heading) => <th key={heading} scope="col" className="caption">{heading}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.tapestryKey}>
                  <th scope="row" className="body-small">{row.name ? row.name : <span className="caption">{WORDS.X84}</span>}</th>
                  {COUNT_KEYS.map((k) => <CountCell key={k} row={row} counts={counts} k={k} />)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    );
  }

  return (
    <Card className="explorer-table-card">
      <p className="explorer-table-head body-small">{WORDS.CP1}</p>
      <p role="status" className="explorer-status body-small">{captionOn && names === NAMES.reading ? WORDS.X85 : null}</p>
      {body}
    </Card>
  );
}
