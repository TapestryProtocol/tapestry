import { useEffect, useId, useMemo, useRef } from 'react';
import { WORDS, FILLS, fill } from '@tapestry/explorerWords';
import { formFields, isChooser, problemLine, problemTargets } from '@tapestry/explorerChange';
import { boldWords } from './ChangeFailure';
import FailurePanel from './FailurePanel';
import FieldInput from './FieldInput';
import { useSourceNames } from './NewElementForm';
import Skeleton from './Skeleton';
import { useReadOne, FAILED, IN } from './readAll';

/**
 * A concept's fields in the card that places a word in it, after add-to-concept refused the word's fields (story
 * tapestry-explorer-change #19; ADR tapestry-explorer-change/0019 Decision 7). It reads describe-concept for the concept
 * and draws, under "{name}'s fields for {concept}" (CH231), one input for each field (explorerChange.formFields), each
 * problem under its input, by problemTargets and problemLine as story 4 draws them; focus goes to the first input with a
 * problem after each answer (`sent`). A problem at the section's name or slug, or at no field drawn, belongs to the
 * panel: `onReady({ entries, panelLines, count })` gives the card what it sends and what its panel counts.
 */

const DESCRIBE = '/api/tapestry/graph/describe-concept';
const pick = (d) => (d && typeof d === 'object' ? d : null);

export default function ConceptFieldInputs({ conceptKey, conceptName, name, problems, values, chosen, onChange, disabled, sent, onReadStatus, onReady }) {
  const describe = useReadOne(DESCRIBE, { concept: conceptKey, pov: 'everyone' }, pick, onReadStatus);
  const data = describe.state === IN ? describe.value : null;
  const sectionKey = data && data.concept && typeof data.concept.key === 'string' ? data.concept.key : null;
  const entries = useMemo(() => (data ? formFields(data.properties, data.schema && data.schema.document, sectionKey) : []), [data, sectionKey]);
  const sources = useSourceNames(entries.filter((e) => isChooser(e.input)).map((e) => e.enumerates.concept));
  const sourceName = (e) => (e && e.enumerates && sources[e.enumerates.concept]) || WORDS.X84;
  const targets = useMemo(() => (data ? problemTargets(problems, entries, sectionKey) : null), [data, problems, entries, sectionKey]);
  const entryOf = (p) => {
    const field = typeof p.field === 'string' && sectionKey && p.field.startsWith(`${sectionKey}.`) ? p.field.slice(sectionKey.length + 1).split('.')[0] : null;
    return entries.find((e) => e.field === field) || null;
  };
  const lineOf = (p) => {
    const entry = entryOf(p);
    return { problem: p, line: problemLine(p, { concept: conceptName, entry, sectionKey, source: entry && isChooser(entry.input) ? sourceName(entry) : null }) };
  };
  const refs = useRef({});
  const baseId = useId();

  // The panel's lines and count: an add's name and slug problems belong to the word being added, not to an input.
  useEffect(() => {
    if (!targets) return;
    const panelLines = [...targets.panel, ...targets.name].map(lineOf);
    onReady({ entries, panelLines, count: Object.keys(targets.fields).length + panelLines.length });
  }, [targets, sources]); // eslint-disable-line react-hooks/exhaustive-deps

  // Focus moves to the first input with a problem, in the form's order, once the fields are drawn and after each answer.
  useEffect(() => {
    if (!targets) return;
    const first = entries.find((e) => targets.fields[e.field]);
    if (first && refs.current[first.field]) refs.current[first.field].focus();
  }, [sent, !!targets]); // eslint-disable-line react-hooks/exhaustive-deps

  let fields;
  if (describe.state === FAILED) fields = <FailurePanel title={fill(WORDS.X43, { name: FILLS.thisConcept })} onTryAgain={describe.retry} />;
  else if (!data) fields = <Skeleton />;
  else {
    fields = entries.map((e) => (
      <FieldInput
        key={e.field}
        entry={e}
        id={`${baseId}-${e.field}`}
        value={values[e.field]}
        valueName={chosen[e.field]}
        conceptName={sourceName(e)}
        disabled={disabled}
        onReadStatus={onReadStatus}
        inputRef={(node) => { refs.current[e.field] = node; }}
        lines={((targets && targets.fields[e.field]) || []).map(lineOf)}
        onChange={(v, label) => onChange(e.field, v, label)}
      />
    ));
  }
  return (
    <>
      <p className="body-small explorer-field-label">{boldWords(fill(WORDS.CH231, { name, concept: conceptName }))}</p>
      {fields}
    </>
  );
}
