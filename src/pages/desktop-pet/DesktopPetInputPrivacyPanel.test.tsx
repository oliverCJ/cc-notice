import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

const api = vi.hoisted(() => ({
  getDesktopPetInputSnapshot: vi.fn(),
  saveDesktopPetInputSettings: vi.fn(),
  requestDesktopPetInputPermission: vi.fn(),
  openDesktopPetInputSystemSettings: vi.fn(),
  startDesktopPetInput: vi.fn(),
  stopDesktopPetInput: vi.fn(),
}));
vi.mock('@/api/desktopPetInputApi', () => api);

import type { DesktopPetInputSnapshot } from '@/api/desktopPetInputApi';
import type { DesktopPetInputSettings } from '@/domain/desktopPetInput';
import { I18nProvider } from '@/i18n';
import { DesktopPetInputPrivacyPanel } from './DesktopPetInputPrivacyPanel';

const settings: DesktopPetInputSettings = {
  enabled: false,
  mouseGazeEnabled: false,
  keyboardActivityEnabled: false,
  consentVersion: null,
};
const snapshot: DesktopPetInputSnapshot = {
  settings,
  permissionStatus: 'disabled',
  running: false,
  pointerTarget: null,
  keyboardIntensity: 0,
  keyboardActive: false,
  lastErrorCode: null,
};

function withState(overrides: Partial<typeof snapshot> = {}) {
  return { ...snapshot, ...overrides };
}

describe('DesktopPetInputPrivacyPanel direct feature switches', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.getDesktopPetInputSnapshot.mockResolvedValue(snapshot);
    api.saveDesktopPetInputSettings.mockImplementation((nextSettings) =>
      Promise.resolve(withState({ settings: nextSettings }))
    );
    api.requestDesktopPetInputPermission.mockResolvedValue(
      withState({ permissionStatus: 'authorized' })
    );
    api.startDesktopPetInput.mockResolvedValue(
      withState({ permissionStatus: 'authorized', running: true })
    );
    api.stopDesktopPetInput.mockResolvedValue(snapshot);
  });

  test('basic input shows the activity limitation and hides unsupported regions', async () => {
    api.getDesktopPetInputSnapshot.mockResolvedValue(
      withState({
        supported: true,
        supportsRegions: false,
        settings: { ...settings, enabled: true, keyboardActivityEnabled: true },
      })
    );
    const view = (language: 'zh-CN' | 'en-US') => (
      <I18nProvider language={language}>
        <DesktopPetInputPrivacyPanel />
      </I18nProvider>
    );
    const { rerender } = render(view('zh-CN'));
    expect(await screen.findByLabelText('输入活动动画')).toBeChecked();
    expect(screen.queryByLabelText('按键盘分区落爪')).toBeNull();
    rerender(view('en-US'));
    expect(screen.getByLabelText('Input activity animation')).toBeChecked();
    expect(screen.getByText(/Scrolling, touch/)).toBeInTheDocument();
    expect(api.requestDesktopPetInputPermission).not.toHaveBeenCalled();
  });

  test('activity clock backend can offer opt-in zones without a second typing signal', async () => {
    const ready = withState({
      supported: true,
      supportsRegions: true,
      usesActivityClock: true,
      running: true,
      permissionStatus: 'authorized',
      settings: {
        ...settings,
        enabled: true,
        keyboardActivityEnabled: true,
        consentVersion: 'desktop-pet-input/v1',
      },
    });
    api.getDesktopPetInputSnapshot.mockResolvedValue(ready);
    api.saveDesktopPetInputSettings.mockImplementation(async (settings) => ({
      ...ready,
      settings,
    }));
    render(<DesktopPetInputPrivacyPanel />);
    const zones = await screen.findByLabelText('按键盘分区落爪');
    expect(zones).not.toBeChecked();
    fireEvent.click(zones);
    await waitFor(() => expect(zones).toBeChecked());
    expect(screen.queryByText(/根据最近的输入活动模拟/)).toBeNull();
    expect(screen.queryByText(/不读取键盘按键/)).toBeNull();
    fireEvent.click(zones);
    await waitFor(() => expect(zones).not.toBeChecked());
    expect(screen.getByText(/根据最近的输入活动模拟/)).toBeInTheDocument();
  });

  test('unsupported backend hides switches and never requests permissions', async () => {
    api.getDesktopPetInputSnapshot.mockResolvedValue(withState({ supported: false }));
    render(
      <I18nProvider language="en-US">
        <DesktopPetInputPrivacyPanel />
      </I18nProvider>
    );
    expect(await screen.findByRole('status')).toHaveTextContent(/unavailable in this build/);
    expect(screen.queryByRole('switch')).toBeNull();
    expect(api.requestDesktopPetInputPermission).not.toHaveBeenCalled();
  });

  test('shows complete privacy scope with both features off and no total button', async () => {
    render(<DesktopPetInputPrivacyPanel />);

    expect(await screen.findByText('会监听')).toBeInTheDocument();
    expect(screen.getByLabelText('鼠标视线跟随')).not.toBeChecked();
    expect(screen.getByLabelText('键盘活动动画')).not.toBeChecked();
    expect(screen.queryByRole('button', { name: '启用桌宠输入感知' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '关闭桌宠输入感知' })).not.toBeInTheDocument();
    expect(api.requestDesktopPetInputPermission).not.toHaveBeenCalled();
  });

  test('holds the first feature selection pending and cancel keeps it off', async () => {
    render(<DesktopPetInputPrivacyPanel />);
    const mouse = await screen.findByLabelText('鼠标视线跟随');

    fireEvent.click(mouse);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(mouse).not.toBeChecked();
    expect(api.saveDesktopPetInputSettings).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '暂不启用' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(mouse).not.toBeChecked();
  });

  test('confirmation enables only the selected feature and requests permission', async () => {
    const selectedSettings = {
      enabled: true,
      mouseGazeEnabled: true,
      keyboardActivityEnabled: false,
      consentVersion: 'desktop-pet-input/v1',
    };
    api.requestDesktopPetInputPermission.mockResolvedValue(
      withState({ settings: selectedSettings, permissionStatus: 'authorized' })
    );
    api.startDesktopPetInput.mockResolvedValue(
      withState({ settings: selectedSettings, permissionStatus: 'authorized', running: true })
    );
    render(<DesktopPetInputPrivacyPanel />);

    fireEvent.click(await screen.findByLabelText('鼠标视线跟随'));
    fireEvent.click(screen.getByRole('button', { name: '继续并申请系统权限' }));

    await waitFor(() =>
      expect(api.saveDesktopPetInputSettings).toHaveBeenCalledWith(selectedSettings)
    );
    expect(api.requestDesktopPetInputPermission).toHaveBeenCalledTimes(1);
    expect(api.startDesktopPetInput).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  test('changes an already consented feature without repeating disclosure', async () => {
    const authorized = withState({
      settings: {
        enabled: true,
        mouseGazeEnabled: true,
        keyboardActivityEnabled: false,
        consentVersion: 'desktop-pet-input/v1',
      },
      permissionStatus: 'authorized',
      running: true,
    });
    api.getDesktopPetInputSnapshot.mockResolvedValue(authorized);
    api.saveDesktopPetInputSettings.mockImplementation((nextSettings) =>
      Promise.resolve({ ...authorized, settings: nextSettings })
    );
    render(<DesktopPetInputPrivacyPanel />);

    fireEvent.click(await screen.findByLabelText('键盘活动动画'));

    await waitFor(() =>
      expect(api.saveDesktopPetInputSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          enabled: true,
          mouseGazeEnabled: true,
          keyboardActivityEnabled: true,
        })
      )
    );
    expect(api.requestDesktopPetInputPermission).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('turning off the last feature stops the service', async () => {
    const authorized = withState({
      settings: {
        enabled: true,
        mouseGazeEnabled: true,
        keyboardActivityEnabled: false,
        consentVersion: 'desktop-pet-input/v1',
      },
      permissionStatus: 'authorized',
      running: true,
    });
    api.getDesktopPetInputSnapshot.mockResolvedValue(authorized);
    api.saveDesktopPetInputSettings.mockResolvedValue({
      ...snapshot,
      settings: { ...authorized.settings, enabled: false, mouseGazeEnabled: false },
    });
    render(<DesktopPetInputPrivacyPanel />);

    fireEvent.click(await screen.findByLabelText('鼠标视线跟随'));

    await waitFor(() => expect(api.stopDesktopPetInput).toHaveBeenCalledTimes(1));
  });

  test('shows open system settings for denied and hides it for authorized', async () => {
    api.getDesktopPetInputSnapshot.mockResolvedValue(withState({ permissionStatus: 'denied' }));
    const { unmount } = render(<DesktopPetInputPrivacyPanel />);

    const openSettings = await screen.findByRole('button', { name: '打开系统设置' });
    fireEvent.click(openSettings);
    expect(api.openDesktopPetInputSystemSettings).toHaveBeenCalledTimes(1);
    unmount();

    api.getDesktopPetInputSnapshot.mockResolvedValue(withState({ permissionStatus: 'authorized' }));
    render(<DesktopPetInputPrivacyPanel />);
    await screen.findByText(/权限状态：已授权/);
    expect(screen.queryByRole('button', { name: '打开系统设置' })).not.toBeInTheDocument();
  });
});

