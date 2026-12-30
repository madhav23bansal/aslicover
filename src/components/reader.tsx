'use client';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PageFlip } from 'page-flip';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { useEffect, useRef, useState } from 'react';
import type { Mark } from '@/lib/facts';
import { drawPage, openPdf } from '@/lib/pdf-view';
import type { Status } from '@/lib/score';
import { boxStyle } from './pdf-page';
import { type Line, type ScrollHandle, ScrollPages } from './scroll-pages';
import { Button } from './ui/button';
import { NativeSelect, NativeSelectOption } from './ui/native-select';
import { Slider } from './ui/slider';

export type Note = { id: string; title: string; says: string; status: Status; mark: Mark };
type Props = {
  files: { url: string; name: string }[];
  notes: Note[];
  start: { doc: number; page: number };
  onClose: () => void;
  /** Opens the finding behind a highlight. */
  onPick: (id: string) => void;
};

const WORST: Status[] = ['fail', 'partial', 'pass', 'unknown'];

/** Findings can share a line. The worst one gives it its colour, so highlighters never mix. */
function linesOn(notes: Note[], page: number): Line[] {
  const lines = new Map<string, Line>();
  for (const note of notes.filter((x) => x.mark.page === page))
    for (const box of note.mark.boxes) {
      const line = lines.get(box.join());
      if (line) line.notes.push(note);
      else lines.set(box.join(), { box, notes: [note] });
    }
  for (const { notes: said } of lines.values())
    said.sort((a, b) => WORST.indexOf(a.status) - WORST.indexOf(b.status));
  return [...lines.values()];
}

/**
 * The whole policy. A wide screen shows it as a book: drag a corner, click or use the arrow keys to
 * turn pages. Phones, and anyone who zooms in, get pages that scroll, because a book needs the same
 * sideways swipe that moves around a page.
 */
