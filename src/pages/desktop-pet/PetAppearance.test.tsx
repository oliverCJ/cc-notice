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
