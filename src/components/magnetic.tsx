'use client';
import { motion, useMotionValue, useSpring } from 'motion/react';
import type { ReactNode } from 'react';
import { useCalm } from '@/lib/use-calm';

const SPRING = { stiffness: 220, damping: 16, mass: 0.4 };

/** Leans its child towards a nearby mouse. The padding is how near counts. */
export function Magnetic({ children, className = '' }: { children: ReactNode; className?: string }) {
  const calm = useCalm();
  const x = useSpring(useMotionValue(0), SPRING);
  const y = useSpring(useMotionValue(0), SPRING);
  return (
    <motion.div
      className={`-m-5 p-5 ${className}`}
      onPointerMove={(e) => {
        if (calm || e.pointerType !== 'mouse') return;
        const b = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - b.left - b.width / 2) * 0.09);
        y.set((e.clientY - b.top - b.height / 2) * 0.16);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      <motion.div style={{ x, y }}>{children}</motion.div>
    </motion.div>
  );
}
