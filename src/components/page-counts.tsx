'use client';
import { Analytics, type BeforeSendEvent } from '@vercel/analytics/react';
import { usePathname } from 'next/navigation';
import { countedPage, countedUrl } from '@/lib/counted-page';

const hideReportIds = (event: BeforeSendEvent) => ({ ...event, url: countedUrl(event.url) });

/** Counts page visits without cookies. Never sends a report's id, score or contents. */
export function PageCounts() {
  const page = countedPage(usePathname());
  return <Analytics route={page} path={page} beforeSend={hideReportIds} />;
}
