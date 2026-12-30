import { expect, test } from 'vitest';
import { type ClauseId, costOf, DEMO_CLAUSES, DEMO_START, demoBill, ROOM } from '../src/lib/demo-bill';
import { AMOUNTS } from '../src/lib/place';

// The last three are typed, not on a stop.
const amounts = [...AMOUNTS, 100001, 333333, 7654321];

const ids = DEMO_CLAUSES.map((c) => c.id);
const every = Array.from({ length: 2 ** ids.length }, (_, n) => ids.filter((_, i) => n & (1 << i)));
const rooms = [ROOM.min, 3500, 7500, DEMO_START.room, 19500, ROOM.max];
const inputs = amounts.flatMap((cover) =>
  amounts.flatMap((bill) => rooms.map((room) => ({ cover, bill, room }))),
);

test('the sliders can return to where they started', () => {
  expect(AMOUNTS).toContain(DEMO_START.cover);
  expect(AMOUNTS).toContain(DEMO_START.bill);
});

test('the page opens on the example used in the video', () => {
  const out = demoBill(ids);
  expect(out.cuts.map((c) => c.amount)).toEqual([100000, 50000, 50000, 60000, 0]);
  expect([out.youPay, out.insurerPays]).toEqual([260000, 240000]);
});

test('the bill always adds up, whatever the numbers and clauses', () => {
  for (const x of inputs)
    for (const on of every) {
      const out = demoBill(on, x);
      expect(out.insurerPays + out.youPay).toBe(x.bill);
      expect(out.insurerPays).toBeLessThanOrEqual(x.cover);
      expect(out.cuts.reduce((a, c) => a + c.amount, 0)).toBe(out.youPay);
    }
});

test('no clause can lower what you pay', () => {
  for (const x of inputs)
    for (const on of every)
      for (const id of ids.filter((y) => !on.includes(y)))
        expect(demoBill([...on, id] as ClauseId[], x).youPay).toBeGreaterThanOrEqual(demoBill(on, x).youPay);
});

test('a clause costs nothing extra once the cover has run out', () => {
  const small = { cover: 200000, bill: 2500000, room: 50000 };
  expect(demoBill(ids, small).insurerPays).toBe(200000);
  expect(ids.map((id) => costOf(id, ids, small))).toEqual([0, 0, 0, 0]);
  expect(ids.map((id) => costOf(id, ids, DEMO_START))).toEqual([80000, 40000, 40000, 60000]);
});
