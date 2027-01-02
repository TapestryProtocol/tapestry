import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { pageOf } from '@tapestry/explorerAddress';
import { arrange } from '@tapestry/explorerTable';
import { canShowList, listSourceOf, pageArrangement, panelLayoutMode, previewRowKey } from '@tapestry/explorerPanels';
import useStill from './useStill';

export function buildTableListSnapshot({ table, conceptKey = null, nodeKey = null, conceptName = '', choiceLabel = null, rows, view, spec, mapRow }) {
  const first = arrange(rows, { ...view, page: 1 }, spec);
  const allRows = [...first.rows];
  for (let p = 2; p <= first.pages; p++) {
    allRows.push(...arrange(rows, { ...view, page: p }, spec).rows);
  }
  return {
    table,
    conceptKey,
    nodeKey,
    conceptName,
    choiceLabel,
    filterText: '',
    page: view.page || 1,
    rows: allRows.map(mapRow),
  };
}

/**
 * Shared state for the Explorer's left ListPanel and right PreviewPanel (story tapestry-explorer-finish/1;
 * ADR tapestry-explorer-finish/0001 Decision 2). Mounted once in ExplorerPage while the gate is open.
 *
 * A table saves its rows as a name in it is pressed (`saveSnapshot`), so "Show list" on the page that opens lists them as
 * the table had them, with no second read. Nothing but "Show list" opens the list (ADR tapestry-explorer-finish/0010).
 *
 * `renames` holds the name each word renamed on its page now has, by tapestryKey, and `renamed(tapestryKey, name)` adds
 * one, so the list panel shows the new name without reading again (story tapestry-explorer-change #20; ADR
 * tapestry-explorer-change/0020 Decision 7).
 *
 * `listPlace` is where the list stands (ADR tapestry-explorer-finish/0010 Decision 6): a page with a left column calls
 * `holdColumns` while it is drawn, and the list then takes that column's place ('column') or, where the page is in one
 * column, is a sheet over it ('sheet'). Every other page keeps it in a 'panel' at its side. In the first two, focus goes
 * into the list as it opens (ListPanel.jsx) and to `listToggle`, "Show list", as it closes.
 *
 * `arrangement` is how a page with a left column stands in the window (PageColumns.jsx). A panel beside it changes nothing
 * in it (ADR tapestry-explorer-finish/0011 Decision 2).
 *
 * `folded` says that a list built on the shared table draws each row as one bar, on the concepts page and in the tabs of a
 * concept and a word, `sheet` that the preview stands over the rows, there and
 * on a concept's or a word's page and on a graph's pictures in one column, and `opener` is the control that opened it (ADR
 * tapestry-explorer-finish/0009).
 *
 * `previewFacts` is what the open preview's row holds now, { key, row, counts, placement }, the last two the state of each read
 * (explorerConcepts.COUNTS). A list of concepts shows its rows before their counts and places are in, and tells the preview as
 * they come (`tellPreview`). `preview` itself stays the same object, so nothing starts again: not its reads, its scroll or its
 * focus (ADR tapestry-explorer-finish/0012 Decision 6).
 *
 * `tabSlot` is the element of the preview panel's tab "Atomization" while that tab is open, else null. The panel sets it, and
 * the page that opened the preview fills it (ADR concept-graphical-view/0002).
 */
const PanelsContext = createContext({
  listOpen: false,
  canList: false,
  listSource: null,
  getSnapshot: () => null,
  saveSnapshot: () => {},
  toggleList: () => {},
  listToggle: null,
  listPlace: 'panel',
  holdColumns: () => undefined,
  closeList: () => {},
  preview: null,
  selectedPreviewKey: null,
  openPreview: () => {},
  closePreview: () => {},
  dropSheet: () => {},
  layoutMode: { floating: false, listFloat: false, previewFloat: false },
  arrangement: 'beside',
  folded: false,
  sheet: false,
  opener: null,
  renames: new Map(),
  renamed: () => {},
  previewFacts: null,
  tellPreview: () => {},
  tabSlot: null,
  setTabSlot: () => {},
});

export function usePanels() {
  return useContext(PanelsContext);
}

const FOCUSABLE = 'button, a[href], [tabindex]';

