import { cn } from '@/lib/utils';

type Line = { w: number; name?: boolean; mark?: 'pass' | 'partial' | 'fail' };
const LINES: Line[] = [
  { w: 46, name: true },
  { w: 62, name: true },
  { w: 94 },
  { w: 88, mark: 'fail' },
  { w: 72 },
  { w: 96 },
  { w: 84, mark: 'pass' },
  { w: 58 },
  { w: 92, mark: 'partial' },
  { w: 78 },
  { w: 90 },
  { w: 64, mark: 'pass' },
];
const HL = { pass: 'bg-pass', partial: 'bg-partly', fail: 'bg-fail' };

/** A drawing of a policy page: as printed, with names hidden, or with the terms highlighted. */
export function PolicyPage({
  masked,
  marks = 0,
  className,
}: {
  masked?: boolean;
  marks?: number;
  className?: string;
}) {
  let seen = 0;
  return (
    <div
      aria-hidden="true"
      className={cn(
        'grid aspect-[1/1.3] content-start gap-[4.6%] rounded-sm bg-white p-5 shadow-xl',
        className,
      )}
    >
      <span className="mb-[2%] h-[7px] w-2/5 rounded-full bg-ink" />
      {LINES.map((l) => {
        const on = l.mark && seen++ < marks;
        return (
          <span key={l.w} className="relative block h-[7px]" style={{ width: `${l.w}%` }}>
            {l.mark && (
              <span
                className={cn(
                  'absolute -inset-x-1 -inset-y-[5px] origin-left rounded-sm transition-transform duration-700',
                  HL[l.mark],
                  on ? 'scale-x-100' : 'scale-x-0',
                )}
              />
            )}
            <span
              className={cn(
                'absolute rounded-full transition-all duration-500',
                l.name && masked ? '-inset-y-[2px] inset-x-0 rounded-[2px] bg-ink' : 'inset-0 bg-[#c5cde0]',
                on && 'bg-ink/55',
              )}
            />
          </span>
        );
      })}
    </div>
  );
}
