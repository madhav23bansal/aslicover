import type { Status } from '@/lib/score';

/** An A made of an open policy standing on its edges, with one line highlighted across the fold. */
export function Logo({ size = 34 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" className="logo">
      <path d="M22.500 6H32v18.500L20 56 3.500 60z" fill="#fff" />
      <path d="M41.500 6H32v18.500L44 56l16.500 4z" fill="#aebcff" />
      <g className="logo-stroke">
        <path d="M11.400 37.500 32 35v10L7.700 48z" fill="#ffd83d" />
        <path d="M52.600 37.500 32 35v10l24.300 3z" fill="#f2c21a" />
      </g>
    </svg>
  );
}

const STATUS: Record<Status, { label: string; path: string }> = {
  pass: { label: 'Good', path: 'M6 12.500l4 4 8-9' },
  partial: { label: 'Partly', path: 'M6 12h12' },
  fail: { label: 'Problem', path: 'M7 7l10 10M17 7L7 17' },
  unknown: {
    label: 'Not found',
    path: 'M9 9.500a3 3 0 1 1 4.200 2.700c-.8.400-1.200 1-1.200 1.800M12 17.300v.2',
  },
};
export const statusLabel = (s: Status) => STATUS[s].label;
export function StatusMark({ status, bare }: { status: Status; bare?: boolean }) {
  return (
    <span className={`mark mark-${status}`}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path
          d={STATUS[status].path}
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className={bare ? 'sr-only' : undefined}>{STATUS[status].label}</span>
    </span>
  );
}