export function Reader({ files, notes, start, onClose, onPick }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const shelf = useRef<HTMLDivElement>(null);
  const book = useRef<PageFlip | null>(null);
  const [doc, setDoc] = useState(start.doc);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(start.page);
  const [zoom, setZoom] = useState(1);
  const pages = useRef<ScrollHandle>(null);
  const [room, setRoom] = useState<{ w: number; h: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const at = useRef(start.page);
  const here = notes.filter((n) => n.mark.doc === doc);
  const total = pdf?.numPages ?? 0;
  const wide = !!room && room.w >= 820 && room.h >= 400;
  const asBook = wide && zoom === 1;
  const spread = asBook && total > 1;
  const closer = wide ? 1.6 : 2;

  useEffect(() => {
    dialog.current?.showModal();
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = '';
    };
  }, []);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    let wait: ReturnType<typeof setTimeout> | undefined;
    const measure = () => setRoom({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const resized = new ResizeObserver(() => {
      clearTimeout(wait);
      wait = setTimeout(
        () =>
          setRoom((r) =>
            r?.w === el.clientWidth && r.h === el.clientHeight
              ? r
              : { w: el.clientWidth, h: el.clientHeight },
          ),
        150,
      );
    });
    resized.observe(el);
    return () => {
      clearTimeout(wait);
      resized.disconnect();
    };
  }, []);

  useEffect(() => {
    let live = true;
    setPdf(null);
    setFailed(false);
    openPdf(files[doc].url).then(
      (p) => live && setPdf(p),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [doc, files]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `here` follows `doc`, and rebuilding on every render would reset the book
  useEffect(() => {
    const host = shelf.current;
    if (!pdf || !host || !room || !asBook) return;
    let live = true;
    let flip: PageFlip | null = null;
    const jobs = new Map<number, () => void>();
    const root = document.createElement('div');
    host.replaceChildren(root);

    (async () => {
      const [{ PageFlip: Book }, first] = await Promise.all([import('page-flip'), pdf.getPage(1)]);
      if (!live) return;
      const size = first.getViewport({ scale: 1 });
      const ratio = size.height / size.width;
      const two = pdf.numPages > 1;
      const width = Math.floor(Math.min(room.w / (two ? 2 : 1), room.h / ratio));
      const height = Math.floor(width * ratio);
      root.style.width = `${width * (two ? 2 : 1)}px`;
      root.style.height = `${height}px`;

      const leaves = Array.from({ length: pdf.numPages }, (_, n) => {
        const leaf = document.createElement('div');
        leaf.className = `leaf ${two ? (n % 2 ? 'left' : 'right') : ''}`;
        const canvas = document.createElement('canvas');
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', `Page ${n + 1}`);
        leaf.append(canvas);
        for (const { box, notes: said } of linesOn(here, n + 1)) {
          const hl = document.createElement('span');
          hl.className = `hl hl-${said[0].status}`;
          hl.title = said.map((x) => `${x.title}: ${x.says}`).join('\n');
          Object.assign(hl.style, boxStyle(box));
          // Keep the press from starting a page turn.
          for (const type of ['mousedown', 'touchstart'])
            hl.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
          hl.addEventListener('click', () => onPick(said[0].id));
          leaf.append(hl);
        }
        return leaf;
      });
      root.append(...leaves);
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      flip = new Book(root, {
        width,
        height,
        size: 'fixed',
        startPage: at.current - 1,
        showCover: true,
        usePortrait: !two,
        drawShadow: true,
        maxShadowOpacity: 0.45,
        flippingTime: calm ? 1 : 800,
        autoSize: false,
        mobileScrollSupport: false,
      });
      flip.loadFromHTML(leaves);
      book.current = flip;
      // Draw only the pages near the reader; long policies would not fit in memory otherwise.
      const near = (index: number) => {
        for (let n = 0; n < leaves.length; n++) {
          const canvas = leaves[n].querySelector('canvas');
          if (!canvas) continue;
          const close = Math.abs(n - index) <= 4;
          if (close && !jobs.has(n)) {
            const job = drawPage(pdf, n + 1, width, canvas);
            jobs.set(n, job.cancel);
            job.done.catch(() => live && setFailed(true));
          } else if (!close && jobs.has(n)) {
            jobs.get(n)?.();
            jobs.delete(n);
            canvas.width = 0;
          }
        }
      };
      near(at.current - 1);
      flip.on('flip', (e) => {
        at.current = Number(e.data) + 1;
        setPage(at.current);
        near(at.current - 1);
      });
    })().catch(() => live && setFailed(true));

    return () => {
      live = false;
      for (const cancel of jobs.values()) cancel();
      book.current = null;
      flip?.destroy();
      host.replaceChildren();
    };
  }, [pdf, asBook, room]);

  const go = (to: number, glide = true) => {
    const b = book.current;
    if (!b) return pages.current?.go(to, glide);
    // Neighbouring pages turn; far ones open directly, so nobody waits through forty pages.
    if (Math.abs(to - at.current) <= 3) b.flip(to - 1);
    else b.turnToPage(to - 1);
  };
  const turn = (by: 1 | -1) => {
    const b = book.current;
    if (!b) return go(Math.min(total, Math.max(1, at.current + by)));
    if (by > 0) b.flipNext();
    else b.flipPrev();
  };

  const marked = [...new Set(here.map((n) => n.mark.page))].sort((a, b) => a - b);
  // With two pages open, the pair is 1, 2-3, 4-5 and so on.
  const last = spread && page > 1 && page < total ? page + 1 : page;
  const next = marked.find((p) => p > last) ?? marked.find((p) => p < page);

  return (
    <dialog
      ref={dialog}
      className="reader"
      aria-label="Read the full policy"
      onClose={onClose}
      onKeyDown={(e) => {
        if ((e.target as HTMLElement).matches('input, select')) return;
        // Zoomed in, the arrow keys move around the page.
        if (zoom > 1) return;
        if (e.key === 'ArrowRight') turn(1);
        if (e.key === 'ArrowLeft') turn(-1);
      }}
    >
      <header>
        {files.length > 1 ? (
          <NativeSelect
            className="min-w-0 flex-1 sm:max-w-md"
            aria-label="Document"
            value={doc}
            onChange={(e) => {
              at.current = 1;
              setPage(1);
              setDoc(Number(e.target.value));
            }}
          >
            {files.map((f, n) => (
              <NativeSelectOption key={f.url} value={n}>
                {f.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        ) : (
          <strong>{files[doc].name}</strong>
        )}
        <div className="row">
          <Button variant="outline" onClick={() => setZoom((z) => (z === 1 ? closer : 1))}>
            {zoom === 1 ? 'Zoom in' : wide ? 'Fit page' : 'Fit width'}
          </Button>
          <Button onClick={() => dialog.current?.close()}>Close</Button>
        </div>
      </header>
      <div className="stage" ref={stage}>
        {asBook && <div className="shelf" ref={shelf} />}
        {pdf && room && !asBook && (
          <ScrollPages
            key={doc}
            ref={pages}
            pdf={pdf}
            start={at.current}
            fit={wide ? `${Math.min(room.w / 2, room.h / Math.SQRT2)}px` : '100%'}
            zoom={zoom}
            closer={closer}
            linesOn={(n) => linesOn(here, n)}
            onZoom={setZoom}
            onPage={(n) => {
              at.current = n;
              setPage(n);
            }}
            onPick={onPick}
            onFail={() => setFailed(true)}
          />
        )}
      </div>
      {!pdf && !failed && <p className="reader-note">Opening your policy</p>}
      {failed && <p className="reader-note">This PDF could not be opened. Close the reader and try again.</p>}
      <footer>
        <Button variant="outline" aria-label="Previous page" onClick={() => turn(-1)} disabled={page <= 1}>
          <ChevronLeft aria-hidden="true" className="size-5!" />
          <span className="max-md:hidden">Previous</span>
        </Button>
        <div className="scrub">
          <Slider
            min={1}
            max={Math.max(2, total)}
            value={[page]}
            aria-label="Page"
            onValueChange={(v) => go(Math.min(total, [v].flat()[0]), false)}
          />
          <span>
            {last > page ? `Pages ${page} and ${last}` : `Page ${page}`} of {total || '…'}
          </span>
        </div>
        <Button variant="outline" aria-label="Next page" onClick={() => turn(1)} disabled={last >= total}>
          <span className="max-md:hidden">Next</span>
          <ChevronRight aria-hidden="true" className="size-5!" />
        </Button>
        {next !== undefined && (
          <Button variant="marker" onClick={() => go(next)}>
            Next highlight
          </Button>
        )}
      </footer>
    </dialog>
  );
}
