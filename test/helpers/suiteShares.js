'use strict';
/**
 * One suite file run as several suites (ADR test-gate-speed/0001, Amendment 6).
 *
 * A registry entry `{ file, shares: <n> }` is n units of the gate, "<name>/share-<i>-of-<n>", each in a process of its
 * own. The engine calls each one's run({ share: { index: i, count: n } }), and the suite picks its tests with takeShare().
 *
 * Share i of n holds the tests at places i, i + n, i + 2n, … of the file. So every test is in exactly one share, a test
 * added anywhere in the file is in one without a list to edit, and slow tests that sit side by side go to different shares.
 *
 * Nothing passes with nothing run: a share that isn't { index, count } with 1 ≤ index ≤ count, or that would hold no
 * test, throws, and a suite whose result doesn't answer for the share it was given fails (shareProblem).
 */

const isWhole = (n) => Number.isInteger(n) && n >= 1;

function shareText(share) {
  return share && typeof share === 'object' ? `share ${share.index} of ${share.count}` : `share ${JSON.stringify(share)}`;
}

/** How many of `of` tests share { index, count } holds. */
function sizeOfShare({ index, count }, of) { return of < index ? 0 : Math.floor((of - index) / count) + 1; }

/**
 * The tests this run of a suite runs, given run()'s options: { tests, share }. With no share asked for, as when the file
 * is run by itself, it is all of them, and share is null. The suite returns `share` with its counts.
 */
function takeShare(tests, options) {
  const wanted = options ? options.share : undefined;
  if (wanted === undefined) return { tests, share: null };
  if (!wanted || !isWhole(wanted.index) || !isWhole(wanted.count) || wanted.index > wanted.count) {
    throw new Error(`${shareText(wanted)} is not a share of a suite: it takes whole numbers, 1 ≤ index ≤ count`);
  }
  const { index, count } = wanted;
  const mine = tests.filter((_, i) => i % count === index - 1);
  if (!mine.length) throw new Error(`${shareText(wanted)} holds no test: the suite has ${tests.length}, so it can't be run in ${count} shares`);
  return { tests: mine, share: { index, count, of: tests.length } };
}

/** What is wrong with a suite's result for the share it was given, or null: it must name that share and count its tests. */
function shareProblem(result, wanted) {
  const got = result.share;
  if (!got || got.index !== wanted.index || got.count !== wanted.count || !isWhole(got.of)) {
    return `was given ${shareText(wanted)} and its result doesn't say it ran it — a suite with shares picks its tests with takeShare() and returns its share (test/helpers/suiteShares.js)`;
  }
  const size = sizeOfShare(wanted, got.of);
  const counted = result.pass + result.fail + (result.skipped || 0);
  if (!size || counted !== size) return `${shareText(wanted)} holds ${size} of the suite's ${got.of} tests, and its result counts ${counted}`;
  return null;
}

module.exports = { takeShare, shareProblem };
