import { Link } from 'react-router-dom';
import { edgeNoticeParts } from '@tapestry/explorerTapestry';
import { WORDS } from '@tapestry/explorerWords';
import { useGraph } from './GraphContext';

/**
 * Edge-of-tapestry notice line (`X67`, B28): stands directly under the context row (`R3-PhysicsOutside`) when a
 * reader followed a link, opened an address, pasted a `tapestryKey`, or picked an outside concept that widened the
 * active tapestry to the whole graph. Shows `"Back to {tapestry}"` as an underlined inline link back to `backHref`.
 */
export default function NoticeLine({ nodeNames = null }) {
  const { leftTapestry } = useGraph();
  if (!leftTapestry) return null;

  const liveName = nodeNames && typeof nodeNames.get === 'function' ? nodeNames.get(leftTapestry.nodeKey) : null;
  const displayNodeName = leftTapestry.nodeName
    || (typeof liveName === 'string' && liveName !== '' ? liveName : null)
    || leftTapestry.nodeKey.slice(0, 8);
  const { before, linkText, after } = edgeNoticeParts(displayNodeName, leftTapestry.tapestryName, WORDS);

  return (
    <p role="status" className="body-small explorer-notice-line">
      {before}
      <Link to={leftTapestry.backHref} className="explorer-notice-link">
        {linkText}
      </Link>
      {after}
    </p>
  );
}
