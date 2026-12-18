import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

const listenMock = vi.hoisted(() => vi.fn());
vi.mock('@tauri-apps/api/event', () => ({ listen: listenMock }));

import { createDesktopPetRuntime, reduceDesktopPetRuntime } from '@/domain/desktopPet';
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
  const key = 'cc-notice.pet.character';
  const previous = localStorage.getItem(key);
  try {
    localStorage.setItem(key, 'corgi');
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
    if (previous === null) localStorage.removeItem(key);
    else localStorage.setItem(key, previous);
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
  try {
    listenMock.mockReset().mockResolvedValue(vi.fn());
    const { container, unmount } = render(
      <DesktopPetCanvasRenderer runtime={createDesktopPetRuntime()} />
    );
    listenMock.mock.calls[0][1]({
      payload: { type: 'pointer-target', normalizedX: -0.9, normalizedY: 0.2 },
    });
    vi.advanceTimersByTime(6500);
    expect(container.querySelector('[data-part=pupil]')?.getAttribute('transform')).toMatch(
      /^translate\(-[45]/
    );
    expect(container.querySelector('[data-action=mouse]')).toBeNull();
    vi.advanceTimersByTime(25000);
    expect(container.querySelector('[data-part=closedEye]')).toHaveAttribute('opacity', '1');
    unmount();
  } finally {
    vi.useRealTimers();
  }
});

test.each(['panda', 'corgi', 'yellowDog', 'calico', 'ginger'])(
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
    const key = 'cc-notice.pet.character';
    const old = localStorage.getItem(key);
    try {
      localStorage.setItem(key, id);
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
      if (old === null) localStorage.removeItem(key);
      else localStorage.setItem(key, old);
      vi.useRealTimers();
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
