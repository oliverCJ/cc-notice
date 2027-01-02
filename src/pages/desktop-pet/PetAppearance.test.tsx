import { fireEvent, render, screen } from '@testing-library/react';
import { Puppy } from './Puppy';
import { PetAppearance } from './PetAppearance';
import { interactionKey } from '@/domain/petReaction';

test('preview leaves the click reaction intact until explicitly applied', () => {
  localStorage.removeItem(interactionKey);
  render(<PetAppearance />);
  expect(screen.getByText('动作预览')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', { name: '互动' }));
  fireEvent.click(screen.getByRole('combobox', { name: '动作' }));
  fireEvent.click(screen.getByRole('option', { name: '点头' }));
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
  ['橘猫', '橘子'],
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
    fireEvent.click(screen.getByRole('button', { name: /橘子/ }));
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
  fireEvent.click(screen.getByRole('tab', { name: '互动' }));
  fireEvent.click(screen.getByRole('combobox', { name: '动作' }));
  fireEvent.click(screen.getByRole('option', { name: '沮丧' }));
  const expression = screen.getByRole('combobox', { name: '表情' });
  expect(expression).toHaveTextContent('担心');
  fireEvent.keyDown(expression, { key: 'ArrowDown' });
  expect(screen.getByRole('listbox')).toBeVisible();
  expect(screen.getByRole('option', { name: '担心' })).toHaveAttribute('data-state', 'checked');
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
  expect(screen.getByText('三花图鉴')).toBeVisible();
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

test('中心五张头像与唯一舞台常驻，切换面板不重置角色', () => {
  const { container } = render(<PetAppearance />);
  const body = screen
    .getByTestId('desktop-pet-canvas-renderer')
    .querySelector('[data-testid=desktop-pet-canvas-body]')!;
  expect(body).toBeTruthy();
  expect(container.querySelectorAll('[data-pet-avatar]:not([role=tabpanel] *)')).toHaveLength(5);
  expect(screen.getAllByRole('tab')).toHaveLength(5);
  for (const tab of ['互动', '消息', '桌面', '外观']) {
    fireEvent.click(screen.getByRole('tab', { name: tab }));
    expect(
      screen
        .getByTestId('desktop-pet-canvas-renderer')
        .querySelector('[data-testid=desktop-pet-canvas-body]')!
    ).toBe(body);
  }
});

test('外观中的颜色卡展示对应角色头像，不增加动画实例', () => {
  localStorage.clear();
  render(<PetAppearance />);
  for (const [id, name] of [
    ['栗栗', '蓝莓'],
    ['橘子', '金渐层'],
    ['橘子', '全橘'],
    ['灯泡', '双色'],
  ]) {
    fireEvent.click(screen.getByRole('button', { name: new RegExp(id) }));
    const option = screen.getByRole('button', { name });
    expect(option.querySelector('svg')).toBeTruthy();
    fireEvent.click(option);
    expect(option).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByTestId('desktop-pet-canvas-renderer')).toHaveLength(1);
  }
  localStorage.clear();
});

test('抚摸默认开启，只保存开关并接收其他窗口修改', () => {
  const key = 'cc-notice.pet.touch.enabled';
  localStorage.removeItem(key);
  const old = localStorage.getItem(interactionKey);
  const v = render(<PetAppearance />);
  fireEvent.click(screen.getByRole('tab', { name: '互动' }));
  const sw = screen.getByRole('switch', { name: '抚摸互动' });
  expect(sw).toBeChecked();
  fireEvent.click(sw);
  expect(sw).not.toBeChecked();
  expect(localStorage.getItem(key)).toBe('false');
  expect(screen.getByRole('button', { name: '持续抚摸' })).toBeDisabled();
  expect(localStorage.getItem(interactionKey)).toBe(old);
  localStorage.setItem(key, 'true');
  fireEvent(window, new StorageEvent('storage', { key, newValue: 'true' }));
  expect(sw).toBeChecked();
  v.unmount();
  localStorage.removeItem(key);
});

test.each([null, 'orangeWhite', 'orangeTabby', 'golden'])(
  '橘子默认金渐层且保留已选 %s，头像和画布一致',
  (saved) => {
    localStorage.clear();
    localStorage.setItem('cc-notice.pet.character', 'ginger');
    const key = 'cc-notice.pet.coat.ginger';
    if (saved) localStorage.setItem(key, saved);
    try {
      render(<PetAppearance />);
      const stage = screen.getByTestId('desktop-pet-canvas-renderer');
      expect(stage).toHaveAttribute('data-coat', saved ?? 'golden');
      expect(localStorage.getItem(key)).toBe(saved);
      const color = screen.getByRole('button', { name: '金渐层' });
      expect(color.querySelector('[data-part=gingerTip]')).toHaveAttribute('stroke', '#4d352a');
    } finally {
      localStorage.clear();
    }
  }
);
