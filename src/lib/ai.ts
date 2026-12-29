import OpenAI from 'openai';
import { z } from 'zod';

/**
 * The first model does the work. It starts answering within seconds, so silence soon shows that something is wrong.
 * The second, from another company, then helps.
 */
export const MODELS = ['claude-sonnet-5-6', 'gemini-4-hydrogen-medium'] as const;
/** Set AI_MODELS (comma separated) if your provider uses other names. */
const models = () => {
  const own = (process.env.AI_MODELS ?? '').split(',').map((m) => m.trim());
  return own.some(Boolean) ? own.filter(Boolean) : [...MODELS];
};
/** Far more than a full answer needs. Stops a hostile document from running up a bill. */
const MAX_ANSWER_TOKENS = 32_000;
const MAX_ANSWER_CHARS = 200_000;
/** When a model has said nothing for this long, the next one starts too and the first good answer wins. */
const SLOW_MS = 15_000;
/** Give up on a model after this long without a word. */
const DEAD_MS = 90_000;
class Stalled extends Error {
  name = 'Stalled';
}

/** An error whose message is safe and useful to show. */
export class AiError extends Error {}
const BUSY = 'The checker is busy right now. Wait a minute, then try again.';

type Ask<T extends z.ZodType> = {
  system: string;
  documents: string;
  task: string;
  schema: T;
  signal?: AbortSignal;
  /** Only tests change these. */
  slowMs?: number;
  deadMs?: number;
};

/** Some models wrap their JSON in a code fence or a sentence. */
const onlyJson = (text: string) => text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);

/** Sends one question about the documents to the AI provider and returns an answer that matches the schema. */
export async function ask<T extends z.ZodType>(req: Ask<T>): Promise<z.infer<T>> {
  const apiKey = process.env.AI_API_KEY?.trim();
  const baseURL = process.env.AI_BASE_URL?.trim();
  if (!apiKey || !baseURL) {
    console.error('Set AI_API_KEY and AI_BASE_URL.');
    throw new AiError('This site isn’t set up to check policies yet.');
  }
  const client = new OpenAI({
    apiKey,
    baseURL,
    organization: null,
    project: null,
    timeout: 200_000,
    maxRetries: 0,
  });
  return race(models(), client, req);
}

/** Asks the models one after another, overlapping when one is slow. The first good answer ends the rest. */
function race<T extends z.ZodType>(list: string[], client: OpenAI, req: Ask<T>): Promise<z.infer<T>> {
  const { slowMs = SLOW_MS, deadMs = DEAD_MS } = req;
  const over = new AbortController();
  const signal = req.signal ? AbortSignal.any([req.signal, over.signal]) : over.signal;
  return new Promise<z.infer<T>>((resolve, reject) => {
    let next = 0;
    let running = 0;
    const finish = (end: () => void) => {
      end();
      over.abort();
    };
    const start = () => {
      const model = list[next++];
      const mine = next;
      const began = Date.now();
      const secs = () => `${((Date.now() - began) / 1000).toFixed(1)}s`;
      let first = '';
      running++;
      // Only the newest model may call for help, so each one is started once.
      const help = () => {
        if (over.signal.aborted || mine !== next || next >= list.length) return;
        console.warn(`${model} went quiet, also asking ${list[next]}`);
        start();
      };
      let timer = setTimeout(help, slowMs);
      const heard = () => {
        first ||= secs();
        clearTimeout(timer);
        timer = setTimeout(help, slowMs);
      };
      run(client, model, { ...req, signal }, deadMs, heard)
        .then((text) => req.schema.parse(JSON.parse(onlyJson(text))) as z.infer<T>)
        .then(
          (answer) => {
            if (over.signal.aborted) return;
            console.info(`${model} answered: first word ${first}, done ${secs()}`);
            finish(() => resolve(answer));
          },
          (e) => {
            running--;
            if (over.signal.aborted) return;
            if (req.signal?.aborted || !canRetry(e)) return finish(() => reject(e));
            console.warn(`${model} failed (${reason(e)}) after ${secs()}`);
            if (mine === next && next < list.length) start();
            else if (!running) finish(() => reject(e));
          },
        )
        .finally(() => clearTimeout(timer));
    };
    start();
  });
}

/** A bad key fails the same way on every model. Anything else may work on the next one. */
const canRetry = (e: unknown) => !(e instanceof OpenAI.APIError && (e.status === 401 || e.status === 403));
/** For the server log. Never includes the policy or the answer. */
const reason = (e: unknown) =>
  e instanceof OpenAI.APIError ? `status ${e.status ?? 'none'}` : e instanceof Error ? e.name : 'unknown';

async function run(
  client: OpenAI,
  model: string,
  { system, documents, task, schema, signal }: Ask<z.ZodType>,
  deadMs: number,
  onWord: () => void,
) {
  const stall = new AbortController();
  let timer = setTimeout(() => stall.abort(), deadMs);
  const heard = () => {
    clearTimeout(timer);
    timer = setTimeout(() => stall.abort(), deadMs);
    onWord();
  };
  const stop = signal ? AbortSignal.any([signal, stall.signal]) : stall.signal;
  const { $schema: _, ...json } = z.toJSONSchema(schema) as Record<string, unknown>;
  let text = '';
  let finish: string | null = null;
  try {
    const stream = await client.chat.completions.create(
      {
        model,
        stream: true,
        max_tokens: MAX_ANSWER_TOKENS,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: `<documents>\n${documents}\n</documents>\n\n${task}` },
        ],
        response_format: { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema: json } },
      },
      { signal: stop },
    );
    for await (const chunk of stream) {
      heard();
      const choice = chunk.choices?.[0];
      text += choice?.delta?.content ?? '';
      finish = choice?.finish_reason ?? finish;
      if (text.length > MAX_ANSWER_CHARS) {
        stream.controller.abort();
        throw new AiError('The AI’s answer could not be read. Try again.');
      }
    }
  } catch (e) {
    if (stall.signal.aborted && !signal?.aborted) throw new Stalled();
    throw e;
  } finally {
    clearTimeout(timer);
  }
  // An aborted stream can also end quietly.
  if (stall.signal.aborted && !signal?.aborted) throw new Stalled();
  if (finish === 'length')
    throw new AiError('This policy is too long to check in one go. Upload fewer files.');
  if (finish === 'content_filter') throw new AiError('The AI declined to read this document.');
  return text;
}

/** Turns any failure into one sentence for the visitor. The cause goes to the server log. */
export function explainError(e: unknown): string {
  console.error(`Check failed: ${e instanceof AiError ? e.message : reason(e)}`);
  if (e instanceof AiError) return e.message;
  if (e instanceof Stalled) return BUSY;
  if (e instanceof OpenAI.APIError)
    return e.status === 401 || e.status === 403 ? 'This site can’t reach its AI right now.' : BUSY;
  return 'The AI’s answer could not be read. Try again.';
}
