import { describe, expect, it } from 'vitest';
import { payForBill } from '../src/lib/bill';
import type { Fact, FactKey, Facts, Passage, Profile, Report } from '../src/lib/facts';
import { INSURERS } from '../src/lib/insurers';
import { rightsFor } from '../src/lib/rights';
import { coverPlan, fixable, scoreReport } from '../src/lib/score';
import { numbersIn, verifyFact } from '../src/lib/verify';

const f = (finding: string, amount: number | null = null, basis: Fact['basis'] = 'in_force'): Fact => ({
  finding,
  amount,
  basis,
  detail: '',
  passages: ['x'],
});
const profile: Profile = {
  insurer: 'HDFC ERGO General Insurance',
  product: null,
  uin: null,
  policy_type: null,
  start_date: '2026-01-01',
  end_date: null,
  first_start_date: '2025-01-01',
  members_covered: null,
  premium_inr: null,
};
const best: Facts = {
  room_rent: f('no_limit'),
  disease_sublimits: f('none'),
  copay: f('none'),
  deductible: f('none'),
  base_sum_insured: f('fixed', 25e5),
  day_one_extra: f('included', 100),
  bonus: f('given_even_after_claims', 50),
  bonus_limit: f('capped', 100),
  restoration: f('refills_without_limit', 100),
  restoration_same_person: f('allowed'),
  restoration_same_illness: f('allowed'),
  restoration_trigger: f('partly_used_is_enough'),
  restoration_gap: f('no_gap'),
  proportionate_deduction: f('does_not_apply'),
  icu_limit: f('no_limit'),
  modern_treatments: f('covered_in_full'),
  mental_illness: f('covered'),
  consumables: f('covered'),
  pre_hospital: f('covered', 60),
  post_hospital: f('covered', 180),
  initial_wait: f('applies', 30),
  ped_wait: f('applies', 36),
  specific_wait: f('applies', 24),
};
const report = (facts: Facts, p: Partial<Profile> = {}): Report => ({
  facts,
  profile: { ...profile, ...p },
  riders: [],
  docs: [],
  passages: {},
  marks: {},
});
const today = new Date('2026-12-29T00:00:00Z');
const check = (r: Report, id: string) => scoreReport(r, today).checks.find((c) => c.id === id);

describe('score', () => {
  it('rates a policy with every main feature as strong', () => {
    const s = scoreReport(report(best), today);
    expect(s.total).toBeGreaterThanOrEqual(80);
    expect(s.provisional).toBe(false);
  });
  it.each<[FactKey, Fact]>([
    ['room_rent', f('rupee_cap', 5000)],
    ['copay', f('every_claim', 10)],
    ['disease_sublimits', f('some')],
    ['deductible', f('applies', 2e5)],
    ['room_rent', f('single_private_room')],
  ])('caps the total when %s fails', (k, fact) => {
    expect(scoreReport(report({ ...best, [k]: fact }), today).total).toBe(59);
  });
  it('never treats missing or add-on-only terms as good or bad', () => {
    const s = scoreReport(
      report({ ...best, copay: f('not_found'), consumables: f('covered', null, 'optional') }),
      today,
    );
    expect(s.checks.filter((c) => ['copay', 'consumables'].includes(c.id)).map((c) => c.status)).toEqual([
      'unknown',
      'unknown',
    ]);
    expect(s.provisional).toBe(true);
    expect(scoreReport(report({}), today).total).toBeNull();
  });
  it('charges in full for a policy with no restoration or bonus', () => {
    const s = scoreReport(report({ ...best, restoration: f('none'), bonus: f('none') }), today);
    expect(s.checks.filter((c) => c.section === 'cover').reduce((n, c) => n + c.weight, 0)).toBe(30);
    expect(s.sections.find((x) => x.id === 'cover')?.percent).toBeCloseTo(13.5 / 30);
  });
  it('weights add up as published', () => {
    const { checks } = scoreReport(report(best), today);
    const sum = (id: string) => checks.filter((c) => c.section === id).reduce((n, c) => n + c.weight, 0);
    expect(['dealbreakers', 'cover', 'insurer', 'features', 'waiting'].map(sum)).toEqual([30, 30, 15, 17, 8]);
  });
  it('answers "what if" questions with the same rules', () => {
    const bad = report({
      ...best,
      room_rent: f('rupee_cap', 5000),
      copay: f('every_claim', 10),
      consumables: f('not_covered'),
    });
    expect(
      fixable(scoreReport(bad, today).checks)
        .map((c) => c.id)
        .slice(0, 3),
    ).toEqual(['room_rent', 'copay', 'consumables']);
    expect(scoreReport(bad, today, ['room_rent']).total).toBe(59);
    expect(scoreReport(bad, today, ['room_rent', 'copay', 'consumables']).total).toBe(
      scoreReport(report(best), today).total,
    );
  });
  it('counts waiting time already served', () => {
    expect(check(report(best), 'initial_wait')?.status).toBe('pass');
    expect(check(report(best), 'specific_wait')?.says).toContain('1 January 2027');
    expect(check(report(best), 'ped_wait')?.says).toContain('1 January 2028');
    expect(check(report({ ...best, declared_conditions: f('some') }), 'ped_wait')?.weight).toBe(8);
  });
  it('keeps insurers inside or below the 70 to 85% range by three-year average', () => {
    const avg = (n: string) =>
      (INSURERS.find((x) => x.name === n)?.claims ?? []).reduce((a, b) => a + b, 0) / 3;
    for (const n of ['HDFC ERGO', 'ICICI Lombard', 'Tata AIG', 'Bajaj General'])
      expect(avg(n)).toSatisfy((v: number) => v >= 70 && v <= 85);
    for (const n of ['Star Health', 'Niva Bupa', 'Care Health', 'Aditya Birla Health'])
      expect(avg(n)).toBeLessThan(70);
  });
});

