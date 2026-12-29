'use client';
import { MotionConfig } from 'motion/react';
import { useEffect } from 'react';
import { loadReports } from '@/state/reports';

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => loadReports(), []);
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
