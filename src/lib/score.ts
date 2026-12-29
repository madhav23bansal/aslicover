import { FACTS, type Fact, type FactKey, type Facts, type Report, type Rider, type RiderKind } from './facts';
import { addMonths, day, parseDay, rupees, short } from './format';
import { CLAIMS_SOURCE, COMPLAINTS_SOURCE, findInsurer, type Insurer } from './insurers';
import { SOURCES, type Source } from './sources';

export type Section = 'dealbreakers' | 'cover' | 'insurer' | 'features' | 'waiting';
export type Status = 'pass' | 'partial' | 'fail' | 'unknown';
export type Check = {
  id: string;
  section: Section;
  title: string;
  status: Status;
  earned: number | null; // 0 to 1
  weight: number;
  says: string;
  why: string;
  action?: string;
  /** Where the rule comes from. Rules without one are this project's own judgement. */
  source?: Source;
  passages: string[];
};
export type Score = {
  total: number | null;
  cappedFrom: number | null;
  verdict: string;
  provisional: boolean;
  known: number;
  outOf: number;
  sections: { id: Section; title: string; weight: number; percent: number | null }[];
  checks: Check[];
  insurer?: Insurer;
};

export const SECTION_TITLES: Record<Section, string> = {
  dealbreakers: 'Deal-breakers',
  cover: 'How your cover is built',
  insurer: 'Your insurer',
  features: 'What it pays for',
  waiting: 'Waiting periods',
};
export const SECTION_WEIGHTS: Record<Section, number> = {
  dealbreakers: 30,
  cover: 30,
  insurer: 15,
  features: 17,
  waiting: 8,
};
export const DEALBREAKER_CAP = 59;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const grade = (n: number): Status => (n >= 0.85 ? 'pass' : n >= 0.35 ? 'partial' : 'fail');

/** A fact the score may rely on: found, clear, and part of this policy. */
export const solid = (f?: Fact): f is Fact =>
  !!f && f.finding !== 'not_found' && f.finding !== 'unclear' && f.basis === 'in_force';

type Rule = {
  key: FactKey;
  section: Section;
  weight: number;
  source?: Source;
  why: string;
  judge: (f: Fact, all: Facts) => { earned: number; says: string; status?: Status; action?: string };
};

const pct = (f: Fact) => (f.amount === null ? '' : `${f.amount}%`);
const yesNo = (yes: string, no: string, good: string) => (f: Fact) =>
  f.finding === good ? { earned: 1, says: yes } : { earned: 0, says: no };

