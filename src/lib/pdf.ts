import type { PDFDocumentProxy } from 'pdfjs-dist';
import type { Mark, Passage } from './facts';

export class ReadError extends Error {
  constructor(
    public code: 'password' | 'wrong_password' | 'scanned' | 'invalid' | 'too_big',
    message: string,
  ) {
    super(message);
  }
}

type Box = Mark['boxes'][number];
/** One run of text on a line. A line has several when there is a wide gap, as in a table. */
export type Segment = { text: string; x: number; w: number };
type Line = { y: number; h: number; text: string; segments: Segment[] };
/** A passage plus where each of its segments sits on the page. */
export type Placed = Passage & { segments: { text: string; box: Box }[] };

type Item = { str: string; x: number; y: number; w: number; h: number };
const MAX_PASSAGE = 420;
/** About 300 pages of dense wording, the most the check accepts. */
const MAX_TEXT = 1_200_000;
const PAGE_SECONDS = 20;

/** A damaged or hostile page can keep the reader busy for ever. */
const inTime = <T>(work: Promise<T>) => {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, no) => {
    timer = setTimeout(
      () =>
        no(
          new ReadError(
            'invalid',
            'This PDF takes too long to read. Download a fresh copy from your insurer.',
          ),
        ),
      PAGE_SECONDS * 1000,
    );
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
};

/** Rebuild visual lines, so a schedule's table row stays together as "label | value". */
export function toLines(items: Item[]): Line[] {
  const rows: { y: number; h: number; items: Item[] }[] = [];
  for (const it of [...items].sort((a, b) => b.y - a.y || a.x - b.x)) {
    if (!it.str.trim()) continue;
    const row = rows.at(-1);
    if (row && Math.abs(row.y - it.y) <= Math.max(2, Math.min(row.h, it.h) * 0.4)) {
      row.items.push(it);
      row.h = Math.max(row.h, it.h);
    } else rows.push({ y: it.y, h: it.h || 10, items: [it] });
  }
  return rows.map((r) => {
    const segments: Segment[] = [];
    let end = 0;
    for (const it of r.items.sort((a, b) => a.x - b.x)) {
      const gap = it.x - end;
      const last = segments.at(-1);
      if (last && gap <= r.h * 1.5) {
        last.text += (gap > r.h * 0.12 ? ' ' : '') + it.str;
        last.w = Math.max(last.w, it.x + it.w - last.x);
      } else segments.push({ text: it.str, x: it.x, w: it.w });
      end = it.x + it.w;
    }
    const text = segments.map((g) => g.text).join(' | ');
    return { y: r.y, h: r.h, text: text.replace(/[ \t]+/g, ' ').trim(), segments };
  });
}

export function toPassages(
  lines: Line[],
  doc: number,
  page: number,
  place: (line: Line, s: Segment) => Box = () => [0, 0, 0, 0],
): Placed[] {
  const chunks: { text: string; segments: Placed['segments'] }[] = [];
  let prev: Line | null = null;
  for (const line of lines) {
    const last = chunks.at(-1);
    const near = prev && prev.y - line.y < Math.max(prev.h, line.h) * 1.9;
    const segments = line.segments.map((g) => ({ text: g.text, box: place(line, g) }));
    if (last && near && last.text.length + line.text.length < MAX_PASSAGE) {
      last.text += `\n${line.text}`;
      last.segments.push(...segments);
    } else chunks.push({ text: line.text, segments });
    prev = line;
  }
  return chunks.map((c, n) => ({ id: `d${doc + 1}p${page}.${n + 1}`, doc, page, ...c }));
}

export type OpenPdf = (data: Uint8Array, password?: string) => Promise<PDFDocumentProxy>;

/** Reads a policy's text and where it sits on each page. Runs in the visitor's browser. */
export async function readPdf(open: OpenPdf, data: Uint8Array, doc: number, password?: string) {
  if (data.byteLength > 25 * 1024 * 1024) throw new ReadError('too_big', 'This file is over 25 MB.');
  if (!new TextDecoder('latin1').decode(data.subarray(0, 1024)).includes('%PDF-'))
    throw new ReadError('invalid', 'This is not a PDF. Upload the policy PDF your insurer sent you.');
  let pdf: PDFDocumentProxy;
  try {
    pdf = await open(data, password);
  } catch (e) {
    if ((e as Error).name === 'PasswordException')
      throw password
        ? new ReadError('wrong_password', 'That password did not open the file.')
        : new ReadError('password', 'This PDF needs a password.');
    throw new ReadError('invalid', 'This PDF could not be opened. Download a fresh copy from your insurer.');
  }
  try {
    if (pdf.numPages > 250) throw new ReadError('too_big', 'This PDF has more than 250 pages.');
    const passages: Placed[] = [];
    let chars = 0;
    for (let p = 1; p <= pdf.numPages; p++) {
      const sheet = await inTime(pdf.getPage(p));
      const view = sheet.getViewport({ scale: 1 });
      const content = await inTime(sheet.getTextContent());
      const items: Item[] = [];
      for (const it of content.items)
        if ('str' in it)
          items.push({ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width, h: it.height });
      const lines = toLines(items);
      chars += lines.reduce((n, l) => n + l.text.length, 0);
      if (chars > MAX_TEXT) throw new ReadError('too_big', 'This PDF has too much text to check in one go.');
      passages.push(
        ...toPassages(lines, doc, p, (line, g) => {
          const [ax, ay] = view.convertToViewportPoint(g.x, line.y - line.h * 0.28);
          const [bx, by] = view.convertToViewportPoint(g.x + g.w, line.y + line.h * 0.92);
          const share = (n: number, of: number) => Math.round((n / of) * 1e4) / 1e4;
          return [
            share(Math.min(ax, bx), view.width),
            share(Math.min(ay, by), view.height),
            share(Math.abs(bx - ax), view.width),
            share(Math.abs(by - ay), view.height),
          ];
        }),
      );
    }
    if (chars / pdf.numPages < 60)
      throw new ReadError(
        'scanned',
        'This PDF is a scan with no readable text. Download the original e-policy from your insurer’s website or app.',
      );
    return { pages: pdf.numPages, passages };
  } finally {
    // Ends the reader even if a page is still being worked on.
    await pdf.loadingTask.destroy();
  }
}
