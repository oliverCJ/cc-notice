import { describe, expect, test } from 'vitest';

import {
  createDesktopPetKeyboardActivityState,
  recordDesktopPetKeyboardActivity,
  tickDesktopPetKeyboardActivity,
  createDesktopPetTypingFrame,
} from './desktopPetKeyboardActivity';

describe('desktop pet keyboard activity controller', () => {
  test('grows within bounds and enters typing behavior without key identity', () => {
    let state = createDesktopPetKeyboardActivityState('thinking');
    state = recordDesktopPetKeyboardActivity(state, 4, 1_000, 'thinking');
    state = recordDesktopPetKeyboardActivity(state, 20, 1_050, 'thinking');

    expect(state.intensity).toBe(1);
    expect(state.active).toBe(true);
    expect(state.behaviorId).toBe('typing');
    expect(state.recoveryPhase).toBe('thinking');
  });

  test('produces visible alternating paw motion only while typing', () => {
    let state = createDesktopPetKeyboardActivityState('thinking');
    state = recordDesktopPetKeyboardActivity(state, 5, 100, 'thinking');

    const frame = createDesktopPetTypingFrame(state, 160, false);
    expect(Math.abs(frame.leftPawOffset - frame.rightPawOffset)).toBeGreaterThan(4);
    expect(Math.abs(frame.bodyRotation)).toBeGreaterThan(0);
    expect(createDesktopPetTypingFrame(state, 160, true)).toEqual({
      leftPawOffset: 0,
      rightPawOffset: 0,
      bodyRotation: 0,
    });
    expect(
      createDesktopPetTypingFrame(createDesktopPetKeyboardActivityState('idle'), 160, false)
    ).toEqual({ leftPawOffset: 0, rightPawOffset: 0, bodyRotation: 0 });
  });

  test('decays after inactivity and restores the latest AI phase', () => {
    let state = createDesktopPetKeyboardActivityState('thinking');
    state = recordDesktopPetKeyboardActivity(state, 5, 1_000, 'thinking');

    const decaying = tickDesktopPetKeyboardActivity(state, 1_500, 'waiting');
    expect(decaying.intensity).toBeLessThan(state.intensity);
    expect(decaying.recoveryPhase).toBe('waiting');

    const stopped = tickDesktopPetKeyboardActivity(decaying, 4_000, 'waiting');
    expect(stopped.active).toBe(false);
    expect(stopped.intensity).toBe(0);
    expect(stopped.behaviorId).toBe('waiting-input');
  });
});

test('one activity produces one stroke even at a high intensity', () => {
  const state = recordDesktopPetKeyboardActivity(
    createDesktopPetKeyboardActivityState('idle'),
    20,
    5000,
    'idle'
  );
  expect(tickDesktopPetKeyboardActivity(state, 5130, 'idle').active).toBe(false);
});