export const RULES: Rule[] = [
  {
    key: 'room_rent',
    section: 'dealbreakers',
    weight: 10,
    source: SOURCES.faq,
    why: 'If you take a costlier room, charges such as the doctor’s can be cut in proportion, not just the room.',
    judge: (f) => {
      const action = 'Ask if a rider or upgrade removes the room limit at renewal.';
      if (f.finding === 'no_limit') return { earned: 1, says: 'No limit on room rent.' };
      if (f.finding === 'single_private_room')
        return { earned: 0.4, status: 'fail', says: 'Limited to a single private room.', action };
      const limit =
        f.finding === 'rupee_cap' && f.amount !== null
          ? `Capped at ${rupees(f.amount)} a day.`
          : f.finding === 'percent_of_sum_insured' && f.amount !== null
            ? `Capped at ${f.amount}% of your sum insured a day.`
            : 'Limited to a shared room.';
      return { earned: 0, says: limit, action };
    },
  },
  {
    key: 'disease_sublimits',
    section: 'dealbreakers',
    weight: 8,
    source: SOURCES.faq,
    why: 'A ₹50 lakh policy that pays a small fixed amount for a cataract or knee replacement is not a ₹50 lakh policy for that illness.',
    judge: (f) =>
      f.finding === 'none'
        ? { earned: 1, says: 'No caps on named illnesses.' }
        : {
            earned: 0,
            says: 'Some illnesses or procedures have their own lower limit.',
            action: 'Read the list of limits and compare them with prices at your usual hospital.',
          },
  },
  {
    key: 'copay',
    section: 'dealbreakers',
    weight: 8,
    source: SOURCES.faq,
    why: 'You pay this share of every bill. At 20%, a ₹1 crore bill leaves you paying ₹20 lakh.',
    judge: (f) =>
      f.finding === 'none'
        ? { earned: 1, says: 'No co-pay.' }
        : f.finding === 'only_in_some_cases'
          ? {
              earned: 0.3,
              status: 'fail',
              says: `${pct(f) || 'A'} co-pay in some situations.`,
              action: 'Check when it applies. In an emergency you may not get to choose the hospital.',
            }
          : {
              earned: 0,
              says: `You pay ${pct(f) || 'a share'} of every claim.`,
              action: 'Ask if the co-pay can be removed.',
            },
  },
  {
    key: 'deductible',
    section: 'dealbreakers',
    weight: 4,
    source: SOURCES.faq,
    why: 'Your insurer starts paying only after you have paid this amount yourself.',
    judge: (f) =>
      f.finding === 'none'
        ? { earned: 1, says: 'No deductible.' }
        : { earned: 0, says: `You pay the first ${f.amount === null ? 'part' : short(f.amount)} yourself.` },
  },
  {
    key: 'base_sum_insured',
    section: 'cover',
    weight: 10,
    why: 'Bonus, extra cover and restoration are all multiples of this number. This app’s target is ₹25 lakh.',
    judge: (f) => {
      if (f.finding === 'unlimited') return { earned: 1, says: 'Unlimited cover.' };
      const n = f.amount ?? 0;
      return {
        earned: clamp(n / 25e5),
        says: `${short(n)} base cover.`,
        action:
          n < 25e5
            ? 'Price an increase to ₹25 lakh, or a super top-up. New cover may restart waiting periods.'
            : undefined,
      };
    },
  },
  {
    key: 'day_one_extra',
    section: 'cover',
    weight: 3.5,
    why: 'Some policies add a second bucket, often equal to your base cover, from the first day.',
    judge: (f) =>
      f.finding === 'none'
        ? { earned: 0, status: 'partial', says: 'No extra cover from day one.' }
        : {
            earned: clamp((f.amount ?? 100) / 100),
            says: `Adds ${pct(f) || 'extra'} of your base cover from day one.`,
          },
  },
  {
    key: 'bonus',
    section: 'cover',
    weight: 5,
    source: SOURCES.faq,
    why: 'A renewal bonus arrives even if you claimed. A no-claim bonus arrives only after a year without claims.',
    judge: (f, all) => {
      if (f.finding === 'none') return { earned: 0, says: 'Your cover does not grow at renewal.' };
      const drop = all.bonus_after_claim;
      const lost =
        solid(drop) && drop.finding === 'reduced' ? ' A claim reduces what you have built up.' : '';
      return f.finding === 'given_even_after_claims'
        ? { earned: 1, says: `${pct(f)} added every year, even after a claim.`.trim() + lost }
        : { earned: 0.5, says: `${pct(f)} added only after a claim-free year.`.trim() + lost };
    },
  },
  {
    key: 'bonus_limit',
    section: 'cover',
    weight: 3,
    why: 'Bonus that keeps adding up without a stop becomes the main protection against rising hospital prices.',
    judge: (f, all) => {
      const yearly = solid(all.bonus) ? (all.bonus.amount ?? 0) : 0;
      const room = f.finding === 'no_cap' ? 0.5 : clamp((f.amount ?? 0) / 100) * 0.4;
      return {
        earned: room + (Math.min(yearly, 50) / 50) * 0.5,
        says:
          f.finding === 'no_cap'
            ? 'Bonus keeps growing without a limit.'
            : `Bonus stops at ${pct(f) || 'a fixed limit'} of base cover.`,
      };
    },
  },
  {
    key: 'restoration',
    section: 'cover',
    weight: 3.5,
    why: '“Unlimited” can mean unlimited claims from one refill, not unlimited refills. Families sharing one cover need this most.',
    judge: (f) =>
      ({
        refills_without_limit: { earned: 1, says: 'Refills again every time it is used up.' },
        one_refill_many_claims: { earned: 0.75, says: 'One refill a year, usable across several claims.' },
        one_refill: { earned: 0.6, says: 'One refill a year.' },
        none: { earned: 0, says: 'No refill if your cover runs out during the year.' },
      })[f.finding] ?? { earned: 0, says: f.detail },
  },
  {
    key: 'restoration_same_person',
    section: 'cover',
    weight: 1.25,
    why: 'Some policies refuse the refill to the person who already claimed.',
    judge: yesNo(
      'The same person can use the refill.',
      'The person who claimed cannot use the refill.',
      'allowed',
    ),
  },
  {
    key: 'restoration_same_illness',
    section: 'cover',
    weight: 1.25,
    why: 'Long treatments bring you back to hospital for the same illness.',
    judge: yesNo('Works for the same illness.', 'Does not work for the same illness.', 'allowed'),
  },
  {
    key: 'restoration_trigger',
    section: 'cover',
    weight: 1.5,
    why: 'If all other cover must reach zero first, ₹10 lakh left over can block the refill for a ₹30 lakh bill.',
    judge: yesNo(
      'Starts even if some other cover is left.',
      'Starts only after all other cover is used up.',
      'partly_used_is_enough',
    ),
  },
  {
    key: 'restoration_gap',
    section: 'cover',
    weight: 1,
    why: 'Some policies want a gap, such as 45 days, between two hospital stays.',
    judge: (f) =>
      f.finding === 'no_gap'
        ? { earned: 1, says: 'No waiting gap between claims.' }
        : { earned: 0, says: `Needs a ${f.amount ? `${f.amount}-day ` : ''}gap between claims.` },
  },
  {
    key: 'consumables',
    section: 'features',
    weight: 3,
    source: SOURCES.consumables,
    why: 'Gloves, syringes, PPE and masks are normally 8–10% of a hospital bill, one insurer said in 2021.',
    judge: (f) =>
      f.finding === 'covered'
        ? { earned: 1, says: 'Consumables are paid.' }
        : {
            earned: 0,
            says: 'You pay for consumables.',
            action: 'Add the consumables rider at renewal. Compare its price first.',
          },
  },
  {
    key: 'pre_hospital',
    section: 'features',
    weight: 1,
    why: 'Tests and medicines before admission. Full marks at 90 days.',
    judge: (f) =>
      f.finding === 'covered'
        ? { earned: clamp((f.amount ?? 0) / 90), says: `${f.amount ?? 'Some'} days before admission.` }
        : { earned: 0, says: 'Costs before admission are not covered.' },
  },
  {
    key: 'post_hospital',
    section: 'features',
    weight: 1,
    why: 'Medicines, physiotherapy and check-ups after discharge. Full marks at 180 days.',
    judge: (f) =>
      f.finding === 'covered'
        ? { earned: clamp((f.amount ?? 0) / 180), says: `${f.amount ?? 'Some'} days after discharge.` }
        : { earned: 0, says: 'Costs after discharge are not covered.' },
  },
  {
    key: 'day_care',
    section: 'features',
    weight: 1.5,
    source: SOURCES.faq,
    why: 'Many treatments no longer need a night in hospital.',
    judge: (f) =>
      f.finding === 'all_covered'
        ? { earned: 1, says: 'All day-care treatment is covered.' }
        : f.finding === 'listed_only'
          ? { earned: 0.5, says: 'Only listed day-care treatments are covered.' }
          : { earned: 0, says: 'Day-care treatment is not covered.' },
  },
  {
    key: 'short_stay',
    section: 'features',
    weight: 1,
    why: 'Some treatments finish in an hour or two. A minimum stay can leave those claims unpaid.',
    judge: (f) =>
      f.finding === 'no_extra_condition'
        ? { earned: 1, says: 'No extra minimum-hours condition.' }
        : { earned: 0.2, says: `Needs at least ${f.amount ?? 'a set number of'} hours in hospital.` },
  },
  {
    key: 'home_hospitalisation',
    section: 'features',
    weight: 1,
    source: SOURCES.faq,
    why: 'Pays for hospital-level care at home, usually only on a doctor’s advice and for a minimum number of days.',
    judge: yesNo('Hospital care at home is covered.', 'Hospital care at home is not covered.', 'covered'),
  },
  {
    key: 'road_ambulance',
    section: 'features',
    weight: 0.6,
    why: 'A basic cost in any emergency.',
    judge: (f) =>
      f.finding === 'covered'
        ? { earned: 1, says: f.amount ? `Covered up to ${rupees(f.amount)}.` : 'Covered.' }
        : { earned: 0, says: 'Not covered.' },
  },
  {
    key: 'air_ambulance',
    section: 'features',
    weight: 0.4,
    why: 'Useful if a critical patient must move from a small city to a big hospital.',
    judge: (f) =>
      f.finding === 'covered'
        ? { earned: 1, says: f.amount ? `Covered up to ${short(f.amount)}.` : 'Covered.' }
        : { earned: 0, says: 'Not covered.' },
  },
  {
    key: 'health_checkup',
    section: 'features',
    weight: 1,
    why: 'Yearly reports also help prove that an illness began after you bought the policy.',
    judge: (f) =>
      f.finding === 'covered'
        ? { earned: 1, says: f.amount ? `Up to ${rupees(f.amount)} a year.` : 'Included.' }
        : { earned: 0, says: 'Not included.' },
  },
  {
    key: 'organ_donor',
    section: 'features',
    weight: 0.75,
    why: 'Your own costs may be covered while the donor’s surgery is not.',
    judge: yesNo('Donor costs are covered.', 'Donor costs are not covered.', 'covered'),
  },
  {
    key: 'daily_cash',
    section: 'features',
    weight: 0.5,
    why: 'Helps with travel and food while someone is in hospital.',
    judge: (f) =>
      f.finding === 'covered'
        ? { earned: 1, says: f.amount ? `${rupees(f.amount)} a day.` : 'Included.' }
        : { earned: 0, says: 'Not included.' },
  },
  {
    key: 'ayush',
    section: 'features',
    weight: 0.25,
    source: SOURCES.faq,
    why: 'Usually only for admission at a government-recognised centre.',
    judge: yesNo('Covered.', 'Not covered.', 'covered'),
  },
  {
    key: 'proportionate_deduction',
    section: 'features',
    weight: 1.5,
    source: SOURCES.deduction,
    why: 'Insurers may cut only charges that depend on the room. Medicines, consumables, implants, tests and ICU charges must not be cut.',
    judge: (f) =>
      f.finding === 'does_not_apply'
        ? { earned: 1, says: 'A costlier room does not reduce other charges.' }
        : {
            earned: 0.35,
            says: 'A costlier room reduces other charges too.',
            action: 'If medicines, implants, tests or ICU charges are cut this way, ask for them back.',
          },
  },
  {
    key: 'icu_limit',
    section: 'features',
    weight: 1.25,
    source: SOURCES.faq,
    why: 'It works like a room limit. IRDAI lists ICU limits among the terms to check.',
    judge: (f) =>
      f.finding === 'no_limit'
        ? { earned: 1, says: 'No daily limit in the ICU.' }
        : { earned: 0, says: f.amount ? `Capped at ${rupees(f.amount)} a day.` : 'ICU charges are capped.' },
  },
  {
    key: 'modern_treatments',
    section: 'features',
    weight: 1.25,
    source: SOURCES.circular,
    why: 'Robotic surgery, oral chemotherapy and immunotherapy can have their own lower limit.',
    judge: (f) =>
      f.finding === 'covered_in_full'
        ? { earned: 1, says: 'Paid up to your full cover.' }
        : f.finding === 'covered_with_limits'
          ? {
              earned: 0.4,
              says: 'Paid only up to a lower limit.',
              action: 'Ask for the limit on robotic surgery and oral chemotherapy.',
            }
          : { earned: 0, says: 'Not covered.' },
  },
  {
    key: 'mental_illness',
    section: 'features',
    weight: 1,
    source: SOURCES.faq,
    why: 'The Mental Healthcare Act, 2017 requires insurers to cover mental illness on the same basis as physical illness.',
    judge: (f) =>
      f.finding === 'covered'
        ? { earned: 1, says: 'Hospital treatment is covered.' }
        : f.finding === 'covered_with_limits'
          ? { earned: 0.4, says: 'Covered only up to a lower limit.' }
          : {
              earned: 0,
              says: 'Not covered.',
              action: 'Ask your insurer how this fits the Mental Healthcare Act, 2017.',
            },
  },
];

