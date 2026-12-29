import { render, act } from '@testing-library/react';
import { vi, expect, test, afterEach } from 'vitest';
import { DesktopPetCanvasRenderer } from './DesktopPetCanvasRenderer';
import { createDesktopPetRuntime } from '@/domain/desktopPet';
import type { MascotIntent } from '@/domain/mascotEvent';
const listen = vi.hoisted(() => vi.fn().mockResolvedValue(() => {}));
vi.mock('@tauri-apps/api/event', () => ({ listen }));
const go = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });
afterEach(() => {
  vi.useRealTimers();
  localStorage.removeItem('cc-notice.pet.character');
});
function setup(cat: string) {
  vi.useFakeTimers({
    toFake: [
      'Date',
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
    ],
  });
  localStorage.setItem('cc-notice.pet.character', cat);
  const runtime = createDesktopPetRuntime();
  const now = () => new Date(Date.now() + 3000).toISOString();
  const draw = (activeIntent: MascotIntent | null) => (
    <DesktopPetCanvasRenderer
      runtime={{
        ...runtime,
        activeIntent,
        phase: activeIntent?.phase ?? 'idle',
        bubble: activeIntent ? { text: '请看', expiresAt: now() } : null,
      }}
    />
  );
  const v = render(draw(null));
  const part = (name: string) => v.container.querySelector(`[data-part=${name}]`)!;
  const fire = () =>
    v.rerender(
      draw({
        eventId: 'wait',
        phase: 'waiting',
        priority: 90,
        internalEvent: 'agent.waiting_input',
        source: 'ai',
        createdAt: new Date().toISOString(),
        expiresAt: now(),
        durationMs: 3000,
        bubble: { text: '请看' },
        interruptPolicy: 'interruptible',
        petReaction: { mode: 'smart', action: 'call', expression: 'curious', bubbleText: '请看' },
      })
    );
  return { part, fire, ...v };
}
test.each(['panda', 'calico', 'doudou', 'ginger', 'dengpao'])(
  '%s real renderer retains sleep posture, opens gradually and points twice',
  (cat) => {
    const { part, fire } = setup(cat);
    go(32400);
    expect(part('closedEye')).toHaveAttribute('opacity', '1');
    fire();
    go(352);
    expect(part('openEye')).toHaveAttribute('opacity', '1');
    if (cat === 'panda') expect(part('openEye').getAttribute('transform')).toContain('0.5');
    else expect(part('lidOpening').getAttribute('d')).toContain('M-28 -10.5');
    const xy = () =>
      part(cat === 'doudou' ? 'right' : 'left')
        .getAttribute('transform')!
        .match(/-?[\d.]+/g)!
        .map(Number);
    go(768);
    const y = xy()[1];
    go(176);
    expect(xy()[1]).toBeLessThan(y - 6);
    go(240);
    expect(xy()[1]).toBeGreaterThan(y - 4);
    go(240);
    expect(xy()[1]).toBeLessThan(y - 6);
    go(1400);
    expect(part('closedEye')).toHaveAttribute('opacity', '1');
  }
);

test('a delayed native clear must not leave an expired message in the window', () => {
  const { fire, container } = setup('panda');
  fire();
  go(320);
  expect(container.querySelector('[data-message]')).toBeTruthy();
  go(2800);
  expect(container.querySelector('[data-message]')).toBeNull();
});
test('a rule preview remains able to point at a short message at settings width', () => {
  const rect = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: Element
  ) {
    return this.hasAttribute('data-message')
      ? ({ width: 52, height: 18, left: 6, top: 2 } as DOMRect)
      : ({ width: 180, height: 207, left: 0, top: 0 } as DOMRect);
  });
  try {
    const { fire, container } = setup('calico');
    fire();
    go(320);
    expect(container.querySelector('[data-message]')).toHaveAttribute('data-side', 'left');
  } finally {
    rect.mockRestore();
  }
});
test('真实栗栗睡眠漂浮 Z，通知接管后清除并保留低位气泡', () => {
  const v = setup('panda');
  go(32400);
  expect(v.container.querySelector('[data-fx=sleep]')).toHaveAttribute('opacity', '1');
  v.fire();
  go(1350);
  expect(v.container.querySelector('[data-fx=sleep]')).toHaveAttribute('opacity', '0');
  expect(v.container.querySelector('[data-message]')).toHaveAttribute('data-y', '16');
});
