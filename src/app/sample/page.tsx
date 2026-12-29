import { ReportView } from '@/components/report';
import sample from '@/data/sample-report.json';
import type { Report } from '@/lib/facts';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Sample report' };
export default function Page() {
  return <ReportView report={sample as unknown as Report} urls={['/sample-policy.pdf']} />;
}
