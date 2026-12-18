import { describe, expect, test } from 'vitest';

import {
  beginDesktopPetBehavior,
  interruptDesktopPetBehavior,
  tickDesktopPetBehavior,
  type DesktopPetBehaviorState,
} from './desktopPetBehavior';

describe('desktop pet behavior runtime', () => {
  test('enters a phase behavior and advances its active loop deterministically', () => {
    const entered = beginDesktopPetBehavior('thinking', 1_000);
    expect(entered.behaviorId).toBe('thinking');
    expect(entered.lifecycle).toBe('enter');
    expect(entered.recoveryPhase).toBe('thinking');

    const active = tickDesktopPetBehavior(entered, 1_250);
    expect(active.lifecycle).toBe('active-loop');
    expect(active.elapsedMs).toBe(250);
  });

  test('temporary reaction restores the latest valid phase after exit', () => {
    const base = beginDesktopPetBehavior('tool', 1_000);
    const reaction = interruptDesktopPetBehavior(base, 'done', 2_000, 1_000);
    expect(reaction.behaviorId).toBe('success');
    expect(reaction.recoveryPhase).toBe('tool');
    expect(reaction.lifecycle).toBe('enter');

    const recovered = tickDesktopPetBehavior(reaction, 3_100);
    expect(recovered.lifecycle).toBe('recover');
    expect(recovered.recoveryPhase).toBe('tool');
  });

  test('stale timestamps cannot rewind an active behavior', () => {
    const state = beginDesktopPetBehavior('thinking', 2_000);
    const advanced = tickDesktopPetBehavior(state, 2_500);
    const stale = tickDesktopPetBehavior(advanced, 2_200);

    expect(stale).toEqual(advanced);
  });

  test('reduced motion removes autonomous offset but keeps behavior phase', () => {
    const state: DesktopPetBehaviorState = {
      ...beginDesktopPetBehavior('idle', 1_000),
      reducedMotion: true,
    };
    const ticked = tickDesktopPetBehavior(state, 1_500);

    expect(ticked.behaviorId).toBe('idle-breathe');
    expect(ticked.animationOffset).toBe(0);
    expect(ticked.lifecycle).toBe('active-loop');
  });
});
