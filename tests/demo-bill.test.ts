import { expect, test } from 'vitest';
import { type ClauseId, DEMO_CLAUSES, DEMO_TOTAL, demoBill } from '../src/lib/demo-bill';

const ids = DEMO_CLAUSES.map((c) => c.id);
const every = Array.from({ length: 2 ** ids.length }, (_, n) => ids.filter((_, i) => n & (1 << i)));

test('the bill always adds up, whichever clauses are on', () => {
  for (const on of every) {
    const out = demoBill(on);
    expect(out.insurerPays + out.youPay).toBe(DEMO_TOTAL);
    expect(out.rows.reduce((a, b) => a + b, 0) + out.deductible + out.copay).toBe(out.youPay);
  }
});

test('no clause can lower what you pay', () => {
  for (const on of every)
    for (const id of ids.filter((x) => !on.includes(x)))
      expect(demoBill([...on, id] as ClauseId[]).youPay).toBeGreaterThan(demoBill(on).youPay);
});
