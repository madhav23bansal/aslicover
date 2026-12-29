import { create } from 'zustand';

export type Place = { doc: number; page: number };
export type Group = 'bill' | 'cover' | 'waiting' | 'extras' | 'insurer';
type View = {
  tab: string;
  group: Group | null;
  /** The finding whose proof is showing. */
  finding: string;
  /** Where the full policy is open, if it is. */
  reading: Place | null;
  /** Gaps the visitor has imagined fixing. */
  fixed: string[];
  toggleFix: (id: string) => void;
};

const START = { tab: 'summary', group: 'bill' as Group | null, finding: '', reading: null, fixed: [] };

/** What the reader has open in a report. It starts fresh with every report. */
export const useView = create<View>()((set) => ({
  ...START,
  toggleFix: (id) =>
    set((s) => ({ fixed: s.fixed.includes(id) ? s.fixed.filter((x) => x !== id) : [...s.fixed, id] })),
}));
export const resetView = (finding: string) => useView.setState({ ...START, finding });
