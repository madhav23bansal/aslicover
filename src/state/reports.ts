import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Report } from '@/lib/facts';
import { dropFiles, forgetOldReport, oldReports, putFiles } from '@/lib/files';

export type Saved = { id: string; createdAt: number; title: string; report: Report };
type Reports = {
  /** False until localStorage has been read. */
  ready: boolean;
  reports: Saved[];
  /** Reports the browser had no room for. They last until the tab closes. */
  unsaved: string[];
  add: (report: Report, files: File[], passwords: string[]) => Promise<string>;
  remove: (id: string) => Promise<void>;
};

const KEY = 'aslicover-reports';
const titleOf = ({ profile }: Report) =>
  [profile.insurer, profile.product].filter(Boolean).join(' ') || 'Health policy';

/** The visitor's reports, saved in their own browser. Nothing here reaches a server. */
export const useReports = create<Reports>()(
  persist(
    (set) => ({
      ready: false,
      reports: [],
      unsaved: [],
      add: async (report, files, passwords) => {
        const id = crypto.randomUUID();
        await putFiles(id, files, passwords);
        try {
          set((s) => ({
            reports: [{ id, createdAt: Date.now(), title: titleOf(report), report }, ...s.reports],
          }));
        } catch {
          // The report is on screen, but localStorage was full or switched off.
          noteUnsaved(id);
        }
        return id;
      },
      remove: async (id) => {
        await dropFiles(id);
        set((s) => ({
          reports: s.reports.filter((r) => r.id !== id),
          unsaved: s.unsaved.filter((x) => x !== id),
        }));
      },
    }),
    {
      name: KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ reports: s.reports.filter((r) => !s.unsaved.includes(r.id)) }),
      // A report that didn't fit must survive another tab saving one.
      merge: (saved, now) => ({
        ...now,
        reports: [
          ...now.reports.filter((r) => now.unsaved.includes(r.id)),
          ...((saved as Reports | undefined)?.reports ?? []),
        ],
      }),
      // The server has no localStorage, so the page reads it once it is in the browser.
      skipHydration: true,
    },
  ),
);
function noteUnsaved(id: string) {
  try {
    useReports.setState((s) => ({ unsaved: [...s.unsaved, id] }));
  } catch {
    // Storage is switched off. The state itself was still updated.
  }
}

/** Reads saved reports, brings over older ones, and keeps open tabs in step. */
export function loadReports() {
  (async () => {
    await useReports.persist.rehydrate();
    for (const old of await oldReports()) {
      const have = useReports.getState().reports.some((r) => r.id === old.id);
      if (!have)
        useReports.setState((s) => ({
          reports: [...s.reports, old].sort((a, b) => b.createdAt - a.createdAt),
        }));
      await forgetOldReport(old.id);
    }
  })()
    .catch(() => {})
    .finally(() => {
      try {
        useReports.setState({ ready: true });
      } catch {
        // Storage is switched off. The state itself was still updated.
      }
    });
  const sync = (e: StorageEvent) => {
    if (e.key === KEY) useReports.persist.rehydrate();
  };
  addEventListener('storage', sync);
  return () => removeEventListener('storage', sync);
}
