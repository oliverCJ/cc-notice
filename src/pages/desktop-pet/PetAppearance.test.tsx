import { fireEvent, render, screen } from '@testing-library/react';
import { Puppy } from './Puppy';
import { PetAppearance } from './PetAppearance';
import { interactionKey } from '@/domain/petReaction';

test('preview leaves the click reaction intact until explicitly applied', () => {
  localStorage.removeItem(interactionKey);
  render(<PetAppearance />);
  expect(screen.getByText('动作预览')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('动作'), { target: { value: 'nod' } });
  expect(localStorage.getItem(interactionKey)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '设为点击反应' }));
  expect(JSON.parse(localStorage.getItem(interactionKey)!)).toMatchObject({ action: 'nod' });
});
test('appearance has no key label option even with a legacy preference', () => {
  localStorage.setItem('pet.labels', 'true');
  render(<PetAppearance />);
  expect(screen.queryByText('显示键名')).toBeNull();
  fireEvent.keyDown(window, { code: 'KeyQ' });
  expect(screen.queryByText('Q')).toBeNull();
});
test('keyboard faces the panda with space on its side', () => {
  const key = (name: string) => caps.find((c) => c.name === name)!;
  expect(key('Space').y).toBeLessThan(key('Z').y);
  expect(key('Space').x + key('Space').width / 2).toBeCloseTo(
    (key('ControlRight').x + key('ControlLeft').x + key('ControlLeft').width) / 2,
    1
  );
  expect(key('Numpad1').x + key('Numpad1').width).toBeLessThan(key('ShiftRight').x);
  expect(key('Q').x).toBeGreaterThan(key('P').x);
});
import { caps } from '@/domain/desktopPetCaps';

test.each([
  ['银渐层', '豆豆'],
  ['三花彩狸', '花卷'],
  ['橘猫', '年糕'],
])('restores %s with independent artwork and shared interaction layers', (species, name) => {
  const { unmount } = render(<PetAppearance />);
  fireEvent.click(screen.getByRole('button', { name: new RegExp(species) }));
  unmount();
  const { container } = render(<PetAppearance />);
  const svg = screen.getByLabelText(`${species} · ${name}`);
  for (const part of [
    'pupil',
    'head',
    'torso',
    'tail',
    'leftArm',
    'arm',
    'mouse',
    'keyboard',
    'emotion',
  ])
    expect(svg.querySelector(`[data-part=${part}]`)).toBeTruthy();
  expect(container.querySelectorAll('clipPath').length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole('button', { name: /小熊猫/ }));
});

test.each(['corgi', 'yellowDog'] as const)(
  '%s has a layered muzzle and clipped gaze on both sides',
  (species) => {
    const { container } = render(
      <svg>
        <Puppy breed={species} body={null} />
      </svg>
    );
    if (species === 'yellowDog') {
      const ear = (side: string) => container.querySelector(`[data-part=ear${side}]`)!;
      expect(ear('R').innerHTML).toBe(ear('L').innerHTML);
      expect(container.querySelector('[data-part=flop]')).toBeNull();
    }
    expect(container.querySelector('[data-part=muzzle]')).toBeTruthy();
    expect(container.querySelectorAll('[data-part=openEye] [clip-path]')).toHaveLength(2);
    expect(container.querySelectorAll('[data-part=dogTongue]')).toHaveLength(1);
  }
);

test.each(['corgi', 'yellowDog'])('隐藏 %s 并临时回退到栗栗，不覆盖原选择', (id) => {
  const key = 'cc-notice.pet.character';
  const previous = localStorage.getItem(key);
  localStorage.setItem(key, id);
  const { unmount } = render(<PetAppearance />);
  try {
    expect(screen.queryAllByRole('button', { name: /柯基|中华田园犬|麦麦|阿黄/ })).toHaveLength(0);
    expect(screen.getByRole('button', { name: /小熊猫/ })).toHaveAttribute('aria-pressed', 'true');
    expect(localStorage.getItem(key)).toBe(id);
    fireEvent.click(screen.getByRole('button', { name: /年糕/ }));
    expect(localStorage.getItem(key)).toBe('ginger');
    localStorage.setItem(key, id);
    fireEvent(window, new StorageEvent('storage', { key, newValue: id }));
    expect(screen.getByRole('button', { name: /小熊猫/ })).toHaveAttribute('aria-pressed', 'true');
  } finally {
    unmount();
    if (previous === null) localStorage.removeItem(key);
    else localStorage.setItem(key, previous);
  }
});

test('changing movement resets expression and restricts choices', () => {
  render(<PetAppearance />);
  fireEvent.change(screen.getByLabelText('动作'), { target: { value: 'sulk' } });
  expect(screen.getByLabelText('表情')).toHaveValue('worried');
  expect(screen.queryByRole('option', { name: '开心' })).toBeNull();
});

import { PetOutputFields } from './PetReactionFields';
test('花卷图鉴的精选、随机、收藏和找回同步规则预览且不挂载多余动画', async () => {
  localStorage.clear();
  const { container } = render(
    <>
      <PetAppearance />
      <PetOutputFields change={() => {}} onDuration={() => {}} />
    </>
  );
  const click = (s: string) => fireEvent.click(screen.getByText(s));
  expect(screen.queryByText('三花图鉴')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /三花彩狸/ }));
  click('三花图鉴');
  click('墨鼻杏焰');
  const check = (coat: string) =>
    expect(container.querySelectorAll(`[data-coat="${coat}"]`)).toHaveLength(2);
  check('ember');
  click('换一只');
  expect(container.querySelectorAll('[data-coat^="HJ1-"]')).toHaveLength(2);
  click('上一只');
  check('ember');
  click('随机一窝');
  expect(container.querySelectorAll('[data-portrait]')).toHaveLength(9);
  expect(container.querySelector('[data-portrait] [data-part=keyboard]')).toBeNull();
  click('再来一窝');
  fireEvent.click(container.querySelector('[data-portrait]')!);
  const field = screen.getByLabelText('花纹编号');
  fireEvent.change(field, { target: { value: '284622' } });
  click('找回');
  check('HJ1-284622');
  click('墨黑');
  check('HJ1-284622-4');
  click('收藏');
  click('我的收藏');
  expect(container.querySelectorAll('[data-portrait]')).toHaveLength(1);
  click('复制编号');
  expect(await screen.findByText('编号已选中，请手动复制')).toBeInTheDocument();
  fireEvent.change(field, { target: { value: 'bad' } });
  click('找回');
  check('HJ1-284622-4');
  expect(screen.getByRole('alert')).toBeInTheDocument();
  click('最近看过');
  expect(container.querySelectorAll('[data-portrait]').length).toBeGreaterThan(1);
  fireEvent.click(screen.getByRole('button', { name: /小熊猫/ }));
  expect(screen.queryByText('三花图鉴')).toBeNull();
  localStorage.clear();
});
