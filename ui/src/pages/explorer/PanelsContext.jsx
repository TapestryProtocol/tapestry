import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { pageOf } from '@tapestry/explorerAddress';
import { arrange } from '@tapestry/explorerTable';
import { canShowList, listSourceOf, pageArrangement, panelLayoutMode, previewRowKey } from '@tapestry/explorerPanels';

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
 * `arrangement` is how a page with a left column stands in the room the docked panels leave it (PageColumns.jsx).
 *
 * `folded` says that the concepts page draws each row as one bar, `sheet` that its preview stands over those rows, and
 * `opener` is the control that opened it (ADR tapestry-explorer-finish/0009).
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
  const [preview, setPreview] = useState(null);
  const [opener, setOpener] = useState(null);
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

  const layoutMode = useMemo(
    () => panelLayoutMode({ windowWidth, listOpen: Boolean(listOpen && canList), previewOpen: Boolean(preview) }),
    [windowWidth, listOpen, canList, preview],
  );

  const arrangement = pageArrangement({
    windowWidth, listOpen: Boolean(listOpen && canList), previewOpen: Boolean(preview), previewWide: Boolean(preview && preview.wide),
  });

  // The concepts page folds its rows while the window alone makes it one column; one column beside a docked panel keeps
  // its cells. On folded rows the preview is a sheet (ADR tapestry-explorer-finish/0009 Decisions 3 and 4).
  const folded = page.kind === 'concepts' && pageArrangement({ windowWidth }) === 'one';
  const sheet = folded && Boolean(preview);

  const closePreview = useCallback(() => {
    setPreview(null);
    if (sheet && opener && opener.isConnected) opener.focus();
  }, [sheet, opener]);

  // The rows under the sheet have changed, so it has no row to stand under. Focus stays where it is, and goes to `to`
  // only when it was in the sheet.
  const dropSheet = useCallback((to) => {
    const at = document.activeElement;
    if (to && at && at.closest && at.closest('.explorer-preview-sheet')) to.focus({ preventScroll: true });
    setPreview(null);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !layoutMode.floating) return undefined;
    const onKeyDown = (e) => {
      if (e && e.key === 'Escape') {
        if (preview) closePreview();
        else if (listOpen) setListOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [layoutMode.floating, preview, listOpen, closePreview]);

  const saveSnapshot = useCallback((snapshot) => {
    const k = snapshotKeyOf(snapshot);
    if (!k) return;
    setSnapshots((prev) => {
      const next = new Map(prev);
      next.set(k, snapshot);
      return next;
    });
  }, []);

  const toggleList = useCallback(() => {
    setListOpen((v) => !v);
  }, []);

  const closeList = useCallback(() => {
    setListOpen(false);
  }, []);

  // `from` is the control that was pressed, where a sheet opens under its row and sends focus back to it.
  const openPreview = useCallback((target, from = null) => {
    setPreview(target || null);
    setOpener(from);
  }, []);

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
    listOpen: Boolean(listOpen && canList),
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
    tabSlot,
    setTabSlot,
  }), [
    listOpen, canList, listSource, page, getSnapshot, saveSnapshot,
    toggleList, closeList, preview, selectedPreviewKey,
    openPreview, closePreview, dropSheet, opener, sheet, folded, layoutMode, arrangement, renames, renamed, tabSlot,
  ]);

  return <PanelsContext.Provider value={value}>{children}</PanelsContext.Provider>;
}