test('explains paused monitoring when a configured pet is hidden', async () => {
  api.getDesktopPetInputSnapshot.mockResolvedValue(
    withState({
      settings: {
        ...settings,
        enabled: true,
        mouseGazeEnabled: true,
        consentVersion: 'desktop-pet-input/v1',
      },
      permissionStatus: 'authorized',
    })
  );
  render(<DesktopPetInputPrivacyPanel />);
  expect(await screen.findByText(/显示桌宠后恢复/)).toBeInTheDocument();
});

test('权限和监听分开展示，刷新时不尝试授权，分区附有风险说明', async () => {
  vi.resetAllMocks();
  api.getDesktopPetInputSnapshot.mockResolvedValue(
    withState({
      permissionStatus: 'authorized',
      settings: { ...settings, enabled: true, keyboardActivityEnabled: true },
      lastErrorCode: 'SETTINGS_PERSIST_FAILED',
    })
  );
  render(<DesktopPetInputPrivacyPanel />);
  expect(await screen.findByRole('group', { name: '系统权限' })).toHaveTextContent('已授权');
  expect(screen.getByRole('group', { name: '运行状态' })).toHaveTextContent('已暂停');
  expect(screen.getByRole('switch', { name: '按键盘分区落爪' })).toHaveAccessibleDescription(
    /共享屏幕/
  );
  expect(screen.getByText(/仅在本次运行中生效/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '刷新' }));
  await waitFor(() => expect(api.getDesktopPetInputSnapshot).toHaveBeenCalledTimes(2));
  expect(api.requestDesktopPetInputPermission).not.toHaveBeenCalled();
});
test('读取失败提供重试，不触发权限申请', async () => {
  vi.resetAllMocks();
  api.getDesktopPetInputSnapshot
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue(snapshot);
  render(<DesktopPetInputPrivacyPanel />);
  fireEvent.click(await screen.findByRole('button', { name: '重试' }));
  expect(await screen.findByRole('switch', { name: '鼠标视线跟随' })).not.toBeChecked();
  expect(api.requestDesktopPetInputPermission).not.toHaveBeenCalled();
});
