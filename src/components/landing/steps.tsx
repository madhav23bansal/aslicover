'use client';
import { motion, useScroll, useSpring, useTransform, useVelocity } from 'motion/react';
import { useRef, useState } from 'react';
import { PolicyPage } from '@/components/policy-page';
import { useCalm } from '@/lib/use-calm';

const STEPS = [
  ['Upload', 'The PDF stays on your device.'],
  ['Hide names', 'We black out the names and IDs we spot.'],
  ['See the truth', 'AI finds the lines. Fixed rules score them.'],
] as const;

/** One page going through the three steps, joined by a line that draws as you scroll. */
export function Steps() {
  const box = useRef<HTMLDivElement>(null);
  const calm = useCalm();
  const [seen, setSeen] = useState(false);
  const { scrollYProgress, scrollY } = useScroll({ target: box, offset: ['start 85%', 'center 50%'] });
  const drawn = useTransform(scrollYProgress, [0, 1], ['inset(-50% 100% -50% 0)', 'inset(-50% 0% -50% 0)']);
  const speed = useSpring(useVelocity(scrollY), { stiffness: 200, damping: 30 });
  const lean = useTransform(speed, [-2500, 0, 2500], [-7, 0, 7], { clamp: true });
  return (
    <section className="px-4 py-[clamp(5rem,11vw,8.5rem)]">
      <h2 className="mb-12 text-center text-[clamp(1.9rem,4vw,3rem)] font-semibold">
        40 pages in. One answer out.
      </h2>
      <motion.div
        ref={box}
        className="relative mx-auto max-w-5xl"
        onViewportEnter={() => setSeen(true)}
        viewport={{ amount: 0.4, once: true }}
      >
        <motion.svg
          aria-hidden="true"
          viewBox="0 0 1000 120"
          className="absolute top-20 left-0 hidden w-full overflow-visible md:block"
          style={{ clipPath: calm ? 'none' : drawn }}
        >
          <path
            d="M170 60 C 260 -30, 400 150, 500 60 S 740 -30, 830 60"
            fill="none"
            stroke="var(--pen)"
            strokeWidth="3"
            strokeDasharray="2 11"
            strokeLinecap="round"
          />
        </motion.svg>
        <ol className="relative grid gap-12 md:grid-cols-3">
          {STEPS.map(([title, text], n) => (
            <li key={title} className="text-center">
              <motion.div style={{ rotate: calm ? 0 : lean }}>
                <PolicyPage
                  masked={n > 0 && seen}
                  marks={n === 2 && seen ? 4 : 0}
                  className="mx-auto mb-6 w-44"
                />
              </motion.div>
              <h3 className="text-3xl font-semibold">{title}</h3>
              <p className="mx-auto mt-1 max-w-xs text-lg text-balance text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
      </motion.div>
    </section>
  );
}
