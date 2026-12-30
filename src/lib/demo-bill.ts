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

export const DEMO_CLAUSES = [
  { id: 'room', text: 'Room rent limit', line: 'Cut because' },
  { id: 'consumables', text: 'No consumables', line: 'Consumables' },
  { id: 'deductible', text: 'Deductible', line: 'Deductible' },
  { id: 'copay', text: 'Co-pay', line: 'Co-pay' },
] as const;
export type ClauseId = (typeof DEMO_CLAUSES)[number]['id'];
export const ALL_CLAUSES: ClauseId[] = DEMO_CLAUSES.map((c) => c.id);
export const clauseMeans = (id: ClauseId, { cover }: DemoInput) =>
  ({
    room: `1% of your cover: ${rupees(roomLimit(cover))} a day.`,
    consumables: 'Gloves, masks, syringes.',
    deductible: 'You pay the first ₹50,000.',
    copay: 'You pay 20% of the rest.',
  })[id];

export function demoBill(on: readonly ClauseId[], input: DemoInput = DEMO_START) {
  const has = (id: ClauseId) => on.includes(id);
  const { cover, bill } = input;
  const room = Math.min(input.room, roomMax(bill));
  // Apart from the room, 15 parts in 44 are medicines, implants and tests, and 5 are consumables.
  const rest = bill - room * DAYS;
  const medicines = (rest * 15) / 44;
  const consumables = Math.round((rest * 5) / 44);
  // None of those can be cut because of the room.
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
  const cut = (start: string) => lines.find((l) => l.label.startsWith(start))?.amount ?? 0;
  return {
    youPay,
    insurerPays,
    /** What each clause takes from the claim, and what is left over once the cover runs out. */
    cuts: [
      ...DEMO_CLAUSES.map((c) => ({ id: c.id as string, text: c.text as string, amount: cut(c.line) })),
      { id: 'above', text: 'Above your cover', amount: cut('Above') },
    ],
  };
}
