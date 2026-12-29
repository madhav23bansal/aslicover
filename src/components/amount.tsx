'use client';
import { animate } from 'motion/react';
import { useEffect, useRef } from 'react';
import { rupees } from '@/lib/format';
import { useCalm } from '@/lib/use-calm';

const whole = (n: number) => String(Math.round(n));
export const Count = (p: { value: number }) => <Amount {...p} format={whole} />;

/** A rupee amount that counts to its new value. */
export function Amount({
  value,
  format = rupees,
  className,
}: {
  value: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const el = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  const calm = useCalm();
  // The number React first drew. Later ones are written by the animation.
  const first = useRef(format(value));
  useEffect(() => {
    const run = animate(shown.current, value, {
      duration: calm ? 0 : 0.7,
      ease: [0.22, 0.8, 0.3, 1],
      onUpdate: (v) => {
        shown.current = v;
        if (el.current) el.current.textContent = format(v);
      },
    });
    return () => run.stop();
  }, [value, calm, format]);
  return (
    <span ref={el} className={`tabular-nums ${className ?? ''}`} suppressHydrationWarning>
      {first.current}
    </span>
  );
}
