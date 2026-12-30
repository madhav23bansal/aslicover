export type BillInput = {
  bill: number;
  roomPerDay: number;
  days?: number;
  /** Room rent the policy allows per day; null when there is no limit. */
  roomAllowed: number | null;
  proportionate: boolean;
  /** Share of the bill IRDAI does not let insurers cut: medicines, implants, tests and ICU. */
  protectedPercent: number;
  consumablesPercent: number;
  consumablesCovered: boolean;
  deductible: number;
  copayPercent: number;
  coverAvailable: number;
};
export type BillLine = { label: string; amount: number };

/** What one hospital bill would cost the policyholder. An estimate: real claims follow the full wording. */
export function payForBill(i: BillInput): { youPay: number; insurerPays: number; lines: BillLine[] } {
  const lines: BillLine[] = [];
  let left = Math.max(0, Math.round(i.bill));
  const cut = (label: string, amount: number) => {
    // Whole rupees at every step, so the lines always add up.
    const a = Math.min(left, Math.max(0, Math.round(amount)));
    if (a > 0) lines.push({ label, amount: a });
    left -= a;
  };
  if (!i.consumablesCovered)
    cut('Consumables your policy does not pay for', (left * i.consumablesPercent) / 100);
  if (i.proportionate && i.roomAllowed !== null && i.roomPerDay > i.roomAllowed && i.roomPerDay > 0)
    cut(
      'Cut because the room costs more than your limit',
      left * (1 - i.protectedPercent / 100) * (1 - i.roomAllowed / i.roomPerDay),
    );
  if (!i.proportionate && i.roomAllowed !== null && i.roomPerDay > i.roomAllowed)
    cut('Room charges above your daily limit', (i.roomPerDay - i.roomAllowed) * (i.days ?? 1));
  cut('Deductible', i.deductible);
  cut(`Co-pay of ${i.copayPercent}%`, (left * i.copayPercent) / 100);
  cut('Above your available cover', left - i.coverAvailable);
  const youPay = lines.reduce((n, l) => n + l.amount, 0);
  return { youPay, insurerPays: Math.round(i.bill) - youPay, lines };
}

export type BillTerms = Omit<BillInput, 'bill' | 'roomPerDay' | 'consumablesPercent' | 'protectedPercent'>;
/** Where the calculator starts, and what the report's summary shows. */
export const startingBill = (terms: BillTerms): BillInput => ({
  ...terms,
  bill: 1000000,
  roomPerDay: terms.roomAllowed ? Math.round(terms.roomAllowed * 1.5) : 10000,
  days: 3,
  consumablesPercent: 10,
  protectedPercent: 50,
});
