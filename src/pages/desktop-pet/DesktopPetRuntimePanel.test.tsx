import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

const api = vi.hoisted(() => ({
  setDesktopPetStartup: vi.fn(),
  getDesktopPetControlSnapshot: vi.fn(),
  getDesktopPetMonitors: vi.fn(),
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
    api.startDesktopPetTestSession.mockResolvedValue({
      ...liveSnapshot.testSession,
      mode: 'test',
      phase: 'thinking',
      testEventId: 'test-1',
    });
  });

  test('saves startup visibility without opening a window', async () => {
    render(<DesktopPetRuntimePanel />);
    const toggle = await screen.findByRole('switch', { name: '随软件启动自动显示桌宠' });
    expect(toggle.parentElement).toBe(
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
    await screen.findByText('动作预览');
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
    await screen.findByText('115%');
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(api.setDesktopPetSize).not.toHaveBeenCalled();
    expect(api.previewDesktopPetSize).not.toHaveBeenCalled();
  });
  test('drag previews without saving and persists only on release', async () => {
    render(<DesktopPetRuntimePanel />);
    await screen.findByText('动作预览');
    const slider = screen.getByRole('slider', { name: '桌宠大小' });
    fireEvent.change(slider, { target: { value: '115' } });
    await waitFor(() => expect(api.previewDesktopPetSize).toHaveBeenCalledWith(115));
    expect(api.setDesktopPetSize).not.toHaveBeenCalled();
    fireEvent.pointerUp(slider);
    await waitFor(() => expect(api.setDesktopPetSize).toHaveBeenCalledWith(115));
  });
  test('persists a new scale and restores the default without reopening', async () => {
    render(<DesktopPetRuntimePanel />);
    await screen.findByText('动作预览');
    const slider = screen.getByRole('slider', { name: '桌宠大小' });
    api.getDesktopPetControlSnapshot.mockResolvedValue({ ...liveSnapshot, sizePercent: 135 });
    fireEvent.change(slider, { target: { value: '135' } });
    fireEvent.pointerUp(slider);
    await waitFor(() => expect(api.setDesktopPetSize).toHaveBeenCalledWith(135));
    await waitFor(() => expect(slider).toBeEnabled());
    fireEvent.click(screen.getByText('恢复默认'));
    await waitFor(() => expect(api.setDesktopPetSize).toHaveBeenCalledWith(100));
    expect(api.openDesktopPetWindow).not.toHaveBeenCalled();
  });
  test('opens the formal Canvas window when no plugin is installed', async () => {
    render(<DesktopPetRuntimePanel />);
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
    await screen.findByText('动作预览');
    fireEvent.change(screen.getByLabelText('AI 事件'), { target: { value: 'waiting' } });
    fireEvent.change(screen.getByLabelText('气泡内容'), { target: { value: '等待确认' } });
    fireEvent.change(screen.getByLabelText('展示时长'), { target: { value: '5000' } });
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

    expect(await screen.findByText('预览中')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '结束预览' })).toBeEnabled();
    expect(screen.queryByLabelText('显示器')).toBeNull();
    expect(screen.getByRole('slider', { name: '桌宠大小' })).toBeInTheDocument();
  });
});
