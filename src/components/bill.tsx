'use client';
import { useId, useState } from 'react';
import { type BillTerms, payForBill, startingBill } from '@/lib/bill';
import { rupees, short } from '@/lib/format';
import { Amount } from './amount';
import { Slider } from './ui/slider';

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
  const out = payForBill({
    ...start,
    roomAllowed,
    bill,
    roomPerDay: room,
    protectedPercent: kept,
  });
  const share = bill ? (out.youPay / bill) * 100 : 0;
  return (
    <div className="bill">
      <div className="grid gap-4">
        <Dial
          label={`Hospital bill: ${short(bill)}`}
          min={50000}
          max={5000000}
          step={50000}
          value={bill}
          set={setBill}
        />
        <Dial
          label={`Room charge per day: ${rupees(room)}`}
          min={1000}
          max={50000}
          step={500}
          value={room}
          set={setRoom}
        />
        {terms.proportionate && roomAllowed !== null && room > roomAllowed && (
          <div>
            <Dial
              label={`Medicines, implants, tests and ICU: ${kept}% of the bill`}
              min={0}
              max={90}
              step={5}
              value={kept}
              set={setKept}
            />
            <p className="quiet">These can’t be cut because of your room. 50% is only a starting guess.</p>
          </div>
        )}
        {askRoom && (
          <Dial
            label={`Price of the room your policy allows, at your hospital: ${rupees(allowed)}`}
            min={1000}
            max={50000}
            step={500}
            value={allowed}
            set={setAllowed}
          />
        )}
      </div>
      <div className="bill-out">
        <p className="bill-you">
          You pay{' '}
          <strong>
            <Amount value={out.youPay} />
          </strong>
        </p>
        <div className="bill-bar" aria-hidden="true">
          <span style={{ width: `${share}%` }} />
          <span />
        </div>
        <p>
          Your insurer pays <strong>{rupees(out.insurerPays)}</strong>
        </p>
        {out.lines.length > 0 && (
          <dl>
            {out.lines.map((l) => (
              <div key={l.label}>
                <dt>{l.label}</dt>
                <dd>{rupees(l.amount)}</dd>
              </div>
            ))}
          </dl>
        )}
        <p className="quiet">An estimate for one first claim after waiting periods. {notes.join(' ')}</p>
      </div>
    </div>
  );
}

function Dial({
  label,
  set,
  value,
  ...range
}: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  set: (n: number) => void;
}) {
  const id = useId();
  return (
    <div>
      <p id={id} className="font-medium">
        {label}
      </p>
      <Slider
        className="print:hidden"
        {...range}
        aria-labelledby={id}
        value={[value]}
        onValueChange={(v) => set([v].flat()[0])}
      />
    </div>
  );
}
