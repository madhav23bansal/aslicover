'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useCheck } from '@/state/check';
import { useReports } from '@/state/reports';
import { Closing } from './landing/closing';
import { Hero } from './landing/hero';
import { Showcase } from './landing/showcase';
import { Steps } from './landing/steps';
import { TryIt } from './landing/try-it';
import { UploadBar } from './landing/upload-bar';
import { Button } from './ui/button';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from './ui/popover';
import { Progress, ReviewFiles } from './upload';

export function Home() {
  const stage = useCheck((s) => s.stage);
  // Leaving the page ends the upload and forgets the files and passwords.
  useEffect(
    () => () => {
      useCheck.getState().forget();
    },
    [],
  );
  if (stage === 'working') return <Progress />;
  if (stage === 'review')
    return (
      <>
        <ReviewFiles />
        <DropAnywhere />
      </>
    );
  return (
    <main className="w-full max-w-none overflow-x-clip">
      <Hero>
        <Links />
      </Hero>
      <TryIt />
      <Showcase />
      <Steps />
      <Closing />
      <UploadBar />
      <DropAnywhere />
    </main>
  );
}

function Links() {
  const reports = useReports((s) => s.reports);
  return (
    <div className="mt-3 flex flex-wrap short:mt-2 items-center justify-center gap-x-8 gap-y-1">
      <Link href="/sample" className="font-medium text-white">
        See a sample report
      </Link>
      {reports.length > 0 && (
        <Popover>
          <PopoverTrigger render={<Button variant="link" className="h-auto p-0 text-white" />}>
            Your reports ({reports.length})
          </PopoverTrigger>
          <PopoverContent className="w-[min(26rem,calc(100vw-2rem))]">
            <PopoverTitle className="text-xl font-semibold">Your reports</PopoverTitle>
            <ul className="max-h-[50dvh] divide-y overflow-y-auto">
              {reports.map((r) => (
                <li key={r.id} className="flex flex-wrap justify-between gap-x-4 py-2.5 text-base">
                  <Link href={`/report/${r.id}`}>{r.title}</Link>
                  <span className="text-muted-foreground">
                    {new Date(r.createdAt).toLocaleDateString('en-IN', { dateStyle: 'medium' })}
                  </span>
                </li>
              ))}
            </ul>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}

/** Files can be dropped on any part of the page. */
function DropAnywhere() {
  const choose = useCheck((s) => s.choose);
  const [over, setOver] = useState(false);
  useEffect(() => {
    const files = (e: DragEvent) => e.dataTransfer?.types.includes('Files');
    const drag = (e: DragEvent) => {
      if (!files(e)) return;
      e.preventDefault();
      setOver(true);
    };
    const leave = (e: DragEvent) => e.relatedTarget === null && setOver(false);
    const drop = (e: DragEvent) => {
      if (!files(e)) return;
      e.preventDefault();
      setOver(false);
      choose(e.dataTransfer?.files);
    };
    addEventListener('dragover', drag);
    addEventListener('dragleave', leave);
    addEventListener('drop', drop);
    return () => {
      removeEventListener('dragover', drag);
      removeEventListener('dragleave', leave);
      removeEventListener('drop', drop);
    };
  }, [choose]);
  if (!over) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-ink/85 p-6">
      <div className="rounded-xl border-2 border-dashed border-white px-10 py-14 text-center text-3xl font-semibold text-white">
        Drop your policy PDFs
      </div>
    </div>
  );
}
