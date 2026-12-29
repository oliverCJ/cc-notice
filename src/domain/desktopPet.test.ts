import {
  createDesktopPetRuntime,
  reduceDesktopPetRuntime,
  type DesktopPetRuntimeState,
} from './desktopPet';
import type { MascotIntent } from './mascotEvent';

function intent(
  eventId: string,
  phase: MascotIntent['phase'],
  priority: number,
  expiresAt: string | null = null
): MascotIntent {
  return {
    eventId,
    phase,
    priority,
    durationMs: null,
    interruptPolicy: 'replace-lower-priority',
    source: 'test',
    createdAt: '2026-11-16T02:00:00Z',
    expiresAt,
  };
}

describe('desktop pet runtime', () => {
  test('supports start, stop, show and user-hidden persistence', () => {
    let state = createDesktopPetRuntime();
    state = reduceDesktopPetRuntime(state, { type: 'start' }, '2026-11-16T02:00:00Z');
    expect(state.lifecycle).toBe('running');

    state = reduceDesktopPetRuntime(
      state,
      { type: 'hide', userInitiated: true },
      '2026-11-16T02:00:01Z'
    );
    state = reduceDesktopPetRuntime(state, { type: 'runtime-show' }, '2026-11-16T02:00:02Z');
    expect(state.visibility).toBe('hidden-by-user');

    state = reduceDesktopPetRuntime(state, { type: 'show' }, '2026-11-16T02:00:03Z');
    expect(state.visibility).toBe('visible');
    state = reduceDesktopPetRuntime(state, { type: 'stop' }, '2026-11-16T02:00:04Z');
    expect(state.lifecycle).toBe('stopped');
  });

  test('restarts from idle without restoring a previous transient intent', () => {
    let state = runningState();
    state = reduceDesktopPetRuntime(
      state,
      { type: 'intent', intent: intent('failed-1', 'failed', 100) },
      '2026-11-16T02:00:01Z'
    );
    state = reduceDesktopPetRuntime(state, { type: 'stop' }, '2026-11-16T02:00:02Z');
    state = reduceDesktopPetRuntime(state, { type: 'start' }, '2026-11-16T02:00:03Z');

    expect(state.phase).toBe('idle');
    expect(state.activeIntent).toBeNull();
  });

  test('falls back to idle when an intent expires', () => {
    let state = runningState();
    state = reduceDesktopPetRuntime(
      state,
      { type: 'intent', intent: intent('done-1', 'done', 70, '2026-11-16T02:00:05Z') },
      '2026-11-16T02:00:01Z'
    );

    state = reduceDesktopPetRuntime(state, { type: 'tick' }, '2026-11-16T02:00:05Z');

    expect(state.phase).toBe('idle');
    expect(state.activeIntent).toBeNull();
  });

  test('keeps a higher priority phase until a stronger intent arrives', () => {
    let state = runningState();
    state = reduceDesktopPetRuntime(
      state,
      { type: 'intent', intent: intent('failed-1', 'failed', 100) },
      '2026-11-16T02:00:01Z'
    );
    state = reduceDesktopPetRuntime(
      state,
      { type: 'intent', intent: intent('tool-1', 'tool', 60) },
      '2026-11-16T02:00:02Z'
    );

    expect(state.activeIntent?.eventId).toBe('failed-1');
    expect(state.phase).toBe('failed');
  });

  test('restores the previous phase after a temporary reaction', () => {
    let state = runningState();
    state = reduceDesktopPetRuntime(
      state,
      { type: 'intent', intent: intent('tool-1', 'tool', 60) },
      '2026-11-16T02:00:01Z'
    );
    state = reduceDesktopPetRuntime(
      state,
      { type: 'reaction', reactionId: 'click-1', phase: 'helper', durationMs: 1000 },
      '2026-11-16T02:00:02Z'
    );
    expect(state.phase).toBe('helper');

    state = reduceDesktopPetRuntime(state, { type: 'tick' }, '2026-11-16T02:00:03Z');
    expect(state.phase).toBe('tool');
    expect(state.activeIntent?.eventId).toBe('tool-1');
  });

  test('expires bubble independently from a persistent phase', () => {
    let state = runningState();
    state = reduceDesktopPetRuntime(
      state,
      { type: 'bubble', text: '需要确认', durationMs: 1000 },
      '2026-11-16T02:00:00Z'
    );
    expect(state.bubble?.text).toBe('需要确认');

    state = reduceDesktopPetRuntime(state, { type: 'tick' }, '2026-11-16T02:00:01Z');
    expect(state.bubble).toBeNull();
  });

  test('clamps gaze input and accepts declared hit-test categories', () => {
    let state = runningState();
    state = reduceDesktopPetRuntime(state, { type: 'gaze', x: 4, y: -3 }, '2026-11-16T02:00:00Z');
    state = reduceDesktopPetRuntime(
      state,
      { type: 'hit-test', region: 'head' },
      '2026-11-16T02:00:00Z'
    );

    expect(state.gaze).toEqual({ x: 1, y: -1 });
    expect(state.hitRegion).toBe('head');
  });

  test('keeps selected monitor stable when gaze changes', () => {
    let state = runningState();
    state = reduceDesktopPetRuntime(
      state,
      { type: 'set-monitor', monitorId: 'monitor-2' },
      '2026-11-16T02:00:00Z'
    );
    state = reduceDesktopPetRuntime(
      state,
      { type: 'gaze', x: 0.5, y: 0.25 },
      '2026-11-16T02:00:01Z'
    );

    expect(state.selectedMonitorId).toBe('monitor-2');
  });
});

function runningState(): DesktopPetRuntimeState {
  return reduceDesktopPetRuntime(
    createDesktopPetRuntime(),
    { type: 'start' },
    '2026-11-16T02:00:00Z'
  );
}

test('a new silent pet notification dismisses an earlier bubble', () => {
  const now = '2026-12-17T00:00:00Z';
  const current = reduceDesktopPetRuntime(createDesktopPetRuntime(), { type: 'start' }, now);
  const first = reduceDesktopPetRuntime(
    current,
    { type: 'bubble', text: '旧通知', durationMs: 5000 },
    now
  );
  const next = reduceDesktopPetRuntime(
    first,
    {
      type: 'intent',
      intent: {
        ...intent('next', 'done', 80),
        petReaction: { action: 'wave', expression: 'smile' },
      },
    },
    now
  );
  expect(next.bubble).toBeNull();
  expect(next.commands).toContainEqual({ type: 'set-bubble', text: null });
});

test('a delayed pet bubble never outlives its accepted intent', () => {
  const value = {
    ...intent('late', 'helper', 80, '2026-11-16T02:00:03.000Z'),
    petReaction: { action: 'auto', expression: 'auto' } as const,
    bubble: { text: '进度', durationMs: 3000 },
  };
  const state = reduceDesktopPetRuntime(
    createDesktopPetRuntime(),
    { type: 'intent', intent: value },
    '2026-11-16T02:00:02.000Z'
  );
  expect(state.bubble?.expiresAt).toBe('2026-11-16T02:00:03.000Z');
});
