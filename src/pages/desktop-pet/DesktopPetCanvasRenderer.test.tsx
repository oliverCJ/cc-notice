import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

const listenMock = vi.hoisted(() => vi.fn());
vi.mock('@tauri-apps/api/event', () => ({ listen: listenMock }));

import { createDesktopPetRuntime, reduceDesktopPetRuntime } from '@/domain/desktopPet';
import * as selection from './characters';
import { DesktopPetCanvasRenderer } from './DesktopPetCanvasRenderer';

function runtime() {
  let state = reduceDesktopPetRuntime(
    createDesktopPetRuntime(),
    { type: 'start' },
    '2026-11-30T04:00:00Z'
  );
  state = reduceDesktopPetRuntime(
    state,
    { type: 'bubble', text: 'Canvas 测试气泡', durationMs: 10_000 },
    '2026-11-30T04:00:00Z'
  );
  return reduceDesktopPetRuntime(
    state,
    {
      type: 'intent',
      intent: {
        eventId: 'event-1',
        phase: 'tool',
        priority: 5,
        durationMs: 10_000,
        source: 'test',
        createdAt: '2026-11-30T04:00:00Z',
        expiresAt: null,
        interruptPolicy: 'interruptible',
        bubble: { text: 'Canvas 测试气泡', durationMs: 10_000 },
      },
    },
    '2026-11-30T04:00:01Z'
  );
}

describe('DesktopPetCanvasRenderer', () => {
  beforeEach(() => {
    listenMock.mockReset();
    listenMock.mockResolvedValue(vi.fn());
  });

  test('uses one normalized input event and no mousemove gaze callback', () => {
    render(<DesktopPetCanvasRenderer runtime={runtime()} />);

    expect(listenMock).toHaveBeenCalledWith('cc-notice://desktop-pet-input', expect.any(Function));
    expect(screen.getByTestId('desktop-pet-canvas-renderer')).not.toHaveAttribute('onmousemove');
  });

  test('renders procedural paws used by the visible keyboard animation', () => {
    render(<DesktopPetCanvasRenderer runtime={runtime()} />);

    expect(screen.getByTestId('desktop-pet-canvas-paw-left')).toBeInTheDocument();
    expect(screen.getByTestId('desktop-pet-canvas-paw-right')).toBeInTheDocument();
  });

  test('renders the formal procedural surface without external assets', () => {
    const onStatus = vi.fn();
    render(<DesktopPetCanvasRenderer runtime={runtime()} onStatus={onStatus} />);

    expect(screen.getByTestId('desktop-pet-canvas-renderer')).toHaveAttribute(
      'data-renderer-mode',
      'canvas-procedural'
    );
    expect(screen.getByTestId('desktop-pet-canvas-phase')).toHaveTextContent('tool');
    expect(screen.getByTestId('desktop-pet-canvas-renderer')).toHaveAttribute(
      'data-behavior-id',
      'tool-working'
    );
    expect(screen.getByText('Canvas 测试气泡')).toBeInTheDocument();
    expect(screen.getByTestId('desktop-pet-canvas-body')).toBeInTheDocument();
    expect(screen.queryByTestId('desktop-mascot-gif')).not.toBeInTheDocument();
    expect(screen.queryByTestId('dotlottie')).not.toBeInTheDocument();
    expect(onStatus).toHaveBeenCalledWith(
      'ready',
      expect.objectContaining({ renderer: 'canvas-procedural' })
    );
  });

  test('starts native window dragging from the procedural model body', () => {
    const onDragStart = vi.fn();
    render(<DesktopPetCanvasRenderer runtime={runtime()} onDragStart={onDragStart} />);

    screen
      .getByTestId('desktop-pet-canvas-body')
      .dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }));

    expect(onDragStart).toHaveBeenCalledTimes(1);
  });

  test('reports degraded status when drawing is explicitly disabled', () => {
    const onStatus = vi.fn();
    render(<DesktopPetCanvasRenderer runtime={runtime()} onStatus={onStatus} forceDrawError />);

    expect(onStatus).toHaveBeenCalledWith(
      'degraded',
      expect.objectContaining({ renderer: 'canvas-procedural' })
    );
    expect(screen.getByTestId('desktop-pet-canvas-renderer')).toHaveAttribute(
      'data-renderer-state',
      'degraded'
    );
  });
});

test('moves the paw with the mouse, types on keys and releases after inactivity', () => {
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
    ],
  });
  try {
    listenMock.mockReset().mockResolvedValue(vi.fn());
    const { unmount } = render(<DesktopPetCanvasRenderer runtime={runtime()} />);
    const send = listenMock.mock.calls[0][1];
    const root = screen.getByTestId('desktop-pet-canvas-renderer');
    expect(screen.getByTestId('desktop-pet-canvas-phase')).toHaveClass('sr-only');
    send({ payload: { type: 'pointer-target', normalizedX: 1, normalizedY: 0.3 } });
    vi.advanceTimersByTime(450);
    expect(root.dataset.action).toBe('mouse');
    const tx = (node: Element) => Number(node.getAttribute('transform')?.split(' ')[0].slice(10));
    expect(
      tx(screen.getByTestId('desktop-pet-canvas-paw-left')) -
        tx(root.querySelector('[data-part=mouse]')!)
    ).toBeCloseTo(-82, 0);
    expect(root.querySelectorAll('[data-part=leftArm]')).toHaveLength(1);
    expect(root.querySelector('[data-part=leftArm]')?.getAttribute('d')).toMatch(/Z$/);
    send({
      payload: { type: 'keyboard-activity', active: true, intensity: 1, occurredAtMs: Date.now() },
    });
    vi.advanceTimersByTime(48);
    expect(root.dataset.action).toBe('typing');
    const hand = screen.getByTestId('desktop-pet-canvas-paw-left');
    const before = hand.getAttribute('transform');
    vi.advanceTimersByTime(70);
    expect(hand.getAttribute('transform')).not.toBe(before);
    vi.advanceTimersByTime(40);
    expect(root.dataset.action).not.toBe('typing');
    vi.advanceTimersByTime(4000);
    expect(root.dataset.action).toBe('tool');
    expect(screen.getByTestId('desktop-pet-canvas-eye-left').getAttribute('transform')).toMatch(
      /^translate\(4\.\d+ 1\.\d+/
    );
    unmount();
  } finally {
    vi.useRealTimers();
  }
});

test('petting smiles briefly, urgent states win, preview stays offline', () => {
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
    ],
  });
  try {
    listenMock.mockClear();
    const current = runtime();
    const { rerender, unmount } = render(<DesktopPetCanvasRenderer runtime={current} preview />);
    const eye = screen.getByTestId('desktop-pet-canvas-eye-left');
    fireEvent.mouseDown(eye);
    fireEvent.mouseUp(eye);
    vi.advanceTimersByTime(250);
    const root = screen.getByTestId('desktop-pet-canvas-renderer');
    expect(root.dataset.action).toBe('pet');
    expect(root.querySelector('[data-part=smile]')).toHaveAttribute('opacity', '1');
    rerender(<DesktopPetCanvasRenderer runtime={{ ...current, phase: 'failed' }} preview />);
    vi.advanceTimersByTime(30);
    expect(root.dataset.action).toBe('failed');
    expect(root.querySelector('[data-part=mark]')).toHaveTextContent('!');
    expect(listenMock).not.toHaveBeenCalled();
    unmount();
  } finally {
    vi.useRealTimers();
  }
});

test('mouse travels with short strokes independently of the gaze dead zone', () => {
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
    ],
  });
  try {
    listenMock.mockReset().mockResolvedValue(vi.fn());
    const { unmount } = render(<DesktopPetCanvasRenderer runtime={runtime()} />);
    const send = (x: number) =>
      listenMock.mock.calls[0][1]({
        payload: { type: 'pointer-target', normalizedX: x, normalizedY: 0 },
      });
    const mouse = screen
      .getByTestId('desktop-pet-canvas-renderer')
      .querySelector('[data-part=mouse]')!;
    const x = () => Number(mouse.getAttribute('transform')?.split(' ')[0].slice(10));
    send(0);
    vi.advanceTimersByTime(350);
    send(0.03);
    vi.advanceTimersByTime(96);
    expect(x()).toBeGreaterThan(2);
    send(-0.03);
    vi.advanceTimersByTime(96);
    expect(x()).toBeLessThan(-2);
    send(0.98);
    vi.advanceTimersByTime(200);
    const edge = x();
    send(0.95);
    vi.advanceTimersByTime(96);
    expect(edge - x()).toBeGreaterThan(2);
    unmount();
  } finally {
    vi.useRealTimers();
  }
});

