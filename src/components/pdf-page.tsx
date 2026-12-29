'use client';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import type { Mark } from '@/lib/facts';
import { drawPage, NeedsPassword, openPdf, setPassword } from '@/lib/pdf-view';
import type { Status } from '@/lib/score';
import { Button } from './ui/button';
import { Input } from './ui/input';

export const boxStyle = ([x, y, w, h]: Mark['boxes'][number]) => ({
  left: `${x * 100 - 0.4}%`,
  top: `${y * 100}%`,
  width: `${w * 100 + 0.8}%`,
  height: `${h * 100}%`,
});

type Pdf = Awaited<ReturnType<typeof openPdf>>;
type Size = { ratio: number; left: number; zoom: number; width: number; height: number };

/** How far the printed text reaches across the page, so empty margins can be cropped away. */
async function textWidth(page: Awaited<ReturnType<Pdf['getPage']>>) {
  const view = page.getViewport({ scale: 1 });
  let left = 1;
  let right = 0;
  for (const item of (await page.getTextContent()).items) {
    if (!('str' in item) || !item.str.trim()) continue;
    const [x] = view.convertToViewportPoint(item.transform[4], item.transform[5]);
    const [end] = view.convertToViewportPoint(item.transform[4] + item.width, item.transform[5]);
    left = Math.min(left, x / view.width, end / view.width);
    right = Math.max(right, x / view.width, end / view.width);
  }
  return right > left ? [Math.max(0, left), Math.min(1, right)] : [0, 1];
}

/** The part of a real policy page that holds the highlighted lines. Click it to open the whole policy. */
export function PdfPage({
  url,
  mark,
  status,
  label,
  onOpen,
}: {
  url: string;
  mark: Mark;
  status: Status;
  label: string;
  onOpen: () => void;
}) {
  const frame = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'password' | 'wrong' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [size, setSize] = useState<Size>({ ratio: Math.SQRT2, left: 0, zoom: 1, width: 0, height: 0 });

  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` reopens the file after a password
  useEffect(() => {
    let live = true;
    let cancel = () => {};
    const box = frame.current;
    if (!box) return;
    let width = 0;
    const draw = async () => {
      width = box.clientWidth;
      try {
        const pdf = await openPdf(url);
        const page = await pdf.getPage(mark.page);
        const view = page.getViewport({ scale: 1 });
        const [from, to] = await textWidth(page);
        if (!live || !canvas.current) return;
        const zoom = Math.min(1.7, 1 / Math.min(1, to - from + 0.07));
        const left = Math.min(Math.max(0, (from + to) / 2 - 0.5 / zoom), 1 - 1 / zoom);
        setSize({ ratio: view.height / view.width, left, zoom, width, height: box.clientHeight });
        cancel();
        const job = drawPage(pdf, mark.page, width * zoom, canvas.current);
        cancel = job.cancel;
        if ((await job.done) && live) setState('ready');
      } catch (e) {
        if (live) setState(e instanceof NeedsPassword ? (e.wrong ? 'wrong' : 'password') : 'error');
      }
    };
    setState((s) => (s === 'ready' ? s : 'loading'));
    draw();
    const resized = new ResizeObserver(() => {
      setSize((s) => (s.height === box.clientHeight ? s : { ...s, height: box.clientHeight }));
      if (Math.abs(box.clientWidth - width) >= 8) draw();
    });
    resized.observe(box);
    return () => {
      live = false;
      cancel();
      resized.disconnect();
    };
  }, [url, mark.page, attempt]);

  // Centre the highlighted lines; if they span more than the frame, start from the first.
  const wide = size.width * size.zoom;
  const tall = wide * size.ratio;
  const top = Math.min(...mark.boxes.map((b) => b[1])) * tall;
  const bottom = Math.max(...mark.boxes.map((b) => b[1] + b[3])) * tall;
  const start = bottom - top > size.height - 80 ? top - 40 : (top + bottom - size.height) / 2;
  const y = Math.max(0, Math.min(start, tall - size.height));

  function unlock(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPassword(url, String(new FormData(e.currentTarget).get('password') ?? ''));
    setState('loading');
    setAttempt((n) => n + 1);
  }

  if (state === 'password' || state === 'wrong')
    return (
      <form className="sheet-note" onSubmit={unlock}>
        <label htmlFor="page-pw" className="grid gap-1.5 font-medium">
          {state === 'wrong'
            ? 'That password did not open it. Try again.'
            : 'Enter the PDF’s password to see the page.'}
          <Input id="page-pw" name="password" type="password" autoComplete="off" />
        </label>
        <Button type="submit" className="mt-3">
          Open PDF
        </Button>
      </form>
    );
  if (state === 'error')
    return <p className="sheet-note">This PDF could not be shown. Reload the page to try again.</p>;
  return (
    <button
      type="button"
      className={`sheet-frame ${y < 1 ? 'at-top' : ''} ${y > tall - size.height - 1 ? 'at-end' : ''}`}
      ref={frame}
      onClick={onOpen}
      aria-label={`${label}. Open it in the full policy.`}
    >
      <span className={`bones ${state === 'ready' ? 'gone' : ''}`} aria-hidden="true">
        {[34, 92, 78, 96, 88, 60, 94, 82, 70].map((w) => (
          <i key={w} style={{ width: `${w}%` }} />
        ))}
      </span>
      <span
        className={`sheet ${state}`}
        style={{
          width: wide || '100%',
          height: tall || '100%',
          transform: `translate(${-size.left * wide}px, ${-y}px)`,
        }}
      >
        <canvas ref={canvas} />
        {state === 'ready' &&
          mark.boxes.map((b, n) => (
            <span
              key={`${label}-${b.join()}`}
              className={`hl hl-${status}`}
              style={{ ...boxStyle(b), animationDelay: `${0.15 + n * 0.12}s` }}
            />
          ))}
      </span>
    </button>
  );
}