const RESTORE_DETAILS = [
  'restoration_same_person',
  'restoration_same_illness',
  'restoration_trigger',
  'restoration_gap',
];

function waitingCheck(
  r: Pick<Report, 'facts' | 'profile'>,
  key: 'initial_wait' | 'ped_wait' | 'specific_wait',
  today: Date,
): Check {
  const f = r.facts[key];
  const declared = solid(r.facts.declared_conditions) && r.facts.declared_conditions.finding === 'some';
  const meta = {
    initial_wait: {
      weight: 1,
      max: 1,
      why: 'Illness claims are refused in the first days. Accidents are covered from day one.',
    },
    ped_wait: {
      weight: declared ? 8 : 4,
      max: 36,
      why: 'Illnesses you had before buying are not covered until this ends. IRDAI allows at most 36 months.',
    },
    specific_wait: {
      weight: 3,
      max: 36,
      why: 'Listed illnesses, such as cataract and hernia, wait even if you fell ill after buying. IRDAI allows at most 36 months.',
    },
  }[key];
  const base = {
    id: key,
    section: 'waiting' as const,
    title: FACTS[key].label,
    weight: meta.weight,
    source: SOURCES.faq,
    why: meta.why,
  };
  if (!solid(f)) return { ...base, ...unknown(f) };
  if (f.finding === 'none')
    return { ...base, status: 'pass', earned: 1, says: 'No waiting period.', passages: f.passages };
  const from = parseDay(r.profile.first_start_date) ?? parseDay(r.profile.start_date);
  const exactFrom = !!parseDay(r.profile.first_start_date);
  const months = key === 'initial_wait' ? (f.amount ?? 30) / 30 : f.amount;
  if (months === null) return { ...base, ...unknown({ ...f, finding: 'unclear' }) };
  const length = key === 'initial_wait' ? `${f.amount ?? 30} days` : `${months} months`;
  if (!from)
    return {
      ...base,
      status: 'partial',
      earned: clamp(1 - months / (meta.max * 1.5)),
      says: `${length} from the date your cover first began.`,
      passages: f.passages,
    };
  const end =
    key === 'initial_wait' ? new Date(from.getTime() + (f.amount ?? 30) * 864e5) : addMonths(from, months);
  if (end <= today)
    return { ...base, status: 'pass', earned: 1, says: `Finished on ${day(end)}.`, passages: f.passages };
  const left = (end.getTime() - today.getTime()) / (30.44 * 864e5);
  return {
    ...base,
    status: months > meta.max ? 'fail' : 'partial',
    earned: clamp(1 - left / (meta.max * 1.5)),
    says: `Ends on ${day(end)} (${length}).`,
    action: exactFrom
      ? undefined
      : 'If you renewed or ported this policy, it may end sooner. Check the date your cover first began.',
    passages: f.passages,
  };
}

