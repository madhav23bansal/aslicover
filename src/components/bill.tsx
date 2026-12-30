'use client';
import Link from 'next/link';
import { useState } from 'react';
import { type BillInput, payForBill } from '@/lib/bill';
import { rupees } from '@/lib/format';
import { AMOUNTS, every } from '@/lib/place';
import { BillEditor } from './bill-editor';
import { Dial } from './calculator';
import { CopyQuestions } from './report-actions';

export function BillCalculator({
  input,
  change,
  initial,
  missing,
  description,
  showRoom,
  page,
}: {
  input: BillInput;
  change: (input: BillInput) => void;
  initial: BillInput;
  missing: string[];
  description: string;
  showRoom: () => void;
  page?: number;
}) {
  const { bill, roomPerDay: room, roomAllowed: limit, days = 3, proportionate } = input;
  const [draft, edit] = useState(input);
  const preview = payForBill(draft);
  const [second, setSecond] = useState(limit ?? room);
  const [otherBill, setOtherBill] = useState<number | null>(null);
  const result = payForBill(input);
  const alternative = payForBill({ ...input, bill: otherBill ?? bill, roomPerDay: second });
  const rooms = every(500, 500, Math.max(50000, Math.ceil(initial.roomPerDay / 500) * 500));
  const question = `Please confirm my ${missing.join(', ')} and the relevant clauses.`;
  if (missing.length)
    return (
      <section className="max-w-2xl py-4">
        <h1>Check these terms first</h1>
        <p>We need more information to estimate your share.</p>
        <ul className="my-4 list-disc pl-5 text-partly">
          {missing.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
        <div className="row">
          <CopyQuestions label="Copy insurer question" text={question} />
          <Link href="/" className="text-white">
            Check more documents
          </Link>
        </div>
      </section>
    );
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2 lg:gap-16">
      <section>
        <h1 className="text-xl! font-medium!">Your estimated share</h1>
        <div aria-live="polite">
          <strong className="block text-[clamp(2.5rem,5vw,4rem)] leading-none tracking-tight text-fail">
            {rupees(result.youPay)}
          </strong>
          <p className="mt-2">on a {rupees(bill)} example bill</p>
          <div className="my-3 h-4 overflow-hidden rounded bg-fail">
            <div
              className="h-full bg-pass motion-safe:transition-[width]"
              style={{ width: `${(100 * result.insurerPays) / bill}%` }}
            />
          </div>
          <p className="text-pass">
            Estimated insurance payment <strong>{rupees(result.insurerPays)}</strong>
          </p>
        </div>
        <p className="mt-3 text-sm leading-snug text-on-ink">{description}</p>
        {result.lines.length > 0 && (
          <details className="mt-2">
            <summary className="text-white underline underline-offset-4">How we calculated it</summary>
            <ul>
              {result.lines.map((l) => (
                <li key={l.label} className="flex justify-between gap-4 py-1">
                  <span>{l.label}</span>
                  <strong>{rupees(l.amount)}</strong>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
      <section className="rounded-xl bg-white p-5 text-ink sm:p-7">
        <h2 className="text-2xl font-semibold">{limit ? 'Check your room rate' : 'Check your bill'}</h2>
        {limit !== null && (
          <div className="mt-3 flex flex-wrap justify-between gap-2">
            <span>Daily room limit</span>
            <strong className="bg-partly px-1">{rupees(limit)}</strong>
          </div>
        )}
        <div className="my-2 flex flex-wrap justify-between gap-2">
          <span>Room per day</span>
          <strong>{rupees(room)}</strong>
        </div>
        {limit !== null && (
          <p className="mb-3 leading-snug text-muted-foreground">
            {room > limit
              ? proportionate
                ? 'A costlier room can reduce payment for other charges too.'
                : `You pay the difference for ${days} ${days === 1 ? 'day' : 'days'}.`
              : 'This rate is within the room limit.'}
          </p>
        )}
        <div className="my-3 flex flex-wrap gap-2">
          {limit !== null && (
            <BillEditor
              title="Compare rooms"
              trigger="Compare rooms"
              variant="marker"
              action="Use other room"
              onStart={() => {
                setSecond(room === limit ? initial.roomPerDay : limit);
                setOtherBill(null);
              }}
              onReset={() => {
                setSecond(limit);
                setOtherBill(null);
              }}
              onApply={() => change({ ...input, roomPerDay: second, bill: otherBill ?? bill })}
              summary={
                <div aria-live="polite" className="grid gap-2">
                  <h3 className="font-semibold">Your estimated share</h3>
                  <div className="flex flex-wrap justify-between gap-1">
                    <span>{rupees(room)}/day</span>
                    <strong>{rupees(result.youPay)}</strong>
                  </div>
                  <div className="flex flex-wrap justify-between gap-1">
                    <span>{rupees(second)}/day</span>
                    <strong>{rupees(alternative.youPay)}</strong>
                  </div>
                  <p className="text-partly">
                    {alternative.youPay === result.youPay
                      ? 'Same estimated share'
                      : `${rupees(Math.abs(result.youPay - alternative.youPay))} ${alternative.youPay < result.youPay ? 'less' : 'more'} with the other room`}
                  </p>
                </div>
              }
            >
              <div className="grid gap-4 py-2">
                <p>
                  Daily limit <strong>{rupees(limit)}</strong>
                </p>
                <Dial label="Other room per day" stops={rooms} value={second} set={setSecond} />
                <Dial
                  label="Other hospital bill"
                  stops={AMOUNTS}
                  value={otherBill ?? bill}
                  set={setOtherBill}
                />
                <p className="text-sm text-muted-foreground">
                  {otherBill === null
                    ? 'Same total bill to isolate the room effect. Enter a different quote if needed.'
                    : 'Comparing two hospital quotes.'}
                </p>
                <CopyQuestions
                  key={second}
                  label="Copy insurer question"
                  text={`My daily room limit is ${rupees(limit)}. Could you confirm which charges would change if I chose a ${rupees(second)} room instead of a ${rupees(room)} room?`}
                />
              </div>
            </BillEditor>
          )}
          <BillEditor
            title="Edit bill and room"
            trigger="Edit bill and room"
            onStart={() => edit(input)}
            onReset={() => edit(initial)}
            onApply={() => change(draft)}
            summary={
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span>Estimated share</span>
                <strong className="text-2xl text-fail">{rupees(preview.youPay)}</strong>
              </div>
            }
          >
            <div className="grid gap-4 py-2">
              <Dial
                label="Hospital bill"
                stops={AMOUNTS}
                value={draft.bill}
                set={(bill) => edit({ ...draft, bill })}
              />
              <Dial
                label="Room per day"
                stops={rooms}
                value={draft.roomPerDay}
                set={(roomPerDay) => edit({ ...draft, roomPerDay })}
              />
              {limit !== null &&
                (proportionate ? (
                  <Dial
                    label="Share unaffected by room rate"
                    unit="%"
                    stops={every(5, 0, 90)}
                    value={draft.protectedPercent}
                    set={(protectedPercent) => edit({ ...draft, protectedPercent })}
                  />
                ) : (
                  <Dial
                    label="Days in room"
                    unit=""
                    stops={every(1, 1, 90)}
                    value={draft.days ?? 3}
                    set={(days) => edit({ ...draft, days })}
                  />
                ))}

              <p className="quiet">Reset restores the original example. Apply to update the report.</p>
            </div>
          </BillEditor>
        </div>
        <button
          className="py-1 font-medium text-pen underline underline-offset-4"
          type="button"
          onClick={showRoom}
        >
          See room clause{page ? ` · Page ${page}` : ''}
        </button>
      </section>
    </div>
  );
}
