import type { Passage } from './facts';

/** Raise this when the questions asked of the AI change, so policies are read again. */
const VERSION = 1;

/** The same policy text always gives the same fingerprint, whatever the file is called. */
export async function fingerprint(passages: Pick<Passage, 'id' | 'text'>[]) {
  const text = JSON.stringify([VERSION, passages.map((p) => [p.id, p.text])]);
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
