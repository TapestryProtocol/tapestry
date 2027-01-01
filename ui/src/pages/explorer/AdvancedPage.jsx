import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { WORDS, FILLS, fill } from '@tapestry/explorerWords';
import { authorWords, rawRows, shortAddress, tagEntry } from '@tapestry/explorerAdvanced';
import { cutPubkey } from '@tapestry/explorerNonWord';
import CopyText from './CopyText';
import FailurePanel from './FailurePanel';
import KindLine from './KindLine';
import NoNode from './NoNode';
import PageColumns from './PageColumns';
import NodeReductionTab from './NodeReductionTab';
import { Bars, Status } from './Reading';
import SquareTag from './SquareTag';
import StoredJsonTab from './StoredJsonTab';
import { Card } from './ds/Card';
import { FAILED, IN, READING, readAnswer } from './readAll';
import { useTrailLinks } from './useTrail';

/**
 * A node's Advanced, "Neo4j properties" (tapestry-explorer-nodes #4; ADR tapestry-explorer-nodes/0004 Decisions 3 to
 * 5): the node as the graph stores it. The node page renders AdvancedShell in place of its own shell once its head has
 * read, with the head's kind line and title, so Advanced sends no check read and renders no tab of the node page.
 *
 *   AdvancedShell   the head, a word's tabs, then "Neo4j properties", "Stored JSON" or "Node reduction". A word's head
 *                   and tabs are its page's left column (ADR tapestry-explorer-finish/0010 Decision 2)
 *   AdvancedHead    the node's own kind line, its title with "Back to {name}" (X197) beside it, X84 where its page
 *                   shows it, and X196, or X301 on "Node reduction", which changes the graph
 *   AdvancedTabs    a word's tabs (L4): "Neo4j properties", "Stored JSON" and "Node reduction" as links with aria-current
 *                   on the active tab
 *   NodeReductionTab  "Node reduction", a word's readiness checklist from graph check-reduction-readiness (story
 *                   node-reduction #1; ADR node-reduction/0001 Decision 6), in NodeReductionTab.jsx; `role`, the
 *                   reader's, says whether it offers to create the word's Atoms (story node-reduction-verdict #2)
 *   NodeProperties  reads graph describe-properties: the field list (tapestryKey, the short address, Labels, "Author
 *                   on record", "Tag nodes · {n}"), then the raw properties and "Neo4j id"
 */

const PROPERTIES = '/api/tapestry/graph/describe-properties';
const GONE = 'gone';

export function AdvancedShell({ nodeKey, kind, title, caption, word, tab, from, onReadStatus, role = null }) {
  // Only a word has the tab row, so any other node opens "Neo4j properties" whatever the address names.
  const activeTab = word && (tab === 'stored' || tab === 'reduction') ? tab : 'properties';
  const head = <AdvancedHead nodeKey={nodeKey} kind={kind} title={title} caption={caption} from={from} tab={activeTab} column />;
  if (!word) {
    return (
      <PageColumns head={head} title={title} phone>
        <NodeProperties nodeKey={nodeKey} onReadStatus={onReadStatus} />
      </PageColumns>
    );
  }
  return (
    <PageColumns head={head} controls={<AdvancedTabs nodeKey={nodeKey} title={title} active={activeTab} from={from} />} title={title} phone>
      {activeTab === 'stored' && <StoredJsonTab nodeKey={nodeKey} title={title} onReadStatus={onReadStatus} />}
      {activeTab === 'reduction' && <NodeReductionTab nodeKey={nodeKey} title={title} role={role} onReadStatus={onReadStatus} />}
      {activeTab === 'properties' && <NodeProperties nodeKey={nodeKey} onReadStatus={onReadStatus} />}
    </PageColumns>
  );
}

