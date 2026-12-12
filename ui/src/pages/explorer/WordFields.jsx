import { WORDS, FILLS, fill, parts } from '@tapestry/explorerWords';
import { fieldsOf, sentenceOf, tierOf } from '@tapestry/explorerWord';
import { namesLine } from '@tapestry/explorerConcept';
import { Card } from './ds/Card';
import FailurePanel from './FailurePanel';
import Parts from './Parts';
import { Status } from './Reading';
import { Sentence } from './ValidationNodes';
import { FAILED, IN, READING, useReadOne } from './readAll';

/**
 * A word's tier line, its card "Fields" and X128 under it (tapestry-explorer-read #6; ADR tapestry-explorer-read/0006
 * Decision 6; design guide, Tier line and Field list). The word's page renders them between the head and the cards.
 *
 * The tier line is a caption in a status region of its own, from the word's first render, so a screen reader hears it
 * change. Its id comes from the page read's rows and the check read's marks (tierOf): TL6 while the mark of the concept
 * seen from has not arrived, TL7 when the check did not run, TL4 at once for a concept with no JSON Schema, else TL1,
 * TL2 or TL3. Its concept is semibold, and the tier name is plain text with no hint (D58).
 *
 * The card has its own read, graph list-node-fields, which starts once the page read has answered. Under the title, a
 * status region stands in every state, as the other cards' do: while the card reads, it holds X85's fourth form with
 * FILLS.wordFields over three still skeleton rows (B34), and it is empty once the read lands or fails. Its rows come
 * from fieldsOf: at Tier 2 the fields the JSON Schema of the concept seen from names, each a mono name and its value;
 * at Tier 1 Name and Description, or Names and Description for a concept header. A value is text as stored, JSON in
 * mono, a list one item under another, or "Not set" (X83). X129 stands in place of the rows at Tier 2 and under them at
 * Tier 1, and X247 in place of the rows when the JSON Schema names no field. While the mark reads, the Tier 1 rows
 * stand over three still skeleton rows, and X129 waits for the tier. X128 stands under a Tier 1 card once its read has
 * landed, as plain text until queue story 17 builds "Advanced". A failed read shows X43 with "Try again", which repeats
 * this read alone. A 401 or a 403 goes to the gate.
 */

const FIELDS = '/api/tapestry/graph/list-node-fields';
const SKELETON_ROWS = [0, 1, 2];

const named = (name) => (typeof name === 'string' && name !== '' ? name : WORDS.X84);

/** Three still rows, as R3-PhysicsOutside draws them: a 200 px and a 32 px bar, hidden from assistive technology. */
function SkeletonRows() {
  return SKELETON_ROWS.map((n) => (
    <div key={n} className="explorer-skeleton-row" aria-hidden="true">
      <span className="explorer-bar explorer-bar-field" />
      <span className="explorer-bar explorer-bar-field-end" />
    </div>
  ));
}

/** A value as fieldsOf gives it. */
function Value({ value }) {
  if (!value) return <span className="explorer-not-set">{WORDS.X83}</span>;
  if (value.items) return <ul className="explorer-field-items">{value.items.map((item, i) => <li key={i}><Value value={item} /></li>)}</ul>;
  if (value.json !== undefined) return <code className="mono">{value.json}</code>;
  return value.text;
}

function Row({ row }) {
  if (row.field !== undefined) {
    return (
      <tr>
        <th scope="row" className="mono">{row.field}</th>
        <td className="body-small"><Value value={row.value} /></td>
      </tr>
    );
  }
  // A concept header's Names, as the concept's overview gives them (X93).
  let value = row.value;
  if (row.names !== undefined) {
    const line = namesLine(row.names, WORDS);
    value = line === null ? null : { text: line };
  }
  return (
    <tr>
      <th scope="row" className="body-small explorer-name">{WORDS[row.words][row.form]}</th>
      <td className="body-small"><Value value={value} /></td>
    </tr>
  );
}

function Rows({ fields, conceptName }) {
  return (
    <>
      {fields.rows.length > 0 && (
        <table className="explorer-field-list">
          <tbody>{fields.rows.map((row) => <Row key={row.field !== undefined ? `field ${row.field}` : `${row.words} ${row.form}`} row={row} />)}</tbody>
        </table>
      )}
      {fields.pending && <SkeletonRows />}
      {fields.noSection && !fields.pending && (
        <p className="body-small explorer-field-note">
          <Sentence of={sentenceOf({ id: 'X129', fills: { 'concept key': fields.noSection, concept: conceptName }, mono: ['concept key'] }, WORDS)} />
        </p>
      )}
      {fields.none && <p className="body-small explorer-field-note"><Sentence of={sentenceOf({ id: 'X247', fills: { concept: conceptName } }, WORDS)} /></p>}
    </>
  );
}

const fieldsAnswer = (data) => (Array.isArray(data.concepts) && Array.isArray(data.schemas) && data.sections && typeof data.sections === 'object' ? data : null);

export default function WordFields({ nodeKey, data, seen, check, onReadStatus }) {
  const read = useReadOne(FIELDS, { node: nodeKey, pov: 'everyone' }, fieldsAnswer, onReadStatus);
  const tier = tierOf(data.validationNodes, seen, check && { answer: check.state === IN ? check.value : null, failed: check.state === FAILED });
  const concept = data.concepts.find((c) => c.tapestryKey === seen);
  const conceptName = named(concept && concept.name);
  const fields = read.state === IN ? fieldsOf(read.value, seen, tier.id, data.validationNodes) : null;
  let body;
  if (fields) body = <Rows fields={fields} conceptName={conceptName} />;
  else if (read.state === FAILED) body = <FailurePanel title={fill(WORDS.X43, { name: FILLS.wordFields })} onTryAgain={read.retry} />;
  else body = <SkeletonRows />;
  return (
    <>
      <p role="status" className="caption explorer-tier-line"><Parts of={parts(WORDS[tier.id], { concept: conceptName })} /></p>
      <Card className="explorer-fields">
        <h2 className="h4">{WORDS.L1}</h2>
        <Status caption={read.state === READING ? fill(WORDS.X85[3], { name: FILLS.wordFields }) : null} />
        {body}
      </Card>
      {fields && fields.advanced && <p className="body-small">{WORDS.X128}</p>}
    </>
  );
}
