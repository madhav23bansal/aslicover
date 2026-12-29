import type { CSSProperties } from 'react';

const ZONES = [
  [0, 45, 'Weak'],
  [45, 65, 'Needs fixing'],
  [65, 80, 'Good'],
  [80, 100, 'Strong'],
] as const;
export const tone = (score: number) => (score >= 65 ? 'pass' : score >= 45 ? 'partial' : 'fail');

/** The score as one highlighter stroke across a ruled line. */
export function ScoreLine({ score }: { score: number }) {
  return (
    <div
      className={`line line-${tone(score)}`}
      style={{ '--score': score } as CSSProperties}
      aria-hidden="true"
    >
      <div className="line-track">
        <span className="line-fill" />
        {ZONES.slice(1).map(([at]) => (
          <i key={at} style={{ left: `${at}%` }} />
        ))}
      </div>
      <div className="line-zones">
        {ZONES.map(([from, to, name]) => (
          <span
            key={name}
            style={{ width: `${to - from}%` }}
            className={score >= from && (score < to || to === 100) ? 'here' : ''}
          >
            {name}
          </span>
        ))}
      </div>
    </div>
  );
}
