/** Each check costs the site owner money, so one visitor can only start a few an hour. */
const PER_HOUR = 10;
/** Hosts such as Vercel refuse bodies over 4.5 MB. A 250-page policy is about 1 MB of text. */
const MAX_BYTES = 4_000_000;
const HOUR = 3_600_000;
const recent = new Map<string, number[]>();

const refuse = (status: number, error: string) => Response.json({ error }, { status });

/**
 * Turns away other websites, oversized requests and visitors who have run many checks.
 * The count lives in memory: a host that runs several copies of the app counts in each one.
 */
export function blocked(req: Request, now = Date.now()): Response | null {
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  const origin = req.headers.get('origin');
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host)
    return refuse(403, 'Open Asli Cover in your browser to check a policy.');
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BYTES)
    return refuse(413, 'This policy is too long to check in one go. Upload fewer files.');
  for (const [who, times] of recent) if (now - (times.at(-1) ?? 0) > HOUR) recent.delete(who);
  const who = req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'local';
  const times = (recent.get(who) ?? []).filter((t) => now - t < HOUR);
  if (times.length >= PER_HOUR) return refuse(429, 'You have run many checks this hour. Try again later.');
  recent.set(who, [...times, now]);
  return null;
}
