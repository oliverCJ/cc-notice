import { expect, test } from 'vitest';
import { resolvePetReaction } from './petReaction';

test('a character can substitute its own gestures without mutating the shared notification', () => {
  const rule = { action: 'wag', expression: 'curious', bubbleText: '确认一下' } as const;
  expect(
    resolvePetReaction(rule, { actions: { wag: 'nod' }, expressions: { curious: 'auto' } })
  ).toEqual({ action: 'nod', expression: 'auto', bubbleText: '确认一下' });
  expect(resolvePetReaction(rule, {})).toEqual(rule);
  expect(rule.action).toBe('wag');
});

import { supportsAction } from './petReaction';
test('wag is animal only and legacy reactions safely fall back', () => {
  expect(supportsAction('wag', 'animal')).toBe(true);
  expect(supportsAction('wag', 'humanoid')).toBe(false);
  expect(supportsAction('wave', 'humanoid')).toBe(true);
  expect(
    resolvePetReaction(
      { action: 'wag', expression: 'love', bubbleText: '你好' },
      { kind: 'humanoid' }
    )
  ).toEqual({ action: 'auto', expression: 'love', bubbleText: '你好' });
});