test('a mapped wave and a worried expression can be combined', () => {
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
    ],
  });
  try {
    const current = runtime();
    const { unmount } = render(
      <DesktopPetCanvasRenderer
        preview
        runtime={{
          ...current,
          activeIntent: {
            ...current.activeIntent!,
            petReaction: { action: 'wave', expression: 'worried' },
          },
        }}
      />
    );
    vi.advanceTimersByTime(600);
    const root = screen.getByTestId('desktop-pet-canvas-renderer');
    expect(root.querySelector('[data-part=brow]')).toHaveAttribute('opacity', '1');
    expect(root.querySelector('[data-part=left]')).toHaveAttribute(
      'transform',
      expect.stringMatching(/translate\(-[45]/)
    );
    unmount();
  } finally {
    vi.useRealTimers();
  }
});

test.each(['wag', 'pat', 'cheer', 'call', 'sulk'] as const)(
  'animates a distinct %s response',
  (action) => {
    vi.useFakeTimers({
      toFake: [
        'performance',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'setTimeout',
        'clearTimeout',
      ],
    });
    try {
      const { container, unmount } = render(
        <DesktopPetCanvasRenderer
          runtime={runtime()}
          preview
          reaction={{ action, expression: 'auto' }}
        />
      );
      vi.advanceTimersByTime(500);
      const part = container.querySelector(`[data-part="${action}"]`)!;
      expect(part).toHaveAttribute('opacity', '1');
      const before = part.getAttribute('transform');
      vi.advanceTimersByTime(156);
      expect(part.getAttribute('transform')).not.toBe(before);
      unmount();
    } finally {
      vi.useRealTimers();
    }
  }
);

test('self pat lifts an existing paw to the head and keeps its arm connected', () => {
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
    ],
  });
  try {
    const { container, unmount } = render(
      <DesktopPetCanvasRenderer
        runtime={runtime()}
        preview
        reaction={{ action: 'pat', expression: 'love' }}
      />
    );
    vi.advanceTimersByTime(610);
    expect(container.querySelectorAll('[data-testid*=canvas-paw]')).toHaveLength(2);
    expect(container.querySelector('[data-part=left]')?.getAttribute('transform')).toMatch(
      / -1[012]\d/
    );
    expect(container.querySelector('[data-part=leftArm]')).toHaveAttribute('d');
    unmount();
  } finally {
    vi.useRealTimers();
  }
});

test('keeps mouse clear, looks down to type and responds to each mouse button', () => {
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
    ],
  });
  try {
    listenMock.mockReset().mockResolvedValue(vi.fn());
    const { container, unmount } = render(<DesktopPetCanvasRenderer runtime={runtime()} />);
    const send = (payload: object) => listenMock.mock.calls[0][1]({ payload });
    const pos = (id: string) =>
      container
        .querySelector(`[data-part="${id}"]`)!
        .getAttribute('transform')!
        .match(/-?\d+(?:\.\d+)?/g)!
        .map(Number);
    send({ type: 'pointer-target', normalizedX: -1, normalizedY: 0 });
    vi.advanceTimersByTime(300);
    send({ type: 'pointer-target', normalizedX: 1, normalizedY: 0 });
    vi.advanceTimersByTime(400);
    expect(container.querySelector('[data-part=keyboard]')).toHaveAttribute(
      'transform',
      'translate(45 0)'
    );
    expect(pos('mouse')[0] + 30 + 21).toBeLessThan(60);
    expect(pos('torso')[0]).toBeLessThan(-6);
    expect(pos('pupil')[0]).toBeGreaterThan(4);
    for (const button of ['left', 'right']) {
      send({ type: 'mouse-click', button });
      vi.advanceTimersByTime(64);
      expect(container.querySelector(`[data-part="click-${button}"]`)).toHaveAttribute(
        'opacity',
        '1'
      );
      vi.advanceTimersByTime(270);
      expect(container.querySelector(`[data-part="click-${button}"]`)).toHaveAttribute(
        'opacity',
        '0'
      );
    }
    send({ type: 'keyboard-activity', active: true, intensity: 1 });
    vi.advanceTimersByTime(192);
    expect(pos('pupil')[1]).toBeGreaterThan(3);
    expect(container.querySelector('[data-action=mouse]')).toBeNull();
    vi.advanceTimersByTime(3000);
    send({ type: 'mouse-click', button: 'right' });
    vi.advanceTimersByTime(160);
    expect(pos('left')[0]).toBeLessThan(-55);
    expect(pos('pupil')[0]).toBeGreaterThan(4);
    send({ type: 'pointer-reset' });
    vi.advanceTimersByTime(1400);
    expect(pos('pupil')[0]).toBe(0);
    unmount();
  } finally {
    vi.useRealTimers();
  }
});
test.each(['rest', 'nod', 'wave', 'pat'] as const)('%s engages torso and wrist', (action) => {
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
    ],
  });
  try {
    const { container, unmount } = render(
      <DesktopPetCanvasRenderer
        runtime={runtime()}
        preview
        reaction={{ action, expression: 'auto' }}
      />
    );
    vi.advanceTimersByTime(610);
    const torso = container.querySelector('[data-part=torso]');
    expect(torso).toHaveAttribute('transform', expect.stringContaining('scale('));
    if (action === 'rest') expect(torso?.getAttribute('transform')).toContain('scale(1.1');
    if (action === 'wave' || action === 'pat')
      expect(container.querySelector('[data-part=leftArm]')?.getAttribute('d')).toContain('C');
    unmount();
  } finally {
    vi.useRealTimers();
  }
});

test('face stays in front of shoulders and forearms for every pose', () => {
  const { container } = render(<DesktopPetCanvasRenderer runtime={runtime()} preview />);
  const head = container.querySelector('[data-part=head]')!;
  for (const name of ['leftArm', 'arm', 'left', 'right']) {
    const part = container.querySelector(`[data-part=${name}]`)!;
    expect(part.compareDocumentPosition(head) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  }
});

test('scroll wakes the pet, shows direction without typing, and settles after a glide', () => {
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
    ],
  });
  try {
    listenMock.mockReset().mockResolvedValue(vi.fn());
    const { container, unmount } = render(
      <DesktopPetCanvasRenderer runtime={createDesktopPetRuntime()} />
    );
    const emit = (payload: unknown) => listenMock.mock.calls[0][1]({ payload });
    const root = container.firstElementChild!;
    vi.advanceTimersByTime(31000);
    expect(root).toHaveAttribute('data-action', 'sleep');
    emit({ type: 'scroll', x: 0, y: -1, continuous: false });
    vi.advanceTimersByTime(128);
    expect(root).toHaveAttribute('data-action', 'scroll');
    const arrow = container.querySelector('[data-part=scroll-arrow]')!;
    expect(arrow).toHaveAttribute('opacity', '1');
    const up = arrow.getAttribute('transform');
    emit({ type: 'scroll', x: 0, y: 1, continuous: false });
    vi.advanceTimersByTime(96);
    expect(arrow.getAttribute('transform')).not.toBe(up);
    emit({ type: 'scroll', x: 1, y: 0, continuous: true });
    vi.advanceTimersByTime(144);
    expect(root).toHaveAttribute('data-action', 'glide');
    expect(root).toHaveAttribute('data-keyboard-active', 'false');
    vi.advanceTimersByTime(950);
    expect(arrow).toHaveAttribute('opacity', '0');
    expect(root).toHaveAttribute('data-action', 'idle');
    emit({ type: 'scroll', x: -1, y: 0, continuous: true });
    emit({ type: 'pointer-reset' });
    vi.advanceTimersByTime(48);
    expect(root).toHaveAttribute('data-action', 'idle');
    unmount();
  } finally {
    vi.useRealTimers();
  }
});

test('another press in the same zone dips only its own paw', () => {
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
    ],
  });
  try {
    listenMock.mockReset().mockResolvedValue(vi.fn());
    const { container, unmount } = render(
      <DesktopPetCanvasRenderer runtime={createDesktopPetRuntime()} />
    );
    const send = (tapped: number) =>
      listenMock.mock.calls[0][1]({ payload: { type: 'keyboard-regions', held: 9, tapped } });
    const paw = (side: string) =>
      container.querySelector(`[data-part=${side}]`)!.getAttribute('transform');
    send(9);
    vi.advanceTimersByTime(480);
    const left = paw('left'),
      right = paw('right');
    send(1);
    vi.advanceTimersByTime(48);
    expect(paw('left')).toBe(left);
    expect(paw('right')).not.toBe(right);
    vi.advanceTimersByTime(400);
    expect(paw('right')).toBe(right);
    unmount();
  } finally {
    vi.useRealTimers();
  }
});

