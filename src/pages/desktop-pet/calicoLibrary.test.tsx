import { act, renderHook, render } from '@testing-library/react';
import { afterEach, test, expect, vi } from 'vitest';
import { useCalicoLibrary } from './calicoLibrary';
import { useCoat } from './petCoat';
import { createDesktopPetRuntime } from '@/domain/desktopPet';
import { DesktopPetCanvasRenderer } from './DesktopPetCanvasRenderer';
import { code, calicoPresets } from '@/domain/calicoPattern';
const key = 'cc-notice.pet.coat.calico',
  fav = 'cc-notice.pet.calico.favorites.v1';
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});
test('花卷当前值同窗、跨窗、重载与角色隔离', () => {
  localStorage.setItem(key, 'broken');
  localStorage.setItem(fav, '["HJ1-000012","bad","HJ1-000012"]');
  const a = renderHook(() => useCalicoLibrary()),
    b = renderHook(() => useCoat('calico')),
    panda = renderHook(() => useCoat('panda'));
  expect(b.result.current[0]).toBe('native');
  expect(a.result.current.favorites).toEqual(['HJ1-000012']);
  act(() => a.result.current.select(code(4284622)));
  expect(b.result.current[0]).toBe('HJ1-284622-4');
  expect(panda.result.current[0]).toBe('maple');
  act(() => a.result.current.toggle());
  expect(JSON.parse(localStorage.getItem(fav)!)).toContain('HJ1-284622-4');
  a.unmount();
  const reload = renderHook(() => useCalicoLibrary());
  expect(reload.result.current.current).toBe('HJ1-284622-4');
  act(() => reload.result.current.toggle());
  expect(reload.result.current.current).toBe('HJ1-284622-4');
  expect(reload.result.current.favorites).toEqual(['HJ1-000012']);
  localStorage.setItem(key, 'classic');
  act(() => window.dispatchEvent(new StorageEvent('storage', { key })));
  expect(b.result.current[0]).toBe('classic');
  localStorage.clear();
  act(() => window.dispatchEvent(new StorageEvent('storage', { key: null })));
  expect(b.result.current[0]).toBe('native');
});
test('随机返回与存储不可用时仍能试色', () => {
  localStorage.setItem(fav, '{');
  const a = renderHook(() => useCalicoLibrary());
  expect(a.result.current.favorites).toEqual([]);
  act(() => a.result.current.random());
  expect(a.result.current.current).toMatch(/^HJ1-/);
  act(() => a.result.current.previous());
  expect(a.result.current.current).toBe('native');
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error('quota');
  });
  act(() => a.result.current.select('cream'));
  expect(a.result.current.current).toBe('cream');
  expect(a.result.current.temporary).toBe(true);
});
test('精选和随机共用骨架，胸腹换色不重置脸、尾巴与动作', () => {
  localStorage.setItem('cc-notice.pet.character', 'calico');
  const runtime = createDesktopPetRuntime();
  const view = (coat: Parameters<typeof DesktopPetCanvasRenderer>[0]['coat']) => (
    <DesktopPetCanvasRenderer
      runtime={runtime}
      coat={coat}
      preview
      reaction={{ action: 'wave', expression: 'auto' }}
    />
  );
  const { container, rerender } = render(view('native'));
  const part = (name: string) => container.querySelector(`[data-part=${name}]`)!;
  const originals = ['head', 'mouth', 'tail', 'left', 'right', 'chestTuft', 'restFur'].map(part);
  const action = container.firstElementChild!.getAttribute('data-action');
  for (const coat of [...calicoPresets, code(284622)]) {
    rerender(view(coat));
    expect(container.firstElementChild).toHaveAttribute('data-coat', coat);
    expect(container.firstElementChild!.getAttribute('data-action')).toBe(action);
    originals.forEach((n) => expect(container.contains(n)).toBe(true));
  }
  const head = part('head').innerHTML,
    tail = part('tail').innerHTML;
  const colors = new Set(),
    restColors = new Set();
  for (let i = 0; i < 5; i++) {
    rerender(view(code(284622 + i * 1000000)));
    expect(part('head').innerHTML).toBe(head);
    expect(part('tail').innerHTML).toBe(tail);
    restColors.add(container.querySelector('[id$=restMilk] stop')?.getAttribute('stop-color'));
    colors.add(container.querySelector('linearGradient[id$="chest"]')!.innerHTML);
  }
  expect(colors.size).toBe(5);
  expect(restColors.size).toBe(5);
  expect(restColors.has('#504d58')).toBe(true);
});

test('墨黑胸腹的肩部过渡不是白斑，雪肩闭眼线不被白毛吞没', () => {
  localStorage.setItem('cc-notice.pet.character', 'calico');
  const runtime = createDesktopPetRuntime();
  const { container, rerender } = render(
    <DesktopPetCanvasRenderer runtime={runtime} preview coat="HJ1-284622-4" />
  );
  const shoulder = container
    .querySelector('[data-part=shoulderBloom]')!
    .getAttribute('fill')!
    .slice(5, -1);
  expect(document.getElementById(shoulder)!.querySelector('stop')).toHaveAttribute(
    'stop-color',
    '#504d58'
  );
  rerender(<DesktopPetCanvasRenderer runtime={runtime} preview coat="island" />);
  expect(container.querySelector('[data-part=closedEye]')).toHaveAttribute('stroke', '#372828');
});
