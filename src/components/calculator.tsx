'use client';
import { useId, useState } from 'react';
import { rupees } from '@/lib/format';
import { place } from '@/lib/place';
import { cn } from '@/lib/utils';
import { Amount } from './amount';
import { Slider } from './ui/slider';

/** One number to change, by typing it or by sliding between common amounts. */
export function Dial({
  label,
  stops,
  value,
  set,
  unit = '₹',
}: {
  label: string;
  /** Where the slider rests, from the smallest amount allowed to the largest. Typing can land between them. */
  stops: number[];
  value: number;
  set: (n: number) => void;
  unit?: '₹' | '%' | '';
}) {
  const id = useId();
  // What is being typed, kept as it is until the box is left.
  const [notice, warn] = useState('');
  const [draft, setDraft] = useState<string | null>(null);
  const [low, high] = [stops[0], stops[stops.length - 1]];
  const say = (n: number) => (unit === '₹' ? rupees(n) : `${n}${unit}`);
  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <label htmlFor={id} className="leading-snug">
          {label}
        </label>
        <span className="flex w-36 shrink-0 items-center gap-1 rounded-md bg-desk px-3 text-base font-semibold ring-pen focus-within:ring-2">
          {unit === '₹' && <span aria-hidden="true">₹</span>}
          <input
            id={id}
            inputMode="numeric"
            autoComplete="off"
            className="h-10 w-full min-w-0 bg-transparent text-right tabular-nums outline-none"
            value={draft ?? value.toLocaleString('en-IN')}
            onFocus={(e) => {
              warn('');
              e.target.select();
            }}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, '').slice(0, 9);
              setDraft(digits && Number(digits).toLocaleString('en-IN'));
              const n = Number(digits);
              if (digits && n >= low && n <= high) set(n);
            }}
            onBlur={() => {
              const digits = draft?.replace(/\D/g, '');
              if (digits) {
                const adjusted = Math.min(high, Math.max(low, Number(digits)));
                if (adjusted !== Number(digits))
                  warn(`Adjusted to ${say(adjusted)}. Range ${say(low)} – ${say(high)}.`);
                set(adjusted);
              }
              setDraft(null);
            }}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          />
          {unit === '%' && <span aria-hidden="true">%</span>}
        </span>
      </div>
      {notice && (
        <p role="status" className="text-sm text-mid">
          {notice}
        </p>
      )}
      <Slider
        className="mt-1"
        max={stops.length - 1}
        aria-label={label}
        say={() => say(value)}
        value={[place(stops, value)]}
        onValueChange={(v) => {
          warn('');
          setDraft(null);
          set(stops[Math.round([v].flat()[0])]);
        }}
      />
    </div>
  );
}

const R = 42;
const ROUND = 2 * Math.PI * R;

/** A hospital bill as a ring: pink is yours, green is the policy's. */
export function BillRing({
  youPay,
  insurerPays,
  className,
}: {
  youPay: number;
  insurerPays: number;
  className?: string;
}) {
  const bill = youPay + insurerPays;
  const share = bill ? youPay / bill : 0;
  return (
    <div className={cn('grid justify-items-center gap-4', className)}>
      <div className="relative grid aspect-square w-full max-w-60 place-items-center">
        <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
          <circle cx="50" cy="50" r={R} fill="none" strokeWidth="13" className="stroke-pass" />
          <circle
            cx="50"
            cy="50"
            r={R}
            fill="none"
            strokeWidth="13"
            strokeDasharray={`${share * ROUND} ${ROUND}`}
            className={cn(
              'stroke-fail transition-[stroke-dasharray] duration-500 ease-(--ease)',
              !share && 'invisible',
            )}
          />
        </svg>
        <p className="relative text-center">
          You pay
          <Amount value={youPay} className="block text-2xl leading-tight font-semibold text-bad" />
        </p>
      </div>
      <p className="flex items-center gap-2 text-base">
        <i className="size-3.5 rounded-full bg-pass" aria-hidden="true" />
        Policy pays <Amount value={insurerPays} className="font-semibold text-good" />
      </p>
    </div>
  );
}