function unknown(f?: Fact): Pick<Check, 'status' | 'earned' | 'says' | 'action' | 'passages'> {
  const optional = f?.basis === 'optional' && f.finding !== 'not_found';
  return {
    status: 'unknown',
    earned: null,
    says: optional
      ? 'Offered as an add-on. Your documents do not show that you bought it.'
      : f?.finding === 'unclear'
        ? f.detail || 'Your documents are not clear on this.'
        : 'Not found in the documents you uploaded.',
    passages: f?.passages ?? [],
  };
}

function insurerChecks(insurer: Insurer | undefined): Check[] {
  const base = { section: 'insurer' as const, passages: [] };
  const claims = insurer?.claims;
  const avg = claims ? claims.reduce((a, b) => a + b, 0) / 3 : null;
  const c = insurer?.complaints ?? null;
  const icr =
    avg === null ? null : avg > 85 ? clamp(1 - (avg - 85) / 30) : avg < 70 ? clamp(1 - (70 - avg) / 20) : 1;
  const comp = c === null ? null : clamp(1 - (c - 10) / 40);
  return [
    {
      ...base,
      id: 'claims_ratio',
      title: 'Share of premiums paid out as claims',
      weight: 8,
      source: CLAIMS_SOURCE,
      earned: icr,
      status: icr === null ? 'unknown' : icr === 1 ? 'pass' : icr >= 0.35 ? 'partial' : 'fail',
      says:
        avg === null || !claims
          ? 'No figures for this insurer.'
          : `${avg.toFixed(1)}% on average over three years (${claims.map((x) => `${x}%`).join(', then ')}).`,
      why: 'This app looks for 70–85%. Much lower can mean few claims are paid; above 100% means claims cost more than premiums bring in.',
    },
    {
      ...base,
      id: 'complaints',
      title: 'Claim complaints',
      weight: 7,
      source: COMPLAINTS_SOURCE,
      earned: comp,
      status: comp === null ? 'unknown' : grade(comp),
      says: c === null ? 'No figures for this insurer.' : `${c} complaints per 10,000 claims in 2025-26.`,
      why: 'The claim settlement ratio hides claims that were only partly paid. Complaints show how customers felt about the outcome.',
    },
  ];
}

