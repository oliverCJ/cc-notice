import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { I18nProvider } from '@/i18n';
import { PetAppearance } from './PetAppearance';
import { PetOutputFields } from './PetReactionFields';
import { savedCharacter } from './characters';

const character = 'cc-notice.pet.character',
  panda = 'cc-notice.pet.coat',
  ginger = panda + '.ginger',
  lamp = panda + '.dengpao';
afterEach(() => {
  for (const key of [character, panda, ginger, lamp]) localStorage.removeItem(key);
});

test('灯泡默认山猫纹，双色重载后保留，和年糕栗栗分别保存', () => {
  localStorage.setItem(panda, 'matcha');
  localStorage.setItem(ginger, 'orangeTabby');
  localStorage.setItem(lamp, 'bad');
  const { unmount } = render(<PetAppearance />);
  const button = screen.queryByRole('button', { name: '布偶 · 灯泡' });
  expect(button).not.toBeNull();
  fireEvent.click(button!);
  expect(savedCharacter()).toBe('dengpao');
  expect(screen.getByText('山猫纹')).toHaveAttribute('aria-pressed', 'true');
  const svg = screen.getByLabelText('布偶 · 灯泡');
  const mask = svg.querySelector('[data-part=markings]')!;
  const before = mask.innerHTML;
  fireEvent.click(screen.getByText('双色'));
  expect(mask.innerHTML).not.toBe(before);
  expect(svg.querySelector('[data-part=markings]')).toBe(mask);
  expect(localStorage.getItem(lamp)).toBe('bicolor');
  expect(localStorage.getItem(ginger)).toBe('orangeTabby');
  expect(localStorage.getItem(panda)).toBe('matcha');
  unmount();
  render(
    <I18nProvider language="en-US">
      <PetAppearance />
    </I18nProvider>
  );
  expect(screen.getByRole('button', { name: 'Ragdoll · Dengpao' })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  expect(screen.getByText('Bicolor')).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByText('Lynx'));
  expect(localStorage.getItem(lamp)).toBe('lynx');
});
test('设置和输出预览同步灯泡花色，围脖和眼睛资源各自独立', () => {
  localStorage.setItem(character, 'dengpao');
  const { container } = render(
    <>
      <PetAppearance />
      <PetOutputFields change={() => {}} onDuration={() => {}} />
    </>
  );
  const check = (coat: string) =>
    expect(container.querySelectorAll(`[data-coat="${coat}"]`)).toHaveLength(2);
  check('lynx');
  fireEvent.click(screen.getByText('双色'));
  check('bicolor');
  localStorage.removeItem(lamp);
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key: lamp }));
  });
  check('lynx');
  const ids = Array.from(container.querySelectorAll('svg [id]'), (n) => n.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const svg of container.querySelectorAll('[data-character=dengpao]')) {
    expect(svg.querySelectorAll('[data-part=pupil]')).toHaveLength(2);
    expect(svg.querySelector('[data-part=ruff]')).toBeTruthy();
    const local = new Set(Array.from(svg.querySelectorAll('[id]'), (n) => n.id));
    for (const m of svg.innerHTML.matchAll(/(?:url\(#|href="#)([^)"]+)/g))
      expect(local.has(m[1])).toBe(true);
  }
});
