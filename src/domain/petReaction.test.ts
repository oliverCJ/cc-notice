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

import { normalizePetReaction } from './petReaction';
test('legacy concrete defaults remain manual; expanded auto stays smart', () => {
  const legacy = { action: 'cheer', expression: 'smile', bubbleText: '完成' } as const;
  expect(normalizePetReaction(legacy)).toMatchObject({ ...legacy, mode: 'custom', play: 'repeat' });
  expect(normalizePetReaction({ ...legacy, mode: 'smart' }).mode).toBe('smart');
  expect(normalizePetReaction({ action: 'auto', expression: 'auto' }).mode).toBe('smart');
  expect(normalizePetReaction({ ...legacy, mode: 'custom' }).play).toBe('once');
  expect(
    normalizePetReaction({
      ...legacy,
      mode: 'intent',
      intent: 'help',
      level: 'quiet',
      showText: false,
    })
  ).toMatchObject({
    mode: 'intent',
    intent: 'help',
    level: 'quiet',
    bubbleText: '完成',
    showText: false,
  });
  expect(legacy).not.toHaveProperty('mode');
});
