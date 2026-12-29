'use client';
import { useEffect, useRef, useState } from 'react';
import { Button } from './ui/button';

const HOLD_MS = 1100;

/** Holding acts. A tap, or a click from a screen reader, calls `onTap`, so nobody has to hold. */
export function HoldButton({
  children,
  onHold,
  onTap,
}: {
  children: string;
  onHold: () => void;
  onTap: () => void;
}) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const acted = useRef(false);
  useEffect(() => () => clearTimeout(timer.current), []);

  function start() {
    clearTimeout(timer.current);
    acted.current = false;
    setHolding(true);
    timer.current = setTimeout(() => {
      acted.current = true;
      onHold();
    }, HOLD_MS);
  }
  function stop() {
    clearTimeout(timer.current);
    setHolding(false);
  }
  return (
    <Button
      variant="outline"
      className={`hold ${holding ? 'holding' : ''}`}
      style={{ '--hold': `${HOLD_MS}ms` } as React.CSSProperties}
      onPointerDown={(e) => e.button === 0 && start()}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        // Enter would click at once, before it could be held.
        if (e.key === 'Enter') e.preventDefault();
        if (!e.repeat) start();
      }}
      onKeyUp={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        stop();
        if (e.key === 'Enter' && !acted.current) onTap();
      }}
      onBlur={stop}
      onClick={() => !acted.current && onTap()}
    >
      {children}
    </Button>
  );
}
