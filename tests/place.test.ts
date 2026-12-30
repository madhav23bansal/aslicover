import { expect, test } from 'vitest';
import { AMOUNTS, every, place } from '../src/lib/place';

test('every stop sits on its own place, and typed amounts sit between', () => {
  AMOUNTS.forEach((n, i) => {
    expect(place(AMOUNTS, n)).toBe(i);
  });
  expect(place(AMOUNTS, 750000)).toBe(6.5);
  expect(place(AMOUNTS, 1)).toBe(0);
  expect(place(AMOUNTS, 9e9)).toBe(AMOUNTS.length - 1);
  expect(every(500, 1000, 2600)).toEqual([1000, 1500, 2000, 2500]);
});
