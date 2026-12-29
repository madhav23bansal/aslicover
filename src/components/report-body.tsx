'use client';
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Mark, Report } from '@/lib/facts';
import type { Right } from '@/lib/rights';
import { type Check, FIXES, fixable, type Status, scoreReport } from '@/lib/score';
import { type Group, type Place, resetView, useView } from '@/state/view';
import { type AddOn, AddOns } from './add-ons';
import { StatusMark, statusLabel } from './art';
import { CheckIcon } from './check-icon';
import { PdfPage } from './pdf-page';
import { type Note, Reader } from './reader';
import { CopyQuestions } from './report-actions';
import { type Estimate, ReportSummary } from './report-summary';
import { ScoreLine } from './score-line';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from './ui/accordion';
import { Button } from './ui/button';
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
  ['summary', 'Summary'],
  ['findings', 'Findings'],
  ['costs', 'Costs'],
  ['addons', 'Add-ons'],
  ['improve', 'To do'],
] as const;
const GROUPS: [Group, string][] = [
  ['bill', 'Will it pay the whole bill?'],
  ['cover', 'Is the cover big enough?'],
  ['waiting', 'What isn’t covered yet?'],
  ['extras', 'What else is paid for?'],
  ['insurer', 'How does your insurer do?'],
];

/** The page a finding was read from, or a plain reason why there isn't one. */
function Proven({
  f,
  files,
  onRead,
}: {
  f: Finding;
  files: Files;
  onRead: (at: { doc: number; page: number }) => void;
}) {
  const [pick, setPick] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new finding starts at its best proof
  useEffect(() => setPick(0), [f.id]);
  const mark = f.marks[pick] ?? f.marks[0];
  if (f.group === 'insurer' && f.source)
    return (
      <div className="sheet-note">
        <p>This comes from published insurer figures, not from your policy.</p>
        <a href={f.source.url}>{f.source.label}</a>
      </div>
    );
  if (!mark)
    return (
      <div className="sheet-note">
        <p>Your documents don’t say anything about this, so there is nothing to highlight.</p>
        <p className="quiet">Ask your insurer to point you to the clause.</p>
      </div>
    );
  return (
    <>
      <div className="proof-head">
        <div className="proof-pages">
          {f.marks.map((m, n) => (
            <Button
              key={`${m.doc}-${m.page}-${m.boxes[0]?.join()}`}
              size="sm"
              variant="outline"
              className="text-base aria-pressed:border-ink aria-pressed:bg-partly"
              aria-pressed={m === mark}
              onClick={() => setPick(n)}
            >
              Page {m.page}
            </Button>
          ))}
        </div>
        <Button variant="link" className="h-auto p-0" onClick={() => onRead(mark)}>
          Read full policy
        </Button>
      </div>
      <PdfPage
        url={files[mark.doc].url}
        mark={mark}
        status={f.status}
        label={`${f.title}, page ${mark.page}`}
        onOpen={() => onRead(mark)}
      />
    </>
  );
}