test('keeps the modifier paw planted while the other paw plays and releases', () => {
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
    ],
  });
  try {
    listenMock.mockReset().mockResolvedValue(vi.fn());
    const { container, unmount } = render(
      <DesktopPetCanvasRenderer runtime={createDesktopPetRuntime()} />
    );
    const send = (regular: number, modifiers: number) => {
      listenMock.mock.calls[0][1]({
        payload: { type: 'keyboard-hold', active: regular + modifiers > 0, regular, modifiers },
      });
      vi.advanceTimersByTime(450);
    };
    const paw = (side: string) =>
      container.querySelector(`[data-part=${side}]`)!.getAttribute('transform');
    send(0, 1);
    const first = paw('right');
    expect(first).not.toMatch(/^translate\(0 /);
    const event = listenMock.mock.calls[0][1];
    event({ payload: { type: 'keyboard-activity', active: true, intensity: 0.5 } });
    event({ payload: { type: 'keyboard-hold', active: true, regular: 0, modifiers: 1 } });
    vi.advanceTimersByTime(64);
    expect(paw('right')).toBe(first);
    expect(paw('left')).not.toMatch(/^translate\(0 /);
    vi.advanceTimersByTime(400);
    send(1, 1);
    expect(paw('right')).toBe(first);
    const other = paw('left');
    expect(other).not.toMatch(/^translate\(0 /);
    send(0, 1);
    expect(paw('right')).toBe(first);
    expect(paw('left')).not.toBe(other);
    send(1, 1);
    const remaining = paw('left');
    send(1, 0);
    expect(paw('left')).toBe(remaining);
    send(0, 0);
    expect(container.querySelector('[data-action=typing]')).toBeNull();
    unmount();
  } finally {
    vi.useRealTimers();
  }
});

test('folds paws, naps at thirty seconds, wakes on a hold and releases on key up', () => {
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
    ],
  });
  try {
    listenMock.mockReset().mockResolvedValue(vi.fn());
    const { container, unmount } = render(
      <DesktopPetCanvasRenderer runtime={createDesktopPetRuntime()} />
    );
    const root = container.firstElementChild!;
    const paw = () => container.querySelector('[data-part=left]')!.getAttribute('transform');
    vi.advanceTimersByTime(1500);
    expect(paw()).toMatch(/ -[12]\d/);
    vi.advanceTimersByTime(28000);
    expect(root).not.toHaveAttribute('data-action', 'sleep');
    vi.advanceTimersByTime(600);
    expect(root).toHaveAttribute('data-action', 'sleep');
    const hold = (active: boolean) =>
      listenMock.mock.calls[0][1]({ payload: { type: 'keyboard-hold', active } });
    hold(true);
    vi.advanceTimersByTime(1200);
    expect(root).toHaveAttribute('data-action', 'typing');
    const at = paw();
    vi.advanceTimersByTime(600);
    expect(paw()).toBe(at);
    hold(false);
    vi.advanceTimersByTime(48);
    expect(root).not.toHaveAttribute('data-action', 'typing');
    unmount();
  } finally {
    vi.useRealTimers();
  }
});

test('corgi keeps the chin over the collar while reaching and after returning its paws', () => {
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
    ],
  });
  // 绕过选择入口，继续覆盖暂时隐藏的犬类模型。
  const choice = vi.spyOn(selection, 'useCharacter').mockReturnValue(['corgi', vi.fn()]);
  try {
    listenMock.mockReset().mockResolvedValue(vi.fn());
    const { container, unmount } = render(
      <DesktopPetCanvasRenderer runtime={createDesktopPetRuntime()} />
    );
    const coords = (part: string) =>
      container
        .querySelector(`[data-part=${part}]`)!
        .getAttribute('transform')!
        .match(/-?\d+(?:\.\d+)?/g)!
        .map(Number);
    for (const x of [1, -1]) {
      listenMock.mock.calls[0][1]({
        payload: { type: 'pointer-target', normalizedX: x, normalizedY: 0 },
      });
      for (const delay of [420, 1100]) {
        vi.advanceTimersByTime(delay);
        const [tx, ty, , , angle, , scaleY] = coords('torso');
        const [hx, hy, turn, px, py] = coords('head');
        const rad = (angle * Math.PI) / 180,
          a = (turn * Math.PI) / 180;
        const collarX = 155 + tx + 106 * scaleY * Math.sin(rad);
        const collarY = 236 + ty - 106 * scaleY * Math.cos(rad);
        const chinX = px + hx + (155 - px) * Math.cos(a) - (130 - py) * Math.sin(a);
        const chinY = py + hy + (155 - px) * Math.sin(a) + (130 - py) * Math.cos(a);
        expect(Math.abs(chinX - collarX)).toBeLessThan(5);
        expect(Math.abs(chinY - collarY)).toBeLessThan(5);
        if (delay === 1100) expect((collarX - 155) * x).toBeGreaterThan(7);
      }
    }
    unmount();
  } finally {
    choice.mockRestore();
    vi.useRealTimers();
  }
});

test('a stationary pointer keeps gaze after paws return, until sleep', () => {
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
    ],
  });
  const random = vi.spyOn(Math, 'random').mockReturnValue(0);
  try {
    listenMock.mockReset().mockResolvedValue(vi.fn());
    const { container, unmount } = render(
      <DesktopPetCanvasRenderer runtime={createDesktopPetRuntime()} />
    );
    listenMock.mock.calls[0][1]({
      payload: { type: 'pointer-target', normalizedX: -0.9, normalizedY: 0.2 },
    });
    // 栗栗嗅闻峰值不能把已锁定的水平视线拉回中心。
    vi.advanceTimersByTime(3000);
    expect(container.querySelector('[data-part=pupil]')?.getAttribute('transform')).toMatch(
      /^translate\(-[45]/
    );
    vi.advanceTimersByTime(3500);
    expect(container.querySelector('[data-part=pupil]')?.getAttribute('transform')).toMatch(
      /^translate\(-[45]/
    );
    expect(container.querySelector('[data-action=mouse]')).toBeNull();
    vi.advanceTimersByTime(25000);
    expect(container.querySelector('[data-part=closedEye]')).toHaveAttribute('opacity', '1');
    unmount();
  } finally {
    random.mockRestore();
    vi.useRealTimers();
  }
});

