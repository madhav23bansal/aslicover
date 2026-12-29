import { SavedReport } from '@/components/saved-report';

export const metadata = { title: 'Your report', robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <SavedReport id={(await params).id} />;
}
