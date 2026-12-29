import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

const api = vi.hoisted(() => ({
  setDesktopPetStartup: vi.fn(),
  getDesktopPetControlSnapshot: vi.fn(),
  getDesktopPetMonitors: vi.fn(),
  getDesktopPetHome: vi.fn().mockResolvedValue(null),
  setDesktopPetHome: vi.fn(),
  openDesktopPetProtocolTestWindow: vi.fn(),
  openDesktopPetWindow: vi.fn(),
  hideDesktopPet: vi.fn(),
  resetDesktopPetPosition: vi.fn(),
  shutdownDesktopPet: vi.fn(),
  setDesktopPetSize: vi.fn(),
  previewDesktopPetSize: vi.fn(),
  startDesktopPetTestSession: vi.fn(),
  triggerDesktopPetTestReaction: vi.fn(),
  stopDesktopPetTestSession: vi.fn(),
}));

vi.mock('@/api/desktopPetApi', () => api);

import { DesktopPetRuntimePanel } from './DesktopPetRuntimePanel';

const liveSnapshot = {
  surface: {
    id: 'desktop-pet',
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    ignoreCursorEvents: false,
    visibility: 'visible',
    selectedMonitorId: 'A very long monitor name that must not resize controls',
    bounds: { x: 100, y: 100, width: 320, height: 320 },
    scaleFactorMilli: 1000,
  },
  target: { target: 'desktop-pet', connected: true, phase: 'idle', intent: null },
  host: null,
  rendererMode: 'none',
  rendererUnavailableReason: 'renderer-not-installed',
  protocolTestAvailable: true,
  testSession: {
    mode: 'live',
    phase: 'idle',
    testEventId: null,
    expiresAt: null,
    latestLiveEventId: null,
  },
};

const monitors = [
  {
    id: 'A very long monitor name that must not resize controls',
    name: 'A very long monitor name that must not resize controls',
    primary: true,
    workArea: { x: 0, y: 0, width: 1920, height: 1080 },
    scaleFactorMilli: 1000,
  },
];

