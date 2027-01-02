import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { PetAppearance } from './PetAppearance';
import { PetOutputFields } from './PetReactionFields';
import { eyeKey } from './petEyes';
vi.mock('@tauri-apps/api/event', () => ({ listen: async () => () => {} }));
const key = 'cc-notice.pet.character';
afterEach(() => localStorage.clear());
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
function iris(el: Element) {
  return ['L', 'R'].map((side) => {
    const disk = el.querySelector(`[data-part=eye${side}] circle[fill^="url("]`)!;
    const gradient = document.getElementById(disk.getAttribute('fill')!.slice(5, -1))!;
    expect(el.contains(gradient)).toBe(true);
    return gradient.children[1].getAttribute('stop-color');
  });
}
test.each(['calico', 'ginger', 'doudou', 'dengpao'] as const)(
  '%s 左右眼跟随外部设置，头像、工作台与输出不会重置动作',
  (cat) => {
    localStorage.setItem(key, cat);
    const { container } = render(
      <>
        <PetAppearance />
        <PetOutputFields change={() => {}} onDuration={() => {}} />
      </>
    );
    const models = [
      ...container.querySelectorAll('[data-testid=desktop-pet-canvas-renderer]'),
      container.querySelector(`[data-pet-avatar=${cat}]`)!,
    ];
    expect(models).toHaveLength(3);
    const originals = models.map(iris);
    const pupils = models.map((m) => m.querySelector('[data-part=pupil]'));
    function sync(value: string | null) {
      const k = eyeKey(cat);
      if (value) localStorage.setItem(k, value);
      else localStorage.removeItem(k);
      act(() => window.dispatchEvent(new StorageEvent('storage', { key: k })));
    }
    sync(
      JSON.stringify({ split: true, left: 'copper', right: 'aqua', both: 'native', used: true })
    );
    models.forEach((m, i) => {
      expect(iris(m)).toEqual(['#ffa666', '#7edcd2']);
      expect(m.querySelector('[data-part=pupil]')).toBe(pupils[i]);
    });
    sync(null);
    expect(models.map(iris)).toEqual(originals);
  }
);
test('工作台左右互换、同色切回、单眼原生、特写和跨宠独立', () => {
  localStorage.setItem(key, 'ginger');
  const v = render(<PetAppearance />);
  const stage = screen.getByTestId('desktop-pet-canvas-renderer');
  const svg = stage.querySelector('svg')!;
  const orig = iris(svg);
  const head = svg.querySelector('[data-part=head]');
  click('异色双眸');
  click('冰蓝');
  click('画面右眼');
  click('琥珀');
  expect(iris(svg)).toEqual(['#87c1e0', '#f5cb72']);
  click('交换左右眼颜色');
  click('同色双眸');
  expect(iris(svg)).toEqual(['#87c1e0', '#87c1e0']);
  click('铜橙');
  click('异色双眸');
  expect(iris(svg)).toEqual(['#f5cb72', '#87c1e0']);
  click('原生');
  click('全橘');
  expect(iris(svg)[0]).toBe('#f5cb72');
  expect(iris(svg)[1]).not.toBe(orig[1]);
  click('放大面部');
  expect(svg).toHaveAttribute('viewBox', '49 -18 222 192');
  expect(svg.querySelector('[data-part=head]')).toBe(head);
  click('查看全身');
  expect(svg).toHaveAttribute('viewBox', '0 -68 320 368');
  click(/栗栗/);
  expect(screen.queryByText('异色双眸')).toBeNull();
  click(/橘子/);
  expect(button('异色双眸')).toHaveAttribute('aria-pressed', 'true');
  click('恢复原生');
  expect(button('原生')).toHaveAttribute('aria-pressed', 'true');
  v.unmount();
});
test('花卷图鉴默认折叠，展开预览保留自选眼色且不改图鉴编号', () => {
  localStorage.setItem(key, 'calico');
  localStorage.setItem('cc-notice.pet.coat.calico', 'HJ1-284622-4');
  render(<PetAppearance />);
  expect(button(/三花图鉴/)).toHaveAttribute('aria-expanded', 'false');
  click('翡翠绿');
  click(/三花图鉴/);
  expect(iris(button('经典三花'))).toEqual(['#8ed188', '#8ed188']);
  expect(localStorage.getItem('cc-notice.pet.coat.calico')).toBe('HJ1-284622-4');
  expect(within(screen.getByRole('tabpanel')).getByText('眼眸')).toBeVisible();
});
