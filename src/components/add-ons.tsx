import { Popover as PopoverPrimitive } from '@base-ui/react/popover';
import {
  BedDouble,
  Bike,
  CalendarClock,
  Clock,
  HandCoins,
  HeartPulse,
  House,
  IndianRupee,
  type LucideIcon,
  Network,
  Pill,
  Plane,
  Puzzle,
  RefreshCw,
  Stethoscope,
  Syringe,
  TrendingUp,
  Infinity as Unlimited,
  Video,
} from 'lucide-react';
import { useState } from 'react';
import type { Mark, Rider } from '@/lib/facts';
import type { Advice } from '@/lib/score';
import { cn } from '@/lib/utils';
import { Button } from './ui/button';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from './ui/popover';

export type AddOn = {
  id: string;
  kind: Rider['kind'];
  name: string;
  bought: boolean;
  what: string;
  catches: string[];
  advice?: Advice;
  why?: string;
  marks: Mark[];
};

const ICONS: Record<Rider['kind'], LucideIcon> = {
  no_room_limit: BedDouble,
  consumables: Syringe,
  unlimited_refill: RefreshCw,
  inflation_protection: TrendingUp,
  bonus_booster: TrendingUp,
  one_time_unlimited_claim: Unlimited,
  shorter_existing_disease_wait: CalendarClock,
  shorter_listed_illness_wait: CalendarClock,
  day_31_chronic_cover: CalendarClock,
  chronic_care_programme: HeartPulse,
  two_hour_hospitalisation: Clock,
  home_nursing: House,
  air_ambulance: Plane,
  health_checkup: Stethoscope,
  daily_cash: IndianRupee,
  companion_or_travel: Plane,
  medical_equipment: HeartPulse,
  opd: Pill,
  teleconsultation: Video,
  wellness: Bike,
  network_hospital_discount: Network,
  voluntary_deductible: HandCoins,
  voluntary_copay: HandCoins,
  other: Puzzle,
};
const VERDICTS: [Advice, string, string][] = [
  ['worth it', 'Worth having', 'bg-pass'],
  ['depends', 'Depends on you', 'bg-partly'],
  ['usually skip', 'Usually skip', 'bg-unsure'],
];
const adviceOf = (a: AddOn) => a.advice ?? 'depends';
/** How many chips a group shows before the rest fold away. */
const SHOWN = 6;

/** Add-ons as chips in one card, grouped by verdict. The catches open from a chip when asked for. */
export function AddOns({ list, onRead }: { list: AddOn[]; onRead: (at: Mark) => void }) {
  return (
    <div className="card grid grid-cols-[minmax(0,1fr)] gap-5 divide-y *:not-last:pb-5 md:gap-7 md:*:not-last:pb-7">
      {VERDICTS.map(([advice, title, fill]) => {
        // The ones already paid for come first.
        const group = list
          .filter((a) => adviceOf(a) === advice)
          .sort((a, b) => Number(b.bought) - Number(a.bought));
        return (
          group.length > 0 && <Row key={advice} title={title} fill={fill} list={group} onRead={onRead} />
        );
      })}
    </div>
  );
}

function Row({
  title,
  fill,
  list,
  onRead,
}: {
  title: string;
  fill: string;
  list: AddOn[];
  onRead: (at: Mark) => void;
}) {
  const [all, setAll] = useState(false);
  // Folding away a single chip would save nothing.
  const folds = list.length > SHOWN + 1;
  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-3 md:grid-cols-[11rem_minmax(0,1fr)]">
      <h3 className="text-xl font-semibold md:pt-2">{title}</h3>
      <ul className="flex flex-wrap gap-2 md:gap-2.5">
        {list.map((a, n) => (
          <li
            key={a.id}
            className={cn('max-w-full print:w-full', folds && !all && n >= SHOWN && 'hidden print:block')}
          >
            <Chip a={a} fill={fill} onRead={onRead} />
            <div className="hidden print:block">
              <p>{a.why ?? a.what}</p>
              <Catches list={a.catches} />
            </div>
          </li>
        ))}
        {folds && (
          <li className="print:hidden">
            <Button
              variant="link"
              className="h-10 px-2 md:h-11"
              aria-expanded={all}
              onClick={() => setAll(!all)}
            >
              {all ? 'Show fewer' : `${list.length - SHOWN} more`}
            </Button>
          </li>
        )}
      </ul>
    </section>
  );
}

function Chip({ a, fill, onRead }: { a: AddOn; fill: string; onRead: (at: Mark) => void }) {
  const Icon = ICONS[a.kind] ?? Puzzle;
  const mark = a.marks[0];
  return (
    <Popover>
      <PopoverTrigger
        className={cn(
          'flex h-10 max-w-full items-center gap-2 rounded-full px-3 text-[0.95rem] font-medium md:h-11 md:gap-2.5 md:px-4 md:text-base transition-shadow hover:shadow-md aria-expanded:ring-2 aria-expanded:ring-ink',
          fill,
        )}
      >
        <Icon className="size-5 shrink-0" strokeWidth={1.9} aria-hidden="true" />
        <span className="truncate">{a.name}</span>
        {a.bought && (
          <span className="-mr-2 shrink-0 rounded-full bg-ink px-2.5 py-0.5 text-sm text-white">Yours</span>
        )}
      </PopoverTrigger>
      <PopoverContent className="max-h-(--available-height) w-[min(22rem,calc(100vw-2rem))] overflow-y-auto">
        <PopoverTitle className="font-heading text-xl font-semibold">{a.name}</PopoverTitle>
        <p>{a.why ?? a.what}</p>
        <Catches list={a.catches} />
        {mark && (
          <PopoverPrimitive.Close
            render={<Button variant="outline" className="mt-1 shrink-0 self-start" />}
            onClick={() => onRead(mark)}
          >
            Show me the line
          </PopoverPrimitive.Close>
        )}
      </PopoverContent>
    </Popover>
  );
}

const Catches = ({ list }: { list: string[] }) =>
  list.length > 0 && (
    <ul className="list-disc pl-5 text-muted-foreground">
      {list.map((c) => (
        <li key={c}>{c}</li>
      ))}
    </ul>
  );
