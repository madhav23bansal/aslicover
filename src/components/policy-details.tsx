'use client';
import { ChevronRight, Search, X } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import type { Group, Place } from '@/state/view';
import { StatusMark } from './art';
import { CheckIcon } from './check-icon';
import { PdfPage } from './pdf-page';
import { CopyQuestions } from './report-actions';
import type { Finding } from './report-body';
import { Button } from './ui/button';
import { NativeSelect, NativeSelectOption } from './ui/native-select';

const topics: Record<Group, string> = {
  bill: 'Hospital bills',
  cover: 'Cover & bonus',
  waiting: 'Waiting periods',
  extras: 'Other benefits',
  insurer: 'Insurer',
};

export function PolicyDetails({ findings, show }: { findings: Finding[]; show: (f: Finding) => void }) {
  const [topic, choose] = useState<Group>('bill');
  const [search, query] = useState('');
  const term = search.trim().toLowerCase().replace(/[-\s]/g, '');
  const visible = findings.filter((f) =>
    term
      ? [f.title, f.says, topics[f.group], f.quote].some((s) =>
          s.toLowerCase().replace(/[-\s]/g, '').includes(term),
        )
      : f.group === topic,
  );
  const groups = Object.entries(topics);
  return (
    <section className="mx-auto max-w-5xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-3xl font-semibold">Policy details</h2>
        <div className="relative w-full sm:w-80">
          <Search className="absolute top-3 left-3 size-5 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            aria-label="Search all policy terms"
            placeholder="Search all terms, e.g. co-pay"
            className="h-11 w-full rounded-lg border border-input bg-white pr-3 pl-10"
            value={search}
            onChange={(e) => query(e.target.value)}
          />
        </div>
      </div>
      {term ? (
        <div className="mb-3 flex items-center justify-between">
          <p role="status">
            {visible.length} {visible.length === 1 ? 'match' : 'matches'} across all topics
          </p>
          <Button variant="link" onClick={() => query('')}>
            Clear search
          </Button>
        </div>
      ) : (
        <>
          <div className="mb-4 hidden flex-wrap gap-6 md:flex">
            {groups.map(([key, label]) => (
              <button
                key={key}
                type="button"
                className="min-h-11 border-b-[3px] border-transparent font-medium text-muted-foreground hover:text-ink aria-pressed:border-pen aria-pressed:text-pen"
                aria-pressed={key === topic}
                onClick={() => choose(key as Group)}
              >
                {label}
              </button>
            ))}
          </div>
          <NativeSelect
            className="mb-4 w-full bg-white md:hidden [&_select]:h-11 [&_select]:text-base"
            value={topic}
            aria-label="Topic"
            onChange={(e) => choose(e.target.value as Group)}
          >
            {groups.map(([key, label]) => (
              <NativeSelectOption key={key} value={key}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </>
      )}
      <ul className="overflow-hidden rounded-xl border bg-white divide-y">
        {visible.map((f) => (
          <li key={f.id}>
            <button
              type="button"
              id={`finding-${f.id}`}
              aria-haspopup="dialog"
              className="term-row"
              onClick={() => show(f)}
            >
              <CheckIcon id={f.id} group={f.group} status={f.status} className="size-10" />
              <strong>{f.title}</strong>
              <span className="term-value">
                {f.status === 'unknown' && !f.quote
                  ? f.group === 'insurer'
                    ? 'No insurer data'
                    : 'Ask your insurer to confirm'
                  : f.says}
              </span>
              <StatusMark status={f.status} />
              <ChevronRight aria-hidden="true" className="size-5 text-muted-foreground" />
            </button>
          </li>
        ))}
        {!visible.length && <li className="p-8 text-center">Try a shorter term like “room” or “bonus”.</li>}
      </ul>
    </section>
  );
}

export function ClauseDialog({
  f,
  files,
  onRead,
  onDismiss,
  question,
}: {
  f: Finding;
  files: { name: string; url: string }[];
  onRead: (at: Place) => void;
  onDismiss: () => void;
  question?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [page, setPage] = useState(0);
  const mark = f.marks[page];
  const file = mark && files[mark.doc];
  const ask =
    question ?? `Could you confirm my policy’s terms for ${f.title.toLowerCase()} and the relevant page?`;
  useLayoutEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby="clause-heading" className="clause-dialog" onClose={onDismiss}>
      <header className="flex items-center justify-between gap-3 border-b px-5 py-3">
        <div className="flex items-center gap-3">
          <CheckIcon id={f.id} group={f.group} status={f.status} />
          <h2 id="clause-heading" className="text-2xl font-semibold">
            {f.title}
          </h2>
        </div>
        <Button
          variant="ghost"
          aria-label="Close details"
          className="size-11 p-0"
          onClick={() => ref.current?.close()}
        >
          <X className="size-6!" />
        </Button>
      </header>
      <div className="overflow-y-auto overscroll-contain p-5 sm:p-7">
        <StatusMark status={f.status} />
        <p className="mt-1 text-2xl leading-tight font-semibold">{f.says}</p>
        {f.why && f.why !== f.says && <p className="mt-2 leading-snug">{f.why}</p>}
        {f.action && <p className="my-3 text-muted-foreground">{f.action}</p>}
        {f.group !== 'insurer' && f.status !== 'pass' && (
          <div className="mt-3">
            <CopyQuestions label="Copy question for insurer" text={ask} />
          </div>
        )}
        {f.quote && <blockquote className={`quote quote-${f.status} mt-5!`}>{f.quote}</blockquote>}
        {mark && file?.url ? (
          <div className="mt-3">
            <div className="proof-head">
              <div className="proof-pages">
                {f.marks.map((m, n) => (
                  <Button
                    key={`${m.doc}-${m.page}-${m.boxes[0]?.join()}`}
                    variant="outline"
                    className="px-3 aria-pressed:bg-partly"
                    aria-pressed={page === n}
                    onClick={() => setPage(n)}
                  >
                    {files.length > 1 ? `File ${m.doc + 1} · ` : ''}Page {m.page}
                  </Button>
                ))}
              </div>
              <Button variant="link" className="px-0" onClick={() => onRead(mark)}>
                Read full policy
              </Button>
            </div>
            <PdfPage
              url={file.url}
              mark={mark}
              status={f.status}
              label={`${f.title}, page ${mark.page}`}
              onOpen={() => onRead(mark)}
            />
          </div>
        ) : (
          f.proof.length > 0 && <p className="quiet">{f.proof[0].where}</p>
        )}
        {f.source && (
          <p className="mt-5 text-sm text-muted-foreground">
            Reference · <a href={f.source.url}>{f.source.label}</a>
          </p>
        )}
      </div>
    </dialog>
  );
}
