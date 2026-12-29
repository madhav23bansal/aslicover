import type { Fact, Facts, Mark, Rider } from './facts';
import type { Placed } from './pdf';
import { numbersIn } from './verify';

const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}%]+/gu, '');

/** The segments of a passage that contain a quote, ignoring spacing, line breaks and punctuation. */
export function findQuote(quote: string, segments: { text: string }[]): number[] {
  const parts = quote
    .split(/\.{3}|…/)
    .map(plain)
    .filter((p) => p.length > 2);
  const texts = segments.map((s) => plain(s.text));
  const all = texts.join('');
  const hits = new Set<number>();
  for (const part of parts) {
    const from = all.indexOf(part);
    if (from < 0) return [];
    let at = 0;
    texts.forEach((t, n) => {
      if (t && at < from + part.length && at + t.length > from) hits.add(n);
      at += t.length;
    });
  }
  return [...hits];
}

/** Where a fact is written. Exact quotes come first, then lines with its number, then whole passages. */
export function marksFor(
  fact: Pick<Fact, 'passages' | 'quote'> & { amount?: number | null },
  byId: Map<string, Placed>,
): Mark[] {
  const found = fact.passages.flatMap((id) => {
    const p = byId.get(id);
    if (!p) return [];
    let rank = 0;
    let lines = fact.quote ? findQuote(fact.quote, p.segments) : [];
    if (!lines.length && fact.amount != null) {
      rank = 1;
      const amount = fact.amount;
      lines = p.segments.flatMap((s, n) => (numbersIn(s.text).has(amount) ? [n] : []));
    }
    if (!lines.length) {
      rank = 2;
      lines = p.segments.map((_, n) => n);
    }
    return [{ rank, mark: { doc: p.doc, page: p.page, boxes: lines.map((n) => p.segments[n].box) } }];
  });
  // One entry per page, so a page is never offered twice for the same fact.
  const pages = new Map<string, { rank: number; mark: Mark }>();
  for (const f of found.sort((a, b) => a.rank - b.rank)) {
    const key = `${f.mark.doc}/${f.mark.page}`;
    const same = pages.get(key);
    if (!same) pages.set(key, f);
    else if (same.rank === f.rank)
      same.mark.boxes.push(
        ...f.mark.boxes.filter((b) => !same.mark.boxes.some((x) => x.join() === b.join())),
      );
  }
  return [...pages.values()].map((f) => f.mark);
}

export const riderKey = (n: number) => `addon-${n}`;

export function allMarks(facts: Facts, riders: Rider[], placed: Placed[]) {
  const byId = new Map(placed.map((p) => [p.id, p]));
  const marks: Record<string, Mark[]> = {};
  for (const [k, f] of Object.entries(facts)) if (f) marks[k] = marksFor(f, byId);
  riders.forEach((r, n) => {
    marks[riderKey(n)] = marksFor(r, byId);
  });
  return marks;
}
