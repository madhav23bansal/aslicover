import { useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';
const watch = (changed: () => void) => {
  const q = matchMedia(QUERY);
  q.addEventListener('change', changed);
  return () => q.removeEventListener('change', changed);
};

/** True when the visitor asked for less motion. The server can't know, so the first draw says false. */
export const useCalm = () =>
  useSyncExternalStore(
    watch,
    () => matchMedia(QUERY).matches,
    () => false,
  );
