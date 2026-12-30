/** Where an amount sits along a slider's stops. An amount between two stops sits between them. */
export function place(stops: number[], value: number) {
  const next = stops.findIndex((s) => s >= value);
  if (next === -1) return stops.length - 1;
  if (next === 0) return 0;
  const before = stops[next - 1];
  return next - 1 + (value - before) / (stops[next] - before);
}
/** Evenly spaced stops. A misread figure must not ask for millions of them. */
export const every = (step: number, min: number, max: number) =>
  Array.from({ length: Math.min(1000, Math.floor((max - min) / step) + 1) }, (_, n) => min + n * step);
/** Where the sliders for large amounts stop: close together where most policies and bills are. */
export const AMOUNTS = [1, 2, 3, 4, 5, 6, 7, 8, 10, 15, 20, 25, 30, 40, 50, 75, 100].map((n) => n * 100000);
