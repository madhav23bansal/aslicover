import { expect, test } from 'vitest';
import { pageAt } from '../src/lib/scroll-page';

const stack = (count: number, height: number) =>
  Array.from({ length: count }, (_, n) => ({ top: n * (height + 10), height }));

test('a page opened at its top is the current page, whatever its height', () => {
  for (const height of [200, 550, 1600]) {
    const sheets = stack(9, height);
    for (const n of [0, 1, 4]) expect(pageAt(sheets, sheets[n].top, 600)).toBe(n);
  }
});

test('a tall page stays current until the next one reaches the middle', () => {
  const sheets = stack(3, 1000);
  expect(pageAt(sheets, 650, 600)).toBe(0);
  expect(pageAt(sheets, 750, 600)).toBe(1);
});

test('the bottom is the last page, and a file that fits on screen starts at the first', () => {
  const sheets = stack(4, 200);
  expect(pageAt(sheets, 230, 600)).toBe(3);
  expect(pageAt(stack(2, 200), 0, 600)).toBe(0);
  expect(pageAt([], 0, 600)).toBe(0);
});
