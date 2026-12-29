import { expect, test, vi } from 'vitest';
import { subscribePetActions } from './subscribePetActions';
import { createDesktopPetRuntime } from '@/domain/desktopPet';
const io = vi.hoisted(() => ({
  listen: vi.fn(),
  connectMascotTarget: vi.fn(),
  disconnectMascotTarget: vi.fn(),
  getMascotTargetSnapshot: vi.fn(),
}));
vi.mock('@tauri-apps/api/event', () => io);
vi.mock('@/api/mascotEventApi', () => io);

test('push beats late startup data, idle never polls, and resume synchronizes only once', async () => {
  vi.useFakeTimers();
  const off = vi.fn();
  const listeners = new Map();
  io.listen.mockImplementation(async (name, fn) => {
    listeners.set(name, fn);
    return off;
  });
  let finish!: (s: unknown) => void;
  io.connectMascotTarget.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      })
  );
  io.disconnectMascotTarget.mockResolvedValue({});
  let state = createDesktopPetRuntime();
  const stop = subscribePetActions((update) => {
    state = update(state);
  });
  try {
    await vi.advanceTimersByTimeAsync(0);
    const snap = (revision: number, phase: string) => ({
      revision,
      connected: true,
      target: 'desktop-pet',
      phase,
      intent:
        phase === 'idle'
          ? null
          : {
              eventId: String(revision),
              phase,
              priority: phase === 'failed' ? 100 : 10,
              expiresAt: null,
              bubble: { text: 'ok' },
            },
    });
    const push = (n: number, p: string) =>
      listeners.get('cc-notice://pet-action')({ payload: snap(n, p) });
    push(2, 'failed');
    finish(snap(1, 'idle'));
    await vi.advanceTimersByTimeAsync(0);
    expect(state.phase).toBe('failed');
    push(3, 'thinking');
    expect(state.phase).toBe('thinking');
    push(4, 'idle');
    expect(state.bubble).toBeNull();
    expect(state.phase).toBe('idle');
    await vi.advanceTimersByTimeAsync(3600000);
    expect(io.getMascotTargetSnapshot).not.toHaveBeenCalled();
    expect(io.connectMascotTarget).toHaveBeenCalledTimes(1);
    const visible = listeners.get('cc-notice://pet-visible');
    visible({ payload: false });
    push(5, 'failed');
    expect(state.phase).toBe('idle');
    io.getMascotTargetSnapshot.mockResolvedValue(snap(6, 'done'));
    visible({ payload: true });
    await vi.advanceTimersByTimeAsync(0);
    expect(state.phase).toBe('done');
    expect(io.getMascotTargetSnapshot).toHaveBeenCalledTimes(1);
    stop();
    push(7, 'failed');
    expect(state.phase).toBe('done');
    expect(off).toHaveBeenCalledTimes(2);
  } finally {
    stop();
    vi.useRealTimers();
  }
});

test('resume expires the last intent even if the native revision did not change', async () => {
  vi.useFakeTimers();
  const listeners = new Map();
  io.listen.mockImplementation(async (name, fn) => {
    listeners.set(name, fn);
    return () => {};
  });
  const snapshot = {
    revision: 4,
    target: 'desktop-pet',
    connected: true,
    intent: {
      eventId: 'waiting',
      internalEvent: 'agent.waiting_input',
      phase: 'waiting',
      priority: 90,
      expiresAt: new Date(Date.now() + 500).toISOString(),
      petReaction: { mode: 'smart', action: 'call', expression: 'curious' },
      bubble: { text: 'wait' },
    },
  };
  io.connectMascotTarget.mockResolvedValue(snapshot);
  io.getMascotTargetSnapshot.mockResolvedValue(snapshot);
  io.disconnectMascotTarget.mockResolvedValue({});
  let state = createDesktopPetRuntime();
  const stop = subscribePetActions((fn) => {
    state = fn(state);
  });
  try {
    await vi.advanceTimersByTimeAsync(0);
    expect(state.bubble?.text).toBe('wait');
    const visible = listeners.get('cc-notice://pet-visible');
    visible({ payload: false });
    await vi.advanceTimersByTimeAsync(700);
    visible({ payload: true });
    await vi.advanceTimersByTimeAsync(0);
    expect(state.activeIntent).toBeNull();
    expect(state.bubble).toBeNull();
  } finally {
    stop();
    vi.useRealTimers();
  }
});
