/** Each check costs the site owner money, so one visitor can only start a few an hour. */
const PER_HOUR = 10;
/** Hosts such as Vercel refuse bodies over 4.5 MB. A 250-page policy is about 1 MB of text. */
const MAX_BYTES = 4_000_000;
/** About 300 pages of dense wording. */
const MAX_TEXT = 1_200_000;
const HOUR = 3_600_000;
/** A ceiling for everyone together, so a flood of visitors can't empty the owner's balance unnoticed. */
const SITE_PER_HOUR = Number(process.env.MAX_CHECKS_PER_HOUR) || 200;
const recent = new Map<string, number[]>();
let site: number[] = [];

/** One home or phone gets a whole block of IPv6 addresses, so count the block and not each address. */
const visitor = (ip: string) => (ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip);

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
  const who = visitor(req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'local');
  const times = (recent.get(who) ?? []).filter((t) => now - t < HOUR);
  if (times.length >= PER_HOUR) return refuse(429, 'You have run many checks this hour. Try again later.');
  site = site.filter((t) => now - t < HOUR);
  if (site.length >= SITE_PER_HOUR)
    return refuse(503, 'Many people are checking policies right now. Try again in an hour.');
  site.push(now);
  recent.set(who, [...times, now]);
  return null;
}

/** Reads a JSON body but stops at the size limit, because the content-length header can be missing or false. */
export async function readJson(req: Request): Promise<unknown> {
  const reader = req.body?.getReader();
  if (!reader) return null;
  const text = new TextDecoder();
  let out = '';
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      return null;
    }
    out += text.decode(value, { stream: true });
  }
  try {
    return JSON.parse(out + text.decode());
  } catch {
    return null;
  }
}

/** Refuses anything that is not a health policy before it reaches the AI. */
export function notAPolicy(passages: { text: string }[]): Response | null {
  const all = passages.map((p) => p.text).join('\n');
  if (all.length > MAX_TEXT)
    return refuse(413, 'This policy is too long to check in one go. Upload fewer files.');
  if (/insur/i.test(all) && /polic/i.test(all) && /hospital|health|medical/i.test(all)) return null;
  return refuse(
    422,
    'This doesn’t look like a health insurance policy. Upload the PDF your insurer sent you.',
  );
}
