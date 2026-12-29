import type { Report } from './facts';
import { setPassword } from './pdf-view';

/**
 * The visitor's PDFs, kept in their own browser. They go in IndexedDB because localStorage holds
 * about 5 MB in all, which one policy can fill.
 */
type Row = { id: string; files: Blob[]; report?: Report; createdAt?: number; title?: string };

function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('aslicover', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('reports', { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function run<T>(mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest<T>) {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('reports', mode);
      const req = act(tx.objectStore('reports'));
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

/** One address per file, kept while the tab is open so a page is never opened twice. */
const urls = new Map<string, string>();
export function fileUrl(id: string, n: number, file: Blob) {
  const key = `${id}/${n}`;
  const url = urls.get(key) ?? URL.createObjectURL(file);
  urls.set(key, url);
  return url;
}

/** Private windows can refuse storage. The PDFs then last until the tab closes. */
const memory = new Map<string, Blob[]>();
export async function putFiles(id: string, chosen: Blob[], passwords: string[]) {
  // A file can claim to be a web page. Saved as a PDF, a browser will never run it as one.
  const files = chosen.map((f) => f.slice(0, f.size, 'application/pdf'));
  files.forEach((f, n) => {
    setPassword(fileUrl(id, n, f), passwords[n] ?? '');
  });
  await run('readwrite', (s) => s.put({ id, files } satisfies Row)).catch(() => memory.set(id, files));
}
export const getFiles = async (id: string): Promise<Blob[]> =>
  memory.get(id) ??
  (await run<Row | undefined>('readonly', (s) => s.get(id)).catch(() => undefined))?.files ??
  [];
export async function dropFiles(id: string) {
  if (!memory.delete(id)) await run('readwrite', (s) => s.delete(id));
}

/** Reports saved before they moved to localStorage sit beside their PDFs. */
export const oldReports = async () =>
  (await run<Row[]>('readonly', (s) => s.getAll()).catch(() => [])).flatMap((r) =>
    r.report
      ? [{ id: r.id, report: r.report, createdAt: r.createdAt ?? 0, title: r.title ?? 'Health policy' }]
      : [],
  );
export async function forgetOldReport(id: string) {
  const files = await getFiles(id);
  await run('readwrite', (s) => s.put({ id, files } satisfies Row));
}
