import {
  Ambulance,
  BedDouble,
  Brain,
  CalendarClock,
  HandCoins,
  HeartPulse,
  Hospital,
  IndianRupee,
  Leaf,
  type LucideIcon,
  Plane,
  ReceiptIndianRupee,
  RefreshCw,
  ScanHeart,
  Scissors,
  ShieldCheck,
  Stethoscope,
  Syringe,
  TrendingUp,
  Umbrella,
} from 'lucide-react';
import type { Status } from '@/lib/score';
import { cn } from '@/lib/utils';
import type { Group } from '@/state/view';

/** Icons that say more than the question's own icon. */
const ICONS: Record<string, LucideIcon> = {
  room_rent: BedDouble,
  disease_sublimits: Scissors,
  proportionate_deduction: Scissors,
  copay: HandCoins,
  deductible: IndianRupee,
  consumables: Syringe,
  icu_limit: HeartPulse,
  modern_treatments: ScanHeart,
  mental_illness: Brain,
  bonus: TrendingUp,
  bonus_limit: TrendingUp,
  restoration: RefreshCw,
  restoration_same_person: RefreshCw,
  restoration_same_illness: RefreshCw,
  restoration_trigger: RefreshCw,
  restoration_gap: RefreshCw,
  road_ambulance: Ambulance,
  air_ambulance: Plane,
  health_checkup: Stethoscope,
  organ_donor: HeartPulse,
  daily_cash: IndianRupee,
  ayush: Leaf,
};
const GROUPS: Record<Group, LucideIcon> = {
  bill: ReceiptIndianRupee,
  cover: Umbrella,
  waiting: CalendarClock,
  extras: Hospital,
  insurer: ShieldCheck,
};
const TONE = { pass: 'bg-pass', partial: 'bg-partly', fail: 'bg-fail', unknown: 'bg-unsure' };

export function CheckIcon({
  id,
  group,
  status,
  className,
}: {
  id?: string;
  group: Group;
  status: Status;
  className?: string;
}) {
  const Icon = (id && ICONS[id]) || GROUPS[group];
  return (
    <span
      aria-hidden="true"
      className={cn('grid size-11 shrink-0 place-items-center rounded-full', TONE[status], className)}
    >
      <Icon className="size-1/2" strokeWidth={1.9} />
    </span>
  );
}
