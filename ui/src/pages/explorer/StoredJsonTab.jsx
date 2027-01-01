import { useCallback, useEffect, useMemo, useState } from 'react';
import { WORDS, fill } from '@tapestry/explorerWords';
import { markOf, reasonsOf } from '@tapestry/explorerWord';
import {
  DIFF_LIMIT,
  comparedPairsOf,
  storedBuildLine,
  storedPlaceName,
  storedReasonsOf,
  viewerLines,
} from '@tapestry/explorerAdvanced';
import CopyText from './CopyText';
import FailurePanel from './FailurePanel';
import Mark from './Mark';
import NoNode from './NoNode';
import { Bars, Status } from './Reading';
import ScrollBox from './ScrollBox';
import { Reason } from './ValidationNodes';
import { Button } from './ds/Button';
import { Card } from './ds/Card';
import { FAILED, IN, READING, readAnswer } from './readAll';

/**
 * Advanced, "Stored JSON" tab (tapestry-explorer-nodes #5; ADR tapestry-explorer-nodes/0005):
 * inspects each stored JSON place independently (json tag nodes in Neo4j, tapestryValue in Neo4j,
 * and Tapestry JSON in the Tapestry LMDB), checks each place strictly against every validation node,
 * offers a read-only line-numbered JSON viewer, and compares pairs holding JSON strictly.
 */

const STORED = '/api/tapestry/graph/describe-stored-json';
const GONE = 'gone';

const named = (s) => (typeof s === 'string' && s !== '' ? s : WORDS.X84);

function DotLine({ text }) {
  const idx = typeof text === 'string' ? text.indexOf(' · ') : -1;
  if (idx < 0) return text;
  return (
    <>
      <span className="explorer-name">{text.slice(0, idx)}</span>
      {text.slice(idx)}
    </>
  );
}

function useStoredPlace(nodeKey, place, onReadStatus) {
  const [read, setRead] = useState({ state: READING, value: null });
  const [run, setRun] = useState(1);
  useEffect(() => {
    let live = true;
    setRead({ state: READING, value: null });
    (async () => {
      const { status, body } = await readAnswer(STORED, { node: nodeKey, place });
      if (!live) return;
      if (status === 401 || status === 403) { onReadStatus(status); return; }
      if (status === 404 && body && body.code === 'unknown-node') { setRead({ state: GONE, value: null }); return; }
      const data = status === 200 && body && body.success === true ? body.data : null;
      if (!data) { setRead({ state: FAILED, value: null }); return; }
      setRead({ state: IN, value: data });
    })();
    return () => { live = false; };
  }, [nodeKey, place, run, onReadStatus]);
  const retry = useCallback(() => setRun((n) => n + 1), []);
  return { ...read, retry };
}

function HoldsLabel({ holds }) {
  const text = holds === 'json' ? WORDS.RA2[0] : holds === 'non-json' ? WORDS.RA2[1] : WORDS.RA2[2];
  return (
    <p className="body-small explorer-stored-holds">
      <DotLine text={text} />
    </p>
  );
}

function ChecksList({ holds, checks, builtAt }) {
  if (holds === 'non-json') return <p className="body-small explorer-stored-note">{WORDS.RA5}</p>;
  if (holds !== 'json') return <p className="body-small explorer-stored-note">{WORDS.RA6}</p>;
  if (!Array.isArray(checks) || checks.length === 0) {
    return <p className="body-small explorer-stored-note">{WORDS.X133}</p>;
  }
  const answer = { checks, builtAt };
  return (
    <ul className="explorer-card-list explorer-stored-checks">
      {checks.map((check) => {
        const mark = markOf(check);
        const reasons = storedReasonsOf(check, answer, WORDS, reasonsOf);
        return (
          <li key={`${check.concept.tapestryKey} ${check.schema.tapestryKey}`} className="explorer-stored-check-row">
            <span className="body-small explorer-stored-schema-name">{named(check.schema && check.schema.name)}</span>
            {mark && <Mark mark={mark} />}
            {reasons.map((r, i) => (
              <div key={i} className="explorer-reason">
                <Reason reason={r} />
              </div>
            ))}
          </li>
        );
      })}
    </ul>
  );
}

