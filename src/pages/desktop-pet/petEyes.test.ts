import { act, renderHook } from '@testing-library/react';
import { test, expect, afterEach } from 'vitest';
import { useCoat, coatOptions } from './petCoat';
import { useEyes, eyeKey } from './petEyes';
const key = 'cc-notice.pet.coat.dengpao';
afterEach(() => localStorage.clear());
test.each([
  ['mistBlue', 'ice'],
  ['mistGold', 'olive'],
  ['bicolor', 'native'],
  ['lynx', 'native'],
  ['bad', 'native'],
])('兼容灯泡 %s，换毛后保留眼色', (coat, both) => {
  localStorage.setItem(key, coat);
  const v = renderHook(() => ({ coat: useCoat('dengpao'), eyes: useEyes('dengpao') }));
  expect(coatOptions('dengpao')).toEqual(['lynx', 'bicolor', 'mist']);
  expect(v.result.current.coat[0]).toBe(
    coat.startsWith('mist') ? 'mist' : coat === 'bad' ? 'lynx' : coat
  );
  expect(v.result.current.eyes.state.both).toBe(both);
  act(() => v.result.current.coat[1]('lynx'));
  expect(v.result.current.eyes.state.both).toBe(both);
});
test('按角色隔离，同色切回恢复异瞳，交换、重载和清除跨窗口同步', () => {
  const hook = () => useEyes('ginger');
  const a = renderHook(hook),
    b = renderHook(hook),
    c = renderHook(() => useEyes('calico'));
  act(() => a.result.current.choose('ice'));
  act(() => a.result.current.toggle());
  act(() => b.result.current.choose('amber', 'right'));
  act(() => a.result.current.swap());
  expect(b.result.current.state).toMatchObject({ left: 'amber', right: 'ice', split: true });
  act(() => b.result.current.toggle('left'));
  expect(a.result.current.state.both).toBe('amber');
  act(() => a.result.current.choose('silver'));
  act(() => a.result.current.toggle());
  expect(renderHook(hook).result.current.state).toMatchObject({
    left: 'amber',
    right: 'ice',
    split: true,
  });
  expect(c.result.current.state.both).toBe('native');
  for (const raw of ['bad', '{"both":"invalid"}', null]) {
    act(() => {
      const k = eyeKey('ginger');
      if (raw) localStorage.setItem(k, raw);
      else localStorage.removeItem(k);
      window.dispatchEvent(new StorageEvent('storage', { key: k }));
    });
    expect(a.result.current.state).toMatchObject({ both: 'native', split: false });
  }
});
