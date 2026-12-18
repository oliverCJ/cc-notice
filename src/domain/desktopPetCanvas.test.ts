import { describe, expect, test } from 'vitest';

import { createDesktopPetCanvasPlan, mapGlobalCursorToGaze } from './desktopPetCanvas';
import { createDesktopPetRuntime, reduceDesktopPetRuntime } from './desktopPet';

function runtime() {
  let state = reduceDesktopPetRuntime(
    createDesktopPetRuntime(),
    { type: 'start' },
    '2026-11-30T04:00:00Z'
  );
  state = reduceDesktopPetRuntime(
    state,
    {
      type: 'intent',
      intent: {
        eventId: 'event-1',
        phase: 'thinking',
        priority: 5,
        source: 'test',
        createdAt: '2026-11-30T04:00:00Z',
        expiresAt: null,
        interruptPolicy: 'interruptible',
        durationMs: 10_000,
        bubble: { text: '正在思考', durationMs: 10_000 },
      },
    },
    '2026-11-30T04:00:01Z'
  );
  return reduceDesktopPetRuntime(state, { type: 'gaze', x: 1.4, y: -0.4 }, '2026-11-30T04:00:01Z');
}

describe('desktop pet Canvas renderer plan', () => {
  test('keeps horizontal gaze responsive across the whole monitor', () => {
    const bounds = { x: 2620, y: 1500, width: 320, height: 320 };
    const workArea = { x: 0, y: 76, width: 2940, height: 1836 };
    const farLeft = mapGlobalCursorToGaze({ x: 100, y: 900 }, bounds, workArea);
    const center = mapGlobalCursorToGaze({ x: 1470, y: 900 }, bounds, workArea);
    const nearPet = mapGlobalCursorToGaze({ x: 2500, y: 900 }, bounds, workArea);

    expect(farLeft.x).toBe(-1);
    expect(center.x).toBeGreaterThan(farLeft.x);
    expect(nearPet.x).toBeGreaterThan(center.x);
  });

  test('maps the global cursor to clamped gaze outside the pet window', () => {
    expect(
      mapGlobalCursorToGaze({ x: 1800, y: 200 }, { x: 1400, y: 500, width: 320, height: 320 })
    ).toEqual({ x: 1, y: -1 });
    expect(
      mapGlobalCursorToGaze({ x: 1560, y: 660 }, { x: 1400, y: 500, width: 320, height: 320 })
    ).toEqual({ x: 0, y: 0 });
  });

  test('creates formal procedural geometry for phase, bubble, gaze and hit regions', () => {
    const plan = createDesktopPetCanvasPlan(runtime(), {
      reducedMotion: false,
      nowMs: 1000,
    });

    expect(plan.rendererMode).toBe('canvas-procedural');
    expect(plan.phase).toBe('thinking');
    expect(plan.bubbleText).toBe('正在思考');
    expect(plan.gaze).toEqual({ x: 1, y: -0.4 });
    expect(plan.hitRegions).toEqual(['model-body', 'transparent']);
    expect(plan.geometry.body.width).toBeGreaterThan(0);
    expect(plan.geometry.head.width).toBeGreaterThan(0);
    expect(plan.animation.breathingOffset).toBeGreaterThanOrEqual(0);
  });

  test('reduced motion freezes autonomous animation while preserving state', () => {
    const plan = createDesktopPetCanvasPlan(runtime(), {
      reducedMotion: true,
      nowMs: 12_345,
    });

    expect(plan.phase).toBe('thinking');
    expect(plan.bubbleText).toBe('正在思考');
    expect(plan.animation.breathingOffset).toBe(0);
    expect(plan.animation.blinkProgress).toBe(0);
  });
});
