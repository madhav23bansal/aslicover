'use client';
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { type BillTerms, payForBill, startingBill } from '@/lib/bill';
import type { Mark, Report } from '@/lib/facts';
import type { Right } from '@/lib/rights';
import { type Check, FIXES, fixable, type Status, scoreReport } from '@/lib/score';
import { type Group, type Place, resetView, useView } from '@/state/view';
import { type AddOn, AddOns } from './add-ons';
import { BillCalculator } from './bill';
import { CheckIcon } from './check-icon';
import { ClauseDialog, PolicyDetails } from './policy-details';
import { PrintReport } from './print-report';
import { type Note, Reader } from './reader';
import { CopyQuestions } from './report-actions';
import { ReportSummary } from './report-summary';
import { ScoreLine } from './score-line';
import { Switch } from './ui/switch';
import { Tabs, TabsContent, TabsIndicator, TabsList, TabsTrigger } from './ui/tabs';

type Proof = { text: string; where: string }[];
export type Finding = Check & {
  group: Group;
  quote: string;
  marks: Mark[];
  proof: Proof;
};
export type Question = {
  id: string;
  group: Group;
  status: Status;
  title: string;
  ask: string;
  copy: string;
};
type Files = { name: string; url: string }[];

const TABS = [
  ['summary', 'Overview'],
  ['findings', 'Policy details'],
  ['improve', 'Renewal'],
] as const;
const GROUPS: [Group, string][] = [
  ['bill', 'Will it pay the whole bill?'],
  ['cover', 'Is the cover big enough?'],
  ['waiting', 'What isn’t covered yet?'],
  ['extras', 'What else is paid for?'],
  ['insurer', 'How does your insurer do?'],
];

const URGENT: Status[] = ['fail', 'partial', 'unknown', 'pass'];