/** Changes worth asking about, in the words shown on the report. */
export const FIXES: Partial<Record<string, string>> = {
  room_rent: 'Remove the room rent limit',
  disease_sublimits: 'Remove the illness limits',
  copay: 'Remove the co-pay',
  deductible: 'Remove the deductible',
  base_sum_insured: 'Raise base cover to ₹25 lakh',
  day_one_extra: 'Add extra cover from day one',
  bonus: 'Get a bonus that survives claims',
  bonus_limit: 'Get a bonus that never stops growing',
  restoration: 'Get unlimited refills',
  restoration_same_person: 'Allow refills for the same person',
  restoration_same_illness: 'Allow refills for the same illness',
  restoration_trigger: 'Start refills before cover runs out',
  restoration_gap: 'Remove the gap between claims',
  consumables: 'Add consumables cover',
  icu_limit: 'Remove the ICU limit',
  modern_treatments: 'Cover modern treatments in full',
  day_care: 'Cover all day-care treatment',
};

/** The biggest improvements first, with deal-breakers ahead of everything else. */
export function fixable(checks: Check[]) {
  const lost = (c: Check) =>
    (1 - (c.earned ?? 1)) * c.weight + (c.status === 'fail' && c.section === 'dealbreakers' ? 100 : 0);
  return checks
    .filter((c) => FIXES[c.id] && lost(c) >= 0.5)
    .sort((a, b) => lost(b) - lost(a))
    .slice(0, 7);
}

