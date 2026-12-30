'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { REPO } from '@/lib/site';
import { useReports } from '@/state/reports';
import { Button } from './ui/button';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from './ui/popover';
export function ReportsMenu() {
  const reports = useReports((s) => s.reports);
  if (usePathname() === '/')
    return (
      <a href={REPO} className="font-medium text-white">
        GitHub
      </a>
    );
  if (!reports.length) return null;
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="link" className="h-auto p-0 text-white" />}>
        My reports ({reports.length})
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
  );
}
