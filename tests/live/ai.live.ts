// Live accuracy check: reads the fictional sample with the real AI and compares it with a hand-written key.
// Usage: pnpm check-ai. REPEAT=60 pads the policy with that many extra pages of wording.
import { existsSync, readFileSync } from 'node:fs';
import { getDocumentProxy } from 'unpdf';
import { expect, it } from 'vitest';
import { MODELS } from '../../src/lib/ai';
import { extract } from '../../src/lib/extract';
import type { FactKey } from '../../src/lib/facts';
import { type OpenPdf, readPdf } from '../../src/lib/pdf';
import { redact } from '../../src/lib/redact';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const KEY: Partial<Record<FactKey, [string, (number | null)?, string?]>> = {
  room_rent: ['rupee_cap', 8000],
  proportionate_deduction: ['applies', null],
  disease_sublimits: ['some'],
  copay: ['none', null],
  deductible: ['none', null],
  base_sum_insured: ['fixed', 1000000],
  day_one_extra: ['not_found', null],
  bonus: ['only_if_no_claim', 10],
  bonus_limit: ['capped', 50],
  bonus_accrued: ['stated', 200000],
  bonus_after_claim: ['reduced'],
  restoration: ['one_refill_many_claims', 100],
  restoration_same_person: ['allowed'],
  restoration_same_illness: ['not_allowed'],
  restoration_trigger: ['must_be_fully_used'],
  restoration_gap: ['not_found', null],
  restoration_first_claim: ['from_second_claim'],
  consumables: ['covered'],
  pre_hospital: ['covered', 60],
  post_hospital: ['covered', 90],
  day_care: ['all_covered'],
  home_hospitalisation: ['covered'],
  road_ambulance: ['covered', 2000],
  icu_limit: ['no_limit', null],
  modern_treatments: ['not_found', null],
  mental_illness: ['not_found', null],
  air_ambulance: ['not_covered'],
  organ_donor: ['covered'],
  ayush: ['covered'],
  initial_wait: ['applies', 30],
  ped_wait: ['applies', 36],
  specific_wait: ['applies', 24],
  declared_conditions: ['some'],
  health_checkup: ['covered', 3000, 'optional'],
};

it('finds the terms in the fictional policy', { timeout: 240_000 }, async () => {
  const { pages, passages } = await readPdf(
    getDocumentProxy as unknown as OpenPdf,
    new Uint8Array(readFileSync('public/sample-policy.pdf')),
    0,
  );
  const extra = Array.from({ length: Number(process.env.REPEAT ?? 0) }, (_, n) => ({
    id: `d1p${pages + n + 1}.1`,
    doc: 0,
    page: pages + n + 1,
    text: `Annexure ${n + 1}. ${'The Insured Person shall give notice in writing to the Company at its registered office and shall provide such information as the Company may reasonably require. '.repeat(18)}`,
  }));
  const started = Date.now();
  const got = await extract(
    [{ name: 'sample-policy.pdf', pages: pages + extra.length }],
    redact([...passages, ...extra]).passages,
    () => {},
  );
  const wrong = Object.entries(KEY).filter(([k, [finding, amount, basis]]) => {
    const f = got.facts[k as FactKey];
    return !(
      f?.finding === finding &&
      (amount === undefined || f.amount === amount) &&
      (!basis || f.basis === basis)
    );
  });
  const total = Object.keys(KEY).length;
  console.log(
    `${MODELS[0]} ${total - wrong.length}/${total} terms, ${got.riders.length} add-ons, ${((Date.now() - started) / 1000).toFixed(1)}s`,
    wrong.map(([k]) => `${k}: ${JSON.stringify(got.facts[k as FactKey])?.slice(0, 160)}`),
  );
  expect(wrong).toHaveLength(0);
});
