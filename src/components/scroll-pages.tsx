'use client';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { type Ref, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import type { Mark } from '@/lib/facts';
import { drawPage } from '@/lib/pdf-view';
import { pageAt } from '@/lib/scroll-page';
import { useCalm } from '@/lib/use-calm';
import { boxStyle } from './pdf-page';
import type { Note } from './reader';

export type Line = { box: Mark['boxes'][number]; notes: Note[] };
export type ScrollHandle = { go: (page: number, glide: boolean) => void };
type Spot = { x: number; y: number };

const MAX_ZOOM = 3;

/**
 * The policy as one long page to scroll, for phones and for reading up close. The browser does the
 * scrolling in both directions; only the two-finger pinch and the double tap are handled here.
 */
export function ScrollPages({
  ref,
  pdf,
  start,
  fit,
  zoom,
  closer,
  linesOn,
  onZoom,
  onPage,
  onPick,
  onFail,
}: {
  ref: Ref<ScrollHandle>;
  pdf: PDFDocumentProxy;
  start: number;
  /** How wide a page is before zooming, as a CSS length. */
  fit: string;
  zoom: number;
  /** The zoom a double tap goes to. */
  closer: number;
  linesOn: (page: number) => Line[];
  onZoom: (zoom: number) => void;
  onPage: (page: number) => void;
  onPick: (id: string) => void;
  onFail: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [ratios, setRatios] = useState<number[]>([]);
  const calm = useCalm();
  /** The place in the document to hold still while its size changes. */
  const held = useRef({ page: start - 1, x: 0, y: 0, at: { x: 0, y: 0 } });
  const tools = useRef<{ scale: (zoom: number, at: Spot) => void } | null>(null);
  const live = useRef({ zoom, onZoom, onPage, onFail, closer });
  live.current = { zoom, onZoom, onPage, onFail, closer };

  useEffect(() => {
    let on = true;
    Promise.all(
      Array.from({ length: pdf.numPages }, async (_, n) => {
        const { width, height } = (await pdf.getPage(n + 1)).getViewport({ scale: 1 });
        return height / width;
      }),
    ).then(
      (all) => on && setRatios(all),
      () => on && live.current.onFail(),
    );
    return () => {
      on = false;
    };
  }, [pdf]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `start` only matters when the file opens
  useLayoutEffect(() => {
    const view = box.current;
    const strip = track.current;
    if (!view || !strip || !ratios.length) return;
    const sheets = [...strip.children] as HTMLElement[];
    const drawn = new Map<number, { width: number; cancel: () => void }>();
    let settle: ReturnType<typeof setTimeout> | undefined;

    const hold = (at: Spot) => {
      const x = view.scrollLeft + at.x;
      const y = view.scrollTop + at.y;
      const next = sheets.findIndex((s) => s.offsetTop > y);
      const page = next < 0 ? sheets.length - 1 : Math.max(0, next - 1);
      const s = sheets[page];
      held.current = {
        page,
        x: (x - strip.offsetLeft) / s.offsetWidth,
        y: (y - s.offsetTop) / s.offsetHeight,
        at,
      };
    };
    const restore = () => {
      const { page, x, y, at } = held.current;
      const s = sheets[page];
      view.scrollLeft = strip.offsetLeft + x * s.offsetWidth - at.x;
      view.scrollTop = s.offsetTop + y * s.offsetHeight - at.y;
    };

    // Only the pages near the screen are drawn; a long policy would not fit in memory otherwise.
    const paint = () => {
      const width = strip.clientWidth;
      const from = view.scrollTop - view.clientHeight;
      const to = view.scrollTop + view.clientHeight * 2;
      sheets.forEach((s, n) => {
        const near = s.offsetTop < to && s.offsetTop + s.offsetHeight > from;
        const was = drawn.get(n);
        const holder = s.firstElementChild as HTMLElement;
        if (!near) {
          if (!was) return;
          was.cancel();
          drawn.delete(n);
          for (const c of holder.querySelectorAll('canvas')) c.width = 0;
          holder.replaceChildren();
        } else if (!was || Math.abs(was.width - width) > 1) {
          was?.cancel();
          // The old drawing stays, stretched, until the sharp one is ready.
          const canvas = document.createElement('canvas');
          const job = drawPage(pdf, n + 1, width, canvas);
          drawn.set(n, { width, cancel: job.cancel });
          job.done.then(
            (ok) => {
              if (!ok || drawn.get(n)?.cancel !== job.cancel) return;
              for (const c of holder.querySelectorAll('canvas')) c.width = 0;
              holder.replaceChildren(canvas);
            },
            () => drawn.get(n)?.cancel === job.cancel && live.current.onFail(),
          );
        }
      });
    };
    const soon = () => {
      clearTimeout(settle);
      settle = setTimeout(paint, 120);
    };
    const middle = () => ({ x: 0, y: view.clientHeight / 2 });

    const scale = (to: number, at: Spot) => {
      hold(at);
      strip.style.setProperty('--zoom', String(to));
      restore();
      hold(middle());
      soon();
    };
    tools.current = { scale };

    let pinch: { gap: number; from: number } | null = null;
    let now = live.current.zoom;
    let tap = { time: 0, x: 0, y: 0 };
    let down: Spot | null = null;
    const local = (x: number, y: number) => {
      const r = view.getBoundingClientRect();
      return { x: x - r.left, y: y - r.top };
    };
    const spread = ([a, b]: TouchList) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const touchstart = (e: TouchEvent) => {
      down = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
      if (e.touches.length !== 2) return;
      e.preventDefault();
      now = live.current.zoom;
      pinch = { gap: spread(e.touches), from: now };
    };
    const touchmove = (e: TouchEvent) => {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault();
      const [a, b] = e.touches;
      now = Math.min(MAX_ZOOM, Math.max(1, (pinch.from * spread(e.touches)) / pinch.gap));
      scale(now, local((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2));
    };
    const touchend = (e: TouchEvent) => {
      if (pinch) {
        if (e.touches.length < 2) {
          pinch = null;
          tap = { time: 0, x: 0, y: 0 };
          // A pinch that ends almost at the full page means the full page.
          if (now < 1.08) now = 1;
          live.current.onZoom(now);
        }
        return;
      }
      const { clientX: x, clientY: y } = e.changedTouches[0];
      const still = down && Math.hypot(down.x - x, down.y - y) < 10;
      if (!still || (e.target as HTMLElement).closest('.hl')) return;
      if (e.timeStamp - tap.time < 300 && Math.hypot(tap.x - x, tap.y - y) < 30) {
        e.preventDefault();
        const to = live.current.zoom > 1 ? 1 : live.current.closer;
        scale(to, local(x, y));
        live.current.onZoom(to);
        tap = { time: 0, x: 0, y: 0 };
      } else tap = { time: e.timeStamp, x, y };
    };
    let size = [view.clientWidth, view.clientHeight].join();
    const scrolled = () => {
      // Turning the phone moves the scroll by itself first. The place we held is the right one.
      if (size !== [view.clientWidth, view.clientHeight].join()) return;
      if (!pinch) hold(middle());
      live.current.onPage(
        pageAt(
          sheets.map((s) => ({ top: s.offsetTop, height: s.offsetHeight })),
          view.scrollTop,
          view.clientHeight,
        ) + 1,
      );
      soon();
    };

    strip.style.setProperty('--zoom', String(now));
    view.scrollTop = sheets[start - 1]?.offsetTop ?? 0;
    hold(middle());
    paint();
    // Turning the phone changes every page's size. Stay on the same line.
    const resized = new ResizeObserver(() => {
      held.current.at = middle();
      restore();
      size = [view.clientWidth, view.clientHeight].join();
      scrolled();
    });
    resized.observe(view);
    view.addEventListener('scroll', scrolled, { passive: true });
    view.addEventListener('touchstart', touchstart, { passive: false });
    view.addEventListener('touchmove', touchmove, { passive: false });
    view.addEventListener('touchend', touchend, { passive: false });
    view.addEventListener('touchcancel', touchend, { passive: false });
    return () => {
      clearTimeout(settle);
      resized.disconnect();
      tools.current = null;
      view.removeEventListener('scroll', scrolled);
      view.removeEventListener('touchstart', touchstart);
      view.removeEventListener('touchmove', touchmove);
      view.removeEventListener('touchend', touchend);
      view.removeEventListener('touchcancel', touchend);
      for (const d of drawn.values()) d.cancel();
      for (const c of strip.querySelectorAll('canvas')) c.width = 0;
    };
  }, [pdf, ratios]);

  // The zoom button keeps the top left in view, where the reading starts.
  useLayoutEffect(() => {
    const now = Number(track.current?.style.getPropertyValue('--zoom'));
    if (now !== zoom) tools.current?.scale(zoom, { x: 0, y: 0 });
  }, [zoom]);

  useImperativeHandle(ref, () => ({
    go(page, glide) {
      const top = (track.current?.children[page - 1] as HTMLElement | undefined)?.offsetTop;
      if (top !== undefined) box.current?.scrollTo({ top, behavior: glide && !calm ? 'smooth' : 'instant' });
    },
  }));

  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling area must be reachable by keyboard
    <section className="scroll-pages" ref={box} tabIndex={0} aria-label="Policy pages">
      <div className="scroll-track" ref={track} style={{ '--fit': fit } as React.CSSProperties}>
        {ratios.map((ratio, n) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: pages never change order
          <div key={n} className="scroll-sheet" style={{ aspectRatio: 1 / ratio }}>
            <div role="img" aria-label={`Page ${n + 1}`} />
            {linesOn(n + 1).map(({ box: b, notes }) => (
              <button
                key={b.join()}
                type="button"
                className={`hl hl-${notes[0].status}`}
                style={boxStyle(b)}
                title={notes.map((x) => `${x.title}: ${x.says}`).join('\n')}
                aria-label={`${notes[0].title}: ${notes[0].says}`}
                onClick={() => onPick(notes[0].id)}
              />
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