/** Scores a report. `fixed` lists rules to treat as fully met, for "what if" questions. */
export function scoreReport(
  r: Pick<Report, 'facts' | 'profile'>,
  today = new Date(),
  fixed: readonly string[] = [],
): Score {
  const checks: Check[] = [];
  const unlimited = solid(r.facts.base_sum_insured) && r.facts.base_sum_insured.finding === 'unlimited';
  const noRestore = solid(r.facts.restoration) && r.facts.restoration.finding === 'none';
  const noRoomLimit = solid(r.facts.room_rent) && r.facts.room_rent.finding === 'no_limit';
  const noBonus = solid(r.facts.bonus) && r.facts.bonus.finding === 'none';
  for (const rule of RULES) {
    const f = r.facts[rule.key];
    if (noRestore && RESTORE_DETAILS.includes(rule.key)) continue;
    if (noBonus && rule.key === 'bonus_limit') continue;
    // The skipped rows' points stay with the row that replaced them, so a missing feature still costs in full.
    const weight =
      noRestore && rule.key === 'restoration' ? 8.5 : noBonus && rule.key === 'bonus' ? 8 : rule.weight;
    const base = {
      id: rule.key,
      section: rule.section,
      title: FACTS[rule.key].label,
      weight,
      source: rule.source,
      why: rule.why,
    };
    if (unlimited && rule.section === 'cover' && rule.key !== 'base_sum_insured') {
      checks.push({
        ...base,
        status: 'pass',
        earned: 1,
        says: 'Not needed: your base cover is unlimited.',
        passages: [],
      });
      continue;
    }
    if (noRoomLimit && rule.key === 'proportionate_deduction') {
      checks.push({
        ...base,
        status: 'pass',
        earned: 1,
        says: 'Not a worry: your room has no limit.',
        passages: r.facts.room_rent?.passages ?? [],
      });
      continue;
    }
    if (!f && Object.keys(r.facts).length) {
      checks.push({ ...base, ...unknown(f), says: 'New check. Upload your policy again to include it.' });
      continue;
    }
    if (!solid(f) || (rule.key === 'base_sum_insured' && f.finding === 'fixed' && !f.amount)) {
      checks.push({ ...base, ...unknown(f) });
      continue;
    }
    const j = rule.judge(f, r.facts);
    checks.push({
      ...base,
      status: j.status ?? grade(j.earned),
      earned: j.earned,
      says: j.says,
      action: j.action,
      passages: f.passages,
    });
  }
  const insurer = findInsurer(r.profile.insurer);
  checks.push(...insurerChecks(insurer));
  for (const k of ['initial_wait', 'ped_wait', 'specific_wait'] as const)
    checks.push(waitingCheck(r, k, today));

  for (const c of checks)
    if (fixed.includes(c.id)) {
      c.earned = 1;
      c.status = 'pass';
    }

  const sum = (list: Check[]) => {
    const known = list.filter((c) => c.earned !== null);
    const w = known.reduce((n, c) => n + c.weight, 0);
    return {
      w,
      got: known.reduce((n, c) => n + (c.earned as number) * c.weight, 0),
      all: list.reduce((n, c) => n + c.weight, 0),
    };
  };
  // Each section keeps its fixed share of 100, however many of its rules could be read.
  const sections = (Object.keys(SECTION_WEIGHTS) as Section[]).map((id) => {
    const s = sum(checks.filter((c) => c.section === id));
    return {
      id,
      title: SECTION_TITLES[id],
      weight: SECTION_WEIGHTS[id],
      percent: s.w ? s.got / s.w : null,
      share: s.w / s.all,
    };
  });
  const usable = sections.reduce((n, s) => n + s.weight * s.share, 0);
  const got = sections.reduce((n, s) => n + (s.percent ?? 0) * s.weight * s.share, 0);
  const raw = usable ? Math.round((got / usable) * 100) : null;
  const breakers = checks.filter((c) => c.section === 'dealbreakers');
  const failed = breakers.some((c) => c.status === 'fail');
  const provisional = usable < 70 || breakers.some((c) => c.status === 'unknown');
  const enough = usable >= 40;
  const total = raw === null || !enough ? null : failed ? Math.min(raw, DEALBREAKER_CAP) : raw;
  const verdict =
    total === null
      ? 'Not enough to score'
      : total >= 80
        ? 'Strong policy'
        : total >= 65
          ? 'Good, with gaps'
          : total >= 45
            ? 'Needs fixing'
            : 'Weak policy';
  return {
    total,
    cappedFrom: total !== null && raw !== null && raw > total ? raw : null,
    verdict,
    provisional,
    known: checks.filter((c) => c.earned !== null).length,
    outOf: checks.length,
    sections: sections.map(({ share: _, ...s }) => s),
    checks,
    insurer,
  };
}

