'use strict';
/**
 * The older pages a brain keeps (ADR brain-home/0008), by their paths under public/. Everything that decides what a brain
 * serves of public/'s .html files reads these two lists; a file on neither is not found there.
 *
 *   KEPT_PAGES    page file → the addresses that serve it. The first is the page's own: every other address of the file
 *                 leads there
 *   KEPT_PIECES   piece of a page, which the kept pages load by script → the file of src/middleware/brainPieces/ that a
 *                 brain answers with, or null when it answers with the piece itself
 */

const KEPT_PAGES = new Map([
  ['pages/index.html', ['/legacy/', '/legacy/index.html']],
  ['pages/manage/manage-administrators.html', ['/legacy/manage-administrators.html']],
  ['pages/manage/manage-administrator.html', ['/legacy/manage-administrator.html']],
  ['pages/manage/task.html', ['/legacy/task.html']],
]);

// The header's script asks for a menu by who is signed in, and for nav2.html when that one doesn't come.
const KEPT_PIECES = new Map([
  ['components/header/header.html', null],
  ['components/footer/footer.html', 'footer.html'],
  ['components/header/navbars/nav_unauthenticated.html', 'menu.html'],
  ['components/header/navbars/nav_guest.html', 'menu.html'],
  ['components/header/navbars/nav_customer.html', 'menu.html'],
  ['components/header/navbars/nav_owner.html', 'menu.html'],
  ['components/header/navbars/nav_basic_content.html', 'menu.html'],
  ['components/header/navbars/nav2.html', 'menu.html'],
]);

module.exports = { KEPT_PAGES, KEPT_PIECES };
