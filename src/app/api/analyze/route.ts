import { z } from 'zod';
import { explainError } from '@/lib/ai';
import { extract } from '@/lib/extract';
import { blocked, notAPolicy, readJson } from '@/lib/guard';
import { redact } from '@/lib/redact';

export const maxDuration = 300;
const body = z.object({
  docs: z
    .array(z.object({ name: z.string().max(300), pages: z.number().int().positive() }))
    .min(1)
    .max(5),
  passages: z
    .array(
      z.object({
        id: z.string().regex(/^d\d+p\d+\.\d+$/),
        doc: z.number().int().min(0).max(4),
        page: z.number().int().positive(),
        text: z.string().max(5000),
      }),
    )
    .min(1)
    .max(20000),
});

/** Sends the masked text to the AI and streams progress as one JSON object per line. Nothing is stored. */
export async function POST(req: Request) {
  const no = blocked(req);
  if (no) return no;
  const input = body.safeParse(await readJson(req));
  if (!input.success) return Response.json({ error: 'Upload your policy again.' }, { status: 400 });
  const wrong = notAPolicy(input.data.passages);
  if (wrong) return wrong;
  const { passages } = redact(input.data.passages);
  const enc = new TextEncoder();
  const abort = new AbortController();
  const stream = new ReadableStream({
    async start(ctl) {
      const send = (o: object) => {
        if (!abort.signal.aborted) ctl.enqueue(enc.encode(`${JSON.stringify(o)}\n`));
      };
      // Tells the browser at once that the check is under way, and keeps slow connections open.
      send({});
      const beat = setInterval(() => send({}), 10_000);
      try {
        send({ found: await extract(input.data.docs, passages, (step) => send({ step }), abort.signal) });
      } catch (e) {
        if (!abort.signal.aborted) send({ error: explainError(e) });
      } finally {
        clearInterval(beat);
      }
      if (!abort.signal.aborted) ctl.close();
    },
    cancel: () => abort.abort(),
  });
  return new Response(stream, {
    headers: {
      'content-type': 'application/x-ndjson',
      'cache-control': 'no-store',
      'x-accel-buffering': 'no',
    },
  });
}
