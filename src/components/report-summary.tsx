import type { ReactNode } from 'react';
import { rupees, short } from '@/lib/format';
import type { Group } from '@/state/view';
import { Amount } from './amount';
import { CheckIcon } from './check-icon';
import type { Finding } from './report-body';
import { Button } from './ui/button';

export type Estimate = { bill: number; room: number; youPay: number; insurerPays: number };
/** Terms that are simply good or not, said in a few words. */
const GOOD: Record<string, string> = {
  room_rent: 'No room limit',
  disease_sublimits: 'No illness limits',
  copay: 'No co-pay',
  deductible: 'No deductible',
  consumables: 'Consumables paid',
  proportionate_deduction: 'No cuts for a costlier room',
  icu_limit: 'No ICU limit',
  modern_treatments: 'Modern treatments paid',
  mental_illness: 'Mental illness covered',
  restoration_gap: 'No gap between refills',
  restoration_same_illness: 'Refill works for the same illness',
  day_care: 'Day care covered',
  home_hospitalisation: 'Care at home covered',
  organ_donor: 'Donor costs covered',
  ayush: 'AYUSH covered',
};
const TONE = { pass: 'bg-pass', partial: 'bg-partly', fail: 'bg-fail', unknown: 'bg-unsure' };
const COLUMNS = ['', 'max-w-2xl mx-auto', 'md:grid-cols-2', 'md:grid-cols-3'];

const Card = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="card flex flex-col">
    <h2>{title}</h2>
    {children}
  </section>
);

/** The whole report on one screen: what to fix, how each part did, and what it means in rupees. */
export function ReportSummary({
  findings,
  groups,
  estimate,
  onFinding,
  onGroup,
  onCosts,
}: {
  findings: Finding[];
  groups: readonly [Group, string][];
  estimate: Estimate | null;
  onFinding: (f: Finding) => void;
  onGroup: (g: Group) => void;
  onCosts: () => void;
}) {
  // Findings arrive with the most serious first inside each status.
  const first = findings.filter((f) => f.status === 'fail').slice(0, 3);
  const good = findings.filter((f) => f.earned === 1 && GOOD[f.id]).slice(0, 6);
  return (
    <>
      {first.length > 0 ? (
        <section>
          <h2 className="mb-5 text-center text-3xl font-semibold">
            {first.length === 1
              ? 'Fix this first'
              : `Fix these ${first.length === 2 ? 'two' : 'three'} first`}
          </h2>
          <ul className={`grid gap-6 ${COLUMNS[first.length]}`}>
            {first.map((f, n) => (
              <li key={f.id} className="card flex gap-4 md:flex-col md:items-center md:gap-0 md:text-center">
                <CheckIcon
                  id={f.id}
                  group={f.group}
                  status={f.status}
                  className="size-14 md:mb-4 md:size-20"
                />
                <div className="flex flex-1 flex-col items-start md:items-center">
                  {' '}
                  <h3 className="mb-2 text-lg font-medium text-muted-foreground">{f.title}</h3>
                  <p className="mb-4 font-heading text-xl md:mb-6 md:text-2xl leading-snug font-semibold text-balance">
                    <span className="sweep px-1" style={{ animationDelay: `${0.7 + n * 0.25}s` }}>
                      {f.says}
                    </span>
                  </p>
                  <Button variant="outline" className="mt-auto" onClick={() => onFinding(f)}>
                    {f.marks.length ? 'Show me the line' : 'See details'}
                    <span className="sr-only">: {f.title}</span>
                  </Button>
                </div>{' '}
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="text-center text-xl font-medium">No serious problems found in what we could read.</p>
      )}

      <div className="halves mt-6">
        <Card title="How each part did">
          <ul className="-mx-3 grid flex-1 divide-y">
            {groups.map(([g, question]) => {
              const list = findings.filter((f) => f.group === g);
              const count = (s: Finding['status']) => list.filter((f) => f.status === s).length;
              const known = list.length - count('unknown');
              return (
                <li key={g} className="grid">
                  <button
                    type="button"
                    className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-1.5 rounded-md px-3 py-3 text-left transition-colors hover:bg-desk"
                    onClick={() => onGroup(g)}
                  >
                    <CheckIcon
                      group={g}
                      status={
                        count('fail')
                          ? 'fail'
                          : known === 0
                            ? 'unknown'
                            : count('partial')
                              ? 'partial'
                              : 'pass'
                      }
                      className="row-span-2"
                    />
                    <span className="font-medium">{question}</span>
                    <span className={count('fail') ? 'font-medium text-bad' : 'text-muted-foreground'}>
                      {known === 0
                        ? 'No data'
                        : count('fail')
                          ? `${count('fail')} ${count('fail') === 1 ? 'problem' : 'problems'}`
                          : `${count('pass')} of ${list.length} good`}
                    </span>
                    <span className="col-span-2 flex h-2.5 gap-0.5" aria-hidden="true">
                      {list.map((f) => (
                        <i key={f.id} className={`flex-1 rounded-[2px] ${TONE[f.status]}`} />
                      ))}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
        <Card title={estimate ? `If your hospital bill is ${short(estimate.bill)}` : 'What’s good'}>
          {estimate && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <p>
                  You pay
                  <strong className="block font-heading text-[clamp(1.6rem,3.4vw,2.4rem)] leading-tight text-bad">
                    <Amount value={estimate.youPay} />
                  </strong>
                </p>
                <p className="text-right">
                  Policy pays
                  <strong className="block font-heading text-[clamp(1.6rem,3.4vw,2.4rem)] leading-tight text-good">
                    <Amount value={estimate.insurerPays} />
                  </strong>
                </p>
              </div>
              <div className="mt-2 flex h-5 gap-0.5" aria-hidden="true">
                <i
                  className="rounded-sm bg-fail"
                  style={{ width: `${(estimate.youPay / estimate.bill) * 100}%` }}
                />
                <i className="flex-1 rounded-sm bg-pass" />
              </div>
              <p className="mt-3 flex flex-wrap justify-between gap-x-4 text-muted-foreground">
                <span>Estimate, {rupees(estimate.room)} room</span>
                <Button variant="link" className="h-auto p-0" onClick={onCosts}>
                  Try your numbers
                </Button>
              </p>
              {good.length > 0 && (
                <h3 className="mt-5 mb-3 border-t pt-5 text-xl font-semibold">What’s good</h3>
              )}
            </>
          )}
          <ul className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
            {good.map((f) => (
              <li key={f.id} className="flex items-center gap-3 font-medium">
                <CheckIcon id={f.id} group={f.group} status="pass" />
                {GOOD[f.id]}
              </li>
            ))}
          </ul>
          {!estimate && !good.length && <p>Nothing confirmed yet. Add the full policy wording.</p>}
        </Card>
      </div>
    </>
  );
}