function Detail({ f, children }: { f: Finding; children: ReactNode }) {
  return (
    <div className="detail">
      <h2>{f.title}</h2>
      <StatusMark status={f.status} />
      {f.quote ? (
        <blockquote className={`quote quote-${f.status}`}>{f.quote}</blockquote>
      ) : (
        <p className="detail-says">{f.says}</p>
      )}
      <p>{f.why}</p>
      {f.action && (
        <p className="todo">
          <strong>What to do</strong> {f.action}
        </p>
      )}
      <div className="proof">{children}</div>
      {f.source && f.group !== 'insurer' && (
        <p className="quiet">
          Checked against <a href={f.source.url}>{f.source.label}</a>
        </p>
      )}
    </div>
  );
}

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
  estimate,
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
  estimate: Estimate | null;
}) {
  const date = new Date(today);
  const now = scoreReport(report, date);
  const failed = findings.filter((f) => f.section === 'dealbreakers' && f.status === 'fail');
  const inGroup = (g: Group) => findings.filter((f) => f.group === g);

  const { tab, group, finding: open, reading, fixed, toggleFix } = useView();
  const setReading = (at: Place | null) => useView.setState({ reading: at });
  const setOpen = (finding: string) => useView.setState({ finding });
  const setTab = (to: string) => useView.setState({ tab: to });
  // biome-ignore lint/correctness/useExhaustiveDependencies: only a new report starts the view again
  useLayoutEffect(() => resetView(inGroup('bill')[0]?.id ?? ''), []);
  const current = group ? inGroup(group).find((f) => f.id === open) : undefined;
  const next = scoreReport(report, date, fixed);
  const options = fixable(now.checks);
  const tabs = useRef<HTMLDivElement>(null);

  // On a phone the page sits under its finding; on a wide screen it stays beside the list.
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const q = matchMedia('(min-width: 900px)');
    const set = () => setWide(q.matches);
    set();
    q.addEventListener('change', set);
    return () => q.removeEventListener('change', set);
  }, []);

  function show(f: Finding) {
    useView.setState({ tab: 'findings', group: f.group, finding: f.id });
    tabs.current?.scrollIntoView({ block: 'start' });
  }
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
  const proven = (f: Finding) => <Proven f={f} files={files} onRead={setReading} />;

  return (
    <>
      <section className="summary">
        {sample && (
          <p className="mb-4 w-fit rounded-md bg-partly px-4 py-1 text-ink">
            Sample report. The insurer and policy are fictional.
          </p>
        )}
        <p className="policy-name">{name}</p>
        <h1>{now.verdict}</h1>
        {now.total === null ? (
          <p className="lead">
            Your documents answer too few of the rules for a fair score. Add the full policy wording.
          </p>
        ) : (
          <>
            <p className="score">
              <strong
                className="count"
                style={{ '--count': now.total } as React.CSSProperties}
                aria-hidden="true"
              />
              <span className="sr-only">{now.total}</span> <span>out of 100</span>
            </p>
            <ScoreLine score={now.total} />
          </>
        )}
        {failed.length > 0 && now.total !== null && (
          <p>
            {failed.length === 1 ? 'One deal-breaker keeps' : `${failed.length} deal-breakers keep`} this
            score below 60.
          </p>
        )}
        {now.provisional && now.total !== null && (
          <p className="quiet">
            Provisional: {now.known} of {now.outOf} checks could be read from your documents.
          </p>
        )}
      </section>

      <Tabs value={tab} onValueChange={(v: string) => setTab(v)} className="block">
        <div ref={tabs} className="report-tabs w-fit scroll-mt-3 print:hidden">
          <TabsList className="relative h-auto! gap-0 rounded-full bg-white p-1.5 shadow-lg ring-1 ring-ink/8">
            <TabsIndicator />
            {TABS.filter(([k]) => k !== 'addons' || addOns.length > 0).map(([k, label]) => (
              <TabsTrigger key={k} value={k}>
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent keepMounted value="summary" className="report-summary print:hidden">
          <ReportSummary
            findings={findings}
            groups={GROUPS}
            estimate={estimate}
            onFinding={show}
            onGroup={(g) => {
              const f = inGroup(g)[0];
              if (f) show(f);
            }}
            onCosts={() => {
              setTab('costs');
              tabs.current?.scrollIntoView({ block: 'start' });
            }}
          />
        </TabsContent>

        <TabsContent keepMounted value="findings" className="panel-body">
          <div className="findings card no-print">
            <Accordion
              value={group ? [group] : []}
              onValueChange={(v: Group[]) => {
                const to = v[0] ?? null;
                // Beside the open proof, one question always stays open.
                if (!to && wide) return;
                useView.setState({ group: to, finding: wide && to ? (inGroup(to)[0]?.id ?? '') : '' });
              }}
            >
              {GROUPS.map(([k, question]) => {
                const list = inGroup(k);
                const bad = list.filter((f) => f.status === 'fail').length;
                const good = list.filter((f) => f.status === 'pass').length;
                const known = list.some((f) => f.status !== 'unknown');
                return (
                  <AccordionItem key={k} value={k}>
                    <AccordionTrigger className="items-center gap-3 rounded-none px-5 py-4 font-heading text-xl font-semibold hover:bg-desk hover:no-underline **:data-[slot=accordion-trigger-icon]:ml-0">
                      <span className="flex-1">{question}</span>
                      <span
                        className={`font-sans text-base font-medium ${bad ? 'text-bad' : 'text-muted-foreground'}`}
                      >
                        {!known
                          ? 'No data'
                          : bad
                            ? `${bad} ${bad === 1 ? 'problem' : 'problems'}`
                            : `${good} of ${list.length} good`}
                      </span>
                    </AccordionTrigger>
                    <AccordionContent className="px-2 pb-4">
                      <ul className="finding-list">
                        {list.map((f) => (
                          <li key={f.id} className={f.id === open ? 'open' : ''}>
                            <button
                              type="button"
                              aria-expanded={f.id === open}
                              onClick={() => setOpen(!wide && f.id === open ? '' : f.id)}
                            >
                              <StatusMark status={f.status} bare />
                              <span className="text-muted-foreground">
                                <strong>{f.title}</strong>
                                {f.says}
                              </span>
                            </button>
                            {!wide && f.id === open && tab === 'findings' && (
                              <Detail f={f}>{proven(f)}</Detail>
                            )}
                          </li>
                        ))}
                      </ul>
                    </AccordionContent>
                  </AccordionItem>
                );
              })}
            </Accordion>
            {wide && tab === 'findings' && current && (
              <aside aria-label="Details">
                <Detail f={current}>{proven(current)}</Detail>
              </aside>
            )}
          </div>
          {GROUPS.map(([k, question]) => (
            <section key={k} className="print-only">
              <h2 className="mt-5 mb-1 text-xl font-semibold">{question}</h2>
              <ul>
                {inGroup(k).map((f) => (
                  <li key={f.id}>
                    <strong>
                      {f.title} ({statusLabel(f.status).toLowerCase()}):
                    </strong>{' '}
                    {f.says} {f.quote && <q>{f.quote}</q>} {f.proof[0] && `(${f.proof[0].where})`}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </TabsContent>

        <TabsContent keepMounted value="costs" className="panel-body">
          {costs}
        </TabsContent>

        <TabsContent keepMounted value="improve" className="panel-body">
          <div className="halves">
            <section className="card no-print">
              <h2>What if you fixed it?</h2>
              {options.length === 0 || next.total === null ? (
                <p>There is nothing big left to fix.</p>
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
          <h2 className="mt-12 mb-5 text-center text-3xl font-semibold">Your rights</h2>
          <ul className="rights">
            {rights.map((r) => (
              <li key={r.title}>
                <h3>
                  <span className="mb-1 block text-4xl">{r.figure}</span>
                  {r.title}
                </h3>
                <p>{r.text}</p>
                <a href={r.source.url}>{r.source.label}</a>
              </li>
            ))}
          </ul>
        </TabsContent>

        <TabsContent keepMounted value="addons" className="panel-body">
          <AddOns list={addOns} onRead={setReading} />
        </TabsContent>
      </Tabs>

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
            else setTab('addons');
          }}
        />
      )}
    </>
  );
}
