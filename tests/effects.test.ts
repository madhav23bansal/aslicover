import { globSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('no effect hands React the result of a scroll as its cleanup', () => {
  // Newer browsers return a promise from scrollTo, which crashed the page when a report opened.
  const bad = globSync('src/**/*.tsx').filter((f) =>
    /use(Layout)?Effect\(\s*\(\) =>\s*[^{\s][^;]*scroll\w*\(/.test(readFileSync(f, 'utf8')),
  );
  expect(bad).toEqual([]);
});
