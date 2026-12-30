'use client';
import { AnimatePresence, motion, useInView, useMotionValue, useSpring } from 'motion/react';
import { useEffect, useId, useRef, useState } from 'react';
import { Amount } from '@/components/amount';
import { PlayButton } from '@/components/play-button';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { UploadButton } from '@/components/upload';
import {
  BILLS,
  type ClauseId,
  COVERS,
  clauseMeans,
  DEMO_CLAUSES,
  DEMO_START,
  type DemoInput,
  demoBill,
  ROOM,
  roomMax,
} from '@/lib/demo-bill';
import { rupees, short } from '@/lib/format';
import { useCalm } from '@/lib/use-calm';
import { cn } from '@/lib/utils';

const SPRING = { stiffness: 90, damping: 18 };

/** A hospital bill that shows what four common policy clauses do to it. */
export function Hero() {
  const [on, setOn] = useState<ClauseId[]>([]);
  const [input, setInput] = useState<DemoInput>(DEMO_START);
  const [playing, setPlaying] = useState(true);
  const [held, setHeld] = useState(false);
  const stage = useRef<HTMLElement>(null);
  const seen = useInView(stage, { amount: 0.3 });
  const calm = useCalm();
  const out = demoBill(on, input);

  // With less motion, the bill shows two clauses and waits.
  useEffect(() => {
    if (!calm) return;
    setPlaying(false);
    setOn(['room', 'copay']);
  }, [calm]);
  // Otherwise the clauses switch on one by one, rest, and start again, but only while someone can see them.
  const running = playing && !held && seen;
  useEffect(() => {
    if (!running) return;
    const next = DEMO_CLAUSES.find((c) => !on.includes(c.id));
    const wait = !next ? 4000 : on.length ? 2000 : 1300;
    const t = setTimeout(() => setOn(next ? [...on, next.id] : []), wait);
    return () => clearTimeout(t);
  }, [running, on]);
  /** Any choice by the visitor ends the show. */
  function flip(id: ClauseId) {
    setPlaying(false);
    setOn((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));
  }

  const rooms = Array.from(
    { length: (roomMax(input.bill) - ROOM.min) / ROOM.step + 1 },
    (_, n) => ROOM.min + n * ROOM.step,
  );
  function turn(change: Partial<DemoInput>) {
    setPlaying(false);
    setInput((x) => {
      const to = { ...x, ...change };
      return { ...to, room: Math.min(to.room, roomMax(to.bill)) };
    });
  }

  const rotateX = useSpring(useMotionValue(0), SPRING);
  const rotateY = useSpring(useMotionValue(0), SPRING);

  const clause = (n: number, side: 'left' | 'right') => {
    const c = DEMO_CLAUSES[n];
    return (
      <Clause
        key={c.id}
        text={c.text}
        means={clauseMeans(c.id, input)}
        side={side}
        on={on.includes(c.id)}
        onFlip={() => flip(c.id)}
        onHold={setHeld}
      />
    );
  };
  return (
    <section
      ref={stage}
      className="bg-[linear-gradient(var(--ink)_calc(100%_-_56px),var(--desk)_0)] px-4 text-white"
      onPointerMove={(e) => {
        if (calm || e.pointerType !== 'mouse') return;
        rotateY.set((e.clientX / innerWidth - 0.5) * 9);
        rotateX.set((0.5 - e.clientY / innerHeight) * 6);
      }}
    >
      <div className="mx-auto max-w-3xl pt-[clamp(0.75rem,3dvh,3rem)] pb-[clamp(0.75rem,2.4dvh,2rem)] text-center">
        <h1 className="text-[clamp(2.1rem,4.6vw,3.6rem)] leading-[1.05] font-semibold tracking-tight text-balance">
          Hospital ka bill aaya. Policy kitna degi?
        </h1>
      </div>

      <div className="mx-auto mb-[clamp(1.25rem,3.4dvh,2.5rem)] grid max-w-xl gap-x-9 gap-y-1 md:max-w-3xl md:grid-cols-3 lg:max-w-4xl">
        <Dial label="Insured for" stops={COVERS} value={input.cover} set={(cover) => turn({ cover })} />
        <Dial label="Hospital bill" stops={BILLS} value={input.bill} set={(bill) => turn({ bill })} />
        <Dial label="Room per day" stops={rooms} value={input.room} set={(room) => turn({ room })} />
      </div>

      <div className="mx-auto grid max-w-xl items-center lg:max-w-6xl gap-x-9 gap-y-3 lg:grid-cols-[1fr_minmax(0,430px)_1fr]">
        <div className="relative z-10 order-2 grid gap-3 lg:order-1 lg:gap-8">
          {[0, 1].map((n) => clause(n, 'left'))}
        </div>
        <motion.div
          className="order-1 lg:order-2"
          style={{ rotateX, rotateY, transformPerspective: 1100 }}
          initial={{ y: 90 }}
          animate={{ y: 0 }}
          transition={{ type: 'spring', stiffness: 60, damping: 15 }}
        >
          <Paper out={out} bill={input.bill} playing={playing} onPlay={() => setPlaying(!playing)} />
        </motion.div>
        <div className="relative z-10 order-3 grid gap-3 lg:gap-8">
          {[2, 3].map((n) => clause(n, 'right'))}
        </div>
      </div>

      <Tray out={out} quiet={playing} />
    </section>
  );
}

