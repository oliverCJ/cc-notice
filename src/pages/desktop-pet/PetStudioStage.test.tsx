import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { test, expect, vi, afterEach, beforeEach } from 'vitest';
import { PetAppearance } from './PetAppearance';
const native = vi.hoisted(() => ({ listen: vi.fn(), startDesktopPetTestSession: vi.fn() }));
vi.mock('@tauri-apps/api/event', () => native);
vi.mock('@/api/desktopPetApi', () => native);
beforeEach(() => {
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
    ],
  });
});
afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});
const go = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const tab = (name: string) => fireEvent.click(screen.getByRole('tab', { name }));
const panel = () => within(screen.getByRole('tabpanel'));
const click = (name: string) => fireEvent.click(panel().getByRole('button', { name }));
const stage = () => screen.getByTestId('desktop-pet-canvas-renderer');
const part = (n: string) => stage().querySelector(`[data-part=${n}]`)!;
test.each(['calico', 'ginger', 'doudou', 'dengpao', 'panda'])(
  '%s 预览挥手暂停，消息不投递桌面',
  (p) => {
    localStorage.setItem('cc-notice.pet.character', p);
    const { unmount } = render(<PetAppearance />);
    tab('互动');
    expect(!!panel().queryByRole('button', { name: '舔爪' })).toBe(p !== 'panda');
    click('挥手');
    go(600);
    const arm = part('left').getAttribute('transform')!;
    expect(+arm.match(/-?[\d.]+/g)![1]).toBeLessThan(-40);
    fireEvent.click(screen.getByRole('button', { name: '暂停' }));
    go(480);
    expect(part('left')).toHaveAttribute('transform', arm);
    tab('消息');
    click('等待确认');
    go(900);
    expect(stage().querySelector('[data-message]')).toHaveTextContent('需要你确认');
    unmount();
    expect(native.listen).not.toHaveBeenCalled();
    expect(native.startDesktopPetTestSession).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  }
);
test('试打只在专用区域产生短脉冲，换色不重建舞台', () => {
  localStorage.setItem('cc-notice.pet.character', 'ginger');
  render(<PetAppearance />);
  tab('互动');
  const field = panel().getByRole('button', { name: '点这里，再按键试试' });
  fireEvent.focus(field);
  go(80);
  fireEvent.keyDown(window, { key: 'x' });
  go(48);
  expect(stage()).not.toHaveAttribute('data-action', 'typing');
  fireEvent.keyDown(field, { key: 'x' });
  go(32);
  expect(stage()).toHaveAttribute('data-action', 'typing');
  go(700);
  expect(stage()).not.toHaveAttribute('data-action', 'typing');
  click('舔爪');
  go(1750);
  expect(part('pawInFront')).toHaveAttribute('display', 'inline');
  const head = part('head');
  tab('外观');
  click('全橘');
  expect(part('head')).toBe(head);
});
test('只显示符号的思考消息不应变成空白', () => {
  render(<PetAppearance />);
  tab('消息');
  fireEvent.click(panel().getByRole('checkbox'));
  click('正在思考');
  go(640);
  expect(stage().querySelector('[data-message=symbol]')).not.toBeNull();
});
test('快捷工具更新保持原框，暂停时不提前退出，恢复后逐步完成', () => {
  render(<PetAppearance />);
  tab('消息');
  click('连续工具');
  go(580);
  const frame = stage().querySelector('[data-paper]');
  expect(frame).not.toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '暂停' }));
  go(4300);
  expect(stage()).toHaveTextContent('读取文件');
  fireEvent.click(screen.getByRole('button', { name: '继续' }));
  go(710);
  expect(stage().querySelector('[data-paper]')).toBe(frame);
  expect(stage()).toHaveTextContent('分析调用关系');
  go(2800);
  expect(stage()).toHaveTextContent('测试通过');
});

test('试播时长在二到八秒之间可调，重置到四秒且不会发送真实消息', () => {
  render(<PetAppearance />);
  tab('消息');
  const slider = panel().getByRole('slider', { name: '试播时长' });
  expect(slider).toHaveValue('4');
  expect(slider).toHaveAttribute('min', '2');
  expect(slider).toHaveAttribute('max', '8');
  fireEvent.change(slider, { target: { value: '2' } });
  expect(slider).toHaveAttribute('aria-valuetext', '2 秒');
  click('试播消息');
  go(1000);
  expect(stage().querySelector('[data-message]')).toBeTruthy();
  go(1100);
  expect(stage().querySelector('[data-message]')).toBeNull();
  click('重置试播时长');
  expect(slider).toHaveValue('4');
  expect(native.startDesktopPetTestSession).not.toHaveBeenCalled();
});
