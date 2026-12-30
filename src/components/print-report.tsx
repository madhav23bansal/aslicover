import { rupees, short } from '@/lib/format';
import type { Advice } from '@/lib/score';
import type { Group } from '@/state/view';
import type { AddOn } from './add-ons';
import { Logo, StatusMark } from './art';
import { CheckIcon } from './check-icon';
import type { Finding, Question } from './report-body';
import type { Estimate } from './report-summary';
import { ScoreLine } from './score-line';

const ASKS = 6;
const NAMES = 4;
const names = (list: AddOn[]) =>
  list
    .slice(0, NAMES)
    .map((a) => a.name)
    .join(', ') + (list.length > NAMES ? ` and ${list.length - NAMES} more` : '');

/** The report on two sheets of paper: what matters first, then every check on one line each. */
export function PrintReport({
  sample,
  name,
  today,
  verdict,
  total,
  provisional,
  findings,
  groups,
  questions,
  estimate,
  addOns,
  files,
}: {
  sample?: boolean;
  name: string;
  today: string;
  verdict: string;
  total: number | null;
  provisional: boolean;
  findings: Finding[];
  groups: readonly [Group, string][];
  questions: Question[];
  estimate: Estimate | null;
  addOns: AddOn[];
  files: { name: string }[];
}) {
  const first = findings.filter((f) => f.status === 'fail').slice(0, 3);
  const page = (f: Finding) => {
    const m = f.marks[0];
    return m ? `${files.length > 1 ? `file ${m.doc + 1}, ` : ''}p. ${m.page}` : '';
  };
  const yours = addOns.filter((a) => a.bought);
  const advised = (x: Advice) => addOns.filter((a) => !a.bought && a.advice === x);
  const extras = [
    ['You have', yours],
    ['Worth having', advised('worth it')],
    ['Usually skip', advised('usually skip')],
  ] as const;
  return (
    <div className="print-report">
      <section>
        <header>
          <span className="brand">
            <Logo size={26} /> Asli Cover
          </span>
          <span>
            {sample ? 'Sample, fictional policy. ' : ''}
            {new Date(today).toLocaleDateString('en-IN', { dateStyle: 'long' })}
          </span>
        </header>
        <div className="top">
          <p className="total">{total ?? '–'}</p>
          <div>
            <p>{name}</p>
            <h1>{verdict}</h1>
            {provisional && total !== null && <p>Provisional: some terms could not be read.</p>}
          </div>
        </div>
        {total !== null && <ScoreLine score={total} />}

        {first.length > 0 && (
          <>
            <h2>Fix first</h2>
            <ul className="fixes">
              {first.map((f) => (
                <li key={f.id}>
                  <CheckIcon id={f.id} group={f.group} status={f.status} />
                  <strong>{f.title}</strong>
                  <span>{f.says}</span>
                </li>
              ))}
            </ul>
          </>
        )}

        {estimate && (
          <>
            <h2>If your hospital bill is {short(estimate.bill)}</h2>
            <div className="split">
              <p>
                You pay <strong>{rupees(estimate.youPay)}</strong>
              </p>
              <p>
                Policy pays <strong>{rupees(estimate.insurerPays)}</strong>
              </p>
            </div>
            <div className="bar">
              <i style={{ width: `${(estimate.youPay / estimate.bill) * 100}%` }} />
              <i />
            </div>
            <p className="small">Estimate with a {rupees(estimate.room)} room.</p>
          </>
        )}

        <h2>Ask your insurer</h2>
        <ul className="asks">
          {questions.slice(0, ASKS).map((q) => (
            <li key={q.id}>
              <CheckIcon id={q.id} group={q.group} status={q.status} />
              <span>
                <strong>{q.title}</strong> {q.id === 'missing' ? 'Marked “?” on the next page.' : q.ask}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="checks">
        <h2>Every check</h2>
        <div className="check-columns">
          {groups.map(([g, question]) => (
            <div key={g}>
              <h3>{question}</h3>
              <ul>
                {findings
                  .filter((f) => f.group === g)
                  .map((f) => (
                    <li key={f.id}>
                      <StatusMark status={f.status} bare />
                      <span>
                        <strong>{f.title}</strong> {f.status !== 'unknown' && f.says}{' '}
                        <em>{f.status !== 'unknown' && page(f)}</em>
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
          {extras.some(([, list]) => list.length > 0) && (
            <div>
              <h3>Add-ons</h3>
              {extras.map(
                ([title, list]) =>
                  list.length > 0 && (
                    <p key={title}>
                      <strong>{title}:</strong> {names(list)}
                    </p>
                  ),
              )}
            </div>
          )}
        </div>
        <footer>
          {files.length > 1 && <p>{files.map((f, n) => `File ${n + 1}: ${f.name}`).join('. ')}.</p>}
          <p>
            Page numbers are from your policy PDF. AI found the terms and fixed rules gave the score. This is
            information, not insurance advice.
          </p>
        </footer>
      </section>
    </div>
  );
}
