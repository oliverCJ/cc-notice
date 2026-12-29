import { render } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { PetMessage } from './PetMessage';
import type { MessageAnchor } from './petScene';
import type { MascotIntent } from '@/domain/mascotEvent';
const intent: MascotIntent = {
  eventId: 'one',
  phase: 'waiting',
  source: 'ai',
  priority: 90,
  createdAt: '',
  expiresAt: null,
  durationMs: 3000,
  interruptPolicy: 'interruptible',
  petReaction: { mode: 'smart', action: 'auto', expression: 'auto' },
};
test('text is stable on the free side; a replacement clears the old anchor', () => {
  const anchor = { current: null as MessageAnchor | null };
  const rect = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: Element
  ) {
    return this.hasAttribute('data-message')
      ? ({ width: 80, height: 22, left: 213, top: 4 } as DOMRect)
      : ({ width: 320, height: 368, left: 0, top: 0 } as DOMRect);
  });
  try {
    const ui = (i: MascotIntent, text: string, busy: boolean) => (
      <PetMessage
        key={i.eventId}
        intent={i}
        text={text}
        anchor={anchor}
        character="calico"
        mouse={busy}
      />
    );
    const v = render(ui(intent, '下一步', true));
    expect(anchor.current?.id).toBe('one');
    expect(anchor.current?.x).toBeGreaterThan(0.4);
    expect(v.container.firstChild).toHaveAttribute('data-side', 'right');
    v.rerender(ui(intent, '下一步', false));
    expect(v.container.firstChild).toHaveAttribute('data-side', 'right');
    v.rerender(ui({ ...intent, eventId: 'two', phase: 'failed' }, '', false));
    expect(anchor.current).toBeNull();
    expect(v.container.textContent).toBe('!');
  } finally {
    rect.mockRestore();
  }
});
test.each([
  '中文的长消息这里有新进度需要确认',
  '/a/b/very-long-unbroken-file-path',
  '🐾'.repeat(38),
])('stable strip reads up to 32 characters: %s', (text) => {
  const v = render(
    <PetMessage
      intent={intent}
      text={text}
      anchor={{ current: null }}
      character="panda"
      mouse={false}
    />
  );
  expect(v.container.firstChild).toHaveAttribute('data-message', 'strip');
  expect(v.container.querySelector('span')?.textContent).toBe(
    Array.from(text).slice(0, 32).join('')
  );
});

import { messagePlacement } from './petAttention';
import { act } from '@testing-library/react';
test('栗栗按姿态定高，四猫保留双圆泡基准', () => {
  expect(messagePlacement('panda', false, 39)).toBe(-9);
  expect(messagePlacement('panda', true, 39)).toBe(16);
  expect(messagePlacement('calico', false, 39)).toBe(-38);
  const { container } = render(
    <PetMessage
      intent={intent}
      text="确认"
      character="panda"
      mouse={false}
      anchor={{ current: null }}
    />
  );
  expect(container.querySelectorAll('[data-trail] circle')).toHaveLength(2);
});
test('连续工具替换内容保留纸面，旧计时不会清除新消息', () => {
  vi.useFakeTimers();
  try {
    const draw = (id: string) => (
      <PetMessage
        intent={{ ...intent, phase: 'tool', eventId: id, durationMs: 1600 }}
        text={id}
        character="calico"
        mouse={false}
        anchor={{ current: null }}
      />
    );
    const v = render(draw('读取'));
    const paper = v.container.querySelector('[data-paper]');
    expect(paper).not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(900);
    });
    v.rerender(draw('检查'));
    expect(v.container.querySelector('[data-paper]')).toBe(paper);
    act(() => {
      vi.advanceTimersByTime(720);
    });
    expect(v.container).toHaveTextContent('检查');
    act(() => {
      vi.advanceTimersByTime(900);
    });
    expect(v.container.firstChild).toBeNull();
  } finally {
    vi.useRealTimers();
  }
});
