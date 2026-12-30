'use client';
import { useState } from 'react';
import { BillRing, Dial } from '@/components/calculator';
import {
  ALL_CLAUSES,
  type ClauseId,
  clauseMeans,
  costOf,
  DEMO_CLAUSES,
  DEMO_START,
  type DemoInput,
  demoBill,
  ROOM,
  roomMax,
} from '@/lib/demo-bill';
import { rupees } from '@/lib/format';
import { AMOUNTS, every } from '@/lib/place';
import { cn } from '@/lib/utils';

/** The report's bill calculator, for people who haven't uploaded a policy yet. */
export function TryIt() {
  const [on, setOn] = useState<ClauseId[]>(ALL_CLAUSES);
  const [input, setInput] = useState<DemoInput>(DEMO_START);
  const room = Math.min(input.room, roomMax(input.bill));
  const out = demoBill(on, input);
  // The policy already pays all it can, so its other limits stop mattering.
  const ranOut = out.insurerPays === input.cover && input.bill > input.cover;
  const change = (to: Partial<DemoInput>) => setInput((x) => ({ ...x, ...to }));
  const flip = (id: ClauseId) => setOn((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  return (
    <section className="mx-auto w-full max-w-5xl px-4 pt-[clamp(1.5rem,4dvh,3.5rem)] short:pt-3">
      <h2 className="mb-[clamp(1rem,3dvh,2rem)] text-center text-title font-semibold">Try your numbers</h2>
      <div className="grid items-center gap-x-14 gap-y-8 rounded-xl bg-white p-5 shadow-lg sm:p-8 md:grid-cols-[1.35fr_1fr] md:p-10">
        <div className="grid gap-5">
          <Dial label="Insured for" stops={AMOUNTS} value={input.cover} set={(cover) => change({ cover })} />
          <Dial label="Hospital bill" stops={AMOUNTS} value={input.bill} set={(bill) => change({ bill })} />
          <Dial
            label="Room per day"
            stops={every(ROOM.step, ROOM.min, roomMax(input.bill))}
            value={room}
            set={(r) => change({ room: r })}
          />
          <fieldset className="mt-1">
            <legend className="mb-3 font-medium">What does the policy say?</legend>
            <div className="grid grid-cols-2 gap-2.5">
              {DEMO_CLAUSES.map((c) => {
                const active = on.includes(c.id);
                const cost = active ? costOf(c.id, on, input) : 0;
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => flip(c.id)}
                    className={cn(
                      'rounded-md px-3.5 py-2.5 text-left leading-snug ring-1 transition-colors ring-inset',
                      !active
                        ? 'ring-ink/20 hover:bg-desk'
                        : cost
                          ? 'bg-fail ring-transparent'
                          : 'bg-unsure ring-transparent',
                    )}
                  >
                    <span className="block font-medium">{c.text}</span>
                    <span className={cn('block text-sm', !active && 'text-muted-foreground')}>
                      {!active
                        ? clauseMeans(c.id, input)
                        : cost
                          ? `Costs you ${rupees(cost)}`
                          : 'No extra cost here'}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>
        <div className="max-md:order-first">
          <BillRing youPay={out.youPay} insurerPays={out.insurerPays} />
          <div className="mt-3 grid min-h-14 place-items-center">
            {ranOut && (
              <p className="max-w-72 rounded-md bg-partly px-3 py-1.5 text-center leading-snug text-balance">
                Your cover has run out. Raise “Insured for” to pay less.
              </p>
            )}
          </div>
          <p className="sr-only" aria-live="polite">
            You pay {rupees(out.youPay)}. The policy pays {rupees(out.insurerPays)}.
            {ranOut && ' Your cover has run out.'}
          </p>
        </div>
      </div>
      <p className="mt-3 text-center text-muted-foreground">An example, not your policy.</p>
    </section>
  );
}