export function AdvancedHead({ nodeKey, kind, title, caption, from, tab = 'properties', column = false }) {
  const { nodeTab } = useTrailLinks();
  return (
    <div className="explorer-head">
      {column ? null : <KindLine kind={kind} />}
      <div className="explorer-title-row">
        <h1 className="h2">{title}</h1>
        {column ? <KindLine kind={kind} /> : null}
        <Link to={nodeTab('overview', nodeKey, from)} className="explorer-text-control body-small">{fill(WORDS.X197, { name: title })}</Link>
      </div>
      {caption && <p className="caption">{WORDS.X84}</p>}
      <p className="body-small explorer-sentence">{tab === 'reduction' ? WORDS.X301 : WORDS.X196}</p>
    </div>
  );
}

export function AdvancedTabs({ nodeKey, title, active = 'properties', from }) {
  const { advanced } = useTrailLinks();
  return (
    <nav className="explorer-tabs" aria-label={fill(WORDS.L4, { name: title })}>
      <Link
        to={advanced(nodeKey, from, 'properties')}
        aria-current={active === 'properties' ? 'page' : undefined}
        className={`explorer-tab body-small${active === 'properties' ? ' explorer-tab-current' : ''}`}
      >
        <span className="explorer-tab-words">{WORDS.X198[0]}</span>
      </Link>
      <Link
        to={advanced(nodeKey, from, 'stored')}
        aria-current={active === 'stored' ? 'page' : undefined}
        className={`explorer-tab body-small${active === 'stored' ? ' explorer-tab-current' : ''}`}
      >
        <span className="explorer-tab-words">{WORDS.X198[1]}</span>
      </Link>
      <Link
        to={advanced(nodeKey, from, 'reduction')}
        aria-current={active === 'reduction' ? 'page' : undefined}
        className={`explorer-tab body-small${active === 'reduction' ? ' explorer-tab-current' : ''}`}
      >
        <span className="explorer-tab-words">{WORDS.X198[2]}</span>
      </Link>
    </nav>
  );
}

// graph describe-properties, read once per node and again on "Try again". A 404 unknown-node is the node gone since
// the head read; a 401 or 403 goes to the gate, and the part keeps reading behind it.
function useProperties(nodeKey, onReadStatus) {
  const [read, setRead] = useState({ state: READING, value: null });
  const [run, setRun] = useState(1);
  useEffect(() => {
    let live = true;
    setRead({ state: READING, value: null });
    (async () => {
      const { status, body } = await readAnswer(PROPERTIES, { node: nodeKey });
      if (!live) return;
      if (status === 401 || status === 403) { onReadStatus(status); return; }
      if (status === 404 && body && body.code === 'unknown-node') { setRead({ state: GONE, value: null }); return; }
      const data = status === 200 && body && body.success === true ? body.data : null;
      if (!data || !Array.isArray(data.properties)) { setRead({ state: FAILED, value: null }); return; }
      setRead({ state: IN, value: data });
    })();
    return () => { live = false; };
  }, [nodeKey, run, onReadStatus]);
  const retry = useCallback(() => setRun((n) => n + 1), []);
  return { ...read, retry };
}

export function NodeProperties({ nodeKey, onReadStatus }) {
  const read = useProperties(nodeKey, onReadStatus);
  if (read.state === GONE) return <NoNode tapestryKey={nodeKey} heading={false} />;
  if (read.state === FAILED) return <FailurePanel title={fill(WORDS.X43, { name: FILLS.thisNode })} onTryAgain={read.retry} />;
  if (read.state !== IN) {
    return (
      <Card className="explorer-mounted-card">
        <Status caption={fill(WORDS.X85[3], { name: FILLS.thisNode })} />
        <Bars />
      </Card>
    );
  }
  return (
    <div className="explorer-advanced">
      <FieldList data={read.value} />
      <RawProperties properties={read.value.properties} neo4jId={read.value.neo4jId} />
    </div>
  );
}

const origin = () => (typeof window !== 'undefined' && window.location ? window.location.origin : '');