export type Bucket = { id: string; label: string; amount: number; note: string };
export type CoverPlan = {
  buckets: Bucket[];
  years: { year: number; base: number; extra: number; bonus: number; total: number }[];
  unlimited: boolean;
};

/** The parts of your cover, in the order a claim normally uses them. */
export function coverPlan(facts: Facts): CoverPlan | null {
  const base = facts.base_sum_insured;
  if (!solid(base)) return null;
  if (base.finding === 'unlimited') return { buckets: [], years: [], unlimited: true };
  if (!base.amount) return null;
  const b = base.amount;
  const of = (f?: Fact) => (solid(f) && f.finding !== 'none' ? (b * (f.amount ?? 0)) / 100 : 0);
  const extra = of(facts.day_one_extra);
  const yearly = of(facts.bonus);
  const cap = solid(facts.bonus_limit)
    ? facts.bonus_limit.finding === 'no_cap'
      ? Infinity
      : of(facts.bonus_limit)
    : null;
  const now = solid(facts.bonus_accrued) ? (facts.bonus_accrued.amount ?? 0) : 0;
  const restore =
    solid(facts.restoration) && facts.restoration.finding !== 'none'
      ? (b * (facts.restoration.amount ?? 100)) / 100
      : 0;
  const buckets = [
    { id: 'base', label: 'Base cover', amount: b, note: 'Used first' },
    { id: 'extra', label: 'Day-one extra', amount: extra, note: extra ? 'Used second' : 'None found' },
    {
      id: 'bonus',
      label: 'Bonus so far',
      amount: now,
      note: yearly ? `Can grow ${short(yearly)} a year` : 'None found',
    },
    { id: 'restore', label: 'Restoration', amount: restore, note: restore ? 'Used last' : 'None found' },
  ];
  // Without a stated limit, only project one more year rather than assume the bonus keeps growing.
  const years = [0, 1, 2, 3, 4].map((year) => {
    const bonus = Math.max(now, Math.min(cap ?? now + yearly, now + yearly * year));
    return { year, base: b, extra, bonus, total: b + extra + bonus };
  });
  return { buckets, years, unlimited: false };
}

