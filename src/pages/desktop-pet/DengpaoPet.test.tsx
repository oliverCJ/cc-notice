import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { I18nProvider } from '@/i18n';
import { PetAppearance } from './PetAppearance';
import { PetOutputFields } from './PetReactionFields';
import { coatOptions } from './petCoat';
import { DesktopPetWindow } from './DesktopPetWindow';
import { createDesktopPetRuntime } from '@/domain/desktopPet';
import { savedCharacter } from './characters';

vi.mock('@tauri-apps/api/event', () => ({ listen: async () => () => {} }));
const character = 'cc-notice.pet.character',
  panda = 'cc-notice.pet.coat',
  ginger = panda + '.ginger',
  lamp = panda + '.dengpao';
afterEach(() => {
  for (const key of [character, panda, ginger, lamp, 'cc-notice.pet.eyes.dengpao'])
    localStorage.removeItem(key);
});

test('灯泡默认山猫纹，双色重载后保留，和橘子栗栗分别保存', () => {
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
  fireEvent.click(screen.getByText('雾银'));
  check('mist');
  localStorage.setItem(lamp, 'mistGold');
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key: lamp }));
  });
  check('mist');
  expect(screen.getByRole('button', { name: '橄榄金' })).toHaveAttribute('aria-pressed', 'true');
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

test('灯泡雾银两种眼色共用骨架，色卡和预览虹膜一致，重载恢复雾银金眸', () => {
  expect(coatOptions('dengpao')).toEqual(['lynx', 'bicolor', 'mist']);
  localStorage.setItem(character, 'dengpao');
  const { unmount } = render(<PetAppearance />);
  const svg = screen.getByLabelText('布偶 · 灯泡');
  const stable = ['markings', 'ruff', 'pupil', 'leftArm', 'tail'].map((k) =>
    svg.querySelector(`[data-part=${k}]`)
  );
  const button = screen.getByRole('button', { name: '雾银' });
  fireEvent.click(button);
  for (const [label, eye] of [
    ['冰蓝', '#87c1e0'],
    ['橄榄金', '#d6cc8e'],
  ]) {
    fireEvent.click(screen.getByRole('button', { name: label }));
    expect(localStorage.getItem(lamp)).toBe('mist');
    expect(button).toHaveAttribute('aria-pressed', 'true');
    for (const el of [button, svg]) {
      const id = el.querySelector('[data-part=eyeL] circle')!.getAttribute('fill')!.slice(5, -1);
      expect(document.getElementById(id)!.children[1]).toHaveAttribute('stop-color', eye);
      expect(el.querySelector('[id$=plume] stop')).toHaveAttribute('stop-color', '#e5dfd7');
      expect(el.querySelector('[id$=fur] stop')).toHaveAttribute('stop-color', '#bcb1a7');
      expect(el.querySelector('[id$=mistEye]')).toBeTruthy();
    }
    stable.forEach((node) => expect(svg.contains(node)).toBe(true));
  }
  unmount();
  render(
    <I18nProvider language="en-US">
      <PetAppearance />
    </I18nProvider>
  );
  expect(screen.getByText('Olive gold')).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByText('Ice blue'));
  expect(localStorage.getItem(lamp)).toBe('mist');
  expect(screen.getByText('Ice blue')).toHaveAttribute('aria-pressed', 'true');
});
test('灯泡桌面菜单切换两种雾银，输出预览同步且可切回山猫纹', () => {
  localStorage.setItem(character, 'dengpao');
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
  for (const [label, value] of [
    ['雾银', 'mist'],
    ['橄榄金', 'mist'],
    ['冰蓝', 'mist'],
    ['山猫纹', 'lynx'],
  ]) {
    fireEvent.contextMenu(screen.getByTestId('desktop-pet-window'));
    fireEvent.click(screen.getByRole('button', { name: label }));
    expect(container.querySelectorAll(`[data-coat="${value}"]`)).toHaveLength(2);
    expect(localStorage.getItem(lamp)).toBe(value);
  }
  expect(container.querySelector('[id$=mistEye]')).toBeNull();
});

test.each([
  ['mistBlue', '#dbf9ff', '#081223'],
  ['mistGold', '#fff3b6', '#31291c'],
])('旧 %s 迁移后保留原纹理、眼睑阴影和下缘高光', (coat, ray, shade) => {
  localStorage.setItem(character, 'dengpao');
  localStorage.setItem(lamp, coat);
  render(<PetAppearance />);
  const svg = screen.getByLabelText('布偶 · 灯泡');
  expect(localStorage.getItem(lamp)).toBe('mist');
  for (const eye of svg.querySelectorAll('[data-part=slowLid]')) {
    expect(eye.querySelector('path[transform^="rotate"]')).toHaveAttribute('stroke', ray);
    expect(eye.querySelector('path[opacity=".33"]')).toHaveAttribute('fill', shade);
    expect(eye.lastElementChild).toHaveAttribute('stroke', '#fbdfb6');
  }
});