function FieldList({ data }) {
  const key = data.node.tapestryKey;
  const short = shortAddress(origin(), key);
  const author = data.author || { as: 'none', pubkey: null };
  const tags = data.tags && Array.isArray(data.tags.items) ? data.tags : { total: 0, items: [] };
  return (
    <Card className="explorer-fields explorer-advanced-fields">
      <table className="explorer-field-list body-small">
        <tbody>
          <tr>
            <th scope="row">{WORDS.X199[0]}</th>
            <td>
              <div className="explorer-advanced-copy-row">
                <span className="mono">{key}</span>
                <CopyText label={WORDS.X199[1]} text={key} at={key} />
              </div>
            </td>
          </tr>
          <tr>
            <th scope="row">{WORDS.X199[2]}</th>
            <td>
              <div className="explorer-advanced-copy-row">
                <span className="mono">{short}</span>
                <CopyText label={WORDS.X13} text={short} at={key} />
              </div>
              <p className="caption">{WORDS.X200}</p>
            </td>
          </tr>
          <tr>
            <th scope="row">{WORDS.X199[3]}</th>
            <td>
              <div className="explorer-square-tags">
                {(Array.isArray(data.labels) ? data.labels : []).map((label) => <SquareTag key={label}>{label}</SquareTag>)}
              </div>
            </td>
          </tr>
          <tr>
            <th scope="row">{WORDS.X199[4]}</th>
            <td>
              <span>{authorWords(author, WORDS)}</span>
              {author.pubkey && <>{' '}<span className="mono">{cutPubkey(author.pubkey)}</span></>}
              <p className="caption">{WORDS.X202}</p>
            </td>
          </tr>
          {tags.total > 0 && (
            <tr>
              <th scope="row">{fill(WORDS.X199[5], { n: tags.total })}</th>
              <td><TagNodes items={tags.items} ownerName={data.node.name} /></td>
            </tr>
          )}
        </tbody>
      </table>
    </Card>
  );
}

function TagNodes({ items, ownerName }) {
  const { link } = useTrailLinks();
  return (
    <ul className="explorer-field-items explorer-advanced-tags">
      {items.map((tag) => {
        const entry = tagEntry(tag, ownerName, WORDS);
        const { to, state } = link({ node: tag.tapestryKey }, { name: entry.words });
        return (
          <li key={tag.tapestryKey}>
            <Link to={to} state={state} aria-label={entry.value === null ? undefined : entry.label}>{entry.words}</Link>
            {entry.value !== null && <div className="mono explorer-advanced-tag-value">{entry.value}</div>}
          </li>
        );
      })}
    </ul>
  );
}

function RawProperties({ properties, neo4jId }) {
  return (
    <Card className="explorer-advanced-raw">
      <table className="explorer-raw-table body-small">
        <thead>
          <tr>
            <th scope="col">{WORDS.X203[0]}</th>
            <th scope="col">{WORDS.X203[1]}</th>
          </tr>
        </thead>
        <tbody>
          {rawRows(properties).map((row) => (
            <tr key={row.name}>
              <th scope="row" className="mono">{row.name}</th>
              <td><RawValue row={row} /></td>
            </tr>
          ))}
          <tr>
            <th scope="row">{WORDS.L23}</th>
            <td>
              <span className="mono">{neo4jId}</span>
              <p className="caption">{WORDS.X204}</p>
            </td>
          </tr>
        </tbody>
      </table>
    </Card>
  );
}

function RawValue({ row }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <span className="mono">{row.cut !== null && !open ? row.cut : row.text}</span>
      {row.date && <p className="caption">{row.date}</p>}
      {row.cut !== null && (
        <button type="button" className="explorer-text-control body-small" onClick={() => setOpen((o) => !o)}>
          {open ? WORDS.X70[1] : WORDS.X70[0]}
        </button>
      )}
    </>
  );
}
