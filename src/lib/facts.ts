/** Every policy term the app checks. The AI fills these in; score.ts judges them. */
export type Unit = 'inr' | 'percent' | 'days' | 'months' | 'hours';
export type FactDef = { label: string; options: readonly string[]; unit?: Unit; ask: string };

const def = (label: string, options: readonly string[], ask: string, unit?: Unit): FactDef => ({
  label,
  options,
  ask,
  unit,
});

export const COVER_FACTS = {
  room_rent: def(
    'Room rent',
    ['no_limit', 'single_private_room', 'shared_room', 'rupee_cap', 'percent_of_sum_insured'],
    'Limit on normal (non-ICU) room. amount = rupees per day for rupee_cap, or the percentage for percent_of_sum_insured, else null.',
  ),
  proportionate_deduction: def(
    'Proportionate deduction',
    ['applies', 'does_not_apply'],
    'If a costlier room is chosen, are other charges cut in proportion?',
  ),
  disease_sublimits: def(
    'Disease sub-limits',
    ['none', 'some'],
    'Rupee or percentage caps on named diseases or procedures (cataract, joint replacement, etc.). "none" only if stated.',
  ),
  copay: def(
    'Co-pay',
    ['none', 'every_claim', 'only_in_some_cases'],
    'Share of each claim the customer pays. only_in_some_cases = non-network hospital, zone, or age based. amount = percentage.',
    'percent',
  ),
  deductible: def(
    'Deductible',
    ['none', 'applies'],
    'Amount the customer pays before cover starts. amount = rupees.',
    'inr',
  ),
  base_sum_insured: def(
    'Base sum insured',
    ['fixed', 'unlimited'],
    'Base sum insured only, without bonus or extra cover. amount = rupees.',
    'inr',
  ),
  day_one_extra: def(
    'Extra cover from day one',
    ['included', 'none'],
    'Additional cover on top of base available from the first day (e.g. Secure Benefit). amount = percent of base.',
    'percent',
  ),
  bonus: def(
    'Yearly bonus',
    ['given_even_after_claims', 'only_if_no_claim', 'none'],
    'Bonus added at each renewal. amount = percent of base added per year.',
    'percent',
  ),
  bonus_limit: def(
    'Bonus limit',
    ['capped', 'no_cap'],
    'Maximum total bonus. amount = percent of base for capped.',
    'percent',
  ),
  bonus_accrued: def(
    'Bonus collected so far',
    ['stated'],
    'Bonus already earned and shown on the schedule. amount = rupees.',
    'inr',
  ),
  bonus_after_claim: def(
    'Bonus after a claim',
    ['kept', 'reduced'],
    'What happens to earned bonus after a claim.',
  ),
  restoration: def(
    'Restoration',
    ['refills_without_limit', 'one_refill_many_claims', 'one_refill', 'none'],
    'Refill of the sum insured in the same year. refills_without_limit = a fresh full refill every time it is used up. one_refill_many_claims = one refill amount usable across several claims (even when marketed as "unlimited"). amount = percent of base per refill.',
    'percent',
  ),
  restoration_same_person: def(
    'Restoration for the same person',
    ['allowed', 'not_allowed'],
    'Can the person who already claimed use the refill?',
  ),
  restoration_same_illness: def(
    'Restoration for the same illness',
    ['allowed', 'not_allowed'],
    'Can the refill pay for the same or a related illness?',
  ),
  restoration_trigger: def(
    'When restoration starts',
    ['partly_used_is_enough', 'must_be_fully_used'],
    'Does other cover need to be fully used up (zero) before the refill is available?',
  ),
  restoration_gap: def(
    'Gap between claims for restoration',
    ['no_gap', 'gap_required'],
    'Minimum days between hospital stays before the refill can be used. amount = days.',
    'days',
  ),
  restoration_first_claim: def(
    'Restoration on the first claim',
    ['allowed', 'from_second_claim'],
    'Is the refill usable within the first claim?',
  ),
} as const satisfies Record<string, FactDef>;