/** Whether focus is in the preview, or `lost`, on nothing at all: a browser that gives a pressed button no focus leaves it there. */
const focusNow = () => {
  const at = document.activeElement;
  return { inside: Boolean(at && at.closest && at.closest('.explorer-preview-panel')), lost: !at || at === document.body };
};

/** Gives focus to `control`, or to the page's heading when that is gone, and leaves the window where it is. */
function giveBack(control) {
  if (control && control.isConnected) {
    control.focus({ preventScroll: true });
    if (document.activeElement === control) return;
  }
  const heading = document.querySelector ? document.querySelector('.explorer-main h1') : null;
  if (!heading) return;
  if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
  heading.focus({ preventScroll: true });
}

const snapshotKeyOf = (src) => (src ? `${src.table}:${src.conceptKey || src.nodeKey || ''}` : null);

export function PanelsProvider({ children }) {
  const location = useLocation();
  const page = useMemo(() => pageOf(location.pathname, location.search), [location.pathname, location.search]);
  const [listOpen, setListOpen] = useState(false);
  const [columns, setColumns] = useState(0);
  const listToggle = useRef(null);
  const backToToggle = useRef(false);
  const [preview, setPreview] = useState(null);
  const [opener, setOpener] = useState(null);
  const [previewFacts, tellPreview] = useState(null);
  const [tabSlot, setTabSlot] = useState(null);
  const [snapshots, setSnapshots] = useState(() => new Map());
  const [renames, setRenames] = useState(() => new Map());
  const [windowWidth, setWindowWidth] = useState(() => (typeof window !== 'undefined' && window.innerWidth) || 1280);

  const pageUrlKey = `${location.pathname}${location.search}`;
  const prevUrlRef = useRef(pageUrlKey);
  useEffect(() => {
    if (prevUrlRef.current !== pageUrlKey) {
      prevUrlRef.current = pageUrlKey;
      setPreview(null);
    }
  }, [pageUrlKey]);

  const navState = location.state || null;
  const listSource = useMemo(() => listSourceOf(page, navState), [page, navState]);
  const canList = useMemo(() => canShowList(page, navState), [page, navState]);

  useEffect(() => {
    if (!canList) setListOpen(false);
  }, [canList]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onResize = () => setWindowWidth(window.innerWidth || 1280);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const holdColumns = useCallback(() => {
    setColumns((n) => n + 1);
    return () => setColumns((n) => n - 1);
  }, []);

  // The list counts as a panel beside the page only where it is one: in the column's place it takes no room.
  const listed = Boolean(listOpen && canList);
  const arrangement = pageArrangement({ windowWidth });
  const listPlace = columns < 1 ? 'panel' : arrangement === 'one' ? 'sheet' : 'column';
  const docked = listed && listPlace === 'panel';

  const layoutMode = useMemo(
    () => panelLayoutMode({ windowWidth, listOpen: docked, previewOpen: Boolean(preview) }),
    [windowWidth, docked, preview],
  );

  // The concepts page, a concept's and a word's fold the rows of their lists while the window makes them one column (ADR
  // tapestry-explorer-finish/0013 Decision 4). On the concepts page's folded rows the preview is a sheet (ADR tapestry-explorer-finish/0009 Decisions 3 and 4), and so it is
  // on a concept's and a word's page in a window that narrow, under the row it was opened from (ADR
  // tapestry-explorer-finish/0010 Decision 6). A picture's preview has no row and floats as before.
  const narrow = arrangement === 'one';
  const folded = narrow && ['concepts', 'concept', 'node', 'nodes', 'health-audit'].includes(page.kind);
  const sheet = Boolean(preview) && ((page.kind === 'concepts' && narrow) || (narrow && columns > 0 && Boolean(opener)));
  const listSheet = listed && listPlace === 'sheet';

  // A sheet moves the window by itself, so only a preview over or beside a wider page is held still.
  const mark = useStill(preview);
  const pressedLast = useRef(null);

  // What a docked or floating preview gives focus back to. A picture says nothing of the node that was pressed, so the last
  // control pressed on the page is kept too.
  const backTo = useRef(null);
  const clicked = useRef(null);
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onClick = (e) => { clicked.current = e.target && e.target.closest ? e.target.closest(FOCUSABLE) : null; };
    window.addEventListener('click', onClick, true);
    return () => window.removeEventListener('click', onClick, true);
  }, []);

  const closePreview = useCallback(() => {
    if (!narrow) mark(pressedLast.current);
    setPreview(null);
    if (sheet) {
      if (opener && opener.isConnected) opener.focus();
      return;
    }
    const { inside, lost } = focusNow();
    if (inside || lost) giveBack(backTo.current);
  }, [sheet, opener, narrow, mark]);

  // The rows under the sheet have changed, so it has no row to stand under. Focus stays where it is, and goes to `to`
  // only when it was in the sheet.
  const dropSheet = useCallback((to) => {
    const at = document.activeElement;
    if (to && at && at.closest && at.closest('.explorer-preview-sheet')) to.focus({ preventScroll: true });
    setPreview(null);
  }, []);

  const closeList = useCallback(() => {
    backToToggle.current = listPlace !== 'panel';
    setListOpen(false);
  }, [listPlace]);
  useEffect(() => {
    if (listOpen || !backToToggle.current) return;
    backToToggle.current = false;
    if (listToggle.current) listToggle.current.focus();
  }, [listOpen]);

  // Escape closes a preview beside or over the page only from inside it, so a form, a chooser or the search box on the page
  // keeps the key to itself (ADR tapestry-explorer-finish/0011 Decision 4). A sheet closes from anywhere, as the list does.
  const listEscapes = layoutMode.floating || listSheet;
  useEffect(() => {
    if (typeof window === 'undefined' || !(preview || listEscapes)) return undefined;
    const onKeyDown = (e) => {
      if (!e || e.key !== 'Escape') return;
      if (preview && (sheet || focusNow().inside)) closePreview();
      else if (listOpen && listEscapes) closeList();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [listEscapes, sheet, preview, listOpen, closePreview, closeList]);

  const saveSnapshot = useCallback((snapshot) => {
    const k = snapshotKeyOf(snapshot);
    if (!k) return;
    setSnapshots((prev) => {
      const next = new Map(prev);
      next.set(k, snapshot);
      return next;
    });
  }, []);

  // One sheet at a time: the list closes the preview's, and a preview closes the list's.
  const toggleList = useCallback(() => {
    if (sheet) setPreview(null);
    setListOpen((v) => !v);
  }, [sheet]);

  // `from` is the control that was pressed, where a sheet opens under its row and sends focus back to it. `pressed` is the
  // same control for a page whose preview is never a sheet. A graph's pictures say neither, and their sheet opens from
  // the last control pressed (ADR tapestry-explorer-finish/0017 Decision 4).
  const openPreview = useCallback((target, from = null, pressed = from) => {
    if (listSheet) setListOpen(false);
    pressedLast.current = pressed;
    backTo.current = pressed || clicked.current;
    if (!narrow) mark(pressed);
    setPreview(target || null);
    setOpener(from || (page.kind === 'picture' ? clicked.current : null));
  }, [listSheet, narrow, mark, page.kind]);

  const getSnapshot = useCallback((src) => {
    const k = snapshotKeyOf(src);
    return k ? (snapshots.get(k) || null) : null;
  }, [snapshots]);

  const renamed = useCallback((tapestryKey, name) => {
    if (typeof tapestryKey !== 'string' || !tapestryKey || typeof name !== 'string' || !name) return;
    setRenames((prev) => {
      const next = new Map(prev);
      next.set(tapestryKey, name);
      return next;
    });
  }, []);

  const selectedPreviewKey = useMemo(() => previewRowKey(preview), [preview]);

  const value = useMemo(() => ({
    listOpen: listed,
    listToggle,
    listPlace,
    holdColumns,
    canList,
    listSource,
    page,
    getSnapshot,
    saveSnapshot,
    toggleList,
    closeList,
    preview,
    selectedPreviewKey,
    openPreview,
    closePreview,
    dropSheet,
    opener,
    sheet,
    folded,
    layoutMode,
    arrangement,
    renames,
    renamed,
    previewFacts,
    tellPreview,
    tabSlot,
    setTabSlot,
  }), [
    listed, listPlace, holdColumns, canList, listSource, page, getSnapshot, saveSnapshot,
    toggleList, closeList, preview, selectedPreviewKey,
    openPreview, closePreview, dropSheet, opener, sheet, folded, layoutMode, arrangement, renames, renamed, previewFacts, tabSlot,
  ]);

  return <PanelsContext.Provider value={value}>{children}</PanelsContext.Provider>;
}