describe('DesktopPetRuntimePanel', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.getDesktopPetControlSnapshot.mockResolvedValue(liveSnapshot);
    api.getDesktopPetMonitors.mockResolvedValue(monitors);
    api.openDesktopPetProtocolTestWindow.mockResolvedValue(undefined);
    api.openDesktopPetWindow.mockResolvedValue(undefined);
    api.stopDesktopPetTestSession.mockResolvedValue(liveSnapshot.testSession);
    api.startDesktopPetTestSession.mockResolvedValue({
      ...liveSnapshot.testSession,
      mode: 'test',
      phase: 'thinking',
      testEventId: 'test-1',
    });
  });

  test('saves startup visibility without opening a window', async () => {
    render(<DesktopPetRuntimePanel />);
    fireEvent.click(await screen.findByRole('tab', { name: '桌面' }));
    const toggle = await screen.findByRole('switch', { name: '随软件启动自动显示桌宠' });
    expect(toggle.parentElement).not.toBe(
      screen.getByRole('button', { name: '关闭桌宠' }).parentElement
    );
    expect(toggle.querySelector('button')).toBeNull();
    await waitFor(() => expect(toggle).toBeEnabled());
    expect(toggle).not.toBeChecked();
    api.getDesktopPetControlSnapshot.mockResolvedValue({ ...liveSnapshot, showOnStartup: true });
    fireEvent.click(toggle);
    await waitFor(() => expect(toggle).toBeChecked());
    expect(api.setDesktopPetStartup).toHaveBeenCalledWith(true);
    expect(api.openDesktopPetWindow).not.toHaveBeenCalled();
    expect(api.hideDesktopPet).not.toHaveBeenCalled();
  });

  test('keeps the everyday controls and hides protocol tools', async () => {
    render(<DesktopPetRuntimePanel />);
    fireEvent.click(await screen.findByRole('tab', { name: '桌面' }));
    await screen.findByText('内置小熊猫');
    for (const name of ['显示桌宠', '隐藏桌宠', '归位桌宠', '关闭桌宠'])
      expect(screen.getByRole('button', { name })).toBeEnabled();
    expect(screen.queryByText('高级设置与状态模拟')).toBeNull();
    expect(screen.queryByText('打开协议诊断窗口')).toBeNull();
    expect(screen.queryByLabelText('显示器')).toBeNull();
    expect(screen.getByRole('slider', { name: '桌宠大小' })).toBeInTheDocument();
    expect(api.openDesktopPetWindow).not.toHaveBeenCalled();
  });
  test('reading a saved size never resubmits it to the window', async () => {
    api.getDesktopPetControlSnapshot.mockResolvedValue({ ...liveSnapshot, sizePercent: 115 });
    render(<DesktopPetRuntimePanel />);
    fireEvent.click(await screen.findByRole('tab', { name: '桌面' }));
    await screen.findByText('115%');
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(api.setDesktopPetSize).not.toHaveBeenCalled();
    expect(api.previewDesktopPetSize).not.toHaveBeenCalled();
  });
  test('drag previews without saving and persists only on release', async () => {
    render(<DesktopPetRuntimePanel />);
    fireEvent.click(await screen.findByRole('tab', { name: '桌面' }));
    await screen.findByText('内置小熊猫');
    const slider = screen.getByRole('slider', { name: '桌宠大小' });
    fireEvent.change(slider, { target: { value: '115' } });
    await waitFor(() => expect(api.previewDesktopPetSize).toHaveBeenCalledWith(115));
    expect(api.setDesktopPetSize).not.toHaveBeenCalled();
    fireEvent.pointerUp(slider);
    await waitFor(() => expect(api.setDesktopPetSize).toHaveBeenCalledWith(115));
  });
  test('persists a new scale and restores the default without reopening', async () => {
    render(<DesktopPetRuntimePanel />);
    fireEvent.click(await screen.findByRole('tab', { name: '桌面' }));
    await screen.findByText('内置小熊猫');
    const slider = screen.getByRole('slider', { name: '桌宠大小' });
    api.getDesktopPetControlSnapshot.mockResolvedValue({ ...liveSnapshot, sizePercent: 135 });
    fireEvent.change(slider, { target: { value: '135' } });
    fireEvent.pointerUp(slider);
    await waitFor(() => expect(api.setDesktopPetSize).toHaveBeenCalledWith(135));
    await waitFor(() => expect(slider).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: '恢复默认' }));
    await waitFor(() => expect(api.setDesktopPetSize).toHaveBeenCalledWith(100));
    expect(api.openDesktopPetWindow).not.toHaveBeenCalled();
  });
  test('opens the formal Canvas window when no plugin is installed', async () => {
    render(<DesktopPetRuntimePanel />);
    fireEvent.click(await screen.findByRole('tab', { name: '桌面' }));
    await screen.findByText('内置小熊猫');

    fireEvent.click(screen.getByRole('button', { name: '显示桌宠' }));

    await waitFor(() => expect(api.openDesktopPetWindow).toHaveBeenCalledTimes(1));
    expect(api.openDesktopPetProtocolTestWindow).not.toHaveBeenCalled();
  });

  test('previews a phase and optional bubble for the selected time without opening a window', async () => {
    api.getDesktopPetControlSnapshot.mockResolvedValue({
      ...liveSnapshot,
      rendererMode: 'canvas-procedural',
      rendererUnavailableReason: null,
    });
    render(<DesktopPetRuntimePanel />);
    fireEvent.click(await screen.findByRole('tab', { name: '桌面' }));
    await screen.findByText('内置小熊猫');
    fireEvent.click(screen.getByRole('tab', { name: '消息' }));
    fireEvent.click(screen.getByRole('combobox', { name: 'AI 事件' }));
    fireEvent.click(screen.getByRole('option', { name: '等待输入' }));
    fireEvent.change(screen.getByLabelText('气泡内容'), { target: { value: '等待确认' } });
    fireEvent.click(screen.getByRole('combobox', { name: '展示时长' }));
    fireEvent.click(screen.getByRole('option', { name: '5 秒' }));
    fireEvent.click(screen.getByRole('button', { name: '预览通知' }));
    await waitFor(() =>
      expect(api.startDesktopPetTestSession).toHaveBeenCalledWith('waiting', '等待确认', 5000)
    );
    expect(api.openDesktopPetWindow).not.toHaveBeenCalled();
    expect(api.hideDesktopPet).not.toHaveBeenCalled();
  });
  test('keeps lifecycle controls usable when the renderer host failed', async () => {
    api.getDesktopPetControlSnapshot.mockResolvedValue({
      ...liveSnapshot,
      host: {
        pluginId: 'cc-notice.renderer',
        pluginVersion: '1.0.0',
        state: 'failed',
        errorCode: 'MASCOT_HOST_EXITED',
        errorMessage: 'renderer host process exited',
        exitCode: 23,
        nextRestartAtMs: null,
        crashCount: 1,
      },
      rendererUnavailableReason: 'plugin-failed-host-failed',
    });
    render(<DesktopPetRuntimePanel />);
    fireEvent.click(await screen.findByRole('tab', { name: '桌面' }));

    expect(await screen.findByText('plugin-failed-host-failed')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '显示桌宠' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '隐藏桌宠' })).toBeEnabled();
  });

  test('shows test mode and enables reaction and stop controls', async () => {
    api.getDesktopPetControlSnapshot.mockResolvedValue({
      ...liveSnapshot,
      testSession: {
        mode: 'test',
        phase: 'thinking',
        testEventId: 'test-1',
        expiresAt: '2026-11-16T04:00:10Z',
        latestLiveEventId: 'live-1',
      },
    });
    render(<DesktopPetRuntimePanel />);
    fireEvent.click(await screen.findByRole('tab', { name: '桌面' }));

    fireEvent.click(screen.getByRole('tab', { name: '消息' }));
    expect(await screen.findByText('预览中')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '结束预览' })).toBeEnabled();
    fireEvent.click(screen.getByRole('tab', { name: '桌面' }));
    await screen.findByRole('button', { name: /拖动桌宠/ });
    expect(screen.queryByLabelText('显示器')).toBeNull();
    expect(screen.getByRole('slider', { name: '桌宠大小' })).toBeInTheDocument();
  });
});