test.each(['panda', 'corgi', 'yellowDog', 'calico', 'ginger', 'doudou', 'dengpao'] as const)(
  '%s foreshortens far eye and projects muzzle on either side',
  (id) => {
    vi.useFakeTimers({
      toFake: [
        'performance',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'setTimeout',
        'clearTimeout',
      ],
    });
    const choice = vi.spyOn(selection, 'useCharacter').mockReturnValue([id, vi.fn()]);
    try {
      listenMock.mockReset().mockResolvedValue(vi.fn());
      const { container, unmount } = render(
        <DesktopPetCanvasRenderer runtime={createDesktopPetRuntime()} />
      );
      const transform = (part: string) =>
        container.querySelector(`[data-part=${part}]`)?.getAttribute('transform') ?? '';
      const width = (side: string) =>
        Number(transform('eye' + side).match(/scale\(([.\d]+)/)?.[1] ?? 1);
      for (const x of [1, -1]) {
        listenMock.mock.calls[0][1]({
          payload: { type: 'pointer-target', normalizedX: x, normalizedY: -0.25 },
        });
        vi.advanceTimersByTime(1400);
        expect(width(x > 0 ? 'R' : 'L')).toBeLessThan(width(x > 0 ? 'L' : 'R') - 0.06);
        expect(
          Number(transform('muzzle').match(/translate\(([-.\d]+)/)?.[1] ?? 0) * x
        ).toBeGreaterThan(2);
      }
      vi.advanceTimersByTime(31000);
      expect(width('L')).toBeCloseTo(width('R'), 2);
      unmount();
    } finally {
      choice.mockRestore();
      vi.useRealTimers();
    }
  }
);

test.each([
  'keyboard',
  'click',
  'scroll',
  'pet',
  'notice',
  'hidden',
  'reduced',
  'switch',
  'finish',
])('花卷正面唤醒：%s 优先响应并恢复蹲坐', (kind) => {
  const key = 'cc-notice.pet.character',
    old = localStorage.getItem(key);
  localStorage.setItem(key, 'calico');
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
    ],
  });
  listenMock.mockReset().mockResolvedValue(vi.fn());
  const state = createDesktopPetRuntime();
  const { container, unmount, rerender } = render(<DesktopPetCanvasRenderer runtime={state} />);
  const part = (name: string) => container.querySelector(`[data-part=${name}]`)!;
  const emit = (payload: object) => listenMock.mock.calls[0][1]({ payload });
  const move = () => emit({ type: 'pointer-target', normalizedX: 0.2, normalizedY: 0.1 });
  const advance = (ms: number) => vi.advanceTimersByTime(ms);
  try {
    // 首次舔爪为随机时刻，按真正的抬腕动作定位，而非假定固定时间。
    advance(7400);
    let elapsed = 7400;
    while (elapsed < 11900 && part('pawInFront').getAttribute('display') !== 'inline') {
      advance(80);
      elapsed += 80;
    }
    expect(part('groomPaw')).toBeNull();
    expect(part('pawInFront')).toHaveAttribute('display', 'inline');
    expect(part('leftArm')).not.toHaveAttribute('visibility', 'hidden');
    advance(900);
    expect(
      Number(
        part('left')
          .getAttribute('transform')!
          .match(/-?[\d.]+/g)![1]
      )
    ).toBeLessThan(-38);
    const chestX = Number(
      part('seated')
        .getAttribute('transform')
        ?.match(/-?[\d.]+/)?.[0] ?? 160
    );
    const shoulderX = Number(
      part('leftArm')
        .getAttribute('transform')!
        .match(/-?[\d.]+/)![0]
    );
    expect(chestX - shoulderX).toBeLessThanOrEqual(43);
    advance(31300 - elapsed - 900);
    expect(part('loaf')).toHaveAttribute('opacity', '1');
    expect(part('leftArm')).not.toHaveAttribute('visibility', 'hidden');
    move();
    advance(120);
    expect(part('loaf')).toHaveAttribute('opacity', '1');
    expect(container.querySelector('[data-part=profile]')).toBeNull();
    expect(part('pawInFront')).toHaveAttribute('display', 'none');
    switch (kind) {
      case 'keyboard':
        emit({ type: 'keyboard-activity', active: true, intensity: 1 });
        break;
      case 'click':
        emit({ type: 'mouse-click', button: 'left' });
        break;
      case 'scroll':
        emit({ type: 'scroll', x: 0, y: -1, continuous: false });
        break;
      case 'pet':
        fireEvent.mouseDown(part('head'));
        fireEvent.mouseUp(part('head'));
        break;
      case 'notice':
        rerender(<DesktopPetCanvasRenderer runtime={runtime()} />);
        break;
      case 'hidden':
        rerender(<DesktopPetCanvasRenderer runtime={{ ...state, visibility: 'hidden-by-user' }} />);
        expect(part('loaf')).toHaveAttribute('opacity', '0');
        rerender(<DesktopPetCanvasRenderer runtime={state} />);
        break;
      case 'reduced':
        rerender(<DesktopPetCanvasRenderer runtime={state} reducedMotion />);
        break;
      case 'switch':
        for (const id of ['ginger', 'calico'])
          act(() => {
            localStorage.setItem(key, id);
            window.dispatchEvent(new Event('pet-character'));
          });
        break;
      case 'finish':
        advance(600);
        expect(part('left')).toHaveAttribute('transform', 'translate(16 0)');
        break;
    }
    advance(60);
    if (kind === 'notice') {
      rerender(<DesktopPetCanvasRenderer runtime={{ ...state, phase: 'done' }} />);
      advance(500);
      for (const hand of ['pad', 'padR']) expect(part(hand)).toHaveAttribute('opacity', '1');
      for (const toes of ['toesL', 'toesR']) expect(part(toes)).toHaveAttribute('opacity', '0');
      rerender(
        <DesktopPetCanvasRenderer
          runtime={state}
          reaction={{ action: 'wave', expression: 'smile' }}
        />
      );
      advance(600);
      expect(part('padR')).toHaveAttribute('opacity', '0');
      expect(part('toesR')).toHaveAttribute('opacity', '1');
    }
    expect(part('loaf')).toHaveAttribute('opacity', '0');
    expect(part('leftArm')).not.toHaveAttribute('visibility', 'hidden');
    move();
    advance(1600);
    expect(part('loaf')).toHaveAttribute('opacity', '0');
  } finally {
    unmount();
    vi.useRealTimers();
    if (old === null) localStorage.removeItem(key);
    else localStorage.setItem(key, old);
  }
});

test.each(
  (['calico', 'ginger'] as const).flatMap((id) =>
    (['wave', 'wag', 'cheer', 'bounce'] as const).map((action) => ({ id, action }))
  )
)('$id $action 睁眼微笑，仍可自然眨眼', ({ id, action }) => {
  const key = 'cc-notice.pet.character',
    old = localStorage.getItem(key);
  localStorage.setItem(key, id);
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
    ],
  });
  const { container, unmount } = render(
    <DesktopPetCanvasRenderer
      preview
      runtime={createDesktopPetRuntime()}
      reaction={{ action, expression: 'auto' }}
    />
  );
  const eyes = (open: boolean) => {
    const visible = container.querySelectorAll(
      `[data-part=${open ? 'openEye' : 'closedEye'}][opacity="1"]`
    );
    expect(visible).toHaveLength(2);
    expect(container.querySelector('[data-part=smile]')).toHaveAttribute('opacity', '1');
  };
  try {
    vi.advanceTimersByTime(500);
    eyes(true);
    vi.advanceTimersByTime(4340);
    eyes(false);
    vi.advanceTimersByTime(250);
    eyes(true);
  } finally {
    unmount();
    vi.useRealTimers();
    if (old === null) localStorage.removeItem(key);
    else localStorage.setItem(key, old);
  }
});

test('花卷动作预览：呼叫露掌，起跳时后爪先撑地再离开，结束后收回', () => {
  const key = 'cc-notice.pet.character',
    old = localStorage.getItem(key);
  localStorage.setItem(key, 'calico');
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
    ],
  });
  const state = createDesktopPetRuntime();
  const preview = (action: 'call' | 'bounce' | 'still', reduced = false) => (
    <DesktopPetCanvasRenderer
      preview
      runtime={state}
      reducedMotion={reduced}
      reaction={{ action, expression: 'auto' }}
    />
  );
  const { container, rerender, unmount } = render(preview('call'));
  const part = (name: string) => container.querySelector(`[data-part=${name}]`)!;
  try {
    vi.advanceTimersByTime(650);
    expect(part('pad')).toHaveAttribute('opacity', '1');
    expect(part('padR')).toHaveAttribute('opacity', '0');
    expect(part('toesL')).toHaveAttribute('opacity', '0');
    rerender(preview('bounce'));
    vi.advanceTimersByTime(208);
    const hind = part('hindLegs');
    const foot = () =>
      part('hindPaw')
        .getAttribute('transform')!
        .match(/-?[\d.]+/g)!
        .map(Number);
    expect(hind).toHaveAttribute('visibility', 'hidden');
    expect(
      hind.compareDocumentPosition(part('seated')) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(container.querySelectorAll('[data-part=hindPaw]')).toHaveLength(2);
    const shoulderDistance =
      Number(
        part('arm')
          .getAttribute('transform')!
          .match(/-?[\d.]+/g)![0]
      ) -
      Number(
        part('leftArm')
          .getAttribute('transform')!
          .match(/-?[\d.]+/g)![0]
      );
    const crouch = part('torso').getAttribute('transform');
    vi.advanceTimersByTime(112);
    expect(part('torso').getAttribute('transform')).not.toBe(crouch);
    expect(hind).toHaveAttribute('visibility', 'visible');
    const [x, floor] = foot();
    // 两只短爪位于白腹下方，蹬地时脚底还没有离地。
    expect(320 - 2 * x).toBeCloseTo(76, 0);
    expect(Math.abs(320 - 2 * x - shoulderDistance)).toBeLessThan(6);
    expect(floor).toBeCloseTo(217, 0);
    vi.advanceTimersByTime(224);
    expect(hind).toHaveAttribute('visibility', 'visible');
    expect(foot()[0]).toBeGreaterThan(x);
    expect(foot()[1]).toBeLessThan(floor - 27);
    vi.advanceTimersByTime(144);
    expect(foot()).toEqual([x, floor]);
    expect(hind).toHaveAttribute('visibility', 'visible');
    vi.advanceTimersByTime(192);
    expect(hind).toHaveAttribute('visibility', 'hidden');
    rerender(preview('still'));
    vi.advanceTimersByTime(900);
    expect(part('hindLegs')).toHaveAttribute('visibility', 'hidden');
    rerender(preview('bounce', true));
    vi.advanceTimersByTime(550);
    expect(part('hindLegs')).toHaveAttribute('visibility', 'hidden');
  } finally {
    unmount();
    vi.useRealTimers();
    if (old === null) localStorage.removeItem(key);
    else localStorage.setItem(key, old);
  }
});

test('花卷触鼠时肩根留在外侧，腕部跟随鼠标', () => {
  const key = 'cc-notice.pet.character',
    old = localStorage.getItem(key);
  localStorage.setItem(key, 'calico');
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
    ],
  });
  listenMock.mockReset().mockResolvedValue(vi.fn());
  const { container, unmount } = render(
    <DesktopPetCanvasRenderer runtime={createDesktopPetRuntime()} />
  );
  const point = (part: string) =>
    container
      .querySelector(`[data-part=${part}]`)!
      .getAttribute('transform')!
      .match(/-?[\d.]+/g)!
      .map(Number);
  try {
    vi.advanceTimersByTime(600);
    const [home, shoulderHeight] = point('leftArm');
    expect(shoulderHeight).toBeGreaterThan(161);
    expect(home).toBeGreaterThan(109);
    expect(point('arm')[0] - home).toBeCloseTo(76, 0);
    expect(212 + point('right')[0] - 112 - point('left')[0]).toBeCloseTo(64, 0);
    listenMock.mock.calls[0][1]({
      payload: { type: 'pointer-target', normalizedX: -0.4, normalizedY: 0.4 },
    });
    vi.advanceTimersByTime(600);
    const [x, y] = point('leftArm');
    expect(x).toBeLessThan(home - 10);
    expect(x).toBeGreaterThan(90);
    expect(y).toBeGreaterThanOrEqual(shoulderHeight - 2);
    expect(y).toBeLessThan(182);
    expect(112 + point('left')[0]).toBeCloseTo(30, 0);
  } finally {
    unmount();
    vi.useRealTimers();
    if (old === null) localStorage.removeItem(key);
    else localStorage.setItem(key, old);
  }
});

