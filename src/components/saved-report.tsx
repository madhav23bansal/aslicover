'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { fileUrl, getFiles } from '@/lib/files';
import { useReports } from '@/state/reports';
import { ReportView } from './report';
import { Button } from './ui/button';

/** The report's outline, in the places its real parts will take. */
function Waiting() {
  return (
    <main className="waiting" aria-busy="true">
      <p className="sr-only">Opening your report</p>
      <section className="summary" aria-hidden="true">
        <i style={{ width: '16rem', height: '1.2rem' }} />
        <i style={{ width: '11rem', height: '2.4rem' }} />
        <i style={{ width: '6rem', height: '4.4rem' }} />
        <i style={{ width: '42.5rem', height: '1.3rem' }} />
        <i style={{ width: '30rem', height: '1.2rem' }} />
      </section>
      <div className="card" aria-hidden="true">
        {[46, 72, 64, 80, 58, 70].map((w) => (
          <i key={w} style={{ width: `${w}%` }} />
        ))}
      </div>
    </main>
  );
}

/** Opens a report from this browser. */
export function SavedReport({ id }: { id: string }) {
  const ready = useReports((s) => s.ready);
  const saved = useReports((s) => s.reports.find((r) => r.id === id));
  const unsaved = useReports((s) => s.unsaved.includes(id));
  const [files, setFiles] = useState<Blob[] | null>(null);
  useEffect(() => {
    if (saved) getFiles(id).then(setFiles);
  }, [id, saved]);
  if (saved && files)
    return (
      <ReportView
        report={saved.report}
        id={id}
        unsaved={unsaved}
        urls={files.map((f, n) => fileUrl(id, n, f))}
      />
    );
  if (saved || !ready) return <Waiting />;
  return (
    <main className="missing">
      <h1>This report isn’t in this browser</h1>
      <p>Reports stay in the browser that made them. Upload the policy again to get a new one.</p>
      <Button size="lg" nativeButton={false} render={<Link href="/" />}>
        Check a policy
      </Button>
    </main>
  );
}
