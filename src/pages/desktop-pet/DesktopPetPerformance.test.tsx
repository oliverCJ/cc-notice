import { render } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { createDesktopPetRuntime } from '@/domain/desktopPet';
import { DesktopPetCanvasRenderer } from './DesktopPetCanvasRenderer';

const input = vi.hoisted(() => vi.fn());
vi.mock('@tauri-apps/api/event', () => ({ listen: input }));

test.each(['panda', 'calico', 'ginger', 'doudou'])(
  '%s bounds SVG work at rest and during sleep, pauses when hidden and wakes on input',
  (character) => {
    localStorage.setItem('cc-notice.pet.character', character);
    input.mockReset();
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
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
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
      // 豆豆 3.7–6.9 秒为主动仰望，固定清洁后 12.5–16.5 秒为稳定空闲采样。
      const start = character === 'panda' ? 3000 : 12500;
      vi.advanceTimersByTime(start);
      const idle = measure();
      vi.advanceTimersByTime(29000 - start);
      const sleep = measure();
      const send = input.mock.calls[0][1];
      send({ payload: { type: 'pointer-target', normalizedX: 0.6, normalizedY: 0 } });
      vi.advanceTimersByTime(32);
      // 猫从揣爪到起身有 640 ms 独立过渡；栗栗直接伸爪。
      if (character !== 'panda') {
        expect(container.firstElementChild).not.toHaveAttribute('data-action', 'sleep');
        vi.advanceTimersByTime(656);
        send({ payload: { type: 'pointer-target', normalizedX: 0.6, normalizedY: 0 } });
        vi.advanceTimersByTime(32);
      }
      expect(container.firstElementChild).toHaveAttribute('data-action', 'mouse');
      writes.mockClear();
      frames.mockClear();
      for (let i = 0; i < 120; i++) {
        send({
          payload: { type: 'pointer-target', normalizedX: Math.sin(i / 12), normalizedY: 0 },
        });
        vi.advanceTimersByTime(33.33);
      }
      const active = { frames: frames.mock.calls.length, writes: writes.mock.calls.length };
      rerender(<DesktopPetCanvasRenderer runtime={{ ...state, visibility: 'hidden-by-user' }} />);
      const hidden = measure();
      console.info('pet 4s workload', character, JSON.stringify({ idle, sleep, active, hidden }));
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
      random.mockRestore();
      writes.mockRestore();
      frames.mockRestore();
      vi.useRealTimers();
      localStorage.removeItem('cc-notice.pet.character');
    }
  }
);

import { code } from '@/domain/calicoPattern';
test('花卷连续换色不重启时钟或积累输入订阅与 SVG 节点', async () => {
  localStorage.setItem('cc-notice.pet.character', 'calico');
  const stop = vi.fn();
  input.mockReset().mockResolvedValue(stop);
  const runtime = createDesktopPetRuntime();
  const cat = (i: number) => <DesktopPetCanvasRenderer runtime={runtime} coat={code(i)} />;
  const { container, rerender, unmount } = render(cat(0));
  try {
    const head = container.querySelector('[data-part=head]');
    const initial = container.querySelectorAll('svg *').length;
    for (let i = 1; i <= 50; i++) {
      rerender(cat(i));
      expect(container.querySelector('[data-part=head]')).toBe(head);
      expect(container.querySelectorAll('svg *').length).toBeLessThan(initial + 20);
    }
    expect(input).toHaveBeenCalledTimes(1);
    await Promise.resolve();
  } finally {
    unmount();
    localStorage.clear();
  }
  expect(stop).toHaveBeenCalledTimes(1);
});