export const FEATURE_FACTS = {
  consumables: def(
    'Consumables',
    ['covered', 'not_covered'],
    'Non-payable items such as gloves, syringes, PPE kits and masks.',
  ),
  icu_limit: def(
    'ICU charges',
    ['no_limit', 'limited'],
    'Is there a daily limit on ICU charges? no_limit also covers "at actuals". amount = rupees per day if stated.',
    'inr',
  ),
  modern_treatments: def(
    'Modern treatments',
    ['covered_in_full', 'covered_with_limits', 'not_covered'],
    'Robotic surgery, oral chemotherapy, immunotherapy, deep brain stimulation, stem cell therapy and similar. covered_in_full = up to the sum insured. Put the limits in detail.',
  ),
  mental_illness: def(
    'Mental illness',
    ['covered', 'covered_with_limits', 'not_covered'],
    'Hospital treatment for mental illness. Put any limit in detail.',
  ),
  pre_hospital: def(
    'Before hospital',
    ['covered', 'not_covered'],
    'Pre-hospitalisation cover. amount = days.',
    'days',
  ),
  post_hospital: def(
    'After hospital',
    ['covered', 'not_covered'],
    'Post-hospitalisation cover. amount = days.',
    'days',
  ),
  day_care: def(
    'Day-care treatment',
    ['all_covered', 'listed_only', 'not_covered'],
    'Procedures needing less than 24 hours in hospital.',
  ),
  short_stay: def(
    'Minimum hours in hospital',
    ['no_extra_condition', 'minimum_hours'],
    'Does a day-care claim need a minimum stay such as 2 hours? amount = hours.',
    'hours',
  ),
  home_hospitalisation: def(
    'Hospital care at home',
    ['covered', 'not_covered'],
    'Home or domiciliary hospitalisation. Put its conditions in detail.',
  ),
  road_ambulance: def(
    'Ambulance',
    ['covered', 'not_covered'],
    'amount = rupee limit per claim if any.',
    'inr',
  ),
  air_ambulance: def('Air ambulance', ['covered', 'not_covered'], 'amount = rupee limit if any.', 'inr'),
  health_checkup: def(
    'Yearly health check-up',
    ['covered', 'not_covered'],
    'amount = rupee limit per year if any.',
    'inr',
  ),
  daily_cash: def(
    'Daily cash',
    ['covered', 'not_covered'],
    'Cash per hospital day. amount = rupees per day.',
    'inr',
  ),
  organ_donor: def(
    'Organ donor costs',
    ['covered', 'not_covered'],
    "Are the donor's surgery and hospital costs paid? Put scope and limit in detail.",
  ),
  ayush: def(
    'AYUSH treatment',
    ['covered', 'not_covered'],
    'Put conditions (inpatient only, recognised centre) in detail.',
  ),
  initial_wait: def(
    'First waiting period',
    ['applies', 'none'],
    'Wait after buying, except accidents. amount = days.',
    'days',
  ),
  ped_wait: def(
    'Existing diseases wait',
    ['applies', 'none'],
    'Pre-existing disease wait actually in force after any reduction rider. amount = months.',
    'months',
  ),
  specific_wait: def(
    'Listed illnesses wait',
    ['applies', 'none'],
    'Wait for the list of specified/slow-growing illnesses. amount = months.',
    'months',
  ),
  declared_conditions: def(
    'Health conditions declared',
    ['some', 'none'],
    'Pre-existing conditions declared on the schedule or proposal. List the conditions only in detail.',
  ),
  mid_year_member: def(
    'Adding a member mid-year',
    ['allowed', 'not_allowed'],
    'Can a new spouse or baby be added during the policy year?',
  ),
} as const satisfies Record<string, FactDef>;

export const FACTS = { ...COVER_FACTS, ...FEATURE_FACTS };
export type FactKey = keyof typeof FACTS;

/** in_force = applies to this policy; optional = offered as an add-on but not shown as bought. */
export type Basis = 'in_force' | 'optional';
export type Fact = {
  finding: string; // one of FACTS[key].options, or not_found / unclear
  amount: number | null;
  detail: string;
  basis: Basis;
  passages: string[];
  /** The exact words in the policy that prove this. */
  quote?: string;
};
export type Facts = Partial<Record<FactKey, Fact>>;

export const PROFILE_KEYS = [
  'insurer',
  'product',
  'uin',
  'policy_type',
  'start_date',
  'end_date',
  'first_start_date',
  'members_covered',
  'premium_inr',
] as const;
export type Profile = Record<(typeof PROFILE_KEYS)[number], string | null>;

export const RIDER_KINDS = [
  'no_room_limit',
  'consumables',
  'bonus_booster',
  'unlimited_refill',
  'one_time_unlimited_claim',
  'day_31_chronic_cover',
  'chronic_care_programme',
  'shorter_existing_disease_wait',
  'shorter_listed_illness_wait',
  'inflation_protection',
  'two_hour_hospitalisation',
  'opd',
  'home_nursing',
  'air_ambulance',
  'health_checkup',
  'daily_cash',
  'medical_equipment',
  'companion_or_travel',
  'teleconsultation',
  'wellness',
  'network_hospital_discount',
  'voluntary_deductible',
  'voluntary_copay',
  'other',
] as const;
export type RiderKind = (typeof RIDER_KINDS)[number];
export type Rider = {
  name: string;
  kind: RiderKind;
  status: 'bought' | 'available';
  what: string;
  catches: string[];
  passages: string[];
  quote?: string;
};

export type Passage = { id: string; doc: number; page: number; text: string };
/** A place on a PDF page. Boxes are [left, top, width, height] as fractions of the page. */
export type Mark = { doc: number; page: number; boxes: [number, number, number, number][] };
export type Doc = { name: string; pages: number };
export type Extraction = { profile: Profile; facts: Facts; riders: Rider[] };
export type Report = Extraction & {
  docs: Doc[];
  passages: Record<string, Passage>;
  /** Where each fact and add-on is written, best proof first. */
  marks: Record<string, Mark[]>;
  sample?: boolean;
};