test.each(['calico', 'doudou', 'ginger'])(
  '%s 预设休息按屈肘、落胸顺序运动，退出时回到原位',
  (pet) => {
    const key = 'cc-notice.pet.character',
      old = localStorage.getItem(key);
    localStorage.setItem(key, pet);
    vi.useFakeTimers({
      toFake: [
        'performance',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'setTimeout',
        'clearTimeout',
      ],
    });
    listenMock.mockReset().mockResolvedValue(vi.fn());
    const state = createDesktopPetRuntime();
    const { container, rerender, unmount } = render(
      <DesktopPetCanvasRenderer
        runtime={state}
        reaction={{ action: 'rest', expression: 'sleepy' }}
      />
    );
    const part = (name: string) => container.querySelector(`[data-part=${name}]`)!;
    try {
      expect(part('restFur')).toHaveAttribute('opacity', '0');
      vi.advanceTimersByTime(400);
      const first = part('leftArm').getAttribute('d');
      vi.advanceTimersByTime(370);
      const opacity = Number(part('restFur').getAttribute('opacity'));
      expect(opacity).toBeGreaterThan(0);
      expect(opacity).toBeLessThan(1);
      vi.advanceTimersByTime(630);
      expect(part('restFur')).toHaveAttribute('opacity', '1');
      expect(part('leftArm').getAttribute('d')).not.toBe(first);
      expect(part('loaf')).toHaveAttribute('opacity', '1');
      expect(part('chestTuft').getAttribute('d')).toContain('Q');
      rerender(<DesktopPetCanvasRenderer runtime={state} />);
      vi.advanceTimersByTime(900);
      expect(part('loaf')).toHaveAttribute('opacity', '0');
      expect(part('restFur')).toHaveAttribute('opacity', '0');
      rerender(
        <DesktopPetCanvasRenderer
          runtime={state}
          reaction={{ action: 'pat', expression: 'love' }}
        />
      );
      vi.advanceTimersByTime(720);
      expect(part('pawInFront')).toHaveAttribute('display', 'inline');
      const clip = part('wristClip');
      const [, cy, scale] = clip
        .getAttribute('transform')!
        .match(/-?[\d.]+/g)!
        .map(Number);
      expect(cy + Number(clip.getAttribute('r')) * scale).toBeGreaterThan(185);
    } finally {
      unmount();
      vi.useRealTimers();
      if (old === null) localStorage.removeItem(key);
      else localStorage.setItem(key, old);
    }
  }
);

test('bubble does not rescale the stage', () => {
  const state = createDesktopPetRuntime();
  const { container, rerender } = render(<DesktopPetCanvasRenderer runtime={state} preview />);
  const box = () => container.querySelector('svg')!.getAttribute('viewBox');
  const before = box();
  rerender(
    <DesktopPetCanvasRenderer
      runtime={{ ...state, bubble: { text: '收到', expiresAt: '' } }}
      preview
    />
  );
  expect(screen.getByText('收到')).toBeTruthy();
  expect(box()).toBe(before);
});

function notice(id: string, phase: 'done' | 'failed' | 'waiting') {
  const state = runtime();
  return {
    ...state,
    phase,
    activeIntent: { ...state.activeIntent!, eventId: id, phase },
    bubble: { ...state.bubble!, text: id },
  };
}
test('replacement lowers the raised paw continuously and keeps the original deadline', () => {
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
    ],
  });
  listenMock.mockResolvedValue(vi.fn());
  const { container, rerender, unmount } = render(
    <DesktopPetCanvasRenderer runtime={notice('A', 'done')} />
  );
  const advance = (ms: number) =>
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  const y = () =>
    Number(
      container
        .querySelector('[data-part=right]')!
        .getAttribute('transform')!
        .split(' ')[1]
        .slice(0, -1)
    );
  try {
    advance(800);
    const start = y();
    expect(start).toBeLessThan(-30);
    rerender(<DesktopPetCanvasRenderer runtime={notice('B', 'failed')} />);
    expect(screen.queryByText('B')).toBeNull();
    advance(16);
    expect(container.firstElementChild).toHaveAttribute('data-action', 'transition');
    expect(Math.abs(y() - start)).toBeLessThan(6);
    expect(container.querySelector('[data-part=cheer]')).toHaveAttribute('opacity', '0');
    advance(64);
    const smile = Number(container.querySelector('[data-part=smile]')?.getAttribute('opacity'));
    expect(smile).toBeGreaterThan(0.2);
    expect(smile).toBeLessThan(0.8);
    expect(y()).toBeGreaterThan(start);
    expect(y()).toBeLessThan(-5);
    rerender(<DesktopPetCanvasRenderer runtime={notice('C', 'waiting')} />);
    advance(69);
    expect(screen.queryByText('C')).toBeNull();
    advance(11);
    expect(screen.getByText('C')).toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute('data-action', 'waiting');
    expect(screen.queryByText('B')).toBeNull();
  } finally {
    unmount();
    vi.useRealTimers();
  }
});
test('expiry, hiding and reduced motion clear pending replacements', () => {
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
    ],
  });
  listenMock.mockResolvedValue(vi.fn());
  const { rerender, unmount } = render(<DesktopPetCanvasRenderer runtime={notice('A', 'done')} />);
  try {
    rerender(<DesktopPetCanvasRenderer runtime={notice('B', 'failed')} />);
    rerender(<DesktopPetCanvasRenderer runtime={createDesktopPetRuntime()} />);
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.queryByText('B')).toBeNull();
    rerender(<DesktopPetCanvasRenderer runtime={notice('C', 'waiting')} />);
    rerender(
      <DesktopPetCanvasRenderer
        runtime={{ ...notice('D', 'done'), visibility: 'hidden-by-user' }}
      />
    );
    rerender(<DesktopPetCanvasRenderer runtime={notice('D', 'done')} />);
    expect(screen.getByText('D')).toBeInTheDocument();
    rerender(<DesktopPetCanvasRenderer runtime={notice('E', 'failed')} reducedMotion />);
    expect(screen.getByText('E')).toBeInTheDocument();
  } finally {
    unmount();
    vi.useRealTimers();
  }
});

test.each(['pointer', 'typing', 'notice', 'reduced', 'switch', 'sleep', 'preview'])(
  '豆豆仰望时 %s 接管后不残留歪头或吐舌',
  (kind) => {
    const key = 'cc-notice.pet.character',
      old = localStorage.getItem(key);
    localStorage.setItem(key, 'doudou');
    vi.useFakeTimers({
      toFake: [
        'performance',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'setTimeout',
        'clearTimeout',
      ],
    });
    listenMock.mockReset().mockResolvedValue(vi.fn());
    const state = createDesktopPetRuntime();
    const { container, unmount, rerender } = render(
      <DesktopPetCanvasRenderer runtime={state} preview={kind === 'preview'} />
    );
    const part = (name: string) => container.querySelector(`[data-part=${name}]`)!;
    const emit = (payload: object) => listenMock.mock.calls[0][1]({ payload });
    try {
      vi.advanceTimersByTime(5500);
      if (kind !== 'preview') {
        expect(part('lookUp')).toHaveAttribute('transform', expect.stringContaining('rotate(16'));
        expect(part('peek')).toHaveAttribute('opacity', '1');
      }
      switch (kind) {
        case 'pointer':
          emit({ type: 'pointer-target', normalizedX: -0.75, normalizedY: 0.25 });
          break;
        case 'typing':
          emit({ type: 'keyboard-activity', active: true, intensity: 1 });
          break;
        case 'notice':
          rerender(<DesktopPetCanvasRenderer runtime={{ ...state, phase: 'done' }} />);
          break;
        case 'reduced':
          rerender(<DesktopPetCanvasRenderer runtime={state} reducedMotion />);
          break;
        case 'switch':
          for (const id of ['calico', 'doudou'])
            act(() => {
              localStorage.setItem(key, id);
              window.dispatchEvent(new Event('pet-character'));
            });
          break;
        case 'sleep':
          vi.advanceTimersByTime(25500);
          expect(part('closedEye')).toHaveAttribute('opacity', '1');
          expect(part('loaf')).toHaveAttribute('visibility', 'visible');
          emit({ type: 'pointer-target', normalizedX: 0, normalizedY: 0 });
          break;
      }
      vi.advanceTimersByTime(720);
      expect(part('peek')).toHaveAttribute('opacity', '0');
      expect(part('lookUp')).toHaveAttribute('transform', '');
      if (kind === 'pointer')
        expect(
          Number(
            part('left')
              .getAttribute('transform')!
              .match(/-?[\d.]+/)![0]
          ) + 112
        ).toBeCloseTo(30, 0);
      if (kind === 'notice')
        for (const p of ['pad', 'padR', 'smile', 'openEye'])
          expect(part(p)).toHaveAttribute('opacity', '1');
      if (kind === 'sleep') expect(part('loaf')).toHaveAttribute('visibility', 'hidden');
    } finally {
      unmount();
      vi.useRealTimers();
      if (old === null) localStorage.removeItem(key);
      else localStorage.setItem(key, old);
    }
  }
);

