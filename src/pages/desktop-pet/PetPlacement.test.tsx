import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { expect, vi, test, afterEach } from 'vitest';
import { PetPlacement } from './PetPlacement';
const api = vi.hoisted(() => ({
  getDesktopPetHome: vi.fn(),
  setDesktopPetHome: vi.fn(),
  getDesktopPetMonitors: vi.fn(),
  resetDesktopPetPosition: vi.fn(),
}));
vi.mock('@/api/desktopPetApi', () => api);
const monitor = {
  id: 'm',
  name: 'Main',
  primary: true,
  workArea: { x: -1920, y: 0, width: 1920, height: 1080 },
  scaleFactorMilli: 2000,
};
afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});
async function setup(home: unknown = null) {
  api.getDesktopPetMonitors.mockResolvedValue([monitor]);
  api.getDesktopPetHome.mockResolvedValue(home);
  render(<PetPlacement percent={100} />);
  return screen.findByRole('button', { name: /拖动桌宠/ });
}
test('屏幕内限位，拖动、取消和微调均不写默认值', async () => {
  vi.stubGlobal('PointerEvent', MouseEvent);
  const pet = await setup();
  pet.getBoundingClientRect = () => ({ width: 80, height: 80 }) as DOMRect;
  pet.parentElement!.getBoundingClientRect = () => ({ width: 400, height: 240 }) as DOMRect;
  const drag = (toX: number, toY: number) => {
    fireEvent.pointerDown(pet, { clientX: 360, clientY: 200, button: 0 });
    fireEvent.pointerMove(pet, { clientX: toX, clientY: toY });
  };
  drag(-50, 333);
  expect(pet.style.left).toBe('0%');
  fireEvent.pointerCancel(pet);
  expect(pet.style.left).toBe('100%');
  drag(200, 120);
  fireEvent.pointerUp(pet, { clientX: 200, clientY: 120 });
  expect(pet.style.top).toBe('50%');
  fireEvent.keyDown(pet, { key: 'ArrowLeft' });
  expect(pet.style.left).toBe('49%');
  expect(api.setDesktopPetHome).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('设为默认位置'));
  await waitFor(() =>
    expect(api.setDesktopPetHome).toHaveBeenCalledWith({ monitorId: 'm', x: 0.49, y: 0.5 })
  );
  expect(api.resetDesktopPetPosition).toHaveBeenCalledTimes(1);
});
test('缺屏提示，不主动重写偏好；保存失败保留草稿', async () => {
  const pet = await setup({ monitorId: 'absent', x: 0.2, y: 0.2 });
  expect(screen.getByText(/原显示器/)).toBeInTheDocument();
  expect(api.setDesktopPetHome).not.toHaveBeenCalled();
  api.setDesktopPetHome.mockRejectedValueOnce(new Error('disk'));
  fireEvent.keyDown(pet, { key: 'ArrowUp', shiftKey: true });
  fireEvent.click(screen.getByText('设为默认位置'));
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(pet.style.top).toBe('90%');
  expect(api.resetDesktopPetPosition).not.toHaveBeenCalled();
});

test('同分辨率只切换屏幕时保留右下角，显示主副屏名称和相对方位', async () => {
  api.getDesktopPetMonitors.mockResolvedValue([
    { ...monitor, name: 'Studio Display', workArea: { ...monitor.workArea, x: 0 } },
    { ...monitor, id: 'external', name: 'Dell U2723QE', primary: false, scaleFactorMilli: 1000 },
  ]);
  api.getDesktopPetHome.mockResolvedValue(null);
  render(<PetPlacement percent={100} />);
  const select = await screen.findByLabelText('显示器');
  fireEvent.click(select);
  expect(screen.getByRole('listbox')).toBeVisible();
  expect(screen.getByRole('option', { name: /主屏.*Studio Display/ })).toBeInTheDocument();
  expect(screen.getByRole('option', { name: /左侧.*Dell U2723QE/ })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('option', { name: /Dell U2723QE/ }));
  expect(select).toHaveTextContent('Dell U2723QE');
  expect(api.setDesktopPetHome).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('设为默认位置'));
  await waitFor(() => expect(api.resetDesktopPetPosition).toHaveBeenCalledTimes(1));
  expect(api.setDesktopPetHome).toHaveBeenCalledWith({ monitorId: 'external', x: 1, y: 1 });
});

test('高分屏右侧的普通屏按统一坐标判断方向，副屏不误标为上方', async () => {
  api.getDesktopPetMonitors.mockResolvedValue([
    { ...monitor, name: 'Main', workArea: { x: 0, y: 48, width: 2880, height: 1752 } },
    {
      ...monitor,
      id: 'r',
      name: 'Right Display',
      primary: false,
      scaleFactorMilli: 1000,
      workArea: { x: 1440, y: 24, width: 1920, height: 1056 },
    },
  ]);
  api.getDesktopPetHome.mockResolvedValue(null);
  render(<PetPlacement percent={100} />);
  fireEvent.click(await screen.findByLabelText('显示器'));
  expect(screen.getByRole('option', { name: /右侧.*Right Display/ })).toBeInTheDocument();
});
