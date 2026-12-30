'use client';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Count } from '@/components/amount';
import { PolicyPage } from '@/components/policy-page';
import { ScoreLine } from '@/components/score-line';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { DEMO_FIXES, DEMO_SCORES } from '@/lib/demo-fix';
import { cn } from '@/lib/utils';

const Title = ({ children }: { children: ReactNode }) => (
  <h3 className="text-[clamp(2rem,4vw,3.2rem)] leading-none font-semibold">{children}</h3>
);

const NEXT = [
  'Switch one on.',
  'One deal-breaker left, so it stays under 60.',
  'Both gone. The score is free to rise.',
];

function Fix() {
  const [on, setOn] = useState<string[]>([]);
  const score = DEMO_SCORES[on.length];
  return (
    <div className="rounded-lg bg-white p-6 pb-3 shadow-lg">
      <div className="mb-3 flex items-center gap-4">
        <p className="font-heading text-6xl leading-none font-semibold">
          <Count value={score} />
        </p>
        <p className="leading-snug text-balance text-muted-foreground" aria-live="polite">
          {NEXT[on.length]}
        </p>
      </div>
      <ScoreLine score={score} />
      <ul className="mt-3 divide-y border-t">
        {DEMO_FIXES.map(({ id, says, fix }) => {
          const fixed = on.includes(id);
          return (
            <li key={id}>
              {/* biome-ignore lint/a11y/noLabelWithoutControl: the switch inside is the control */}
              <label className="flex cursor-pointer items-center gap-3.5 py-2.5 leading-snug">
                <Switch
                  checked={fixed}
                  onCheckedChange={() => setOn((x) => (fixed ? x.filter((y) => y !== id) : [...x, id]))}
                />
                <span>
                  <span className="block text-lg font-medium">{fix}</span>
                  <span
                    className={cn(
                      'rounded-sm px-1 -mx-1 transition-colors',
                      fixed ? 'line-through' : 'bg-fail',
                    )}
                  >
                    {says}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
const ADD_ONS = [
  ['Room upgrade', 'Worth having', 'pass'],
  ['OPD cover', 'Depends on you', 'partly'],
  ['Voluntary co-pay', 'Usually skip', 'none'],
] as const;

const PANELS = [
  {
    id: 'proof',
    tab: 'The exact line',
    color: 'bg-fail',
    text: <Title>Proof, not promises</Title>,
    show: <PolicyPage marks={4} className="mx-auto w-60 rotate-2" />,
  },
  {
    id: 'fix',
    tab: 'What to fix',
    color: 'bg-partly',
    text: <Title>Fix it, watch it rise</Title>,
    show: <Fix />,
  },
  {
    id: 'addons',
    tab: 'Which add-ons',
    color: 'bg-pass',
    text: <Title>Skip what you don’t need</Title>,
    show: (
      <ul className="divide-y rounded-lg bg-white px-6 py-2 shadow-lg">
        {ADD_ONS.map(([name, verdict, tone]) => (
          <li key={name} className="flex items-center justify-between gap-3 py-4 text-lg font-medium">
            {name}
            <Badge variant={tone}>{verdict}</Badge>
          </li>
        ))}
      </ul>
    ),
  },
  {
    id: 'ask',
    tab: 'What to ask',
    color: 'bg-unsure',
    text: <Title>Questions, ready to send</Title>,
    show: (
      <ul className="grid gap-3 text-lg">
        {[
          'Can I remove the room limit at renewal?',
          'Which clause covers modern treatments?',
          'Which hospitals near me are cashless?',
        ].map((q) => (
          <li key={q} className="rounded-lg rounded-bl-none bg-white px-5 py-3.5 shadow-md">
            {q}
          </li>
        ))}
      </ul>
    ),
  },
];

/** Four panels side by side. The open one is wide and the rest wait as tall labels. */
export function Showcase() {
  const [open, setOpen] = useState('proof');
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(wait.current), []);
  /** Resting the mouse on a panel opens it. Passing over one on the way elsewhere doesn't. */
  function hover(e: React.PointerEvent, id: string) {
    clearTimeout(wait.current);
    // Below this width the panels are stacked, and opening one would move the page.
    if (e.pointerType === 'mouse' && matchMedia('(min-width: 1024px)').matches)
      wait.current = setTimeout(() => setOpen(id), 110);
  }
  return (
    <section className="mx-auto w-full max-w-6xl px-4 pt-[clamp(4rem,9vw,7rem)]">
      <h2 className="mb-8 text-center text-[clamp(1.9rem,4vw,3rem)] font-semibold">What you get</h2>
      <Accordion
        value={[open]}
        onValueChange={(v: string[]) => v[0] && setOpen(v[0])}
        className="gap-2 lg:h-[450px] lg:flex-row"
      >
        {PANELS.map((p) => {
          const on = p.id === open;
          return (
            <AccordionItem
              key={p.id}
              value={p.id}
              onPointerEnter={(e) => hover(e, p.id)}
              onPointerLeave={() => clearTimeout(wait.current)}
              className={cn(
                'relative min-w-0 overflow-hidden rounded-xl transition-[flex-grow] duration-500 ease-(--ease) not-last:border-b-0 lg:basis-20',
                p.color,
                on ? 'lg:grow' : 'lg:grow-0',
              )}
            >
              <AccordionTrigger
                className={cn(
                  'min-h-16 items-center px-5 font-heading text-xl font-semibold hover:no-underline lg:absolute lg:inset-0 lg:min-h-0 lg:items-end lg:justify-center lg:p-0 lg:pb-6 lg:**:data-[slot=accordion-trigger-icon]:hidden',
                  on && 'lg:invisible',
                )}
              >
                <span className="lg:rotate-180 lg:[writing-mode:vertical-rl]">{p.tab}</span>
              </AccordionTrigger>
              <AccordionContent className="p-0">
                <div className="grid items-center gap-8 px-5 pt-2 pb-8 lg:h-[450px] lg:w-[min(860px,calc(100vw-20rem))] lg:grid-cols-[1fr_1.35fr] lg:gap-8 lg:px-10 xl:grid-cols-2 xl:gap-12 xl:px-12">
                  {p.text}
                  {p.show}
                </div>
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
    </section>
  );
}