test.each(['groom', 'smile'] as const)('豆豆 %s 时保持 W 形上唇，舌根不脱离嘴缝', (kind) => {
  const key = 'cc-notice.pet.character',
    old = localStorage.getItem(key);
  localStorage.setItem(key, 'doudou');
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
    ],
  });
  listenMock.mockReset().mockResolvedValue(vi.fn());
  const state = createDesktopPetRuntime();
  const scene = (done = false) => (
    <DesktopPetCanvasRenderer runtime={done ? { ...state, phase: 'done' } : state} />
  );
  const { container, rerender, unmount } = render(scene());
  const part = (name: string) => container.querySelector(`[data-part=${name}]`)!;
  try {
    vi.advanceTimersByTime(1000);
    const lips = part('mouth').innerHTML;
    if (kind === 'groom') {
      vi.advanceTimersByTime(7200);
      let strokes = 0,
        visible = false;
      for (let i = 0; i < 410; i++) {
        vi.advanceTimersByTime(16);
        const tongue = part('tongue');
        const active = tongue.getAttribute('opacity') === '1';
        if (active) {
          if (!visible) strokes++;
          expect(tongue.getAttribute('transform')).toMatch(/^translate\(0 118\) scale/);
          expect(tongue.parentElement!.getAttribute('clip-path')).toMatch(/^url/);
          expect(
            tongue.compareDocumentPosition(part('mouth')) & Node.DOCUMENT_POSITION_FOLLOWING
          ).toBeTruthy();
          expect(part('mouth').innerHTML).toBe(lips);
        }
        visible = active;
      }
      expect(strokes).toBe(3);
    } else {
      rerender(scene(true));
      vi.advanceTimersByTime(64);
      expect(part('mouth')).toHaveAttribute('opacity', '1');
      expect(part('mouth').innerHTML).toBe(lips);
      const amount = () => Number(part('smile').getAttribute('opacity'));
      expect(amount()).toBeGreaterThan(0);
      expect(amount()).toBeLessThan(1);
      const opening = part('smile').getAttribute('transform');
      vi.advanceTimersByTime(240);
      expect(amount()).toBe(1);
      expect(part('smile').getAttribute('transform')).not.toBe(opening);
      rerender(scene());
      vi.advanceTimersByTime(64);
      expect(amount()).toBeGreaterThan(0);
      expect(amount()).toBeLessThan(1);
      vi.advanceTimersByTime(320);
      expect(amount()).toBe(0);
      expect(part('mouth').innerHTML).toBe(lips);
    }
  } finally {
    unmount();
    vi.useRealTimers();
    if (old === null) localStorage.removeItem(key);
    else localStorage.setItem(key, old);
  }
});

test.each([
  ['wave', 'smile'],
  ['wag', 'smile'],
  ['cheer', 'smile'],
  ['bounce', 'smile'],
  ['pat', 'smile'],
  ['call', 'wonder'],
  ['tilt', 'wonder'],
  ['sulk', 'concern'],
] as const)('花卷 %s 的 %s 从当前唇形连续开合，打断不闪回', (action, partName) => {
  const key = 'cc-notice.pet.character',
    old = localStorage.getItem(key);
  localStorage.setItem(key, 'calico');
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
    ],
  });
  const state = createDesktopPetRuntime();
  const scene = (active: boolean, reducedMotion = false) => (
    <DesktopPetCanvasRenderer
      runtime={state}
      preview
      reducedMotion={reducedMotion}
      reaction={{ action: active ? action : 'still', expression: 'auto' }}
    />
  );
  const { container, rerender, unmount } = render(scene(false));
  const part = (name: string) => container.querySelector(`[data-part=${name}]`)!;
  const opacity = () => Number(part(partName).getAttribute('opacity'));
  try {
    vi.advanceTimersByTime(480);
    expect(opacity()).toBe(0);
    rerender(scene(true));
    vi.advanceTimersByTime(64);
    expect(opacity()).toBeGreaterThan(0);
    expect(opacity()).toBeLessThan(1);
    if (partName !== 'concern') {
      expect(part('mouth')).toHaveAttribute('opacity', '1');
      expect(part(partName).getAttribute('transform')).toMatch(/^translate\(0 124\) scale\(1 0\./);
      expect(
        part(partName).compareDocumentPosition(part('mouth')) & Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
    }
    const half = opacity();
    rerender(scene(false));
    vi.advanceTimersByTime(16);
    expect(opacity()).toBeLessThan(half);
    expect(opacity()).toBeGreaterThan(0);
    rerender(scene(true));
    vi.advanceTimersByTime(260);
    expect(opacity()).toBe(1);
    rerender(scene(false));
    vi.advanceTimersByTime(64);
    expect(opacity()).toBeGreaterThan(0);
    expect(opacity()).toBeLessThan(1);
    vi.advanceTimersByTime(260);
    expect(opacity()).toBe(0);
    expect(part('mouth')).toHaveAttribute('opacity', '1');
    rerender(scene(true, true));
    vi.advanceTimersByTime(32);
    expect(opacity()).toBe(1);
  } finally {
    unmount();
    vi.useRealTimers();
    if (old === null) localStorage.removeItem(key);
    else localStorage.setItem(key, old);
  }
});

