'use client';
import { Check, EyeOff, FileText, FileWarning, ListChecks, type LucideIcon, Umbrella } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ComponentProps, useEffect, useRef, useState } from 'react';
import { morph } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { useCheck } from '@/state/check';
import { Magnetic } from './magnetic';
import { PolicyPage } from './policy-page';
import { Button } from './ui/button';
import { Input } from './ui/input';

export function UploadButton({
  label = 'Upload your policy',
  variant = 'marker',
  className,
}: Pick<ComponentProps<typeof Button>, 'variant' | 'className'> & { label?: string }) {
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
          const files = Array.from(e.target.files ?? []);
          e.target.value = '';
          if (!files.length) return;
          if (useCheck.getState().stage === 'review') return choose(files);
          // Only the activated button travels to the review screen.
          e.target.nextElementSibling?.classList.add('to-progress');
          morph(() => choose(files), 'send');
        }}
      />
      <Button variant={variant} size="xl" className={className} onClick={() => input.current?.click()}>
        {label}
      </Button>
    </Magnetic>
  );
}

/** The whole wait on one screen that never scrolls, from the moment files are chosen to the finished report. */
export function Progress() {
  const { read, done, locked, error, report, retry, reset } = useCheck();
  const router = useRouter();
  const [seconds, setSeconds] = useState(0);
  const stuck = locked !== null || !!error;
  useEffect(() => {
    // Braces matter: newer browsers return a promise here, and React would call it as a cleanup.
    scrollTo({ top: 0, behavior: 'instant' });
  }, []);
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
    <main className="grid w-full max-w-none content-start bg-[linear-gradient(var(--ink)_15rem,var(--desk)_0)] px-4 pt-[clamp(0.25rem,3dvh,3rem)] pb-[clamp(0.5rem,3dvh,3rem)]">
      <section className="panel mx-auto w-full max-w-2xl rounded-xl bg-white px-5 py-[clamp(1rem,3.5dvh,2.25rem)] text-center shadow-xl sm:px-10">
        {stuck ? (
          <Trouble />
        ) : (
          <>
            <PolicyPage
              masked={!!read}
              marks={Math.min(4, Math.floor(share / 22))}
              className="mx-auto mb-[clamp(0.5rem,2.5dvh,1.5rem)] w-36 snug:[zoom:0.6] [@media(max-height:620px)]:hidden"
            />
            <h1 className="text-3xl font-semibold">Checking your policy</h1>
            <p className="mt-1 text-base text-muted-foreground">
              {seconds < 45 ? 'About half a minute.' : 'Long policies take longer. Still working.'}
            </p>
            <div
              className="progress mx-auto mt-5 h-3 max-w-md snug:mt-3 overflow-hidden rounded-full bg-border"
              aria-hidden="true"
            >
              <div
                className="h-full rounded-full bg-pen transition-[width] duration-1000 ease-linear"
                style={{ width: `${share}%` }}
              />
            </div>
            <ul
              className="mt-7 grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-4 snug:mt-4 snug:gap-y-3"
              aria-live="polite"
            >
              {steps.map(([label, Icon, ok]) => (
                <li
                  key={label}
                  className="grid content-start justify-items-center gap-2 leading-tight snug:gap-1 font-medium text-balance"
                >
                  <span
                    className={cn(
                      'grid size-14 snug:size-10 place-items-center rounded-full transition-colors duration-500',
                      ok ? 'bg-pass' : 'bg-desk text-muted-foreground',
                    )}
                    aria-hidden="true"
                  >
                    {ok ? <Check className="size-1/2" /> : <Icon className="size-1/2" strokeWidth={1.9} />}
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
        {read && !stuck && <p className="quiet mt-4">Stopping cannot recall text already sent.</p>}
        {error && locked === null && (
          <Link className="block mt-4" href="/sample">
            Explore the sample report
          </Link>
        )}
        <div className="mt-[clamp(0.25rem,2.5dvh,1.75rem)] flex flex-wrap justify-center gap-3">
          {error && locked === null && read && (
            <Button size="lg" onClick={retry}>
              Try again
            </Button>
          )}
          <Button size="lg" variant={stuck ? 'outline' : 'link'} onClick={reset}>
            {stuck ? 'Choose other files' : 'Stop'}
          </Button>
        </div>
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
      <h1 className="text-3xl font-semibold">
        {locked === null ? 'The check stopped' : 'This PDF is locked'}
      </h1>
      {error && (
        <p role="alert" className="mt-3 text-base font-medium text-bad">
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

export function ReviewFiles() {
  const { files, error, confirm, removeFile, forget } = useCheck();
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    title.current?.focus({ preventScroll: true });
  }, []);
  return (
    <main className="my-10 max-w-xl">
      <h1 ref={title} tabIndex={-1} className="text-3xl font-semibold outline-none">
        Check your documents
      </h1>
      <p className="quiet mt-2">
        Add your schedule for amounts and policy wording for rules. Up to five PDFs.
      </p>
      <section className="card my-6">
        <ul className="divide-y">
          {files.map((file, n) => (
            <li
              key={`${file.name}-${file.size}-${file.lastModified}`}
              className="flex items-center gap-3 py-2"
            >
              <FileText className="shrink-0 text-pen" />
              <span className="flex-1 wrap-anywhere">{file.name}</span>
              <Button
                variant="link"
                className="px-0"
                aria-label={`Remove ${file.name}`}
                onClick={() => removeFile(n)}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
        {error && (
          <p role="alert" className="text-bad">
            {error}
          </p>
        )}
        {files.length < 5 && (
          <UploadButton
            label={files.length ? 'Add another PDF' : 'Choose PDFs'}
            variant="outline"
            className="mt-3 h-11 text-base"
          />
        )}
      </section>
      <p>
        <strong>Before you continue</strong>
      </p>
      <p className="mt-1">
        Your PDF stays in this browser. We send extracted text to an AI provider. It may include medical
        details or names we missed.
      </p>
      <p className="quiet mt-3">This browser saves your PDF and report. Delete both from the report page.</p>
      <div className="row mt-6">
        <Button
          variant="marker"
          className="to-progress"
          size="xl"
          disabled={!files.length}
          onClick={() => morph(confirm, 'send')}
        >
          Analyse policy
        </Button>
        <Button variant="link" onClick={forget}>
          Cancel
        </Button>
      </div>
    </main>
  );
}
