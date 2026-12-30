import type { PDFDocumentProxy } from 'pdfjs-dist';

/** Opens PDFs in the browser. Each file is opened once and shared by every view of it. */
const opened = new Map<string, Promise<PDFDocumentProxy>>();
/** Passwords live only in this tab's memory, never in storage. */
const passwords = new Map<string, string>();

export class NeedsPassword extends Error {
  constructor(public wrong: boolean) {
    super('This PDF needs its password.');
  }
}

export function setPassword(url: string, password: string) {
  if (password) passwords.set(url, password);
  opened.delete(url);
}

async function pdfjs() {
  // The compatibility build: the default one fails in browsers more than a few months old.
  const lib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  lib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/legacy/build/pdf.worker.min.mjs',
    import.meta.url,
  ).toString();
  return lib;
}

/** No embedded forms, and no single image big enough to exhaust the visitor's memory. */
const SAFE = { enableXfa: false, maxImageSize: 60_000_000 };
/** The longest side a drawn page may have. A file can declare a page of any size. */
const MAX_SIDE = 6000;
/** Safari on a phone draws nothing at all on a canvas with more pixels than this. */
const MAX_PIXELS = 16_000_000;

/** Opens a chosen file so its text can be read. */
export const openData = async (data: Uint8Array, password?: string) =>
  (await pdfjs()).getDocument({ ...SAFE, data, password }).promise;

export function openPdf(url: string) {
  const known = opened.get(url);
  if (known) return known;
  const task = (async () => {
    try {
      return await (await pdfjs()).getDocument({ ...SAFE, url, password: passwords.get(url) }).promise;
    } catch (e) {
      if ((e as Error).name === 'PasswordException') throw new NeedsPassword(passwords.has(url));
      throw e;
    }
  })();
  opened.set(url, task);
  task.catch(() => opened.delete(url));
  return task;
}

/** Draws a page at a width in CSS pixels. Returns a function that stops the drawing. */
export function drawPage(pdf: PDFDocumentProxy, page: number, width: number, canvas: HTMLCanvasElement) {
  let stop = () => {};
  let stopped = false;
  const done = (async () => {
    const sheet = await pdf.getPage(page);
    if (stopped) return false;
    const full = sheet.getViewport({ scale: 1 });
    const scale = Math.min(
      (width / full.width) * Math.min(2, window.devicePixelRatio || 1),
      MAX_SIDE / Math.max(full.width, full.height),
      Math.sqrt(MAX_PIXELS / (full.width * full.height)),
    );
    const viewport = sheet.getViewport({ scale });
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const task = sheet.render({ canvas, viewport });
    stop = () => task.cancel();
    try {
      await task.promise;
      return true;
    } catch (e) {
      if ((e as Error).name === 'RenderingCancelledException') return false;
      throw e;
    }
  })();
  return {
    done,
    cancel: () => {
      stopped = true;
      stop();
    },
  };
}