/** One number the visitor can change. On a phone the label, slider and value share a line. */
function Dial({
  label,
  stops,
  value,
  set,
}: {
  label: string;
  value: number;
  set: (n: number) => void;
  stops: number[];
}) {
  const id = useId();
  return (
    <div className="grid grid-cols-[6.6rem_1fr_5.4rem] items-center gap-x-3 md:grid-cols-[1fr_auto]">
      <span id={id} className="text-on-ink">
        {label}
      </span>
      <Slider
        max={stops.length - 1}
        aria-labelledby={id}
        className="md:order-3 md:col-span-2 **:data-[slot=slider-range]:bg-marker **:data-[slot=slider-thumb]:border-marker **:data-[slot=slider-track]:bg-white/20"
        say={(n) => short(stops[n])}
        value={[stops.indexOf(value)]}
        onValueChange={(v) => set(stops[[v].flat()[0]])}
      />
      <span className="text-right text-lg font-semibold tabular-nums">{short(value)}</span>
    </div>
  );
}

function Paper({
  out,
  bill,
  playing,
  onPlay,
}: {
  out: ReturnType<typeof demoBill>;
  bill: number;
  playing: boolean;
  onPlay: () => void;
}) {
  const extra: { id: string; label: string; amount: number }[] = [
    { id: 'deductible', label: 'Deductible', amount: out.deductible },
    { id: 'copay', label: 'Co-pay, 20% of the rest', amount: out.copay },
    { id: 'above', label: 'Above your cover', amount: out.above },
  ];
  return (
    <div className="relative rounded-t-md bg-white px-5 pt-4 pb-3 text-ink lg:pb-7 shadow-[0_30px_80px_-20px_rgb(0_0_0/0.65)] sm:px-7">
      <div className="mb-2 flex items-center justify-between border-b-2 border-ink pb-2">
        <p className="font-heading text-xl font-semibold">Example hospital bill</p>
        <PlayButton playing={playing} what="the example" onClick={onPlay} />
      </div>
      <ul>
        {out.rows.map((r) => (
          <Row key={r.label} label={r.label} amount={r.amount} cut={r.cut} />
        ))}
      </ul>
      <div className="mt-1.5 flex justify-between border-t border-dashed border-ink/40 pt-1.5 text-lg font-bold">
        <span>Total</span>
        <span className="tabular-nums">{rupees(bill)}</span>
      </div>
      <ul className="min-h-[3.4rem]">
        <AnimatePresence initial={false}>
          {extra
            .filter((x) => x.amount > 0)
            .map((x) => (
              <motion.li
                key={x.id}
                layout="position"
                className="flex justify-between text-bad"
                initial={{ opacity: 0, x: -14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
              >
                <span>{x.label}</span>
                <span className="tabular-nums">−{rupees(x.amount)}</span>
              </motion.li>
            ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}

function Row({ label, amount, cut }: { label: string; amount: number; cut: number }) {
  return (
    <li className="relative grid grid-cols-[1fr_auto] items-baseline gap-x-3 py-1">
      <motion.span
        aria-hidden="true"
        className="absolute inset-y-0.5 -right-2 -left-2 origin-left rounded-sm bg-fail"
        initial={false}
        animate={{ scaleX: cut ? 1 : 0 }}
        transition={{ duration: 0.55, ease: [0.22, 0.8, 0.3, 1] }}
      />
      <span className="relative">
        {label}
        <motion.span
          className="ml-2 inline-block text-[0.95rem] font-medium whitespace-nowrap text-bad"
          initial={false}
          animate={cut ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.7 }}
          aria-hidden={!cut}
        >
          {cut === amount ? 'not paid' : `−${rupees(cut)}`}
        </motion.span>
      </span>
      <span className={cn('relative tabular-nums', cut === amount && 'line-through')}>{rupees(amount)}</span>
    </li>
  );
}

/** One line cut out of a policy. Switched on, it moves to the bill and turns pink. */
function Clause({
  text,
  means,
  side,
  on,
  onFlip,
  onHold,
}: {
  text: string;
  means: string;
  side: 'left' | 'right';
  on: boolean;
  onFlip: () => void;
  onHold: (held: boolean) => void;
}) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: the switch inside is the control
    <label
      onPointerEnter={(e) => e.pointerType === 'mouse' && onHold(true)}
      onPointerLeave={() => onHold(false)}
      onFocus={(e) => e.target.matches(':focus-visible') && onHold(true)}
      onBlur={() => onHold(false)}
      className={cn(
        'group/clause relative flex cursor-pointer items-start gap-3 rounded-md p-3.5 transition-all duration-500 ease-(--ease)',
        side === 'left' && 'lg:flex-row-reverse lg:text-right',
        on
          ? cn('bg-white text-ink', side === 'left' ? 'lg:translate-x-4' : 'lg:-translate-x-4')
          : 'bg-white/8 text-white hover:bg-white/14',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'absolute top-1/2 hidden h-0.5 w-6 bg-fail transition-transform duration-500 lg:block',
          side === 'left' ? 'left-full origin-left' : 'right-full origin-right',
          on ? 'scale-x-100' : 'scale-x-0',
        )}
      />
      <Switch checked={on} onCheckedChange={onFlip} className="mt-0.5" />
      <span className="flex-1 text-pretty">
        <span
          className={cn(
            '-mx-1 rounded-sm box-decoration-clone px-1 bg-[linear-gradient(var(--hl-fail),var(--hl-fail))] bg-no-repeat text-xl leading-snug font-semibold transition-[background-size] duration-700',
            on ? 'bg-size-[100%_100%]' : 'bg-size-[0%_100%]',
          )}
        >
          {text}
        </span>
        <span
          className={cn('mt-1 block text-base leading-snug', on ? 'text-muted-foreground' : 'text-on-ink')}
        >
          {means}
        </span>
      </span>
    </label>
  );
}

/** The answer and the one thing to do next. It overlaps the edge of the dark stage. */
function Tray({ out, quiet }: { out: ReturnType<typeof demoBill>; quiet: boolean }) {
  return (
    <div
      id="start"
      className="sticky bottom-3 z-10 mx-auto -mt-3 max-w-xl lg:max-w-4xl rounded-xl bg-white p-4 text-ink shadow-[0_18px_50px_-18px_rgb(35_44_79/0.55)] sm:p-5 lg:relative lg:bottom-0"
    >
      <div className="grid grid-cols-2 items-center gap-x-4 gap-y-3 md:grid-cols-[1fr_auto_1fr]">
        <Side label="Policy pays" value={out.insurerPays} className="text-good" />
        <Side label="You pay" value={out.youPay} className="text-bad md:order-3" />
        <div className="col-span-2 md:order-2 md:col-span-1">
          <UploadButton className="w-full" />
        </div>
      </div>
      <p className="sr-only" aria-live={quiet ? 'off' : 'polite'}>
        The policy pays {rupees(out.insurerPays)}. You pay {rupees(out.youPay)}.
      </p>
    </div>
  );
}
function Side({ label, value, className }: { label: string; value: number; className: string }) {
  return (
    <div className={cn('text-center', className)} aria-hidden="true">
      <p className="text-base font-medium text-ink">{label}</p>
      <Amount
        value={value}
        className="font-heading text-[clamp(1.6rem,4vw,2.4rem)] leading-none font-semibold"
      />
    </div>
  );
}
