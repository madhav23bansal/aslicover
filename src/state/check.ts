import { create } from 'zustand';
import type { Doc, Extraction, Passage } from '@/lib/facts';
import { fingerprint } from '@/lib/fingerprint';
import { allMarks } from '@/lib/marks';
import { morph } from '@/lib/motion';
import { type Placed, ReadError, readPdf } from '@/lib/pdf';
import { openData } from '@/lib/pdf-view';
import { redact } from '@/lib/redact';
import { useReports } from './reports';

type Read = { docs: Doc[]; placed: Placed[]; passages: Passage[]; hidden: number; policy: string };
type Check = {
  stage: 'choose' | 'review' | 'working';
  files: File[];
  passwords: Record<number, string>;
  /** The file that needs a password. */
  locked: number | null;
  error: string;
  /** Filled in once the files are read and personal details are hidden. */
  read: Read | null;
  done: string[];
  /** The finished report. */
  report: string | null;
  choose: (list: FileList | File[] | null | undefined) => void;
  removeFile: (index: number) => void;
  confirm: () => void;
  unlock: (password: string) => void;
  retry: () => void;
  reset: () => void;
  /** Ends the upload and drops the files and passwords. */
  forget: () => void;
};

const START = {
  stage: 'choose',
  files: [],
  passwords: {},
  locked: null,
  error: '',
  read: null,
  done: [],
  report: null,
} satisfies Partial<Check>;
let abort: AbortController | null = null;

/** The server sends a sign of life every 10 seconds, so a longer silence means the connection has dropped. */
const SILENT_MS = 25_000;
class Dropped extends Error {}
const DROPPED = 'Your internet connection dropped. Check it, then try again.';

