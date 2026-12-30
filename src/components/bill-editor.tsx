'use client';
import { X } from 'lucide-react';
import { type ReactNode, useId, useRef } from 'react';
import { Button } from './ui/button';

/** One task at a time. Only the fields scroll on short screens. */
export function BillEditor({
  trigger,
  title,
  summary,
  children,
  onStart,
  onReset,
  onApply,
  action = 'Apply changes',
  variant = 'outline',
}: {
  trigger: ReactNode;
  title: string;
  summary: ReactNode;
  children: ReactNode;
  onStart: () => void;
  onReset: () => void;
  onApply: () => void;
  action?: string;
  variant?: 'marker' | 'outline' | 'link';
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  return (
    <>
      <Button
        variant={variant}
        className={variant === 'link' ? 'px-0' : undefined}
        aria-haspopup="dialog"
        onClick={() => {
          onStart();
          ref.current?.showModal();
          ref.current?.querySelector('section')?.scrollTo(0, 0);
        }}
      >
        {trigger}
      </Button>
      <dialog className="bill-editor" ref={ref} aria-labelledby={id}>
        <div className="flex items-center justify-between gap-2 px-5 pt-3">
          <h2 id={id} className="text-2xl font-semibold">
            {title}
          </h2>
          <Button
            variant="ghost"
            className="size-11 p-0"
            aria-label="Cancel changes"
            onClick={() => ref.current?.close()}
          >
            <X className="size-5!" />
          </Button>
        </div>
        <div
          className="mx-5 my-3 rounded-lg bg-ink px-4 py-3 leading-tight text-white tabular-nums"
          aria-live="polite"
          aria-atomic="true"
        >
          {summary}
        </div>
        <section className="min-h-0 overflow-y-auto overscroll-contain px-5 pt-1 pb-3">{children}</section>
        <div className="flex items-center justify-between gap-2 border-t px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Button variant="link" className="px-0" onClick={onReset}>
            Reset
          </Button>
          <Button
            variant="marker"
            onClick={() => {
              onApply();
              ref.current?.close();
            }}
          >
            {action}
          </Button>
        </div>
      </dialog>
    </>
  );
}
