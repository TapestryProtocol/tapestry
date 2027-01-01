import { threadPath } from '@tapestry/threads';

/**
 * The thread to the chosen node (ADR tapestry-explorer-finish/0018), inside a picture's own SVG: `routes` are the points of
 * each line along the way, from the top down. Under each stretch runs a wider one in the ground's colour, so the lines it
 * crosses stop short of it. `covers` are the boxes of the nodes that are faded, { x, y, w, h }: a faded node lets what is
 * under it through, so the ground stands between. Loom.jsx draws the threads beside a list; it sways past rows and can't follow a route.
 */
export default function PictureThread({ routes, covers = [] }) {
  return routes.length > 0 && (
    <g className="explorer-picture-thread">
      {routes.map((r, i) => <path key={`under-${i}`} className="explorer-picture-thread-under" d={threadPath(r)} />)}
      {routes.map((r, i) => <path key={i} className="explorer-picture-thread-line" d={threadPath(r)} />)}
      {covers.map((c) => <rect key={`${c.x} ${c.y}`} className="explorer-picture-thread-cover" x={c.x} y={c.y} width={c.w} height={c.h} />)}
    </g>
  );
}

/** The thread's line in a picture's legend, its sample as long as the others. */
export function ThreadSample() {
  return <svg aria-hidden="true" className="explorer-picture-thread-sample" width="40" height="10" viewBox="0 0 40 10"><path className="explorer-picture-thread-line" d="M 0 5 L 40 5" /></svg>;
}
