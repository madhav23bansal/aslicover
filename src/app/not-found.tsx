import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <main className="missing">
      <h1>There is nothing at this address</h1>
      <p>Check the link, or start with your policy.</p>
      <Button size="lg" nativeButton={false} render={<Link href="/" />}>
        Check a policy
      </Button>
    </main>
  );
}
