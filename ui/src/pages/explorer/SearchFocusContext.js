import { createContext, useContext } from 'react';

/**
 * Context bridging the not-found page (P14, D56) to the context-row search input so
 * "Search the whole graph" (X51[1]) puts focus in the search box with nothing typed.
 */
export const SearchFocusContext = createContext({ focusSearch: () => {}, inputRef: null });

export function useSearchFocus() {
  return useContext(SearchFocusContext);
}
