import { expect, it } from 'vitest';
import { countedPage, countedUrl } from '../src/lib/counted-page';

it('never lets analytics see which report was opened', () => {
  expect(countedPage('/report/abc-123')).toBe('/report');
  expect(countedUrl('https://aslicover.vercel.app/report/abc-123?tab=x#money')).toBe(
    'https://aslicover.vercel.app/report',
  );
});
it('keeps ordinary pages', () => {
  expect(countedUrl('https://aslicover.vercel.app/?name=x')).toBe('https://aslicover.vercel.app/');
  expect(countedPage('/sample')).toBe('/sample');
});
