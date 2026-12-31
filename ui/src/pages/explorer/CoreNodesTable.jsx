import { useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { WORDS, FILLS, fill, parts, within } from '@tapestry/explorerWords';
import { coreRows, NOT_SET } from '@tapestry/explorerConcept';
import { coreNodeThreads } from '@tapestry/threads';
import Loom from '../../skins/Loom';
import { Card } from './ds/Card';
import FailurePanel from './FailurePanel';
import { FoldedNamed } from './FoldedCell';
import Parts from './Parts';
import ScrollBox from './ScrollBox';
import TabHead from './TabHead';
import { useTrailLinks } from './useTrail';
import { usePanels } from './PanelsContext';
import Skeleton from './Skeleton';
import { FAILED, IN, useReadAll } from './readAll';

/**
 * A concept's "Core nodes" tab (tapestry-explorer-read #4; ADR tapestry-explorer-read/0004 Decisions 5, 7 and 10;
 * design guide B31 and B33): the nodes that define the concept, under the caption CP6, one row a node in B31's order
 * of roles, then by tapestryKey. A role held twice reads two rows. A role held by no node reads its words and "Not
 * set", so a concept with no JSON Schema reads "JSON Schema · Not set" (X123). "Labels" reads the node's labels in
 * mono. The concept header's name links to its word page (ADR tapestry-explorer-read/0005 Decision 6); the other
 * names stand as plain text until queue stories 4 and 12.
 *
 * The table draws the Table card's table with its own markup: no sort button, no filter box and no pager, so the rows
 * keep their order, and the view writes nothing into the address. The total line counts the rows that name a node
 * (L20). While it reads, X85 over still skeleton rows; a failed read shows X43 with "Try again", which repeats that
 * read alone.
 */

const LIST = '/api/tapestry/graph/list-core-nodes';
const WIDTHS = ['30%', '40%', '30%'];
const NO_ROLES = [];

const nameOf = (node) => (typeof node.name === 'string' && node.name !== '' ? node.name : null);

// The concept header's name opens its word page, with no concept to be seen from (ADR tapestry-explorer-read/0005
// Decision 6); every other role's name stays plain text.
function NodeName({ node, onLeave }) {
  const { link } = useTrailLinks();
  const words = nameOf(node) || <span className="caption">{WORDS.X84}</span>;
  if (!node || !node.tapestryKey) return words;
  return <Link {...link({ node: node.tapestryKey }, { table: 'core', name: nameOf(node) })} onClick={onLeave} className="explorer-link">{words}</Link>;
}
const labelsOf = (node) => (Array.isArray(node.labels) ? node.labels : []);

function nodesWords(count) {
  return count === 1 ? WORDS.L20[3] : fill(WORDS.L20[2], { n: count.toLocaleString('en-US') });
}

export default function CoreNodesTable() {
  const { concept, onReadStatus } = useOutletContext();
  const { saveSnapshot, openPreview, selectedPreviewKey, folded } = usePanels();
  const name = concept.name || WORDS.X84;
  const read = useReadAll(LIST, { concept: concept.key, pov: 'everyone', limit: '200' }, 'coreNodes', onReadStatus);
  const missing = read.data && Array.isArray(read.data.missing) ? read.data.missing : NO_ROLES;
  const rows = useMemo(() => coreRows(read.rows, missing), [read.rows, missing]);
  // The status region stands in the card from its first render and takes X85 a render later, so a screen reader hears it.
  const [captionOn, setCaptionOn] = useState(false);
  useEffect(() => { setCaptionOn(true); }, []);
  const coreNodesOf = within(WORDS.X85[3], 'name', FILLS.coreNodesOf);

  const keepList = () => saveSnapshot({
    table: 'core',
    conceptKey: concept.key,
    conceptName: name,
    filterText: '',
    page: 1,
    rows: rows.filter((r) => r.node && r.node.tapestryKey).map((r) => ({
      rowKey: r.node.tapestryKey,
      name: nameOf(r.node) || WORDS.X84,
      lines: [nameOf(r.node) || WORDS.X84],
      target: { node: r.node.tapestryKey },
    })),
  });

  let body;
  if (read.state === FAILED) {
    body = <FailurePanel title={parts(within(WORDS.X43, 'name', FILLS.coreNodesOf), { concept: name })} onTryAgain={read.retry} />;
  } else if (read.state !== IN) {
    body = <Skeleton />;
  } else {
    const drawn = coreNodeThreads(rows);
    const role = (name) => (folded ? name : undefined);
    body = (
      <>
        <ScrollBox label={WORDS.X177[4]} className={folded ? 'explorer-scroll explorer-scroll-folded explorer-woven' : 'explorer-scroll explorer-woven'}>
          <Loom
            rows=":scope > table > tbody > tr"
            {...drawn}
            tone={rows.map((r) => (selectedPreviewKey && r.node && r.node.tapestryKey && selectedPreviewKey === `node:${r.node.tapestryKey}` ? 'black' : 'white'))}
          />
          <table role={role('table')} className={['explorer-table', folded && 'explorer-table-folded explorer-table-unsorted'].filter(Boolean).join(' ')}>
            <thead role={role('rowgroup')}>
              <tr role={role('row')}>
                {WORDS.X122.map((term, i) => (
                  <th key={term} scope="col" role={role('columnheader')} className="caption" style={folded ? undefined : { width: WIDTHS[i] }}>
                    <span className="explorer-heading explorer-heading-plain"><span className="explorer-term">{term}</span></span>
                  </th>
                ))}
                <th scope="col" role={role('columnheader')} className="caption explorer-col-preview" />
              </tr>
            </thead>
            <tbody role={role('rowgroup')}>
              {rows.map((r) => {
                const nKey = r.node && r.node.tapestryKey;
                const selected = selectedPreviewKey && nKey && selectedPreviewKey === `node:${nKey}`;
                const labels = r.node && labelsOf(r.node).length ? <code className="mono">{labelsOf(r.node).join(', ')}</code> : null;
                return (
                  <tr key={nKey ? `${r.role} ${nKey}` : r.role} role={role('row')} className={selected ? 'explorer-row-selected' : undefined}>
                    <th scope="row" role={role('rowheader')} className="body-small explorer-name">
                      <span className="explorer-name-line">{r.words}</span>
                    </th>
                    <td role={role('cell')} className={folded ? 'body-small explorer-one-line' : 'body-small'}>{r.node ? <NodeName node={r.node} onLeave={keepList} /> : NOT_SET}</td>
                    <td role={role('cell')} className={folded ? 'body-small explorer-one-line' : 'body-small'}>{labels && folded ? <FoldedNamed term={WORDS.X122[2]}>{labels}</FoldedNamed> : labels}</td>
                    <td role={role('cell')} className="body-small explorer-cell-control explorer-cell-preview">
                      {nKey && (
                        <button
                          type="button"
                          className="explorer-text-control body-small"
                          aria-label={fill(WORDS.AN1, { name: nameOf(r.node) || WORDS.X84 })}
                          onClick={(ev) => openPreview({ kind: 'word', key: nKey, name: nameOf(r.node) || WORDS.X84, row: r.node }, ev ? ev.currentTarget : null)}
                        >
                          {WORDS.X69}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </ScrollBox>
        <div className="explorer-foot">
          <p className="body-small explorer-total">{nodesWords(rows.filter((r) => r.node).length)}</p>
        </div>
      </>
    );
  }

  return (
    <Card className="explorer-table-card">
      <TabHead title={WORDS.X177[4]} lead={WORDS.CP6} />
      <p role="status" className="explorer-status body-small">
        {captionOn && read.state !== IN && read.state !== FAILED ? <Parts of={parts(coreNodesOf, { concept: name })} /> : null}
      </p>
      {body}
    </Card>
  );
}
