import { readFileSync } from 'node:fs';
import { getDocumentProxy } from 'unpdf';
import { describe, expect, it } from 'vitest';
import { findQuote, marksFor } from '../src/lib/marks';
import { type OpenPdf, readPdf as read, toLines } from '../src/lib/pdf';
import { redact } from '../src/lib/redact';

const open: OpenPdf = async (data, password) =>
  (await getDocumentProxy(data, { password })) as unknown as Awaited<ReturnType<OpenPdf>>;
const readPdf = (data: Uint8Array, doc: number, password?: string) => read(open, data, doc, password);
const file = (p: string) => new Uint8Array(readFileSync(p));
const SAMPLE = 'public/sample-policy.pdf';

describe('reading PDFs', () => {
  it('keeps a label and its value together, with page numbers', async () => {
    const { pages, passages } = await readPdf(file(SAMPLE), 0);
    expect(pages).toBe(4);
    const p = passages.find((x) => x.text.includes('Base Sum Insured'));
    expect(p?.text).toContain('Base Sum Insured | Rs 10,00,000');
    expect(p?.page).toBe(1);
    expect(new Set(passages.map((x) => x.id)).size).toBe(passages.length);
  });
  it('handles passwords, scans and other files', async () => {
    await expect(readPdf(file('tests/fixtures/locked.pdf'), 0)).rejects.toMatchObject({ code: 'password' });
    await expect(readPdf(file('tests/fixtures/locked.pdf'), 0, 'nope')).rejects.toMatchObject({
      code: 'wrong_password',
    });
    expect((await readPdf(file('tests/fixtures/locked.pdf'), 0, 'test1234')).pages).toBe(4);
    await expect(readPdf(file('tests/fixtures/blank.pdf'), 0)).rejects.toMatchObject({ code: 'scanned' });
    await expect(readPdf(new TextEncoder().encode('hello'), 0)).rejects.toMatchObject({ code: 'invalid' });
  });
  it('orders text by position, not file order', () => {
    const it_ = (str: string, x: number, y: number) => ({ str, x, y, w: 30, h: 10 });
    expect(toLines([it_('B', 200, 50), it_('later', 10, 20), it_('A', 10, 50)]).map((l) => l.text)).toEqual([
      'A | B',
      'later',
    ]);
  });
});

describe('masking', () => {
  it('removes every personal detail in the sample but keeps policy terms', async () => {
    const { passages } = redact((await readPdf(file(SAMPLE), 0)).passages);
    const all = passages.map((p) => p.text).join('\n');
    for (const secret of ['Kabir', 'Testwala', '9876543210', 'kabir@', 'Imaginary', '00918273', '1988'])
      expect(all).not.toContain(secret);
    for (const term of [
      'NTHHLIP24001V012324',
      '10,00,000',
      '01/03/2024',
      'Hypertension',
      'Rs 8,000',
      '36 months',
    ])
      expect(all).toContain(term);
  });
  it('covers common formats', () => {
    const t = (text: string) => redact([{ id: 'a', doc: 0, page: 1, text }]).passages[0].text;
    expect(t('PAN ABCDE1234F Aadhaar 2345 6789 0123')).toBe('PAN [PAN] Aadhaar [Aadhaar]');
    expect(t('Dear Asha Rao,\nThank you ASHA RAO')).toBe('Dear [name],\nThank you [name]');
    expect(t('Name of Insured Person | Age | Sum Insured')).toBe(
      'Name of Insured Person | Age | Sum Insured',
    );
    expect(t('Sum Insured 5000000 Premium 25,000')).toBe('Sum Insured 5000000 Premium 25,000');
  });
});

describe('finding the exact words on the page', () => {
  it('matches quotes across line breaks and spacing, and nothing else', () => {
    const lines = [
      { text: 'Cataract surgery is limited to Rs' },
      { text: '40,000 per eye. Joint' },
      { text: 'replacement is' },
    ];
    expect(findQuote('limited to  Rs 40,000 per eye', lines)).toEqual([0, 1]);
    expect(findQuote('Cataract ... replacement', lines)).toEqual([0, 2]);
    expect(findQuote('limited to Rs 50,000', lines)).toEqual([]);
  });
  it('puts the highlight over the quoted line, best proof first', async () => {
    const { passages } = await readPdf(file(SAMPLE), 0);
    const byId = new Map(passages.map((p) => [p.id, p]));
    const id = (text: string) => passages.find((p) => p.text.includes(text))?.id ?? '';
    const marks = marksFor(
      {
        passages: [id('Neem Shield Family'), id('Room Rent')],
        quote: 'Plan B: up to Rs 8,000 per day',
        amount: 8000,
      },
      byId,
    );
    expect(marks[0].page).toBe(2);
    expect(marks[0].boxes).toHaveLength(1);
    const [x, y, w, h] = marks[0].boxes[0];
    // The clause is drawn at x 48, y 738 on a 595 by 842 page.
    expect(x).toBeCloseTo(48 / 595, 2);
    expect(y + h / 2).toBeCloseTo((842 - 741) / 842, 2);
    expect(w).toBeGreaterThan(0.6);
    expect(h).toBeLessThan(0.02);
  });
});
