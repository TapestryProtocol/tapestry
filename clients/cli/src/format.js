'use strict';
/** Small text helpers shared by the CLI's modules. */

/** A whole number with commas between each three digits: 1234567 becomes '1,234,567'. Takes a number or a bigint. */
const commas = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

module.exports = { commas };
