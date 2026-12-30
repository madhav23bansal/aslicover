'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useReports } from '@/state/reports';
import { HoldButton } from './hold-button';
import { Button } from './ui/button';

export function CopyQuestions({ text, label = 'Copy questions' }: { text: string; label?: string }) {
  const [state, setState] = useState(label);
  return (
    <Button
      variant="outline"
      className="text-ink"
      onClick={() =>
        navigator.clipboard.writeText(text).then(
          () => {
            setState('Copied');
            setTimeout(() => setState(label), 2000);
          },
          () => setState('Select the text to copy it'),
        )
      }
    >
      {state}
    </Button>
  );
}

export function SavePdf() {
  return (
    <Button variant="outline" onClick={() => window.print()}>
      Print or save as PDF
    </Button>
  );
}

export function DeleteReport({ id }: { id: string }) {
  const router = useRouter();
  const [sure, setSure] = useState(false);
  const [error, setError] = useState('');
  async function remove() {
    try {
      await useReports.getState().remove(id);
      router.push('/');
    } catch {
      setError('The report was not deleted. Try again.');
    }
  }
  return (
    <div className="row">
      {sure ? (
        <>
          <span>Delete this report and its PDF from this browser?</span>
          <Button variant="danger" onClick={remove}>
            Delete report
          </Button>
          <Button variant="outline" onClick={() => setSure(false)}>
            Keep it
          </Button>
        </>
      ) : (
        <HoldButton onHold={remove} onTap={() => setSure(true)}>
          Hold to delete report
        </HoldButton>
      )}
      {error && (
        <span className="font-medium text-bad" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
