'use client';
import { useState } from 'react';
import { type BillTerms, payForBill, startingBill } from '@/lib/bill';
import { rupees } from '@/lib/format';
import { AMOUNTS, every } from '@/lib/place';
import { BillRing, Dial } from './calculator';

export function BillCalculator({
  terms,
  notes,
  askRoom,
}: {
  terms: BillTerms;
  notes: string[];
  askRoom: boolean;
}) {
  const start = startingBill(terms, askRoom);
  const [bill, setBill] = useState(start.bill);
  const [room, setRoom] = useState(start.roomPerDay);
  const [allowed, setAllowed] = useState(start.roomAllowed ?? 8000);
  const [kept, setKept] = useState(start.protectedPercent);
  const roomAllowed = askRoom ? allowed : terms.roomAllowed;
  // A policy with a high room limit starts above the usual range.
  const rooms = every(500, 1000, Math.max(50000, Math.ceil(start.roomPerDay / 500) * 500));
  const out = payForBill({
    ...start,
    roomAllowed,
    bill,
    roomPerDay: room,
    protectedPercent: kept,
  });
  return (
    <div className="grid items-center gap-x-14 gap-y-8 md:grid-cols-[1.35fr_1fr]">
      <div className="grid gap-5">
        <Dial label="Hospital bill" stops={AMOUNTS} value={bill} set={setBill} />
        <Dial label="Room per day" stops={rooms} value={room} set={setRoom} />
        {askRoom && (
          <Dial label="Price of the room your policy allows" stops={rooms} value={allowed} set={setAllowed} />
        )}
        {terms.proportionate && roomAllowed !== null && room > roomAllowed && (
          <div>
            <Dial
              label="Medicines, implants, tests and ICU"
              unit="%"
              stops={every(5, 0, 90)}
              value={kept}
              set={setKept}
            />
            <p className="quiet">These can’t be cut because of your room. 50% is only a starting guess.</p>
          </div>
        )}
        {out.lines.length > 0 && (
          <ul className="grid gap-2">
            {out.lines.map((l) => (
              <li
                key={l.label}
                className="flex justify-between gap-4 rounded-md bg-fail px-3.5 py-2.5 leading-snug"
              >
                <span>{l.label}</span>
                <span className="font-medium tabular-nums">−{rupees(l.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <BillRing className="max-md:order-first" youPay={out.youPay} insurerPays={out.insurerPays} />
      <p className="quiet md:col-span-2">
        An estimate for one first claim after waiting periods. {notes.join(' ')}
      </p>
    </div>
  );
}
