/**
 * A square tag, hand-built from tokens (tapestry-explorer-read #5; design guide, Square tag): a word type as the word
 * stores it, in mono, in a box 20 px high with a hairline edge and no fill. It is no control.
 */
export default function SquareTag({ children }) {
  return <span className="mono explorer-square-tag">{children}</span>;
}
