'use client';
import { motion } from 'motion/react';
import { type ReactNode, useEffect, useState } from 'react';
import { Amount } from '@/components/amount';
import { UploadButton } from '@/components/upload';
import { ALL_CLAUSES, DEMO_CLAUSES, DEMO_START, demoBill } from '@/lib/demo-bill';
import { rupees, short } from '@/lib/format';
import { useCalm } from '@/lib/use-calm';
import { cn } from '@/lib/utils';

const END = demoBill(ALL_CLAUSES);

/**
 * One bill as one bar. Four policy lines take their share, once, and then it rests.
 * It is kept short so that the next section shows below it.
 */
export function Hero({ children }: { children: ReactNode }) {
  const [count, setCount] = useState(0);
  const calm = useCalm();
  const shown = calm ? ALL_CLAUSES.length : count;
  useEffect(() => {
    if (shown >= ALL_CLAUSES.length) return;
    const t = setTimeout(() => setCount(shown + 1), shown ? 850 : 1100);
    return () => clearTimeout(t);
  }, [shown]);
  const out = demoBill(ALL_CLAUSES.slice(0, shown));
  return (
    <section className="bg-ink px-4 pt-[clamp(0.75rem,3.5dvh,3rem)] pb-6 md:pb-8 short:pt-1 short:pb-3 text-center text-white">
      <h1 className="mx-auto max-w-3xl text-hero leading-[1.03] font-semibold tracking-tight text-balance">
        <span className="inline-block">Hospital ka bill aaya.</span>{' '}
        <span className="inline-block">Policy kitna degi?</span>
      </h1>

      <div className="mx-auto mt-[clamp(1rem,4dvh,2.75rem)] w-full max-w-3xl short:mt-3" aria-hidden="true">
        <div className="grid grid-cols-2 gap-y-3 md:grid-cols-3 short:gap-y-1.5">
          <Side
            label="Example hospital bill"
            value={DEMO_START.bill}
            className="max-md:col-span-2 md:order-2"
          />
          <Side label="Policy pays" value={out.insurerPays} className="text-left text-pass md:order-1" />
          <Side label="You pay" value={out.youPay} className="text-right text-fail md:order-3" />
        </div>
        <div className="mt-3 flex h-10 overflow-hidden rounded-lg bg-pass md:h-16">
          <span className="flex-1" />
          {END.cuts.map((c, n) => (
            <motion.i
              key={c.id}
              className={cn('bg-fail', c.amount > 0 && 'border-l-2 border-ink')}
              initial={false}
              animate={{ width: n < shown ? `${(c.amount / DEMO_START.bill) * 100}%` : '0%' }}
              transition={{ duration: calm ? 0 : 0.6, ease: [0.22, 0.8, 0.3, 1] }}
            />
          ))}
        </div>
        <ul className="mt-3 flex flex-wrap justify-center gap-x-2.5 gap-y-1.5 md:mt-4 short:mt-2.5">
          {DEMO_CLAUSES.map((c, n) => (
            <li
              key={c.id}
              className={cn(
                'rounded-sm bg-fail px-2 py-0.5 font-medium text-ink transition duration-500 ease-(--ease)',
                n >= shown && 'translate-y-2 opacity-0',
              )}
            >
              {c.text}
            </li>
          ))}
        </ul>
      </div>
      <p className="sr-only">
        On a {short(DEMO_START.bill)} bill, four common policy lines leave you paying {rupees(END.youPay)}.
      </p>

      <div id="start" className="mx-auto mt-[clamp(1.25rem,4dvh,2.5rem)] w-full short:mt-3 max-w-sm md:w-fit">
        <UploadButton className="w-full" />
      </div>
      {children}
    </section>
  );
}

const Side = ({ label, value, className }: { label: string; value: number; className?: string }) => (
  <p className={className}>
    <span className="block text-on-ink">{label}</span>
    <Amount value={value} className="text-title leading-none font-semibold" />
  </p>
);
