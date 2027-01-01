import { useEffect } from 'react';

/** Tells the page whether its picture is drawn, and that it is not once the picture goes. */
export default function useTellReady(ready, onReady) {
  useEffect(() => {
    if (!onReady) return undefined;
    onReady(ready);
    return () => onReady(false);
  }, [ready, onReady]);
}
