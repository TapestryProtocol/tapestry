import { useEffect, useState } from 'react';

/**
 * The reading state of a part that is no table (design guide, Skeleton with its caption and Mounted card; review rounds
 * 1 and 2 of tapestry-explorer-read #3).
 *
 * Status is a mounted card's status region. It stands in every state of the card, right after the card's title, so
 * React keeps its node from one state to the next, as the tables keep theirs. It takes its caption a render after it
 * first stands, so a screen reader hears the first caption (B34). A caption that comes after "Try again" lands in a
 * region that already stood, so a screen reader hears it too. `look` is its classes, where it isn't a card's.
 */
export function Status({ caption, look = 'explorer-status body-small' }) {
  const [on, setOn] = useState(false);
  useEffect(() => { setOn(true); }, []);
  return <p role="status" className={look}>{on && caption ? caption : null}</p>;
}

/** Three still bars for the lines a mounted card will hold: 320, 240 and 96 px wide, 12 px apart, hidden from assistive
 *  technology. */
export function Bars() {
  return (
    <div className="explorer-card-lines" aria-hidden="true">
      <span className="explorer-bar explorer-bar-long" />
      <span className="explorer-bar explorer-bar-medium" />
      <span className="explorer-bar explorer-bar-short" />
    </div>
  );
}

/** The words of a page that reads itself, as its title, a render after their status region stands. */
export function PageReading({ words }) {
  const [on, setOn] = useState(false);
  useEffect(() => { setOn(true); }, []);
  return <div role="status" className="explorer-status">{on ? <h1 className="body-small">{words}</h1> : null}</div>;
}
