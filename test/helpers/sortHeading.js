'use strict';
/**
 * A heading of the Explorer's shared table, read as it is drawn (ADR tapestry-explorer-finish/0009 Decision 5): one
 * button holds the column's words, the order's words where an arrow can't say them, and the arrow.
 *
 *   headingWords(cell)   the column's words, or null for a cell that isn't such a heading
 *   orderWords(cell)     the order's words in view, or null
 *   arrow(cell)          'up' or 'down', or null for a heading that does not sort
 */
const { all, text } = require('./jsxRender');

const classed = (tree, name) => all(tree, (n) => String((n.props && n.props.className) || '').split(/\s+/).includes(name))[0] || null;
const flat = (n) => (n ? text(n).replace(/\s+/g, ' ').trim() : null);

const headingWords = (cell) => flat(classed(cell, 'explorer-term'));
const orderWords = (cell) => flat(classed(cell, 'explorer-sort-words'));
function arrow(cell) {
  const drawn = classed(cell, 'explorer-sort-arrow');
  if (!drawn) return null;
  return String(drawn.props.className).split(/\s+/).includes('explorer-sort-arrow-down') ? 'down' : 'up';
}

module.exports = { headingWords, orderWords, arrow };
