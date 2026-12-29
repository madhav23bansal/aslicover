import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/** `pnpm check-ai`: asks the real AI, so it is kept apart from the normal tests. */
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { include: ['tests/live/*.live.ts'], disableConsoleIntercept: true },
});
