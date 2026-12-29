import { flushSync } from 'react-dom';

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Changes the page and lets the browser morph matching elements from their old place to their new one. */
export function morph(change: () => void, name = '') {
  if (!document.startViewTransition || calm()) return change();
  // The styles use the name to pick which elements travel.
  const root = document.documentElement;
  root.dataset.morph = name;
  const t = document.startViewTransition(() => flushSync(change));
  // A newer change cuts the animation short. The change itself still happens.
  t.ready.catch(() => {});
  t.finished.catch(() => {}).then(() => root.dataset.morph === name && delete root.dataset.morph);
}