test.each(['golden', 'orangeWhite', 'orangeTabby'] as const)(
  '橘子 %s 揣爪、睡醒和通知接管不残留胸毛与掌心',
  (coat) => {
    const key = 'cc-notice.pet.character',
      old = localStorage.getItem(key);
    localStorage.setItem(key, 'ginger');
    vi.useFakeTimers({
      toFake: [
        'performance',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'setTimeout',
        'clearTimeout',
      ],
    });
    listenMock.mockReset().mockResolvedValue(vi.fn());
    const state = createDesktopPetRuntime();
    const scene = (action?: 'rest' | 'pat' | 'cheer' | 'call' | 'bounce', still = false) => (
      <DesktopPetCanvasRenderer
        runtime={state}
        coat={coat}
        reducedMotion={still}
        reaction={action ? { action, expression: 'auto' } : undefined}
      />
    );
    const { container, rerender, unmount } = render(scene());
    const part = (name: string) => container.querySelector(`[data-part=${name}]`)!;
    const advance = (ms: number) =>
      act(() => {
        vi.advanceTimersByTime(ms);
      });
    try {
      advance(31100);
      expect(part('closedEye')).toHaveAttribute('opacity', '1');
      expect(part('toesL')).toHaveAttribute('opacity', '0');
      expect(part('loaf')).toHaveAttribute('visibility', 'visible');
      const width = Number(
        part('seated')
          .getAttribute('transform')!
          .match(/scale\(([\d.]+)/)![1]
      );
      expect(width).toBeGreaterThan(1);
      expect(width).toBeLessThanOrEqual(1.17);
      expect(
        Number(
          part('gingerTip')
            .getAttribute('transform')!
            .match(/-?[\d.]+/)![0]
        )
      ).toBeGreaterThan(0);
      listenMock.mock.calls[0][1]({
        payload: { type: 'pointer-target', normalizedX: 0.2, normalizedY: 0.1 },
      });
      advance(120);
      expect(part('loaf')).toHaveAttribute('visibility', 'visible');
      advance(700);
      expect(part('loaf')).toHaveAttribute('visibility', 'hidden');
      expect(part('openEye')).toHaveAttribute('opacity', '1');
      rerender(scene('rest'));
      advance(1500);
      expect(part('loaf')).toHaveAttribute('visibility', 'visible');
      expect(part('toesR')).toHaveAttribute('opacity', '0');
      expect(part('torso').getAttribute('transform')).not.toMatch(/scale\([^ ]+ 0\.6/);
      rerender(scene('cheer'));
      advance(700);
      expect(part('loaf')).toHaveAttribute('visibility', 'hidden');
      for (const p of ['openEye', 'pad', 'padR']) expect(part(p)).toHaveAttribute('opacity', '1');
      // 两侧白袜由肩指向腕，翻掌时渐变方向也必须翻转。
      for (const name of ['sleeveL', 'sleeveR'])
        expect(Number(part(name)?.getAttribute('y2'))).toBeLessThan(0);
      rerender(scene('call'));
      advance(700);
      expect(part('padR')).toHaveAttribute('opacity', '0');
      expect(part('wonder')).toHaveAttribute('opacity', '1');
      rerender(scene('pat'));
      advance(780);
      expect(part('pawInFront')).toHaveAttribute('display', 'inline');
      expect(part('closedEye')).toHaveAttribute('opacity', '1');
      rerender(scene('bounce'));
      advance(530);
      expect(part('hindLegs')).toHaveAttribute('visibility', 'visible');
      expect(part('pawInFront')).toHaveAttribute('display', 'none');
      rerender(scene('rest', true));
      advance(600);
      expect(part('loaf')).toHaveAttribute('visibility', 'hidden');
      expect(part('hindLegs')).toHaveAttribute('visibility', 'hidden');
    } finally {
      unmount();
      vi.useRealTimers();
      if (old === null) localStorage.removeItem(key);
      else localStorage.setItem(key, old);
    }
  }
);

test.each(['calico', 'doudou', 'ginger', 'dengpao'] as const)(
  '%s 庆祝时双后爪连续两轮踩稳键盘后沿，回正后藏起',
  (id) => {
    const key = 'cc-notice.pet.character',
      old = localStorage.getItem(key);
    localStorage.setItem(key, id);
    vi.useFakeTimers({ toFake: ['performance', 'requestAnimationFrame', 'cancelAnimationFrame'] });
    const state = createDesktopPetRuntime();
    const scene = (action: 'cheer' | 'still', reduced = false) => (
      <DesktopPetCanvasRenderer
        preview
        runtime={state}
        reaction={{ action, expression: 'auto' }}
        reducedMotion={reduced}
      />
    );
    const { container, rerender, unmount } = render(scene('cheer'));
    const part = (name: string) => container.querySelector(`[data-part=${name}]`)!;
    const paws = container.querySelectorAll('[data-part=hindPaw]');
    try {
      expect(paws).toHaveLength(2);
      let highest = 0;
      let peaks = 0,
        raised = false;
      for (let frame = 0; frame < 132; frame++) {
        vi.advanceTimersByTime(16);
        const y = Number(
          part('torso')
            .getAttribute('transform')!
            .match(/-?[\d.]+/g)![1]
        );
        highest = Math.min(highest, y);
        if (y < -5) {
          if (!raised) peaks++;
          expect(part('hindLegs')).toHaveAttribute('visibility', 'visible');
          expect(part('jumpShadow')).toHaveAttribute('opacity', '0');
          for (const paw of paws) expect(paw).toHaveAttribute('transform', 'translate(122 217)');
        }
        raised = y < -5;
      }
      expect(peaks).toBe(2);
      // 花卷腹缘 y=229，比键盘上沿低 4，留出描边后仍需露出趾尖。
      if (id === 'calico') expect(229 + highest).toBeLessThanOrEqual(221);
      vi.advanceTimersByTime(352);
      rerender(scene('still'));
      vi.advanceTimersByTime(16);
      expect(part('hindLegs')).toHaveAttribute('visibility', 'visible');
      vi.advanceTimersByTime(600);
      expect(part('hindLegs')).toHaveAttribute('visibility', 'hidden');
      rerender(scene('cheer', true));
      vi.advanceTimersByTime(600);
      expect(part('hindLegs')).toHaveAttribute('visibility', 'hidden');
    } finally {
      unmount();
      vi.useRealTimers();
      if (old === null) localStorage.removeItem(key);
      else localStorage.setItem(key, old);
    }
  }
);

test.each(['lynx', 'bicolor', 'mist'] as const)(
  '灯泡 %s：慢眨眼、三舔、揣爪和触鼠后回正',
  (coat) => {
    const key = 'cc-notice.pet.character',
      prev = localStorage.getItem(key);
    localStorage.setItem(key, 'dengpao');
    vi.useFakeTimers({
      toFake: [
        'performance',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'setTimeout',
        'clearTimeout',
      ],
    });
    listenMock.mockReset().mockResolvedValue(vi.fn());
    // 固定本组自然行为的随机源，避免后续随机眨眼覆盖 5660ms 的慢眨回正采样。
    const rng = vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const state = createDesktopPetRuntime();
    const { container, unmount, rerender } = render(
      <DesktopPetCanvasRenderer runtime={state} coat={coat} />
    );
    const part = (name: string) => container.querySelector(`[data-part=${name}]`)!;
    const emit = (payload: object) => listenMock.mock.calls[0][1]({ payload });
    const move = () => emit({ type: 'pointer-target', normalizedX: -0.9, normalizedY: 0.3 });
    const advance = (ms: number) =>
      act(() => {
        vi.advanceTimersByTime(ms);
      });
    try {
      expect(container.firstElementChild).toHaveAttribute('data-coat', coat);
      advance(1800);
      expect(part('left')).toHaveAttribute('transform', 'translate(10 0)');
      expect(part('right')).toHaveAttribute('transform', 'translate(-14 0)');
      const home = part('ruff').getAttribute('transform');
      advance(2900);
      let blink = 0;
      for (let i = 0; i < 60; i++) {
        advance(16);
        if (part('closedEye').getAttribute('opacity') === '1') blink++;
      }
      expect(blink).toBeGreaterThan(5);
      expect(part('openEye')).toHaveAttribute('opacity', '1');
      advance(1700);
      let strokes = 0,
        visible = false;
      for (let i = 0; i < 420; i++) {
        advance(16);
        const tongue = part('tongue');
        const active = tongue.getAttribute('opacity') === '1';
        if (active) {
          if (!visible) strokes++;
          expect(tongue.getAttribute('transform')).toMatch(/^translate\(0 119\) scale/);
          expect(part('pawInFront')).toHaveAttribute('display', 'inline');
        }
        visible = active;
      }
      expect(strokes).toBe(3);
      advance(17200);
      expect(part('closedEye')).toHaveAttribute('opacity', '1');
      expect(part('ruff').getAttribute('transform')).not.toBe(home);
      expect(part('toesL')).toHaveAttribute('opacity', '0');
      move();
      advance(780);
      expect(part('openEye')).toHaveAttribute('opacity', '1');
      expect(part('pawInFront')).toHaveAttribute('display', 'none');
      move();
      advance(680);
      expect(
        Number(
          part('left')
            .getAttribute('transform')!
            .match(/-?[\d.]+/)![0]
        ) + 112
      ).toBeCloseTo(30, 0);
      rerender(<DesktopPetCanvasRenderer runtime={{ ...state, phase: 'done' }} coat={coat} />);
      advance(600);
      for (const n of ['pad', 'padR', 'openEye', 'mouth'])
        expect(part(n)).toHaveAttribute('opacity', '1');
      rerender(<DesktopPetCanvasRenderer runtime={state} coat={coat} reducedMotion />);
      advance(650);
      expect(part('hindLegs')).toHaveAttribute('visibility', 'hidden');
      expect(part('slowLid')).toHaveAttribute('transform', '');
    } finally {
      rng.mockRestore();
      unmount();
      vi.useRealTimers();
      if (prev === null) localStorage.removeItem(key);
      else localStorage.setItem(key, prev);
    }
  }
);

test.each(['lynx', 'bicolor', 'mist'] as const)(
  '灯泡 %s：歪头与点头带动肩胸，围脖随身体而非独立旋转',
  (coat) => {
    const choice = vi.spyOn(selection, 'useCharacter').mockReturnValue(['dengpao', vi.fn()]);
    vi.useFakeTimers({ toFake: ['performance', 'requestAnimationFrame', 'cancelAnimationFrame'] });
    const state = createDesktopPetRuntime();
    const scene = (action: 'tilt' | 'nod' | 'rest' | 'bounce' | 'still') => (
      <DesktopPetCanvasRenderer
        preview
        runtime={state}
        coat={coat}
        reaction={{ action, expression: 'auto' }}
      />
    );
    const { container, rerender, unmount } = render(scene('tilt'));
    const part = (n: string) => container.querySelector(`[data-part=${n}]`)!;
    const transform = (el: Element) => el.getAttribute('transform');
    const point = (name: string) =>
      transform(part(name))!
        .match(/-?[\d.]+/g)!
        .map(Number);
    const bound = () => {
      const ruff = part('ruff');
      for (const name of ['torso', 'seated']) {
        const parent = ruff.closest(`[data-part=${name}]`);
        expect(parent).not.toBeNull();
        expect(transform(parent!)).toBe(transform(part(name)));
      }
      expect(part('keyboard').closest('[data-part=torso]')).toBeNull();
    };
    try {
      vi.advanceTimersByTime(600);
      // 歪头应带动肩部，不能仅把躯干水平平移四个单位。
      expect(point('leftArm')[0]).toBeLessThan(113);
      bound();
      rerender(scene('nod'));
      vi.advanceTimersByTime(560);
      bound();
      expect(point('leftArm')[1]).toBeGreaterThan(178);
      rerender(scene('bounce'));
      for (const dt of [190, 160, 176, 260]) {
        vi.advanceTimersByTime(dt);
        bound();
      }
      rerender(scene('rest'));
      vi.advanceTimersByTime(1600);
      bound();
      expect(part('toesL')).toHaveAttribute('opacity', '0');
      rerender(scene('still'));
      vi.advanceTimersByTime(1500);
      bound();
      expect(point('leftArm')[0]).toBeCloseTo(119, 0);
    } finally {
      unmount();
      choice.mockRestore();
      vi.useRealTimers();
    }
  }
);

test.each(['ginger', 'dengpao'] as const)(
  '%s 折肘时毛色随前臂连续转动，不在肩腕靠近时反向扫过',
  (id) => {
    listenMock.mockReset().mockResolvedValue(vi.fn());
    const selectionMock = vi.spyOn(selection, 'useCharacter').mockReturnValue([id, vi.fn()]);
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    vi.useFakeTimers({
      toFake: [
        'performance',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'setTimeout',
        'clearTimeout',
      ],
    });
    const { container, unmount } = render(
      <DesktopPetCanvasRenderer runtime={createDesktopPetRuntime()} />
    );
    try {
      const paint = container.querySelector('[data-part=sleeveL]')!;
      const angle = () => {
        const [x, y, u, v] = ['x1', 'y1', 'x2', 'y2'].map((k) => Number(paint.getAttribute(k)));
        return (Math.atan2(u - x, v - y) * 180) / Math.PI;
      };
      vi.advanceTimersByTime(7500);
      let prev = angle(),
        maxChange = 0,
        peak = 0;
      for (let i = 0; i < 235; i++) {
        vi.advanceTimersByTime(16);
        const next = angle();
        peak = Math.max(peak, next);
        maxChange = Math.max(maxChange, Math.abs(next - prev));
        prev = next;
      }
      expect(peak).toBeGreaterThan(80);
      expect(maxChange).toBeLessThan(6);
      expect(Math.abs(prev)).toBeLessThan(10);
    } finally {
      unmount();
      vi.useRealTimers();
      selectionMock.mockRestore();
      random.mockRestore();
    }
  }
);

test.each(['calico', 'ginger', 'doudou'])(
  '%s 耳绒与尾线同屏，侧视保留固定脸部明暗',
  (character) => {
    const key = 'cc-notice.pet.character',
      old = localStorage.getItem(key);
    localStorage.setItem(key, character);
    vi.useFakeTimers({
      toFake: [
        'performance',
        'requestAnimationFrame',
        'cancelAnimationFrame',
        'setTimeout',
        'clearTimeout',
      ],
    });
    listenMock.mockReset().mockResolvedValue(vi.fn());
    const { container, unmount } = render(
      <DesktopPetCanvasRenderer runtime={createDesktopPetRuntime()} />
    );
    try {
      const send = listenMock.mock.calls[0][1];
      for (const x of [-1, 0, 1]) {
        send({ payload: { type: 'pointer-target', normalizedX: x, normalizedY: 0 } });
        vi.advanceTimersByTime(512);
        expect(container.querySelector('[data-edge=soft]')).not.toBeNull();
        expect(container.querySelectorAll('[data-fur=tail] path[d]')).toHaveLength(6);
        expect(container.querySelector('[data-part=nap2]')!.getAttribute('d')).toMatch(/^M/);
        if (character === 'calico')
          expect(
            container
              .querySelector('ellipse[fill$="form)"]')
              ?.closest('[data-part]')
              ?.getAttribute('data-part')
          ).toBe('head');
      }
    } finally {
      unmount();
      vi.useRealTimers();
      if (old === null) localStorage.removeItem(key);
      else localStorage.setItem(key, old);
    }
  }
);

test('真实窗口只响应局部悬停；全局视线不抢占，拖窗与通知中断', () => {
  const key = 'cc-notice.pet.character',
    prev = localStorage.getItem(key);
  localStorage.setItem(key, 'ginger');
  listenMock.mockReset().mockResolvedValue(vi.fn());
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
    ],
  });
  vi.stubGlobal('PointerEvent', MouseEvent);
  vi.stubGlobal(
    'DOMPoint',
    class {
      constructor(
        public x: number,
        public y: number
      ) {}
      matrixTransform() {
        return this;
      }
    }
  );
  const state = createDesktopPetRuntime(),
    drag = vi.fn();
  const v = render(<DesktopPetCanvasRenderer runtime={state} onDragStart={drag} />);
  try {
    const root = screen.getByTestId('desktop-pet-canvas-renderer'),
      head = v.container.querySelector('[data-part=head]')!;
    for (const node of [head, v.container.querySelector('svg')!])
      Object.assign(node, { getScreenCTM: () => ({ inverse: () => ({}) }) });
    const send = listenMock.mock.calls[0][1];
    const rub = (x = 160, y = 55) => {
      for (let i = 0; i < 125; i++) {
        send({ payload: { type: 'pointer-target', normalizedX: 0.5, normalizedY: 0.4 } });
        fireEvent.pointerMove(head, { clientX: x + 16 * Math.sin(i / 8), clientY: y, buttons: 0 });
        vi.advanceTimersByTime(16);
      }
    };
    const purr = () => Number(root.querySelector('[data-part=purr]')?.getAttribute('opacity') ?? 0);
    rub();
    expect(purr()).toBeGreaterThan(0.8);
    expect(root.querySelector('[data-part=closedEye]')).toHaveAttribute('opacity', '1');
    expect(drag).not.toHaveBeenCalled();
    fireEvent.mouseDown(head, { button: 0, clientX: 150, clientY: 60 });
    fireEvent.pointerMove(head, { buttons: 1, clientX: 174, clientY: 60 });
    fireEvent.mouseUp(head, { button: 0 });
    vi.advanceTimersByTime(100);
    expect(drag).toHaveBeenCalledTimes(1);
    expect(purr()).toBe(0);
    rub(152, 252);
    expect(purr()).toBe(0);
    rub();
    expect(purr()).toBeGreaterThan(0.8);
    send({ payload: { type: 'keyboard-regions', held: 1, tapped: 1 } });
    vi.advanceTimersByTime(64);
    expect(purr()).toBe(0);
    send({ payload: { type: 'keyboard-regions', held: 0, tapped: 0 } });
    rub();
    expect(purr()).toBeGreaterThan(0.8);
    v.rerender(<DesktopPetCanvasRenderer runtime={runtime()} />);
    vi.advanceTimersByTime(96);
    expect(purr()).toBe(0);
  } finally {
    v.unmount();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    if (prev === null) localStorage.removeItem(key);
    else localStorage.setItem(key, prev);
  }
});