function JsonViewer({ placeTitle, nodeTitle, text }) {
  const lines = useMemo(() => viewerLines(text), [text]);
  return (
    <section
      role="region"
      tabIndex={0}
      aria-label={fill(WORDS.L7, { place: placeTitle, name: nodeTitle })}
      className="explorer-json-viewer"
    >
      <div className="explorer-json-viewer-inner mono">
        <div className="explorer-json-viewer-nums" aria-hidden="true">
          {lines.map((_, i) => <div key={i}>{i + 1}</div>)}
        </div>
        <pre className="explorer-json-viewer-code mono">{lines.join('\n')}</pre>
      </div>
    </section>
  );
}

function PlaceCard({ cardId, cardTitle, whereText, read, entry, nodeTitle, extraNote, buildLine, failSentence, openId, onToggle }) {
  const isOpen = openId === cardId;
  const wrapClass = `explorer-stored-card-wrap${isOpen ? ' explorer-stored-card-open' : ''}`;

  if (read.state === READING) {
    return (
      <div className={wrapClass}>
        <Card className="explorer-mounted-card explorer-stored-card">
          <div className="explorer-stored-card-body">
            <h2 className="h4 explorer-stored-card-title">{cardTitle}</h2>
            <Status caption={fill(WORDS.L15, { place: cardTitle })} />
            <Bars />
          </div>
        </Card>
      </div>
    );
  }

  if (read.state === FAILED) {
    return (
      <div className={wrapClass}>
        <Card className="explorer-mounted-card explorer-stored-card">
          <div className="explorer-stored-card-body">
            <h2 className="h4 explorer-stored-card-title">{cardTitle}</h2>
            <p className="body-small explorer-stored-note">{whereText}</p>
            <p className="body-small explorer-stored-holds"><DotLine text={WORDS.X211} /></p>
            <FailurePanel title={failSentence} onTryAgain={read.retry} />
          </div>
        </Card>
      </div>
    );
  }

  const holds = entry ? entry.holds : 'nothing';
  const text = entry ? entry.text : null;
  const checks = entry ? entry.checks : [];
  const hasText = holds !== 'nothing' && typeof text === 'string';

  return (
    <div className={wrapClass}>
      <Card className="explorer-mounted-card explorer-stored-card">
        <div className="explorer-stored-card-body">
          <h2 className="h4 explorer-stored-card-title">{cardTitle}</h2>
          <p className="body-small explorer-stored-note">{whereText}</p>
          <HoldsLabel holds={holds} />
          {extraNote && <p className="body-small explorer-stored-note">{extraNote}</p>}
          {buildLine && <p className="body-small explorer-stored-note">{buildLine}</p>}
          <ChecksList holds={holds} checks={checks} builtAt={entry && entry.builtAt} />
          {hasText && (
            <Button
              variant="secondary"
              aria-expanded={isOpen}
              aria-label={fill(isOpen ? WORDS.AN8[1] : WORDS.AN8[0], { place: cardTitle, name: nodeTitle })}
              onClick={() => onToggle(cardId)}
            >
              {isOpen ? WORDS.X207[1] : WORDS.X207[0]}
            </Button>
          )}
          {hasText && isOpen && <JsonViewer placeTitle={cardTitle} nodeTitle={nodeTitle} text={text} />}
        </div>
      </Card>
    </div>
  );
}

