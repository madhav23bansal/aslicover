import { short } from '@/lib/format';
import type { CoverPlan } from '@/lib/score';

const PARTS = [
  ['bonus', 'Bonus'],
  ['extra', 'Day-one extra'],
  ['base', 'Base cover'],
] as const;

/** Cover for the next five years if there are no claims, stacked by where it comes from. */
export function CoverChart({ years }: { years: CoverPlan['years'] }) {
  const max = Math.max(...years.map((y) => y.total));
  const parts = PARTS.filter(([k]) => years.some((y) => y[k] > 0));
  const name = (n: number) => (n === 0 ? 'Now' : `Year ${n + 1}`);
  return (
    <figure className="chart">
      <ul className="legend">
        {[...parts].reverse().map(([k, label]) => (
          <li key={k}>
            <i className={`part-${k}`} />
            {label}
          </li>
        ))}
      </ul>
      <div className="columns">
        {years.map((y) => (
          // biome-ignore lint/a11y/noNoninteractiveTabindex: focus shows the same breakdown as hover
          <div key={y.year} className="column" tabIndex={0}>
            <strong>{short(y.total)}</strong>
            <div className="stack" style={{ height: `${(y.total / max) * 290}px` }}>
              {parts.map(
                ([k]) => y[k] > 0 && <i key={k} className={`part-${k}`} style={{ flexGrow: y[k] }} />,
              )}
            </div>
            <span>{name(y.year)}</span>
            <div className="tip" role="tooltip">
              {parts.map(([k, label]) => (
                <span key={k}>
                  {label} <b>{y[k] ? short(y[k]) : 'None'}</b>
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <details>
        <summary>Show as a table</summary>
        <table>
          <thead>
            <tr>
              <th>Year</th>
              {[...parts].reverse().map(([k, label]) => (
                <th key={k}>{label}</th>
              ))}
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {years.map((y) => (
              <tr key={y.year}>
                <th>{name(y.year)}</th>
                {[...parts].reverse().map(([k]) => (
                  <td key={k}>{y[k] ? short(y[k]) : 'None'}</td>
                ))}
                <td>{short(y.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
