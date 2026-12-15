import { Link } from 'react-router-dom';
import { WORDS, fill } from '@tapestry/explorerWords';

/**
 * The box under a name input (story tapestry-explorer-change #5; ADR tapestry-explorer-change/0005 Decision 4; design
 * guide, "The name is taken"). It draws explorerChange.nameBox's model and knows nothing about what is being made: the
 * caller gives the model, `onOpen(row)` (the link props of "Open this {name}"), `onAdd(row)`, whether "Make a new
 * {name}" is `chosen`, `onToggleNew`, `controls` (the id of the region that choice shows) and `busy`.
 *
 * Its first line stands in a status region that stays in the page while empty, so a screen reader hears it when it
 * comes, and focus stays where it was. Each row is the node's name in semibold over its line, and one text control at
 * the right, whose aria-describedby names that line, so two like controls are told apart. No motion, nothing red.
 */

/** Words with their bold marks as strong: parts [{ text, bold }], or a string with "**" around bold text. */
function Bold({ of }) {
  const parts = Array.isArray(of) ? of : String(of).split('**').map((text, i) => ({ text, bold: i % 2 === 1 }));
  return parts.map((p, i) => (p.bold ? <strong key={i}>{p.text}</strong> : <span key={i} className={p.mono ? 'mono' : undefined}>{p.text}</span>));
}

export default function NameTaken({ id, model, onOpen, onAdd, chosen, onToggleNew, controls, busy }) {
  const control = 'explorer-text-control body-small explorer-name-taken-control';
  return (
    <div id={id} className={model ? 'explorer-name-taken' : 'explorer-name-taken-none'}>
      <p role="status" className="body-small explorer-name-taken-first">{model ? <Bold of={model.first} /> : null}</p>
      {model ? (
        <>
          {model.rows.map((row, i) => {
            const lineId = `${id}-line-${i}`;
            return (
              <div key={row.key} className="explorer-name-taken-row">
                <div className="explorer-name-taken-text">
                  <span className="body-small explorer-name-taken-name">{row.name}</span>
                  <span id={lineId} className="body-small explorer-name-taken-line"><Bold of={row.line} /></span>
                </div>
                {row.control === 'open' ? (
                  <Link {...onOpen(row)} className={control} aria-describedby={lineId}>{row.controlText}</Link>
                ) : (
                  <button type="button" className={control} disabled={busy} aria-describedby={lineId} onClick={() => onAdd(row)}>{row.controlText}</button>
                )}
              </div>
            );
          })}
          {model.more > 0 ? <p className="body-small explorer-name-taken-more">{fill(WORDS.X82, { n: model.more })}</p> : null}
          {model.newRow ? (
            <div className="explorer-name-taken-row">
              <div className="explorer-name-taken-text">
                <span className="body-small explorer-name-taken-name">{model.newRow.title}</span>
                <span id={`${id}-line-new`} className="body-small explorer-name-taken-line"><Bold of={model.newRow.line} /></span>
              </div>
              <button
                type="button"
                className={chosen ? `${control} explorer-name-taken-chosen` : control}
                disabled={busy}
                aria-expanded={!!chosen}
                aria-controls={controls}
                aria-describedby={`${id}-line-new`}
                onClick={onToggleNew}
              >
                {chosen ? model.newRow.chosen : model.newRow.control}
              </button>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
