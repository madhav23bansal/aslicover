import { expect, test } from 'vitest';
import sample from '../src/data/sample-report.json';
import { DEMO_FIXES, DEMO_SCORES } from '../src/lib/demo-fix';
import type { Report } from '../src/lib/facts';
import { FIXES, scoreReport } from '../src/lib/score';

test('the landing page shows the scores the sample policy really gets', () => {
  const [a, b] = DEMO_FIXES.map((f) => f.id);
  const score = (fixed: string[]) =>
    scoreReport(sample as unknown as Report, new Date('2026-12-29'), fixed).total;
  for (const f of DEMO_FIXES) expect(f.fix).toBe(FIXES[f.id]);
  expect(score([])).toBe(DEMO_SCORES[0]);
  expect(score([a])).toBe(DEMO_SCORES[1]);
  expect(score([b])).toBe(DEMO_SCORES[1]);
  expect(score([a, b])).toBe(DEMO_SCORES[2]);
});