function PairComparison({ pair }) {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? pair.diffs : pair.diffs.slice(0, DIFF_LIMIT);
  const remaining = pair.diffs.length > DIFF_LIMIT && !showAll;

  return (
    <div className="explorer-compared-pair">
      <div className="explorer-compared-pair-head">
        <h3 className="body-small explorer-compared-pair-title">{pair.title}</h3>
        <p className="body-small explorer-compared-summary"><DotLine text={pair.summary} /></p>
      </div>
      {pair.diffs.length > 0 && (
        <ScrollBox label={pair.title} className="explorer-compared-scroll">
          <table className="explorer-compared-table body-small">
            <thead>
              <tr>
                <th scope="col" className="caption">{WORDS.X209[0]}</th>
                <th scope="col" className="caption">{fill(WORDS.X209[1], { place: pair.leftShort })}</th>
                <th scope="col" className="caption">{fill(WORDS.X209[2], { place: pair.rightShort })}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((d) => (
                <tr key={d.path}>
                  <th scope="row" className="mono">{d.path}</th>
                  <td className={d.left.set ? 'mono' : 'body-small explorer-compared-not-set'}>
                    {d.left.set ? d.left.text : WORDS.X83}
                  </td>
                  <td className={d.right.set ? 'mono' : 'body-small explorer-compared-not-set'}>
                    {d.right.set ? d.right.text : WORDS.X83}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollBox>
      )}
      {remaining && (
        <button
          type="button"
          className="explorer-text-control body-small"
          onClick={() => setShowAll(true)}
        >
          {fill(WORDS.X209[3], { n: pair.diffs.length.toLocaleString('en-US') })}
        </button>
      )}
      {pair.note && <p className="body-small explorer-stored-note explorer-compared-note">{pair.note}</p>}
    </div>
  );
}

function ComparedCard({ pendingPlaces, anyFailed, compared }) {
  let body;
  if (pendingPlaces.length > 0) {
    body = (
      <div className="explorer-compared-block">
        <p className="body-small explorer-compared-summary">{WORDS.X210[0]}</p>
        {pendingPlaces.map((place) => (
          <p key={place} className="caption explorer-compared-waiting">{fill(WORDS.X210[1], { place })}</p>
        ))}
      </div>
    );
  } else if (anyFailed) {
    body = (
      <div className="explorer-compared-block">
        <p className="body-small explorer-stored-note">{WORDS.X48}</p>
      </div>
    );
  } else if (compared.kind !== 'pairs') {
    body = (
      <div className="explorer-compared-block">
        <p className="body-small explorer-compared-summary"><DotLine text={compared.line} /></p>
        <p className="body-small explorer-stored-note">{compared.note}</p>
      </div>
    );
  } else {
    body = compared.pairs.map((pair) => <PairComparison key={pair.id} pair={pair} />);
  }

  return (
    <section className="explorer-compared-card" aria-labelledby="explorer-compared-title">
      <div className="explorer-compared-head">
        <h2 id="explorer-compared-title" className="h4 explorer-stored-card-title">{WORDS.X205[3]}</h2>
      </div>
      {body}
    </section>
  );
}

export default function StoredJsonTab({ nodeKey, title, onReadStatus }) {
  const tagsRead = useStoredPlace(nodeKey, 'json-tags', onReadStatus);
  const valueRead = useStoredPlace(nodeKey, 'tapestry-value', onReadStatus);
  const lmdbRead = useStoredPlace(nodeKey, 'tapestry-json', onReadStatus);
  const [openViewer, setOpenViewer] = useState(null);

  useEffect(() => {
    setOpenViewer(null);
  }, [nodeKey]);

  const toggleViewer = useCallback((id) => {
    setOpenViewer((cur) => (cur === id ? null : id));
  }, []);

  if (tagsRead.state === GONE || valueRead.state === GONE || lmdbRead.state === GONE) {
    return <NoNode tapestryKey={nodeKey} heading={false} />;
  }

  const tagItems = tagsRead.state === IN && Array.isArray(tagsRead.value.jsonTags) ? tagsRead.value.jsonTags : null;
  const tvEntry = valueRead.state === IN ? valueRead.value.tapestryValue : null;
  const tjEntry = lmdbRead.state === IN ? lmdbRead.value.tapestryJson : null;

  const pendingPlaces = [];
  if (tagsRead.state === READING) pendingPlaces.push(WORDS.X205[0]);
  if (valueRead.state === READING) pendingPlaces.push(WORDS.X205[1]);
  if (lmdbRead.state === READING) pendingPlaces.push(WORDS.X205[2]);

  const anyFailed = tagsRead.state === FAILED || valueRead.state === FAILED || lmdbRead.state === FAILED;

  const heldPlaces = [];
  if (tagItems) {
    tagItems.forEach((tag, i) => {
      if (tag.holds === 'json' && tag.json) {
        const names = storedPlaceName(i, tagItems.length, WORDS);
        heldPlaces.push({ id: `tag-${tag.tapestryKey}`, short: names.short, isTapestryJson: false, json: tag.json });
      }
    });
  }
  if (tvEntry && tvEntry.holds === 'json' && tvEntry.json) {
    heldPlaces.push({ id: 'tapestry-value', short: WORDS.X205[1], isTapestryJson: false, json: tvEntry.json });
  }
  if (tjEntry && tjEntry.holds === 'json' && tjEntry.json) {
    heldPlaces.push({ id: 'tapestry-json', short: WORDS.X205[2], isTapestryJson: true, json: tjEntry.json });
  }

  const compared = comparedPairsOf(heldPlaces, WORDS);

  return (
    <div className="explorer-advanced">
      <Card className="explorer-fields explorer-advanced-fields">
        <table className="explorer-field-list body-small">
          <tbody>
            <tr>
              <th scope="row">{WORDS.X199[0]}</th>
              <td>
                <div className="explorer-advanced-copy-row">
                  <span className="mono">{nodeKey}</span>
                  <CopyText label={WORDS.X199[1]} text={nodeKey} at={nodeKey} />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </Card>

      <p className="body-small explorer-sentence">{WORDS.RA1}</p>

      <div className="explorer-stored-grid">
        {tagItems && tagItems.length > 0 ? (
          tagItems.map((tag, i) => {
            const names = storedPlaceName(i, tagItems.length, WORDS);
            return (
              <PlaceCard
                key={tag.tapestryKey}
                cardId={`tag-${tag.tapestryKey}`}
                cardTitle={names.card}
                whereText={WORDS.RA7}
                read={tagsRead}
                entry={tag}
                nodeTitle={title}
                failSentence={WORDS.X47}
                openId={openViewer}
                onToggle={toggleViewer}
              />
            );
          })
        ) : (
          <PlaceCard
            cardId="json-tag-empty"
            cardTitle={WORDS.X205[0]}
            whereText={WORDS.RA7}
            read={tagsRead}
            entry={null}
            nodeTitle={title}
            failSentence={WORDS.X47}
            openId={openViewer}
            onToggle={toggleViewer}
          />
        )}

        <PlaceCard
          cardId="tapestry-value"
          cardTitle={WORDS.X205[1]}
          whereText={WORDS.RA8}
          read={valueRead}
          entry={tvEntry}
          nodeTitle={title}
          extraNote={tvEntry && tvEntry.equalsName ? WORDS.RA3 : null}
          failSentence={WORDS.X47}
          openId={openViewer}
          onToggle={toggleViewer}
        />

        <PlaceCard
          cardId="tapestry-json"
          cardTitle={WORDS.X205[2]}
          whereText={WORDS.RA9}
          read={lmdbRead}
          entry={tjEntry}
          nodeTitle={title}
          buildLine={tjEntry ? storedBuildLine(tjEntry.holds, tjEntry.builtAt, WORDS) : null}
          failSentence={WORDS.X46}
          openId={openViewer}
          onToggle={toggleViewer}
        />
      </div>

      <ComparedCard pendingPlaces={pendingPlaces} anyFailed={anyFailed} compared={compared} />
    </div>
  );
}
