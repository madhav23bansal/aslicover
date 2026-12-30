'use client';
import { type ReactNode, useId, useState } from 'react';
import { Amount } from '@/components/amount';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import {
  ALL_CLAUSES,
  AMOUNTS,
  type ClauseId,
  clauseMeans,
  DEMO_CLAUSES,
  DEMO_START,
  type DemoInput,
  demoBill,
  ROOM,
  roomMax,
} from '@/lib/demo-bill';
import { rupees, short } from '@/lib/format';

/** The report's bill calculator, for people who haven't uploaded a policy yet. */
export function TryIt() {
  const [on, setOn] = useState<ClauseId[]>(ALL_CLAUSES);
  const [input, setInput] = useState<DemoInput>(DEMO_START);
  const out = demoBill(on, input);
  const change = (to: Partial<DemoInput>) =>
    setInput((x) => {
      const next = { ...x, ...to };
      return { ...next, room: Math.min(next.room, roomMax(next.bill)) };
    });
  const flip = (id: ClauseId) => setOn((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  const rooms = Array.from(
    { length: (roomMax(input.bill) - ROOM.min) / ROOM.step + 1 },
    (_, n) => ROOM.min + n * ROOM.step,
  );
  return (
    <section className="mx-auto w-full max-w-5xl px-4 pt-[clamp(4rem,9vw,7rem)]">
      <h2 className="mb-8 text-center text-[clamp(1.9rem,4vw,3rem)] font-semibold">Try your numbers</h2>
      <div className="grid overflow-hidden rounded-xl bg-white shadow-lg md:grid-cols-2">
        <div className="p-5 sm:p-8">
          <div className="grid gap-4">
            <Dial
              label="Insured for"
              stops={AMOUNTS}
              value={input.cover}
              set={(cover) => change({ cover })}
            />
            <Dial label="Hospital bill" stops={AMOUNTS} value={input.bill} set={(bill) => change({ bill })} />
          </div>
          <ul className="mt-5 divide-y border-t">
            {DEMO_CLAUSES.map((c) => (
              <Clause
                key={c.id}
                text={c.text}
                means={clauseMeans(c.id, input)}
                on={on.includes(c.id)}
                onFlip={() => flip(c.id)}
              >
                {c.id === 'room' && (
                  <Dial label="Your room" stops={rooms} value={input.room} set={(room) => change({ room })} />
                )}
              </Clause>
            ))}
          </ul>
        </div>
        <div className="flex flex-col justify-center bg-ink p-5 max-md:order-first text-white sm:p-8">
          <p className="text-lg text-on-ink">You pay</p>
          <Amount
            value={out.youPay}
            className="font-heading text-[clamp(2.6rem,6vw,4rem)] leading-none font-semibold"
          />
          <div className="mt-5 flex h-5 gap-0.5" aria-hidden="true">
            <i
              className="rounded-sm bg-fail transition-[width] duration-500 ease-(--ease)"
              style={{ width: `${(out.youPay / input.bill) * 100}%` }}
            />
            <i className="flex-1 rounded-sm bg-pass" />
          </div>
          <p className="mt-3 text-lg">
            Policy pays <strong>{rupees(out.insurerPays)}</strong>
          </p>
          <ul className="mt-5 border-t border-white/20 pt-4 md:min-h-[9.5rem]">
            {out.cuts
              .filter((c) => c.amount > 0)
              .map((c) => (
                <li key={c.id} className="flex justify-between gap-4 py-0.5">
                  <span className="text-on-ink">{c.text}</span>
                  <span className="tabular-nums">{rupees(c.amount)}</span>
                </li>
              ))}
            {out.youPay === 0 && <li className="text-on-ink">Nothing comes out of your pocket.</li>}
          </ul>
          <p className="sr-only" aria-live="polite">
            You pay {rupees(out.youPay)}. The policy pays {rupees(out.insurerPays)}.
          </p>
        </div>
      </div>
      <p className="mt-3 text-center text-muted-foreground">An example, not your policy.</p>
    </section>
  );
}

function Clause({
  text,
  means,
  on,
  onFlip,
  children,
}: {
  text: string;
  means: string;
  on: boolean;
  onFlip: () => void;
  children: ReactNode;
}) {
  return (
    <li className="py-3">
      {/* biome-ignore lint/a11y/noLabelWithoutControl: the switch inside is the control */}
      <label className="flex cursor-pointer items-center gap-3.5 leading-snug">
        <Switch checked={on} onCheckedChange={onFlip} />
        <span>
          <span className="block text-lg font-medium">{text}</span>
          <span className="text-muted-foreground">{means}</span>
        </span>
      </label>
      {on && children && <div className="mt-2">{children}</div>}
    </li>
  );
}

function Dial({
  label,
  stops,
  value,
  set,
}: {
  label: string;
  stops: number[];
  value: number;
  set: (n: number) => void;
}) {
  const id = useId();
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <span id={id}>{label}</span>
        <span className="text-lg font-semibold tabular-nums">{short(value)}</span>
      </div>
      <Slider
        max={stops.length - 1}
        aria-labelledby={id}
        say={(n) => short(stops[n])}
        value={[stops.indexOf(value)]}
        onValueChange={(v) => set(stops[[v].flat()[0]])}
      />
    </div>
  );
}
