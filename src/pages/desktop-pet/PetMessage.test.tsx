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