test('真实测试失败在消息面板就地显示错误，不用切换桌面页', async () => {
  api.getDesktopPetControlSnapshot.mockResolvedValue(liveSnapshot);
  api.startDesktopPetTestSession.mockRejectedValueOnce(new Error('PET_TEST_FAILED'));
  render(<DesktopPetRuntimePanel />);
  fireEvent.click(await screen.findByRole('tab', { name: '消息' }));
  const start = screen.getByRole('button', { name: '预览通知' });
  await waitFor(() => expect(start).toBeEnabled());
  fireEvent.click(start);
  expect(await screen.findByRole('alert')).toHaveTextContent('PET_TEST_FAILED');
});
test('桌面测试启动中离开中心，返回的会话也会停止', async () => {
  api.stopDesktopPetTestSession.mockClear();
  api.getDesktopPetControlSnapshot.mockResolvedValue(liveSnapshot);
  let finish!: () => void;
  api.startDesktopPetTestSession.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = () => resolve({ ...liveSnapshot.testSession, mode: 'test' });
    })
  );
  const v = render(<DesktopPetRuntimePanel />);
  fireEvent.click(await screen.findByRole('tab', { name: '消息' }));
  const start = screen.getByRole('button', { name: '预览通知' });
  await waitFor(() => expect(start).toBeEnabled());
  fireEvent.click(start);
  v.unmount();
  finish();
  await waitFor(() => expect(api.stopDesktopPetTestSession).toHaveBeenCalledTimes(1));
});

test('预览缩放只在舞台工具栏，真实大小和定位在同一张卡内', async () => {
  api.getDesktopPetControlSnapshot.mockResolvedValue(liveSnapshot);
  api.previewDesktopPetSize.mockClear();
  api.setDesktopPetSize.mockClear();
  render(<DesktopPetRuntimePanel />);
  const zoom = await screen.findByRole('slider', { name: '预览缩放' });
  expect(zoom.closest('[role=toolbar]')).not.toBeNull();
  fireEvent.change(zoom, { target: { value: '70' } });
  fireEvent.click(screen.getByRole('tab', { name: '桌面' }));
  const size = screen.getByRole('slider', { name: '桌宠大小' });
  expect(zoom.closest('[role=tabpanel]')).toBeNull();
  expect(size).toHaveValue('100');
  expect(size.closest('section')).toContainElement(
    await screen.findByRole('button', { name: /拖动桌宠/ })
  );
  expect(api.previewDesktopPetSize).not.toHaveBeenCalled();
  expect(api.setDesktopPetSize).not.toHaveBeenCalled();
});
