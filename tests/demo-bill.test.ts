import { expect, test } from 'vitest';
import { BILLS, type ClauseId, COVERS, DEMO_CLAUSES, DEMO_START, demoBill, ROOM } from '../src/lib/demo-bill';

const ids = DEMO_CLAUSES.map((c) => c.id);
const every = Array.from({ length: 2 ** ids.length }, (_, n) => ids.filter((_, i) => n & (1 << i)));
const rooms = [ROOM.min, 3500, 7500, DEMO_START.room, 19500, ROOM.max];
const inputs = COVERS.flatMap((cover) =>
  BILLS.flatMap((bill) => rooms.map((room) => ({ cover, bill, room }))),
);

test('the sliders can return to where they started', () => {
  expect(COVERS).toContain(DEMO_START.cover);
  expect(BILLS).toContain(DEMO_START.bill);
});

test('the page opens on the example used in the video', () => {
  const out = demoBill(ids);
  expect(out.rows.map((r) => r.amount)).toEqual([60000, 150000, 90000, 150000, 50000]);
  expect([out.youPay, out.insurerPays]).toEqual([260000, 240000]);
});

test('the bill always adds up, whatever the numbers and clauses', () => {
  for (const x of inputs)
    for (const on of every) {
      const out = demoBill(on, x);
      expect(out.insurerPays + out.youPay).toBe(x.bill);
      expect(out.insurerPays).toBeLessThanOrEqual(x.cover);
      expect(out.rows.reduce((a, r) => a + r.amount, 0)).toBe(x.bill);
      expect(out.rows.reduce((a, r) => a + r.cut, 0) + out.deductible + out.copay + out.above).toBe(
        out.youPay,
      );
      for (const r of out.rows) expect(r.cut >= 0 && r.cut <= r.amount).toBe(true);
    }
});

test('no clause can lower what you pay', () => {
  for (const x of inputs)
    for (const on of every)
      for (const id of ids.filter((y) => !on.includes(y)))
        expect(demoBill([...on, id] as ClauseId[], x).youPay).toBeGreaterThanOrEqual(demoBill(on, x).youPay);
});
