import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ask, explainError, MODELS } from '../src/lib/ai';
import { blocked } from '../src/lib/guard';

let server: Server | undefined;
afterEach(() => {
  server?.close();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

type Reply = { status?: number; text?: string; finish?: string; hang?: boolean; wait?: number };
/** A stand-in for the AI provider. Returns the models it was asked for. */
async function fake(reply: (model: string) => Reply) {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const asked: string[] = [];
  server = createServer(async (req, res) => {
    let raw = '';
    for await (const c of req) raw += c;
    const { model } = JSON.parse(raw);
    asked.push(model);
    const r = reply(model);
    if (r.status) {
      res.writeHead(r.status, { 'content-type': 'application/json' }).end('{"error":{"message":"no"}}');
      return;
    }
    const chunk = (delta: object, finish_reason: string | null) =>
      res.write(`data: ${JSON.stringify({ id: 'x', choices: [{ index: 0, delta, finish_reason }] })}\n\n`);
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    if (r.wait) await new Promise((go) => setTimeout(go, r.wait));
    chunk({ content: r.text }, null);
    if (r.hang) return;
    chunk({}, r.finish ?? 'stop');
    res.end('data: [DONE]\n\n');
  });
  await new Promise<void>((done) => server?.listen(0, '127.0.0.1', done));
  vi.stubEnv('AI_API_KEY', 'secret-value');
  vi.stubEnv('AI_BASE_URL', `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`);
  return asked;
}
const question = { system: 's', documents: 'd', task: 't', schema: z.object({ limit: z.number() }) };
const failure = () => ask(question).then(() => 'worked', explainError);

describe('asking the AI', () => {
  it('has a backup from a different company', () => {
    expect(new Set(MODELS.map((m) => m.split('-')[0])).size).toBe(MODELS.length);
  });
  it('reads the answer from the first model', async () => {
    const asked = await fake(() => ({ text: 'Sure:\n```json\n{"limit":5000}\n```' }));
    expect(await ask(question)).toEqual({ limit: 5000 });
    expect(asked).toEqual([MODELS[0]]);
  });
  it('moves to the second model when the first is busy or answers badly', async () => {
    for (const bad of [{ status: 429 }, { status: 500 }, { text: '{"lim' }, { text: '{"limit":"no"}' }]) {
      const asked = await fake((m) => (m === MODELS[0] ? bad : { text: '{"limit":7}' }));
      expect(await ask(question)).toEqual({ limit: 7 });
      expect(asked).toEqual([...MODELS]);
      server?.close();
    }
  });
  it('asks the backup too when a model goes quiet, and gives up politely when both do', async () => {
    const asked = await fake((m) =>
      m === MODELS[0] ? { text: '{"li', hang: true } : { text: '{"limit":9}' },
    );
    expect(await ask({ ...question, slowMs: 100 })).toEqual({ limit: 9 });
    expect(asked).toEqual([...MODELS]);
    server?.closeAllConnections();
    server?.close();
    const both = await fake(() => ({ text: '', hang: true }));
    const gaveUp = ask({ ...question, slowMs: 50, deadMs: 200 }).then(() => 'worked', explainError);
    expect(await gaveUp).toContain('busy');
    expect(both).toEqual([...MODELS]);
    server?.closeAllConnections();
  });
  it('keeps the first model when it was only slow', async () => {
    const asked = await fake((m) =>
      m === MODELS[0] ? { text: '{"limit":1}', wait: 250 } : { hang: true, text: '' },
    );
    expect(await ask({ ...question, slowMs: 100 })).toEqual({ limit: 1 });
    expect(asked).toEqual([...MODELS]);
    server?.closeAllConnections();
  });
  it('explains failures without technical detail or the key', async () => {
    await fake(() => ({ status: 429 }));
    expect(await failure()).toContain('busy');
    server?.close();
    const asked = await fake(() => ({ status: 401 }));
    expect(await failure()).toBe('This site can’t reach its AI right now.');
    expect(asked).toHaveLength(1);
    server?.close();
    await fake(() => ({ text: '{', finish: 'length' }));
    expect(await failure()).toContain('too long');
    vi.stubEnv('AI_API_KEY', '');
    expect(await failure()).toBe('This site isn’t set up to check policies yet.');
  });
});

describe('who may start a check', () => {
  const req = (headers: Record<string, string>) =>
    new Request('https://aslicover.example/api/analyze', { method: 'POST', headers });
  const ok = { host: 'aslicover.example', origin: 'https://aslicover.example' };
  it('accepts its own pages only', () => {
    expect(blocked(req({ ...ok, 'x-forwarded-for': '1.1.1.1' }))).toBeNull();
    expect(blocked(req({ ...ok, origin: 'https://evil.example' }))?.status).toBe(403);
    expect(blocked(req({ host: 'aslicover.example' }))?.status).toBe(403);
    expect(blocked(req({ ...ok, 'content-length': '9000000' }))?.status).toBe(413);
  });
  it('limits each visitor to ten checks an hour', () => {
    const from = (ip: string, at: number) => blocked(req({ ...ok, 'x-forwarded-for': ip }), at)?.status;
    for (let n = 0; n < 10; n++) expect(from('2.2.2.2', n)).toBeUndefined();
    expect(from('2.2.2.2', 11)).toBe(429);
    expect(from('3.3.3.3', 11)).toBeUndefined();
    expect(from('2.2.2.2', 3_700_000)).toBeUndefined();
  });
});