test('失焦后无需点击，通过原生局部移动抚摸；停用和离开时结束', () => {
  const key = 'cc-notice.pet.character',
    prev = localStorage.getItem(key);
  localStorage.setItem(key, 'ginger');
  listenMock.mockReset().mockResolvedValue(vi.fn());
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
    ],
  });
  vi.stubGlobal(
    'DOMPoint',
    class {
      constructor(
        public x: number,
        public y: number
      ) {}
      matrixTransform() {
        return this;
      }
    }
  );
  const drag = vi.fn(),
    v = render(<DesktopPetCanvasRenderer runtime={createDesktopPetRuntime()} onDragStart={drag} />);
  try {
    const root = screen.getByTestId('desktop-pet-canvas-renderer');
    vi.spyOn(root, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 320,
      height: 368,
    } as DOMRect);
    for (const node of [root.querySelector('svg')!, root.querySelector('[data-part=head]')!])
      Object.assign(node, { getScreenCTM: () => ({ inverse: () => ({}) }) });
    const send = listenMock.mock.calls[0][1];
    const warm = () => Number(root.querySelector('[data-part=purr]')?.getAttribute('opacity'));
    const rub = () => {
      for (let j = 0; j < 130; j++) {
        send({
          payload: { type: 'local-hover', x: (160 + 21 * Math.sin(j / 9)) / 320, y: 55 / 368 },
        });
        vi.advanceTimersByTime(16);
      }
    };
    fireEvent(window, new Event('blur'));
    rub();
    expect(warm()).toBeGreaterThan(0.8);
    expect(drag).not.toHaveBeenCalled();
    send({ payload: { type: 'local-leave' } });
    vi.advanceTimersByTime(4800);
    expect(warm()).toBe(0);
    localStorage.setItem('cc-notice.pet.touch.enabled', 'false');
    fireEvent(window, new StorageEvent('storage', { key: 'cc-notice.pet.touch.enabled' }));
    rub();
    expect(warm()).toBe(0);
  } finally {
    v.unmount();
    vi.restoreAllMocks();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.removeItem('cc-notice.pet.touch.enabled');
    if (prev === null) localStorage.removeItem(key);
    else localStorage.setItem(key, prev);
  }
});
