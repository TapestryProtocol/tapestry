import { COUNTED, countWords } from '@tapestry/explorerConcept';
import { WORDS } from '@tapestry/explorerWords';

/**
 * What a cell reads in a folded row, where no heading stands over it (ExplorerTable's `folded`; ADR
 * tapestry-explorer-finish/0009 Decision 3).
 *
 * A count reads with its noun, in the words of a concept's Overview: "1 set", "0 elements". `n` is the count,
 * 'pending' for a still bar before the noun, or null for one that could not be read: X40 then stands after the word of
 * its column's heading, since "Not counted" does not say what. A "Sits under" that could not be read does the same.
 */
export function FoldedCount({ which, n }) {
  const at = COUNTED.indexOf(which);
  if (n === 'pending') {
    return <><span className="explorer-bar explorer-bar-count" aria-hidden="true" />{WORDS.X94[at].replace('{n}', '')}</>;
  }
  if (typeof n !== 'number') return <FoldedUnread term={WORDS.X86[at + 1]} words={WORDS.X40[0]} />;
  const [figure, ...noun] = countWords(which, n, WORDS).split(' ');
  return (
    <span className={n === 0 ? 'explorer-fold-none' : undefined}>
      <span className={n === 0 ? undefined : 'explorer-fold-figure'}>{figure}</span>{` ${noun.join(' ')}`}
    </span>
  );
}

/** Where a concept sits, quieter for one that is under none. */
export function FoldedSits({ placement, children }) {
  return placement && placement.reading === 'under-none' ? <span className="explorer-fold-none">{children}</span> : children;
}

export function FoldedUnread({ term, words }) {
  return <><span className="explorer-fold-term">{term}</span>{` ${words}`}</>;
}
