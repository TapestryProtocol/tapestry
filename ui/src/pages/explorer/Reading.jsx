import { useEffect, useState } from 'react';

/**
 * The reading state of a part that is no table (design guide, Skeleton with its caption and Mounted card; review round
 * 1 of tapestry-explorer-read #3): the caption X85 in a status region, then three still bars, 320, 240 and 96 px wide
 * and 12 px apart, hidden from assistive technology. The region stands from the first render and takes the caption a
 * render later, so a screen reader hears it (B34), as the tables' captions do. Each mount holds the caption back
 * again, so a "Try again" that reads afresh is heard too.
 */
export default function Reading({ caption }) {
  const [on, setOn] = useState(false);
  useEffect(() => { setOn(true); }, []);
  return (
    <>
      <p role="status" className="explorer-status body-small">{on ? caption : null}</p>
      <Bars />
    </>
  );
}

/** Three still bars for the lines a mounted card will hold. */
export function Bars() {
  return (
    <div className="explorer-card-lines" aria-hidden="true">
      <span className="explorer-bar explorer-bar-long" />
      <span className="explorer-bar explorer-bar-medium" />
      <span className="explorer-bar explorer-bar-short" />
    </div>
  );
}
