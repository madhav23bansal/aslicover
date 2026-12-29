import { FACTS, type Fact, type FactKey, type Facts, type Passage, type Rider } from './facts';

const WORDS: Record<string, number> = Object.fromEntries(
  'one two three four five six seven eight nine ten eleven twelve'.split(' ').map((w, n) => [w, n + 1]),
);
Object.assign(WORDS, {
  fifteen: 15,
  twenty: 20,
  'twenty four': 24,
  thirty: 30,
  'thirty six': 36,
  'forty eight': 48,
  sixty: 60,
  ninety: 90,
  hundred: 100,
  double: 200,
});
const SCALE: [RegExp, number][] = [
  [/^\s*(?:lakhs?|lacs?|l)\b/i, 1e5],
  [/^\s*(?:crores?|cr)\b/i, 1e7],
  [/^\s*(?:thousand|k)\b/i, 1e3],
];

/** Every number a passage states, in the units the app uses (rupees, days, months, percent). */
export function numbersIn(text: string): Set<number> {
  const out = new Set<number>();
  const add = (n: number, after: string) => {
    out.add(n);
    for (const [re, k] of SCALE) if (re.test(after)) out.add(Math.round(n * k));
    if (/^[\s)]*(?:\([^)]*\)\s*)?(?:years?|yrs?)\b/i.test(after)) out.add(n * 12);
    if (/^[\s)]*(?:x|times)\b/i.test(after)) out.add(n * 100);
  };
  for (const m of text.matchAll(/\d[\d,]*(?:\.\d+)?/g))
    add(Number(m[0].replace(/,/g, '')), text.slice(m.index + m[0].length, m.index + m[0].length + 24));
  const lower = text.toLowerCase().replace(/-/g, ' ');
  for (const [w, n] of Object.entries(WORDS))
    for (const m of lower.matchAll(new RegExp(`\\b${w}\\b`, 'g')))
      add(n, lower.slice(m.index + w.length, m.index + w.length + 24));
  return out;
}

/** The passages just after and just before this one on the same page. */
const neighbours = (id: string) => {
  const dot = id.lastIndexOf('.');
  const n = Number(id.slice(dot + 1));
  return [n + 1, n - 1].map((k) => `${id.slice(0, dot)}.${k}`);
};

export const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}%]+/gu, '');

/** Keeps a quote only when a cited passage really contains it. */
const realQuote = (quote: string | undefined, passages: string[], byId: Map<string, Passage>) => {
  if (!quote) return quote;
  const parts = quote
    .split(/\.{3}|…/)
    .map(plain)
    .filter((p) => p.length > 2);
  const found = passages.some((id) => {
    const text = plain(byId.get(id)?.text ?? '');
    return parts.every((p) => text.includes(p));
  });
  return parts.length && found ? quote.slice(0, 600) : '';
};

/** The AI's own sentences are shown as plain text. Links, emails and phone numbers never belong in them. */
export const cleanText = (s: string, max = 400) =>
  s
    .replace(/[\p{Cc}\p{Cf}]+/gu, ' ')
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, '')
    .replace(/[\w.+-]{1,64}@[\w-]{1,63}(?:\.[\w-]{1,63}){1,5}/g, '')
    .replace(/\b[\w-]{1,63}\.(?:com|in|co|net|org|io|app|xyz|info|link|me)\b(?:\/\S*)?/gi, '')
    .replace(/(?<!\d)(?:(?:\+?91[ -]?|0)?[6-9]\d{4}[ -]?\d{5}|1800[ -]?\d{3}[ -]?\d{3,4})(?!\d)/g, '')
    .replace(/ {2,}/g, ' ')
    .trim()
    .slice(0, max);

/** Keep a value only if its passages exist, its finding is allowed, and its number is really on the page. */
export function verifyFact(key: FactKey, given: Fact, byId: Map<string, Passage>): Fact {
  const passages = [...new Set(given.passages)].filter((id) => byId.has(id)).slice(0, 8);
  const raw = { ...given, detail: cleanText(given.detail), quote: realQuote(given.quote, passages, byId) };
  if (raw.finding === 'not_found') return { ...raw, amount: null, passages };
  const unclear = (detail: string): Fact => ({ ...raw, finding: 'unclear', amount: null, detail, passages });
  if (raw.finding === 'unclear') return unclear(raw.detail);
  if (!(FACTS[key].options as readonly string[]).includes(raw.finding))
    return unclear('The answer did not match the allowed choices.');
  if (!passages.length) return unclear('No matching text was found in your documents for this answer.');
  if (raw.amount !== null) {
    const amount = raw.amount;
    const states = (id: string) =>
      [...numbersIn(byId.get(id)?.text ?? '')].some((n) => Math.abs(n - amount) < 0.01);
    if (!passages.some(states)) {
      // A clause can be split in two. Accept the number from the passage right beside it, and quote that one too.
      const beside = passages.flatMap(neighbours).find((id) => byId.has(id) && states(id));
      if (!beside) return unclear(`The figure ${amount} could not be confirmed on the quoted page.`);
      passages.push(beside);
    }
  }
  return { ...raw, passages };
}

export function verifyAll(facts: Facts, riders: Rider[], byId: Map<string, Passage>) {
  const outFacts: Facts = {};
  for (const [k, f] of Object.entries(facts) as [FactKey, Fact][]) outFacts[k] = verifyFact(k, f, byId);
  const outRiders = riders
    .slice(0, 60)
    .map((r) => {
      const passages = r.passages.filter((id) => byId.has(id)).slice(0, 8);
      return {
        ...r,
        name: cleanText(r.name, 120),
        what: cleanText(r.what),
        catches: r.catches.slice(0, 8).map((c) => cleanText(c)),
        quote: realQuote(r.quote, passages, byId),
        passages,
      };
    })
    .filter((r) => r.passages.length && r.name);
  return { facts: outFacts, riders: outRiders };
}
