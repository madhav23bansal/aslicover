'use client';
import { Check, EyeOff, FileText, FileWarning, ListChecks, type LucideIcon, Umbrella } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type ComponentProps, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { useCheck } from '@/state/check';
import { Magnetic } from './magnetic';
import { PolicyPage } from './policy-page';
import { Button } from './ui/button';
import { Input } from './ui/input';

export function UploadButton({
  variant = 'marker',
  className,
}: Pick<ComponentProps<typeof Button>, 'variant' | 'className'>) {
  const input = useRef<HTMLInputElement>(null);
  const choose = useCheck((s) => s.choose);
  return (
    <Magnetic className="inline-block max-md:block">
      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        hidden
        onChange={(e) => {
          // Only the button that was used travels, because two can't share a name.
          e.target.nextElementSibling?.classList.add('to-progress');
          choose(e.target.files);
          e.target.value = '';
        }}
      />
      <Button variant={variant} size="xl" className={className} onClick={() => input.current?.click()}>
        Upload your policy
      </Button>
    </Magnetic>
  );
}

/** Shown beside every upload button, because the check starts as soon as files are chosen. */
export const SendNote = ({ className }: { className?: string }) => (
  <p className={cn('text-center text-sm text-balance', className)}>
    We don’t sell insurance. We hide the names and IDs we spot. The rest, health details too, goes to Google’s
    Gemini through the AI provider.
  </p>
);

/** The whole wait on one screen, from the moment files are chosen to the finished report. */
export function Progress() {
  const { files, read, done, locked, error, report, retry, reset } = useCheck();
  const router = useRouter();
  const [seconds, setSeconds] = useState(0);
  const stuck = locked !== null || !!error;
  useEffect(() => scrollTo({ top: 0, behavior: 'instant' }), []);
  useEffect(() => {
    if (report) router.push(`/report/${report}`);
  }, [report, router]);
  useEffect(() => {
    if (stuck) return;
    setSeconds(0);
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [stuck]);

  const pages = read?.docs.reduce((n, d) => n + d.pages, 0) ?? 0;
  const steps: [string, LucideIcon, boolean][] = [
    [read ? `${pages} ${pages === 1 ? 'page' : 'pages'} read` : 'Reading pages', FileText, !!read],
    [
      read
        ? read.hidden
          ? `${read.hidden} personal details hidden`
          : 'No names or IDs spotted'
        : 'Hiding names',
      EyeOff,
      !!read,
    ],
    ['Cover and limits', Umbrella, done.includes('cover')],
    ['Waits and add-ons', ListChecks, done.includes('features')],
  ];
  const share = !read
    ? 6
    : done.length === 2
      ? 100
      : Math.max(12 + done.length * 42, 12 + 80 * (1 - Math.exp(-seconds / 18)));
  return (
    <main className="grid w-full max-w-none content-start bg-[linear-gradient(var(--ink)_15rem,var(--desk)_0)] px-4 pt-6 pb-12 sm:pt-12">
      <section className="panel mx-auto w-full max-w-2xl rounded-xl bg-white px-5 py-9 text-center shadow-xl sm:px-10">
        {stuck ? (
          <Trouble />
        ) : (
          <>
            <PolicyPage
              masked={!!read}
              marks={Math.min(4, Math.floor(share / 22))}
              className="mx-auto mb-6 w-36"
            />
            <h1 className="text-4xl font-semibold">Checking your policy</h1>
            <p className="mt-1 text-lg text-muted-foreground">
              {seconds < 45 ? 'About half a minute.' : 'Long policies take longer. Still working.'}
            </p>
            <div
              className="progress mx-auto mt-5 h-3 max-w-md overflow-hidden rounded-full bg-border"
              aria-hidden="true"
            >
              <div
                className="h-full rounded-full bg-pen transition-[width] duration-1000 ease-linear"
                style={{ width: `${share}%` }}
              />
            </div>
            <ul className="mt-7 grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-4" aria-live="polite">
              {steps.map(([label, Icon, ok]) => (
                <li
                  key={label}
                  className="grid justify-items-center gap-2 leading-tight font-medium text-balance"
                >
                  <span
                    className={cn(
                      'grid size-14 place-items-center rounded-full transition-colors duration-500',
                      ok ? 'bg-pass' : 'bg-desk text-muted-foreground',
                    )}
                    aria-hidden="true"
                  >
                    {ok ? <Check className="size-7" /> : <Icon className="size-7" strokeWidth={1.9} />}
                  </span>
                  <span className={cn(!ok && 'text-muted-foreground')}>
                    {label}
                    {ok && <span className="sr-only">: done</span>}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          {error && locked === null && read && (
            <Button size="lg" onClick={retry}>
              Try again
            </Button>
          )}
          <Button size="lg" variant={stuck ? 'outline' : 'link'} onClick={reset}>
            {stuck ? 'Choose other files' : 'Stop'}
          </Button>
        </div>
        {!stuck && files.length === 1 && (
          <p className="mt-2 text-base text-muted-foreground">
            Add the schedule and the full wording together for the best result.
          </p>
        )}
      </section>
    </main>
  );
}

/** Whatever stopped the check: a password, a file that can't be read, or the AI. */
function Trouble() {
  const { locked, files, error, unlock } = useCheck();
  return (
    <>
      <FileWarning className="mx-auto mb-4 size-14" strokeWidth={1.6} aria-hidden="true" />
      <h1 className="text-4xl font-semibold">
        {locked === null ? 'The check stopped' : 'This PDF is locked'}
      </h1>
      {error && (
        <p role="alert" className="mt-3 text-lg font-medium text-bad">
          {error}
        </p>
      )}
      {locked !== null && (
        <form
          className="mx-auto mt-5 grid max-w-md gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            unlock(String(new FormData(e.currentTarget).get('password') ?? ''));
          }}
        >
          <label htmlFor="pw" className="font-medium break-words">
            Password for {files[locked]?.name}
          </label>
          <div className="flex gap-2">
            <Input id="pw" name="password" type="password" autoComplete="off" autoFocus />
            <Button type="submit">Open file</Button>
          </div>
          <p className="text-muted-foreground">
            Your insurer’s email usually explains the password. It is never saved or sent.
          </p>
        </form>
      )}
    </>
  );
}
