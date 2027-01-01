import { Button } from './ds/Button';

/**
 * The zoom under a picture (ADR tapestry-explorer-finish/0017 Decision 2). `items` are its controls in order, each
 * { label, onPress, disabled, current, plain }; `current` is the view in effect.
 *
 * On a concept's and a word's page they are text buttons. With `outlined`, on the Picture tab, they are small outlined
 * buttons that are always there, and the one in effect is marked aria-current. A `plain` item stays a text button.
 */
export default function PictureZoom({ items, outlined = false }) {
  return (
    <div className="explorer-picture-controls">
      {items.map(({ label, onPress, disabled = false, current = false, plain = false }) => (outlined && !plain
        ? <Button key={label} type="button" variant="secondary" disabled={disabled} aria-current={current ? 'true' : undefined} onClick={onPress}>{label}</Button>
        : <button key={label} type="button" className="explorer-text-control body-small" disabled={disabled} onClick={onPress}>{label}</button>
      ))}
    </div>
  );
}
