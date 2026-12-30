import { payForBill } from './bill';
import { rupees } from './format';

/** The example on the landing page. The numbers are the visitor's to change; the cuts follow the real calculator. */
export type DemoInput = { cover: number; bill: number; room: number };
export const DEMO_START: DemoInput = { cover: 800000, bill: 500000, room: 12000 };
const LAKH = 100000;
/** The amounts each slider stops at: close together where most policies and bills are. */
export const COVERS = [2, 3, 4, 5, 6, 7, 8, 10, 15, 20, 25, 30, 40, 50, 75, 100].map((n) => n * LAKH);
export const BILLS = [1, 1.5, 2, 3, 4, 5, 6, 8, 10, 15, 20, 25, 30, 40, 50].map((n) => n * LAKH);
export const ROOM = { min: 1000, max: 50000, step: 500 };
const DAYS = 5;
/** Five days in the room never come to more than a fifth of the bill. */
export const roomMax = (bill: number) => Math.min(ROOM.max, bill / (DAYS * 5));
/** Many policies with a room limit set it at 1% of the insured amount a day. */
const roomLimit = (cover: number) => cover / 100;

/** What the rest of the bill is made of, in parts of 44. */
const REST = [
  { label: 'Surgeon and doctors', part: 15, cutBy: 'room' },
  { label: 'Operation theatre', part: 9, cutBy: 'room' },
  { label: 'Medicines, implants, tests', part: 15, cutBy: null },
  { label: 'Gloves, masks, syringes', part: 5, cutBy: 'consumables' },
] as const;

export const DEMO_CLAUSES = [
  { id: 'room', text: 'Room rent limit' },
  { id: 'consumables', text: 'No consumables' },
  { id: 'deductible', text: 'Deductible' },
  { id: 'copay', text: 'Co-pay' },
] as const;
export type ClauseId = (typeof DEMO_CLAUSES)[number]['id'];
export const clauseMeans = (id: ClauseId, { cover }: DemoInput) =>
  ({
    room: `1% of your cover: ${rupees(roomLimit(cover))} a day.`,
    consumables: 'Gloves, masks, syringes.',
    deductible: 'You pay the first ₹50,000.',
    copay: 'You pay 20% of the rest.',
  })[id];

/** Splits a total by weight into whole rupees that still add up to it. */
function split(total: number, weights: number[]) {
  const sum = weights.reduce((a, b) => a + b, 0);
  let used = 0;
  let before = 0;
  return weights.map((w) => {
    used += w;
    const upTo = sum ? Math.round((total * used) / sum) : 0;
    const mine = upTo - before;
    before = upTo;
    return mine;
  });
}

export function demoBill(on: readonly ClauseId[], input: DemoInput = DEMO_START) {
  const has = (id: ClauseId) => on.includes(id);
  const { cover, bill } = input;
  const room = Math.min(input.room, roomMax(bill));
  const amounts = split(
    bill - room * DAYS,
    REST.map((r) => r.part),
  );
  const rows = [
    { label: `Room, ${DAYS} days`, amount: room * DAYS, cutBy: 'room' as const },
    ...REST.map((r, n) => ({ label: r.label, cutBy: r.cutBy, amount: amounts[n] })),
  ];
  const [medicines, consumables] = [amounts[2], amounts[3]];
  // Medicines, implants, tests and consumables can't be cut because of the room.
  const kept = has('consumables') ? medicines / (bill - consumables) : (medicines + consumables) / bill;
  const { youPay, insurerPays, lines } = payForBill({
    bill,
    roomPerDay: room,
    roomAllowed: has('room') ? roomLimit(cover) : null,
    proportionate: true,
    protectedPercent: kept * 100,
    consumablesPercent: (consumables / bill) * 100,
    consumablesCovered: !has('consumables'),
    deductible: has('deductible') ? 50000 : 0,
    copayPercent: has('copay') ? 20 : 0,
    coverAvailable: cover,
  });
  const line = (start: string) => lines.find((l) => l.label.startsWith(start))?.amount ?? 0;
  const roomCuts = split(
    line('Cut because'),
    rows.map((r) => (r.cutBy === 'room' ? r.amount : 0)),
  );
  return {
    youPay,
    insurerPays,
    rows: rows.map((r, n) => ({ ...r, cut: r.cutBy === 'consumables' ? line('Consumables') : roomCuts[n] })),
    deductible: line('Deductible'),
    copay: line('Co-pay'),
    above: line('Above'),
  };
}