export function ReportBody({
  sample,
  report,
  today,
  name,
  findings,
  addOns,
  questions,
  rights,
  files,
  costs,
  terms,
  missingTerms,
  notesForBill,
}: {
  sample?: boolean;
  report: Pick<Report, 'facts' | 'profile'>;
  today: string;
  name: string;
  findings: Finding[];
  addOns: AddOn[];
  questions: Question[];
  rights: Right[];
  files: Files;
  costs: ReactNode;
  terms: BillTerms;
  missingTerms: string[];
  notesForBill: string[];
}) {
  const date = new Date(today);
  const now = scoreReport(report, date);
  const [input, change] = useState(() => startingBill(terms));
  const room = findings.find((f) => f.id === 'room_rent');
  const description = [
    'First eligible claim after waiting periods.',
    input.roomAllowed !== null
      ? input.proportionate
        ? `Assumes ${input.protectedPercent}% of remaining charges are unaffected by room rate.`
        : `Assumes ${input.days} days in the room.`
      : '',
    ...notesForBill,
  ].join(' ');
  const estimate = missingTerms.length
    ? null
    : { bill: input.bill, room: input.roomPerDay, ...payForBill(input), description };

  const { tab, reading, fixed, toggleFix } = useView();
  const [current, show] = useState<Finding | null>(null);
  const setReading = (at: Place | null) => useView.setState({ reading: at });
  const tabs = useRef<HTMLDivElement>(null);
  const setTab = (tab: string) => {
    useView.setState({ tab });
    if (tab === 'findings') requestAnimationFrame(() => tabs.current?.scrollIntoView({ block: 'start' }));
  };
  useLayoutEffect(() => resetView(), []);
  const next = scoreReport(report, date, fixed);
  const options = fixable(now.checks);
  const notes: Note[] = [
    ...findings.flatMap((f) =>
      f.marks.slice(0, 1).map((mark) => ({ id: f.id, title: f.title, says: f.says, status: f.status, mark })),
    ),
    ...addOns.flatMap((a) =>
      a.marks
        .slice(0, 1)
        .map((mark) => ({ id: a.id, title: a.name, says: a.what, status: 'unknown' as const, mark })),
    ),
  ];

  return (
    <>
      <section className="summary text-left! pt-4!">
        <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2">
          {sample && (
            <span className="rounded bg-partly px-2 text-sm font-medium text-ink">Fictional sample</span>
          )}
          <span className="text-on-ink">{name}</span>
        </div>
        <BillCalculator
          input={input}
          change={change}
          initial={startingBill(terms)}
          missing={missingTerms}
          description={description}
          page={room?.marks[0]?.page}
          showRoom={() => room && show(room)}
        />
      </section>

      <Tabs value={tab} onValueChange={(v: string) => setTab(v)} className="block">
        <div ref={tabs} className="report-tabs w-fit scroll-mt-3">
          <TabsList className="relative h-auto! gap-0 rounded-full bg-white p-1.5 shadow-lg ring-1 ring-ink/8">
            <TabsIndicator />
            {TABS.map(([k, label]) => (
              <TabsTrigger key={k} value={k}>
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent keepMounted value="summary" className="report-summary">
          <ReportSummary findings={findings} onFinding={show} questions={questions} />
        </TabsContent>

        <TabsContent keepMounted value="findings" className="panel-body">
          <PolicyDetails findings={findings} show={show} />
        </TabsContent>

        <TabsContent keepMounted value="improve" className="panel-body">
          <div className="halves">
            <section className="card">
              <h2>Policy score {now.total !== null ? `· ${now.total}/100` : ''}</h2>
              <p className="quiet mb-4">
                Asli Cover’s own rating.{' '}
                {now.provisional ? `Based on ${now.known} of ${now.outOf} checks.` : ''}
              </p>
              {options.length === 0 || next.total === null ? (
                <p>
                  {next.total === null
                    ? 'Add the full policy wording to get a score.'
                    : 'No major changes suggested.'}
                </p>
              ) : (
                <>
                  <p className="score score-small" aria-live="polite">
                    <strong className="tabular-nums">{next.total}</strong>
                    <span>
                      {fixed.length
                        ? `with these changes, ${now.total} today`
                        : 'today. Switch on a change to see it move.'}
                    </span>
                  </p>
                  <ScoreLine score={next.total} />
                  <div className="mt-2 mb-3 grid">
                    {options.map((c) => (
                      // biome-ignore lint/a11y/noLabelWithoutControl: the switch inside is the control
                      <label key={c.id} className="flex cursor-pointer items-center gap-3 py-1.5">
                        <Switch checked={fixed.includes(c.id)} onCheckedChange={() => toggleFix(c.id)} />
                        {FIXES[c.id]}
                      </label>
                    ))}
                  </div>
                  <p className="quiet">Some need an add-on at renewal, others a different plan.</p>
                </>
              )}
            </section>
            <section className="card">
              <h2>Ask your insurer</h2>
              <ul className="mb-5 grid gap-4">
                {questions.map((q) => (
                  <li key={q.id} className="flex items-start gap-3.5">
                    <CheckIcon id={q.id} group={q.group} status={q.status} />
                    <p className="leading-snug">
                      <strong className="block font-medium">{q.title}</strong>
                      <span className="text-muted-foreground">{q.ask}</span>
                    </p>
                  </li>
                ))}
              </ul>
              <CopyQuestions text={questions.map((q) => `- ${q.copy}`).join('\n')} />
            </section>
          </div>
          <details className="mt-6">
            <summary className="py-3 text-xl">Cover over time</summary>
            {costs}
          </details>
          {addOns.length > 0 && (
            <section id="addons" className="mt-6">
              <h2 className="mb-4 text-2xl font-semibold">Add-ons</h2>
              <AddOns list={addOns} onRead={setReading} />
            </section>
          )}
          <h2 className="mt-12 mb-5 text-center text-3xl font-semibold">Your rights</h2>
          <ul className="rights">
            {rights.map((r) => (
              <li key={r.title}>
                <h3>
                  <span className="mb-1 block text-3xl">{r.figure}</span>
                  {r.title}
                </h3>
                <p>{r.text}</p>
                <a href={r.source.url}>{r.source.label}</a>
              </li>
            ))}
          </ul>
        </TabsContent>
      </Tabs>

      <PrintReport
        sample={sample}
        name={name}
        today={today}
        verdict={now.verdict}
        total={now.total}
        provisional={now.provisional}
        findings={findings}
        groups={GROUPS}
        questions={[...questions].sort((a, b) => URGENT.indexOf(a.status) - URGENT.indexOf(b.status))}
        estimate={estimate}
        addOns={addOns}
        files={files}
      />

      {current && (
        <ClauseDialog
          key={current.id}
          f={current}
          files={files}
          onRead={setReading}
          onDismiss={() => show(null)}
          question={questions.find((q) => q.id === current.id)?.copy}
        />
      )}
      {reading && (
        <Reader
          files={files}
          notes={notes}
          start={reading}
          onClose={() => setReading(null)}
          onPick={(x) => {
            setReading(null);
            const f = findings.find((y) => y.id === x);
            if (f) show(f);
            else {
              show(null);
              setTab('improve');
              requestAnimationFrame(() => document.getElementById('addons')?.scrollIntoView());
            }
          }}
        />
      )}
    </>
  );
}
