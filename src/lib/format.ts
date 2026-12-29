const trim = (n: number, d = 2) => Number(n.toFixed(d)).toLocaleString('en-IN');
export const rupees = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
export const short = (n: number) =>
  n >= 1e7 ? `₹${trim(n / 1e7)} crore` : n >= 1e5 ? `₹${trim(n / 1e5)} lakh` : rupees(n);
export const day = (d: Date) =>
  d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const parseDay = (s: string | null) => {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
};
export const addMonths = (d: Date, months: number) => {
  const out = new Date(d);
  const date = out.getUTCDate();
  out.setUTCDate(1);
  out.setUTCMonth(out.getUTCMonth() + months);
  out.setUTCDate(
    Math.min(date, new Date(Date.UTC(out.getUTCFullYear(), out.getUTCMonth() + 1, 0)).getUTCDate()),
  );
  return out;
};
