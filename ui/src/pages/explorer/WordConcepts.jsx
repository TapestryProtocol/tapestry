import { Link } from 'react-router-dom';
import { WORDS, FILLS, fill, parts } from '@tapestry/explorerWords';
import { typesNote } from '@tapestry/explorerWord';
import { Card } from './ds/Card';
import FailurePanel from './FailurePanel';
import Parts from './Parts';
import { Bars, Status } from './Reading';
import SquareTag from './SquareTag';
import { FAILED, IN, READING, useReadOne } from './readAll';
import { useTrailLinks } from './useTrail';

/**
 * The card "Concepts {name} is an element of" (X134, with the word's name since tapestry-explorer-change #1) on a word's page (tapestry-explorer-read #5; ADR tapestry-explorer-read/0005
 * Decisions 4 and 7). Its own read, graph list-node-concepts, starts once the page read has answered. A row for each
 * concept in B11's order, the page read's, matched by tapestryKey though the read answers by name: X135 with the concept
 * in bold and the sets that hold the word itself as plain text, or L19 where the read gives no sets. Then X136 with
 * each word type as stored, a square tag in mono, or "Not set" (X83); then X137 when the word types name a concept
 * key the graph does not join the word to. Under the title, a status region stands in every state, as Overview's cards'
 * do: while the card reads, it holds X85's fourth form with FILLS.wordConcepts over still bars (B34), and it is empty
 * once the read lands or fails. A failed read shows X43 with "Try again", which repeats this read alone. A 401 or a
 * 403 goes to the gate.
 */

const CONCEPTS = '/api/tapestry/graph/list-node-concepts';

const named = (name) => (typeof name === 'string' && name !== '' ? name : WORDS.X84);
const typeText = (t) => (typeof t === 'string' ? t : JSON.stringify(t));

function Rows({ order, data }) {
  const { link } = useTrailLinks();
  const rows = order.map((c) => data.concepts.find((x) => x.tapestryKey === c.tapestryKey)).filter(Boolean);
  const types = Array.isArray(data.wordTypes) ? data.wordTypes : [];
  const note = typesNote(data.wordTypes, data.concepts.map((c) => c.key));
  return (
    <>
      <ul className="explorer-card-list">
        {rows.map((c) => {
          const sets = Array.isArray(c.sets) ? c.sets : [];
          if (!sets.length) {
            return <li key={c.tapestryKey} className="body-small"><Parts of={parts(WORDS.L19, { concept: named(c.name) })} /></li>;
          }
          const raw = parts(WORDS.X135, { concept: named(c.name), sets: '{sets}' });
          return (
            <li key={c.tapestryKey} className="body-small">
              {raw.map((p, i) => {
                if (p.bold) return <strong key={i}>{p.text}</strong>;
                const segs = p.text.split('{sets}');
                return (
                  <span key={i}>
                    {segs[0]}
                    {segs.length > 1 && sets.map((s, j) => (
                      <span key={s.tapestryKey || j}>
                        {j > 0 ? (j === sets.length - 1 ? ' and ' : ', ') : null}
                        {s.tapestryKey
                          ? <Link {...link({ node: s.tapestryKey }, { name: named(s.name) })} className="explorer-link">{named(s.name)}</Link>
                          : named(s.name)}
                      </span>
                    ))}
                    {segs.slice(1).join('{sets}')}
                  </span>
                );
              })}
            </li>
          );
        })}
      </ul>
      <div className="explorer-word-types">
        <p className="caption explorer-label">{WORDS.X136}</p>
        {types.length
          ? <p className="explorer-square-tags">{types.map((t, i) => <SquareTag key={i}>{typeText(t)}</SquareTag>)}</p>
          : <p className="body-small">{WORDS.X83}</p>}
      </div>
      {note && <p className="body-small">{fill(WORDS[note.id][note.form], note.fills)}</p>}
    </>
  );
}

export default function WordConcepts({ nodeKey, name, order, onReadStatus }) {
  const read = useReadOne(CONCEPTS, { node: nodeKey, pov: 'everyone' }, (data) => (Array.isArray(data.concepts) ? data : null), onReadStatus);
  let body;
  if (read.state === IN) body = <Rows order={order} data={read.value} />;
  else if (read.state === FAILED) body = <FailurePanel title={fill(WORDS.X43, { name: FILLS.wordConcepts })} onTryAgain={read.retry} />;
  else body = <Bars />;
  return (
    <Card className="explorer-mounted-card">
      <h2 className="h4">{fill(WORDS.X134, { name: named(name) })}</h2>
      <Status caption={read.state === READING ? fill(WORDS.X85[3], { name: FILLS.wordConcepts }) : null} />
      {body}
    </Card>
  );
}
