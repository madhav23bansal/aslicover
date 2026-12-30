import { CheckIcon } from './check-icon';
import { CopyQuestions } from './report-actions';
import type { Finding, Question } from './report-body';
export type Estimate = {
  bill: number;
  room: number;
  youPay: number;
  insurerPays: number;
  description: string;
};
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

export function ReportSummary({
  findings,
  onFinding,
  questions,
}: {
  findings: Finding[];
  onFinding: (f: Finding) => void;
  questions: Question[];
}) {
  const risks = findings.filter((f) => f.status === 'fail' || f.status === 'partial').slice(0, 3);
  const good = findings.filter((f) => f.status === 'pass' && GOOD[f.id]).slice(0, 6);
  const unknown = findings.filter((f) => f.status === 'unknown' && f.section !== 'insurer');
  return (
    <div className="halves">
      <section className="card">
        <h2>What could cost you</h2>
        {!risks.length && <p>No major costs flagged in the terms we could confirm.</p>}
        <ul className="divide-y">
          {risks.map((f) => {
            const question = questions.find((q) => q.id === f.id);
            return (
              <li key={f.id} className="py-3">
                <button
                  className="flex w-full items-start gap-3 text-left"
                  type="button"
                  onClick={() => onFinding(f)}
                >
                  <CheckIcon id={f.id} group={f.group} status={f.status} />
                  <span className="flex-1">
                    <strong className="block">{f.title}</strong>
                    {f.says}
                    <span className="block py-1 text-pen underline underline-offset-4">
                      See details{f.marks[0] ? ` · Page ${f.marks[0].page}` : ''}
                    </span>
                  </span>
                </button>
                {question && (
                  <details className="mt-1">
                    <summary>Ask about {f.title.toLowerCase()}</summary>
                    <p className="mb-2">{question.copy}</p>
                    <CopyQuestions text={question.copy} label="Copy question" />
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      </section>
      <section className="card">
        <h2>What’s covered</h2>
        {!good.length && <p>Check your policy details for confirmed benefits.</p>}
        <ul className="grid gap-1">
          {good.map((f) => (
            <li key={f.id}>
              <button
                type="button"
                onClick={() => onFinding(f)}
                className="flex min-h-12 w-full items-center gap-3 text-left hover:underline"
              >
                <CheckIcon id={f.id} group={f.group} status="pass" />
                {GOOD[f.id]}
              </button>
            </li>
          ))}
        </ul>
        {unknown.length > 0 && (
          <details className="mt-5 border-t pt-3">
            <summary>{unknown.length} terms to confirm</summary>
            <p className="my-3">{unknown.map((f) => f.title).join(', ')}</p>
            <CopyQuestions
              text={questions.find((q) => q.id === 'missing')?.copy ?? unknown.map((f) => f.title).join(', ')}
            />
          </details>
        )}
      </section>
    </div>
  );
}
