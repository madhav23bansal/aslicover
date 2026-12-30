import { expect, test } from 'vitest';
import { useCheck } from '../src/state/check';

test('files wait for confirmation, allow removal and reject excess files', () => {
  const get = useCheck.getState;
  const pdf = new File(['sample'], 'policy.pdf');
  get().choose([pdf]);
  expect(get().stage).toBe('review');
  expect(get().read).toBeNull();
  get().choose([pdf]);
  expect(get().files).toHaveLength(1);
  get().choose(Array.from({ length: 5 }, (_, i) => new File(['test'], `file-${i}.pdf`)));
  expect(get().error).toContain('five');
  expect(get().files).toHaveLength(1);
  get().removeFile(0);
  expect(get().files).toEqual([]);
  get().choose([pdf]);
  get().forget();
  expect(get().stage).toBe('choose');
  expect(get().files).toEqual([]);
});
