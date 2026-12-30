'use client';
import { useEffect, useState } from 'react';
import { UploadButton } from '@/components/upload';
import { cn } from '@/lib/utils';

/** Keeps the upload button in reach between the first one on the page and the last. */
export function UploadBar() {
  const [passed, setPassed] = useState(false);
  const [ended, setEnded] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver((seen) => {
      for (const { target, isIntersecting, boundingClientRect } of seen) {
        const above = !isIntersecting && boundingClientRect.top < 0;
        if (target.id === 'start') setPassed(above);
        else setEnded(isIntersecting || above);
      }
    });
    for (const id of ['start', 'end']) {
      const el = document.getElementById(id);
      if (el) watch.observe(el);
    }
    return () => watch.disconnect();
  }, []);
  const show = passed && !ended;
  return (
    <div
      inert={!show}
      className={cn(
        'fixed inset-x-0 bottom-0 z-30 border-t border-ink/10 bg-white/95 px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] shadow-[0_-10px_30px_-18px_rgb(35_44_79/0.5)] transition-[translate,visibility] duration-300 ease-(--ease)',
        !show && 'invisible translate-y-full',
      )}
    >
      <div className="mx-auto flex max-w-4xl items-center justify-center gap-8">
        <p className="font-heading text-xl font-semibold max-md:hidden">Aapki policy kitna degi?</p>
        <div className="max-md:w-full">
          <UploadButton className="w-full" />
        </div>
      </div>
    </div>
  );
}