describe('checks added from IRDAI rules', () => {
  it('ignores proportionate cuts when the room has no limit', () => {
    const r = report({ ...best, proportionate_deduction: f('applies') });
    expect(check(r, 'proportionate_deduction')?.status).toBe('pass');
    expect(
      check(report({ ...r.facts, room_rent: f('rupee_cap', 5000) }), 'proportionate_deduction')?.status,
    ).toBe('partial');
  });
  it('marks new checks as new on older reports, without changing the score for them', () => {
    const { icu_limit: _, ...old } = best;
    expect(check(report(old), 'icu_limit')).toMatchObject({ status: 'unknown', earned: null });
    expect(check(report(old), 'icu_limit')?.says).toContain('New check');
  });
  it('dates each right from the policy', () => {
    const p = { start_date: '2026-03-01', end_date: '2027-02-28', first_start_date: '2024-03-01' };
    const text = rightsFor(p, today)
      .map((r) => r.text)
      .join(' ');
    expect(text).toContain('From 1 March 2029');
    expect(text).toContain('between 30 December 2026 and 29 January 2027');
    expect(rightsFor({ start_date: null, end_date: null, first_start_date: null }, today)[1].text).toContain(
      '30 to 60 days',
    );
  });
});

describe('cover plan', () => {
  it('stops growing at the bonus limit', () => {
    expect(coverPlan(best)?.years.map((y) => y.total / 1e5)).toEqual([50, 62.5, 75, 75, 75]);
  });
  it('keeps growing without a bonus limit', () => {
    expect(
      coverPlan({ ...best, bonus: f('given_even_after_claims', 100), bonus_limit: f('no_cap') })?.years.map(
        (y) => y.total / 1e5,
      ),
    ).toEqual([50, 75, 100, 125, 150]);
  });
});

describe('bill', () => {
  const base = {
    bill: 10e5,
    roomPerDay: 15000,
    roomAllowed: 10000,
    proportionate: true,
    protectedPercent: 0,
    consumablesPercent: 10,
    consumablesCovered: true,
    deductible: 0,
    copayPercent: 0,
    coverAvailable: 50e5,
  };
  it('charges only room excess for three days without proportional cuts', () => {
    const stay = { ...base, roomAllowed: 8000, roomPerDay: 12000, days: 3, proportionate: false };
    expect(payForBill(stay).youPay).toBe(12000);
    expect(payForBill({ ...stay, roomPerDay: 8000 }).youPay).toBe(0);
    expect(payForBill({ ...stay, proportionate: true, protectedPercent: 50 }).youPay).toBe(166667);
  });
  it('cuts room-linked charges in proportion', () => expect(payForBill(base).youPay).toBe(333333));
  it('never cuts medicines, implants, tests or ICU because of the room', () => {
    expect(payForBill({ ...base, protectedPercent: 40 }).youPay).toBe(200000);
    expect(payForBill({ ...base, protectedPercent: 100 }).youPay).toBe(0);
  });
  it('takes a 20% co-pay from 1 crore', () =>
    expect(
      payForBill({ ...base, bill: 1e7, roomAllowed: null, copayPercent: 20, coverAvailable: 2e7 }).youPay,
    ).toBe(20e5));
  it('never charges more than the bill', () => {
    const r = payForBill({
      ...base,
      consumablesCovered: false,
      deductible: 2e5,
      copayPercent: 20,
      coverAvailable: 1e5,
    });
    expect(r.youPay + r.insurerPays).toBe(10e5);
    expect(r.insurerPays).toBe(1e5);
  });
});

describe('checking the AI’s answers', () => {
  const byId = new Map<string, Passage>([
    ['x', { id: 'x', doc: 0, page: 1, text: 'Covered up to Rs 10,00,000 after 3 years and 5 Lakhs' }],
  ]);
  it('reads Indian numbers and periods', () => {
    const n = numbersIn(
      'Rs 10,00,000 or 25 lakhs, 1.5 crore, three (3) years, thirty-six months, 1% per day',
    );
    for (const v of [1000000, 2500000, 15000000, 36, 1]) expect(n.has(v)).toBe(true);
  });
  it('rejects invented passages, numbers and choices', () => {
    expect(verifyFact('base_sum_insured', f('fixed', 10e5), byId).finding).toBe('fixed');
    expect(verifyFact('ped_wait', f('applies', 36), byId).finding).toBe('applies');
    expect(verifyFact('base_sum_insured', f('fixed', 50e5), byId).finding).toBe('unclear');
    expect(verifyFact('base_sum_insured', { ...f('fixed', 10e5), passages: ['zz'] }, byId).finding).toBe(
      'unclear',
    );
    expect(verifyFact('copay', f('nil'), byId).finding).toBe('unclear');
  });
  it('finds a number when a clause is split across two passages, but looks no further', () => {
    const p = (id: string, text: string): [string, Passage] => [id, { id, doc: 0, page: 1, text }];
    const split = new Map([
      p('d1p1.1', 'Post-hospitalisation expenses'),
      p('d1p1.2', 'for 90 days.'),
      p('d1p1.3', 'Limit 45 days'),
    ]);
    const cite = (n: number) =>
      verifyFact('post_hospital', { ...f('covered', n), passages: ['d1p1.1'] }, split);
    expect(cite(90)).toMatchObject({ finding: 'covered', passages: ['d1p1.1', 'd1p1.2'] });
    expect(cite(45).finding).toBe('unclear');
  });
});
