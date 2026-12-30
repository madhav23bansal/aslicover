/**
 * Which page a reader is on, counted from 0. A tall page counts until its end passes the middle of the
 * screen, a short one until half of it has gone. At the very bottom it is always the last page.
 */
export function pageAt(sheets: { top: number; height: number }[], scrolled: number, view: number) {
  const end = sheets.at(-1);
  if (!end) return 0;
  if (scrolled > 0 && scrolled + view >= end.top + end.height - 2) return sheets.length - 1;
  const n = sheets.findIndex((s) => s.top + s.height > scrolled + Math.min(view, s.height) / 2);
  return n < 0 ? sheets.length - 1 : n;
}
