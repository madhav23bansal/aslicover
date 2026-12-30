import { type BillTerms, payForBill, startingBill } from '@/lib/bill';
import type { Report } from '@/lib/facts';
import { short } from '@/lib/format';
import { riderKey } from '@/lib/marks';
import { rightsFor } from '@/lib/rights';
import { type Check, coverPlan, riderView, type Status, scoreReport, solid } from '@/lib/score';
import type { AddOn } from './add-ons';
import { BillCalculator } from './bill';
import { CoverChart } from './cover-chart';
import { DeleteReport, SavePdf } from './report-actions';
import { type Finding, type Question, ReportBody } from './report-body';

/** Which question a finding answers for the reader. */
const BILL = ['consumables', 'proportionate_deduction', 'icu_limit', 'modern_treatments', 'mental_illness'];
const groupOf = (c: Check): Finding['group'] =>
  c.section === 'dealbreakers' || BILL.includes(c.id)
    ? 'bill'
    : c.section === 'features'
      ? 'extras'
      : c.section;
const ORDER: Status[] = ['fail', 'partial', 'unknown', 'pass'];

export function ReportView({
  report,
  id,
  urls,
  unsaved,
}: {
  report: Report;
  id?: string;
  urls: string[];
  unsaved?: boolean;
}) {
  const today = new Date();
  const s = scoreReport(report, today);
  const plan = coverPlan(report.facts);
  const { facts, profile, marks = {} } = report;
  const texts = (ids: string[]) =>
    ids.flatMap((x) => {
      const p = report.passages[x];
      return p ? [{ text: p.text, where: `${report.docs[p.doc]?.name}, page ${p.page}` }] : [];
    });

  const rank = (c: (typeof s.checks)[number]) =>
    ORDER.indexOf(c.status) * 100 - (c.section === 'dealbreakers' ? 50 : 0) - c.weight;
  const findings: Finding[] = [...s.checks]
    .sort((a, b) => rank(a) - rank(b))
    .map((c) => ({
      ...c,
      group: groupOf(c),
      quote: facts[c.id as keyof typeof facts]?.quote ?? '',
      marks: marks[c.id] ?? [],
      proof: texts(c.passages),
    }));
  const addOns: AddOn[] = report.riders.map((r, n) => {
    const view = riderView(r);
    return {
      id: riderKey(n),
      kind: r.kind,
      name: r.name,
      bought: r.status === 'bought',
      what: r.what,
      catches: r.catches,
      advice: view?.advice,
      why: view?.why,
      marks: marks[riderKey(n)] ?? [],
    };
  });

  const missing = s.checks.filter((c) => c.status === 'unknown' && c.section !== 'insurer');
  // Each question has a short form for the page and a full one to copy.
  const questions: Question[] = [
    ...s.checks
      .filter((c) => c.action && c.status !== 'pass' && c.section !== 'waiting')
      .map((c) => ({
        id: c.id,
        group: groupOf(c),
        status: c.status,
        title: c.title,
        ask: c.action ?? '',
        copy: `${c.title}: ${c.says} ${c.action}`,
      })),
    ...(missing.length
      ? [
          {
            id: 'missing',
            group: 'extras' as const,
            status: 'unknown' as const,
            title: `${missing.length} ${missing.length === 1 ? 'term' : 'terms'} not found`,
            ask: `${missing.map((c) => c.title).join(', ')}.`,
            copy: `Which clauses of my policy cover these: ${missing.map((c) => (/^[A-Z]{2}/.test(c.title) ? c.title : c.title.toLowerCase())).join(', ')}?`,
          },
        ]
      : []),
    {
      id: 'network',
      group: 'insurer',
      status: 'unknown',
      title: 'Cashless hospitals',
      ask: 'Which ones near me are in your network today?',
      copy: 'Which hospitals near me are in your cashless network today?',
    },
  ];

  // Terms for the bill calculator; anything not confirmed is left out and said so.
  const room = facts.room_rent;
  const base = solid(facts.base_sum_insured) ? facts.base_sum_insured : null;
  const roomAllowed =
    solid(room) && room.amount !== null
      ? room.finding === 'rupee_cap'
        ? room.amount
        : room.finding === 'percent_of_sum_insured' && base?.amount
          ? (base.amount * room.amount) / 100
          : null
      : null;
  const cutStated = solid(facts.proportionate_deduction);
  const copay = facts.copay;
  const consumablesCovered = solid(facts.consumables) && facts.consumables.finding === 'covered';
  const firstClaimRefill =
    solid(facts.restoration_first_claim) && facts.restoration_first_claim.finding === 'allowed';
  const cover = plan?.unlimited
    ? Number.MAX_SAFE_INTEGER
    : (plan?.buckets
        .filter((b) => b.id !== 'restore' || firstClaimRefill)
        .reduce((n, b) => n + b.amount, 0) ?? 0);
  const limited = solid(room) && room.finding !== 'no_limit';
  const notes = [
    ...(consumablesCovered ? [] : ['Assumes consumables are 10% of the bill and are not paid.']),
    ...(solid(room) ? [] : ['Room limit not found, so none is applied.']),
    ...(limited && !cutStated ? ['Assumes charges that depend on the room are cut in proportion.'] : []),
    ...(limited && cutStated && facts.proportionate_deduction?.finding === 'does_not_apply'
      ? ['You also pay the extra room charge for each day.']
      : []),
    ...(solid(copay) && copay.finding === 'only_in_some_cases'
      ? ['Leaves out the co-pay that applies only in some cases.']
      : []),
    ...(solid(copay) ? [] : ['Co-pay not found, so none is applied.']),
    ...(solid(facts.disease_sublimits) && facts.disease_sublimits.finding === 'some'
      ? ['Illness limits can raise your share further.']
      : []),
  ];
  const terms: BillTerms = {
    roomAllowed,
    proportionate: !cutStated || facts.proportionate_deduction?.finding === 'applies',
    consumablesCovered,
    deductible: solid(facts.deductible) ? (facts.deductible.amount ?? 0) : 0,
    copayPercent: solid(copay) && copay.finding === 'every_claim' ? (copay.amount ?? 0) : 0,
    coverAvailable: cover,
  };
  const askRoom = limited && roomAllowed === null;
  const start = startingBill(terms, askRoom);
  const paid = payForBill(start);
  const restore = plan?.buckets.find((b) => b.id === 'restore')?.amount;

  return (
    <main className="report">
      {unsaved && (
        <p role="status" className="mx-auto mb-4 w-fit rounded-md bg-partly px-4 py-1.5">
          Your browser has no room to save this report. Print it before you close the tab.
        </p>
      )}
      <ReportBody
        key={id ?? 'sample'}
        sample={report.sample}
        report={{ facts, profile }}
        today={today.toISOString()}
        name={[profile.insurer, profile.product].filter(Boolean).join(', ') || 'Health policy'}
        findings={findings}
        addOns={addOns}
        questions={questions}
        rights={rightsFor(profile, today)}
        files={report.docs.map((d, n) => ({ name: d.name, url: urls[n] }))}
        estimate={
          plan
            ? {
                bill: start.bill,
                room: start.roomPerDay,
                youPay: paid.youPay,
                insurerPays: paid.insurerPays,
              }
            : null
        }
        costs={
          plan ? (
            <div className="grid gap-6">
              <section className="card">
                <h2>What would a hospital bill cost you?</h2>
                <BillCalculator askRoom={askRoom} notes={notes} terms={terms} />
              </section>
              <section className="card">
                <h2>How does your cover grow?</h2>
                {plan.unlimited ? (
                  <p>Your base cover is unlimited, so it doesn’t need to grow.</p>
                ) : (
                  <>
                    <CoverChart years={plan.years} />
                    <p className="quiet">
                      If you make no claims.{' '}
                      {restore
                        ? `A refill of ${short(restore)} comes on top, with conditions.`
                        : 'No refill was found if your cover runs out.'}
                    </p>
                  </>
                )}
              </section>
            </div>
          ) : (
            <p className="empty">
              Your documents don’t state the sum insured. Add the policy schedule to see costs.
            </p>
          )
        }
      />
      <footer className="report-foot">
        <p>
          AI found the terms and fixed rules gave the score. Check the highlighted lines before you act. This
          is information, not insurance advice.
        </p>
        <div className="row">
          <SavePdf />
          {id && <DeleteReport id={id} />}
        </div>
      </footer>
    </main>
  );
}