/** One upload, from choosing files to a finished report. It is never saved, because it holds the PDFs. */
export const useCheck = create<Check>()((set, get) => {
  /** Reads the files, hides personal details and sends the text, without stopping in between. */
  async function start() {
    abort?.abort();
    const mine = new AbortController();
    abort = mine;
    const { files, passwords } = get();
    set({ error: '', locked: null, read: null, done: [] });
    const docs: Doc[] = [];
    const placed: Placed[] = [];
    for (const [n, file] of files.entries()) {
      try {
        const out = await readPdf(openData, new Uint8Array(await file.arrayBuffer()), n, passwords[n]);
        docs.push({ name: file.name, pages: out.pages });
        placed.push(...out.passages);
        if (mine.signal.aborted) return;
      } catch (e) {
        if (mine.signal.aborted) return;
        const code = e instanceof ReadError ? e.code : 'invalid';
        const which = files.length > 1 ? `${file.name}: ` : '';
        const why = e instanceof ReadError ? e.message : 'This PDF could not be read.';
        set({
          locked: code === 'password' || code === 'wrong_password' ? n : null,
          error: code === 'password' ? '' : which + why,
        });
        return;
      }
    }
    const { passages, counts } = redact(placed.map(({ segments: _, ...p }) => p));
    const hidden = Object.values(counts).reduce((a, b) => a + b, 0);
    const policy = await fingerprint(passages);
    if (mine.signal.aborted) return;
    set({ read: { docs, placed, passages, hidden, policy } });
    // The same policy gives the same report, so there is no need to ask the AI again.
    const known = await useReports.getState().reuse(
      policy,
      files,
      files.map((_, n) => passwords[n] ?? ''),
    );
    if (mine.signal.aborted) return;
    if (known) return set({ report: known });
    await check(mine);
  }

  async function check(mine: AbortController) {
    const { read } = get();
    if (!read) return;
    try {
      const report = await analyze(read, mine.signal).catch((e) => {
        if (!(e instanceof Dropped) || mine.signal.aborted) throw e;
        // Phones lose their connection often. One quiet retry fixes most of it.
        set({ done: [] });
        return analyze(read, mine.signal);
      });
      if (!mine.signal.aborted) set({ report });
    } catch (e) {
      if (!mine.signal.aborted) set({ error: (e as Error).message });
    }
  }

  async function analyze(read: Read, stopped: AbortSignal): Promise<string> {
    const silence = new AbortController();
    let timer = setTimeout(() => silence.abort(), SILENT_MS);
    const heard = () => {
      clearTimeout(timer);
      timer = setTimeout(() => silence.abort(), SILENT_MS);
    };
    try {
      return await request(read, AbortSignal.any([stopped, silence.signal]), heard);
    } catch (e) {
      // Browsers report a lost connection as a TypeError.
      if (!stopped.aborted && (silence.signal.aborted || e instanceof TypeError)) throw new Dropped(DROPPED);
      throw e;
    } finally {
      clearTimeout(timer);
    }
  }

  async function request(read: Read, signal: AbortSignal, heard: () => void): Promise<string> {
    const { passages } = read;
    const res = await fetch('/api/analyze', {
      method: 'POST',
      signal,
      headers: { 'content-type': 'application/json' },
      // File names can hold a person's name, so they stay here too.
      body: JSON.stringify({
        docs: read.docs.map((d, n) => ({ name: `Document ${n + 1}`, pages: d.pages })),
        passages,
      }),
    });
    if (!res.ok || !res.body) {
      // The host's firewall answers without JSON.
      const { error } = await res.json().catch(() => ({ error: '' }));
      const busy = 'You have run many checks. Wait a few minutes, then try again.';
      throw new Error(error || (res.status === 429 ? busy : 'The check could not start. Try again.'));
    }
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = '';
    for (;;) {
      const { value, done: end } = await reader.read();
      heard();
      buffer += value ?? '';
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        const msg = JSON.parse(line) as { step?: string; error?: string; found?: Extraction };
        if (msg.step) set((s) => ({ done: [...s.done, msg.step as string] }));
        if (msg.error) throw new Error(msg.error);
        if (!msg.found) continue;
        const { found } = msg;
        // Keep only the passages the report quotes.
        const used = new Set([...Object.values(found.facts), ...found.riders].flatMap((x) => x.passages));
        const { files, passwords } = get();
        return useReports.getState().add(
          {
            ...found,
            docs: read.docs,
            passages: Object.fromEntries(passages.filter((p) => used.has(p.id)).map((p) => [p.id, p])),
            marks: allMarks(found.facts, found.riders, read.placed),
          },
          files,
          files.map((_, n) => passwords[n] ?? ''),
          read.policy,
        );
      }
      if (end) throw new Dropped(DROPPED);
    }
  }

  return {
    ...START,
    choose: (list) => {
      if (!list?.length || get().stage === 'working') return;
      const files = [...get().files, ...list].filter(
        (file, n, all) =>
          all.findIndex(
            (f) => f.name === file.name && f.size === file.size && f.lastModified === file.lastModified,
          ) === n,
      );
      const error =
        files.length > 5
          ? 'Choose up to five PDFs. The new selection was not added.'
          : [...list].some((f) => !f.name.toLowerCase().endsWith('.pdf') && f.type !== 'application/pdf')
            ? 'Choose PDF files only. The new selection was not added.'
            : '';
      set({ stage: 'review', error, files: error ? get().files : files });
    },
    removeFile: (index) => {
      if (get().stage === 'review') set({ files: get().files.filter((_, n) => n !== index), error: '' });
    },
    confirm: () => {
      if (get().stage !== 'review' || !get().files.length) return;
      set({ stage: 'working' });
      start();
    },
    unlock: (password) => {
      const { locked, passwords } = get();
      if (locked === null) return;
      set({ passwords: { ...passwords, [locked]: password } });
      start();
    },
    retry: () => {
      if (get().stage !== 'working') return;
      if (!get().read) return void start();
      set({ error: '', done: [] });
      abort = new AbortController();
      check(abort);
    },
    reset: () => {
      abort?.abort();
      morph(() => set(START));
    },
    forget: () => {
      abort?.abort();
      set(START);
    },
  };
});
