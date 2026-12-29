import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { PetAppearance } from './PetAppearance';
import { PetOutputFields } from './PetReactionFields';
import { DesktopPetCanvasRenderer } from './DesktopPetCanvasRenderer';
import { DesktopPetWindow } from './DesktopPetWindow';
import { createDesktopPetRuntime } from '@/domain/desktopPet';
import { I18nProvider } from '@/i18n';

vi.mock('@tauri-apps/api/event', () => ({ listen: async () => () => {} }));
const character = 'cc-notice.pet.character',
  panda = 'cc-notice.pet.coat',
  ginger = 'cc-notice.pet.coat.ginger';
afterEach(() => {
  for (const key of [character, panda, ginger]) localStorage.removeItem(key);
});
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
test('年糕同一角色两种毛色，独立于小熊猫，切换和重载保留选色', () => {
  localStorage.setItem(panda, 'blueberry');
  localStorage.setItem(ginger, 'bad');
  const { unmount } = render(<PetAppearance />);
  click(/橘猫/);
  expect(screen.queryByRole('button', { name: '橘白' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.queryByText('蓝莓')).toBeNull();
  const body = screen
    .getByTestId('desktop-pet-canvas-renderer')
    .querySelector('[data-testid=desktop-pet-canvas-body]')!;
  const bib = document.querySelector('[data-part=gingerChest]')!;
  expect(bib.getAttribute('fill')).toContain('ivory');
  click('全橘');
  expect(bib.getAttribute('fill')).toContain('chest');
  expect(
    screen
      .getByTestId('desktop-pet-canvas-renderer')
      .querySelector('[data-testid=desktop-pet-canvas-body]')!
  ).toBe(body);
  expect(localStorage.getItem(character)).toBe('ginger');
  expect(localStorage.getItem(panda)).toBe('blueberry');
  click(/小熊猫/);
  expect(screen.getByText('蓝莓')).toHaveAttribute('aria-pressed', 'true');
  click('抹茶');
  click(/橘猫/);
  expect(screen.getByText('全橘')).toHaveAttribute('aria-pressed', 'true');
  unmount();
  render(
    <I18nProvider language="en-US">
      <PetAppearance />
    </I18nProvider>
  );
  expect(screen.getByRole('button', { name: 'Orange tabby' })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  click('Orange & white');
  expect(localStorage.getItem(panda)).toBe('matcha');
});
test('桌面换色同步同页动作预览，外部改色和重置也生效', () => {
  localStorage.setItem(character, 'ginger');
  const { container } = render(
    <>
      <DesktopPetWindow
        runtime={createDesktopPetRuntime()}
        plugins={[]}
        hostStatus={null}
        rendererMode="canvas-procedural"
        onCommand={() => {}}
      />
      <PetOutputFields change={() => {}} onDuration={() => {}} />
    </>
  );
  fireEvent.contextMenu(screen.getByTestId('desktop-pet-window'));
  expect(screen.queryByText('全橘')).not.toBeNull();
  click('全橘');
  const check = (coat: string) =>
    expect(container.querySelectorAll(`[data-coat="${coat}"]`)).toHaveLength(2);
  check('orangeTabby');
  expect(localStorage.getItem(ginger)).toBe('orangeTabby');
  localStorage.removeItem(ginger);
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key: ginger }));
  });
  check('orangeWhite');
  const ids = Array.from(container.querySelectorAll('svg [id]'), (n) => n.id);
  expect(new Set(ids).size).toBe(ids.length);
});

test('年糕换色时前爪仍在脸下，挥手时肉垫露在脸颊外', () => {
  localStorage.setItem(character, 'ginger');
  vi.useFakeTimers({ toFake: ['performance', 'requestAnimationFrame', 'cancelAnimationFrame'] });
  const { container, unmount } = render(<PetAppearance />);
  const point = (name: string) =>
    container
      .querySelector(`[data-part=${name}]`)!
      .getAttribute('transform')!
      .match(/-?[\d.]+/g)!
      .map(Number);
  try {
    vi.advanceTimersByTime(500);
    expect(point('leftArm')[1]).toBeGreaterThan(164);
    fireEvent.click(screen.getByRole('tab', { name: '互动' }));
    fireEvent.click(screen.getByRole('combobox', { name: '动作' }));
    fireEvent.click(screen.getByRole('option', { name: '点头' }));
    fireEvent.click(screen.getByRole('combobox', { name: '动作' }));
    fireEvent.click(screen.getByRole('option', { name: '挥手' }));
    vi.advanceTimersByTime(700);
    const wrist = point('left');
    expect(112 + wrist[0]).toBeLessThan(55);
    fireEvent.click(screen.getByRole('tab', { name: '外观' }));
    click('全橘');
    expect(point('left')).toEqual(wrist);
  } finally {
    unmount();
    vi.useRealTimers();
  }
});

test.each(['orangeWhite', 'orangeTabby'])(
  '年糕 %s 持续空闲时双爪仍搭在键盘边，肩腕不挤在一起',
  (coat) => {
    localStorage.setItem(character, 'ginger');
    localStorage.setItem(ginger, coat);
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
      <DesktopPetWindow
        runtime={createDesktopPetRuntime()}
        plugins={[]}
        hostStatus={null}
        rendererMode="canvas-procedural"
        onCommand={() => {}}
      />
    );
    const point = (part: string) =>
      container
        .querySelector(`[data-part=${part}]`)!
        .getAttribute('transform')!
        .match(/-?[\d.]+/g)!
        .map(Number);
    try {
      vi.advanceTimersByTime(2500);
      const left = point('left'),
        right = point('right');
      for (const [wrist, shoulder] of [
        [left, point('leftArm')],
        [right, point('arm')],
      ]) {
        expect(222 + wrist[1]).toBeGreaterThanOrEqual(220);
        expect(222 + wrist[1] - shoulder[1]).toBeGreaterThan(46);
      }
      expect(212 + right[0] - (112 + left[0])).toBeGreaterThanOrEqual(78);
    } finally {
      unmount();
      vi.useRealTimers();
    }
  }
);

test('年糕连续摇尾时尾尖留在画布内', () => {
  localStorage.setItem(character, 'ginger');
  vi.useFakeTimers({ toFake: ['performance', 'requestAnimationFrame', 'cancelAnimationFrame'] });
  const { container, unmount } = render(
    <DesktopPetCanvasRenderer
      runtime={createDesktopPetRuntime()}
      preview
      reaction={{ action: 'wag', expression: 'auto' }}
    />
  );
  const tail = container.querySelector('[data-part=tail]')!;
  try {
    let edge = 0;
    for (let i = 0; i < 180; i++) {
      vi.advanceTimersByTime(32);
      const angle = (Number(tail.getAttribute('transform')!.match(/-?[\d.]+/)![0]) * Math.PI) / 180;
      // 尾尖中心 (277,100)，外描边半径 16，旋转中心 (214,220)。
      edge = Math.max(edge, 214 + 63 * Math.cos(angle) + 120 * Math.sin(angle) + 16);
    }
    expect(edge).toBeLessThan(320);
  } finally {
    unmount();
    vi.useRealTimers();
  }
});
