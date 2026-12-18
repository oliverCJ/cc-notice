import { render } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { createDesktopPetRuntime } from '@/domain/desktopPet';
import { DesktopPetCanvasRenderer } from './DesktopPetCanvasRenderer';

const input = vi.hoisted(() => vi.fn());
vi.mock('@tauri-apps/api/event', () => ({ listen: input }));

test('bounds SVG work at rest and during sleep, pauses when hidden and wakes on input', () => {
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
    ],
  });
  input.mockResolvedValue(vi.fn());
  const writes = vi.spyOn(SVGElement.prototype, 'setAttribute');
  const frames = vi.spyOn(window, 'requestAnimationFrame');
  const state = createDesktopPetRuntime();
  const { container, rerender, unmount } = render(<DesktopPetCanvasRenderer runtime={state} />);
  try {
    function measure() {
      writes.mockClear();
      frames.mockClear();
      vi.advanceTimersByTime(4000);
      return { frames: frames.mock.calls.length, writes: writes.mock.calls.length };
    }
    vi.advanceTimersByTime(3000);
    const idle = measure();
    vi.advanceTimersByTime(26000);
    const sleep = measure();
    const send = input.mock.calls[0][1];
    send({ payload: { type: 'pointer-target', normalizedX: 0.6, normalizedY: 0 } });
    vi.advanceTimersByTime(32);
    expect(container.firstElementChild).toHaveAttribute('data-action', 'mouse');
    writes.mockClear();
    frames.mockClear();
    for (let i = 0; i < 120; i++) {
      send({ payload: { type: 'pointer-target', normalizedX: Math.sin(i / 12), normalizedY: 0 } });
      vi.advanceTimersByTime(33.33);
    }
    const active = { frames: frames.mock.calls.length, writes: writes.mock.calls.length };
    rerender(<DesktopPetCanvasRenderer runtime={{ ...state, visibility: 'hidden-by-user' }} />);
    const hidden = measure();
    console.info('pet 4s workload', JSON.stringify({ idle, sleep, active, hidden }));
    expect(hidden.writes).toBe(0);
    expect(hidden.frames).toBe(0);
    expect(idle.frames).toBeLessThanOrEqual(65);
    expect(sleep.frames).toBeLessThanOrEqual(34);
    expect(active.frames).toBeGreaterThan(200);
    rerender(<DesktopPetCanvasRenderer runtime={state} />);
    vi.advanceTimersByTime(48);
    expect(writes).toHaveBeenCalled();
  } finally {
    unmount();
    writes.mockRestore();
    frames.mockRestore();
    vi.useRealTimers();
  }
});
