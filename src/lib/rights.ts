import type { Profile } from './facts';
import { addMonths, day, parseDay } from './format';
import { SOURCES, type Source } from './sources';

export type Right = { figure: string; title: string; text: string; source: Source };

/** What IRDAI's rules already give every policyholder, with this policy's own dates where they are known. */
export function rightsFor(
  p: Pick<Profile, 'start_date' | 'end_date' | 'first_start_date'>,
  today: Date,
): Right[] {
  const first = parseDay(p.first_start_date);
  const from = first ?? parseDay(p.start_date);
  const settled = from && addMonths(from, 60);
  const end = parseDay(p.end_date);
  const before = (days: number) => end && new Date(end.getTime() - days * 864e5);
  const opens = before(60);
  const closes = before(30);
  return [
    {
      figure: '5 years',
      title: 'Then the past is settled',
      text: settled
        ? `${settled <= today ? 'Since' : 'From'} ${day(settled)}, non-disclosure can’t block a claim, except proven fraud.${first ? '' : ' Sooner if you renewed or switched.'}`
        : 'After 60 months of continuous cover, non-disclosure can’t block a claim, except proven fraud.',
      source: SOURCES.faq,
    },
    {
      figure: '30–60 days',
      title: 'Before renewal, you can switch',
      text:
        opens && closes && closes > today
          ? `Apply between ${day(opens)} and ${day(closes)}. Waiting time already served moves with you.`
          : 'Apply 30 to 60 days before renewal. Waiting time already served moves with you.',
      source: SOURCES.faq,
    },
    {
      figure: 'No penalty',
      title: 'For making a claim',
      text: 'A claim can’t block your renewal or raise your own premium.',
      source: SOURCES.faq,
    },
    {
      figure: '1 + 3 hours',
      title: 'Cashless has a clock',
      text: 'One to approve admission, three for discharge. Any later, the insurer pays the extra hospital charge.',
      source: SOURCES.circular,
    },
    {
      figure: '30 days',
      title: 'Grace for a late premium',
      text: '15 if you pay monthly. Your bonus and waiting time stay.',
      source: SOURCES.circular,
    },
    {
      figure: '₹0',
      title: 'To appeal to the Ombudsman',
      text: 'Refused, or no reply for a month? Apply within a year, for claims up to ₹50 lakh.',
      source: SOURCES.ombudsman,
    },
  ];
}
