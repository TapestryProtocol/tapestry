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
 * `folded` says that the concepts page draws each row as one bar, `sheet` that the preview stands over the rows, there and
 * on a concept's or a word's page in one column, and `opener` is the control that opened it (ADR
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

  // The concepts page folds its rows while the window makes it one column. On folded rows the preview is a sheet (ADR tapestry-explorer-finish/0009 Decisions 3 and 4), and so it is
  // on a concept's and a word's page in a window that narrow, under the row it was opened from (ADR
  // tapestry-explorer-finish/0010 Decision 6). A picture's preview has no row and floats as before.
  const narrow = arrangement === 'one';
  const folded = page.kind === 'concepts' && narrow;
  const sheet = Boolean(preview) && (folded || (narrow && columns > 0 && Boolean(opener)));
  const listSheet = listed && listPlace === 'sheet';

  // A sheet moves the window by itself, so only a preview over or beside a wider page is held still.
  const mark = useStill(preview);
  const pressedLast = useRef(null);

  const closePreview = useCallback(() => {
    if (!narrow) mark(pressedLast.current);
    setPreview(null);
    if (sheet && opener && opener.isConnected) opener.focus();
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

  useEffect(() => {
    if (typeof window === 'undefined' || !(layoutMode.floating || listSheet)) return undefined;
    const onKeyDown = (e) => {
      if (e && e.key === 'Escape') {
        if (preview) closePreview();
        else if (listOpen) closeList();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [layoutMode.floating, listSheet, preview, listOpen, closePreview, closeList]);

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
  // same control for a page whose preview is never a sheet.
  const openPreview = useCallback((target, from = null, pressed = from) => {
    if (listSheet) setListOpen(false);
    pressedLast.current = pressed;
    if (!narrow) mark(pressed);
    setPreview(target || null);
    setOpener(from);
  }, [listSheet, narrow, mark]);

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