export type Advice = 'worth it' | 'depends' | 'usually skip';
type RiderView = { advice: Advice; why: string };
const worth = (why: string): RiderView => ({ advice: 'worth it', why });
const depends = (why: string): RiderView => ({ advice: 'depends', why });
const skip = (why: string): RiderView => ({ advice: 'usually skip', why });
/** This project's own view of each kind of add-on. */
export const RIDER_VIEWS: Record<RiderKind, RiderView | null> = {
  no_room_limit: worth('Lets you choose a room without other charges being cut.'),
  consumables: worth('Pays for gloves, syringes and other items that policies often leave to you.'),
  unlimited_refill: worth('Helps in a bad year, if every refill is a fresh one.'),
  inflation_protection: depends('Useful unless you already have a bonus that never stops growing.'),
  bonus_booster: depends('Cover grows faster. Ask what happens to the bonus if you drop it later.'),
  one_time_unlimited_claim: depends('Check whether all other cover must reach zero first.'),
  shorter_existing_disease_wait: depends('Only if you may need hospital care for it before the wait ends.'),
  shorter_listed_illness_wait: depends('Only if you may need a listed treatment before the wait ends.'),
  day_31_chronic_cover: depends('Compare its price and medical conditions with the wait you have left.'),
  chronic_care_programme: depends('Compare its price with what you already spend on check-ups.'),
  two_hour_hospitalisation: depends('Read your day-care clause first. It may already pay for this.'),
  home_nursing: depends('Useful after surgery. Check if it needs an approved hospital claim.'),
  air_ambulance: depends('Useful if you live far from a large hospital.'),
  health_checkup: depends('Compare its price with paying for the tests yourself.'),
  daily_cash: depends('Check that it does not require a cheaper shared room.'),
  companion_or_travel: depends('Only if you would travel to another city for treatment.'),
  medical_equipment: depends('Only if you expect to need equipment at home.'),
  opd: depends('Add up your yearly doctor visits and compare them with its price and limits.'),
  teleconsultation: skip('Covers small costs you can usually manage yourself.'),
  wellness: skip('Rewards and discounts, not hospital cover.'),
  network_hospital_discount: skip('A lower premium now, but you pay a share at any other hospital.'),
  voluntary_deductible: skip('Lowers the premium by moving the first part of every bill to you.'),
  voluntary_copay: skip('Bills grow over the years, and your share grows with them.'),
  other: null,
};
export const riderView = (r: Rider) => RIDER_VIEWS[r.kind];
