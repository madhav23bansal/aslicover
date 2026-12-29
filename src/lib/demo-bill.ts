import { payForBill } from './bill';

/** The example bill on the landing page. The amounts are made up; the cuts follow the real calculator. */
export const DEMO_ROWS = [
  { label: 'Room, 5 days', amount: 60000, cutBy: 'room' },
  { label: 'Surgeon and doctors', amount: 150000, cutBy: 'room' },
  { label: 'Operation theatre', amount: 90000, cutBy: 'room' },
  { label: 'Medicines, implants, tests', amount: 150000, cutBy: null },
  { label: 'Gloves, masks, syringes', amount: 50000, cutBy: 'consumables' },
] as const;
export const DEMO_CLAUSES = [
  {
    id: 'room',
    text: 'Room rent limit',
    means: '₹8,000 a day. Your room is ₹12,000.',
  },
  {
    id: 'consumables',
    text: 'No consumables',
    means: 'Gloves, masks, syringes.',
  },
  {
    id: 'deductible',
    text: 'Deductible',
    means: 'You pay the first ₹50,000.',
  },
  {
    id: 'copay',
    text: 'Co-pay',
    means: 'You pay 20% of the rest.',
  },
] as const;
export type ClauseId = (typeof DEMO_CLAUSES)[number]['id'];

export const DEMO_TOTAL = DEMO_ROWS.reduce((n, r) => n + r.amount, 0);
const ROOM = { charged: 12000, allowed: 8000 };

export function demoBill(on: readonly ClauseId[]) {
  const has = (id: ClauseId) => on.includes(id);
  // Medicines, implants, tests and consumables can't be cut because of the room.
  const kept = has('consumables') ? 150000 / (DEMO_TOTAL - 50000) : 200000 / DEMO_TOTAL;
  const { youPay, insurerPays, lines } = payForBill({
    bill: DEMO_TOTAL,
    roomPerDay: ROOM.charged,
    roomAllowed: has('room') ? ROOM.allowed : null,
    proportionate: true,
    protectedPercent: kept * 100,
    consumablesPercent: (50000 / DEMO_TOTAL) * 100,
    consumablesCovered: !has('consumables'),
    deductible: has('deductible') ? 50000 : 0,
    copayPercent: has('copay') ? 20 : 0,
    coverAvailable: Number.MAX_SAFE_INTEGER,
  });
  const line = (start: string) => lines.find((l) => l.label.startsWith(start))?.amount ?? 0;
  return {
    youPay,
    insurerPays,
    rows: DEMO_ROWS.map((r) =>
      r.cutBy === 'room' && has('room')
        ? Math.round(r.amount * (1 - ROOM.allowed / ROOM.charged))
        : r.cutBy === 'consumables' && has('consumables')
          ? r.amount
          : 0,
    ),
    deductible: line('Deductible'),
    copay: line('Co-pay'),
  };
}
