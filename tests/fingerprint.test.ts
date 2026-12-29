import { expect, it } from 'vitest';
import { fingerprint } from '../src/lib/fingerprint';

it('recognises the same policy and notices any change', async () => {
  const policy = [
    { id: 'd1p1.1', text: 'Room rent up to Rs 5,000' },
    { id: 'd1p1.2', text: 'Co-pay 10%' },
  ];
  const first = await fingerprint(policy);
  expect(await fingerprint(structuredClone(policy))).toBe(first);
  expect(await fingerprint([policy[0], { ...policy[1], text: 'Co-pay 20%' }])).not.toBe(first);
  expect(await fingerprint([policy[0]])).not.toBe(first);
});
