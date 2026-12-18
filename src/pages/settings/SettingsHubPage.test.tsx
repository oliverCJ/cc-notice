import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn().mockResolvedValue(vi.fn()),
}));
vi.mock('./SettingsPage', () => ({
  SettingsPage: () => <div data-testid="general-settings">general</div>,
}));
vi.mock('@/pages/desktop-pet/DesktopPetSettingsPage', () => ({
  DesktopPetSettingsPage: () => <div data-testid="desktop-pet-settings">pet</div>,
}));

import { SettingsHubPage, type SettingsHubPageProps } from './SettingsHubPage';

const props = {
  config: {
    localHookServer: { port: 17321 },
    ui: { language: 'zh-CN', themeMode: 'system' },
    window: {
      closeBehavior: 'hide-to-tray',
      startupMode: 'normal',
      launchAtLogin: false,
      hideWindowOnLoginLaunch: true,
    },
    activeProfileId: 'daily-coding',
    hookEventSelections: { bySource: {} },
    hookConfigTargets: [],
    desktopNoticeInstances: [],
    devices: [],
  },
  onSavePort: vi.fn(),
  onSaveArduinoCliPath: vi.fn(),
  onSaveLanguage: vi.fn(),
  onSaveThemeMode: vi.fn(),
  onSaveWindowCloseBehavior: vi.fn(),
  onSaveWindowStartupMode: vi.fn(),
  onSaveWindowLaunchAtLogin: vi.fn(),
  onSaveWindowHideOnLoginLaunch: vi.fn(),
  onRotateHookToken: vi.fn(),
  onResetConfiguration: vi.fn(),
} satisfies SettingsHubPageProps;

describe('SettingsHubPage', () => {
  test('defaults to general settings and mounts only the active tab', () => {
    render(<SettingsHubPage {...props} />);

    expect(screen.getByTestId('general-settings')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '新建桌面提示' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('desktop-pet-settings')).not.toBeInTheDocument();
  });

  test('switches desktop notice and desktop pet settings independently', () => {
    render(<SettingsHubPage {...props} />);

    fireEvent.mouseDown(screen.getByRole('tab', { name: '桌面提示' }), { button: 0 });
    expect(screen.getByRole('button', { name: '新建桌面提示' })).toBeInTheDocument();
    expect(screen.queryByTestId('general-settings')).not.toBeInTheDocument();

    fireEvent.mouseDown(screen.getByRole('tab', { name: '桌宠' }), { button: 0 });
    expect(screen.getByTestId('desktop-pet-settings')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '新建桌面提示' })).not.toBeInTheDocument();
  });

  test('creates a desktop notice instance from the desktop notice tab', async () => {
    const onSaveDesktopNoticeInstance = vi.fn().mockResolvedValue(undefined);
    render(
      <SettingsHubPage {...props} onSaveDesktopNoticeInstance={onSaveDesktopNoticeInstance} />
    );
    fireEvent.mouseDown(screen.getByRole('tab', { name: '桌面提示' }), { button: 0 });

    fireEvent.click(screen.getByRole('button', { name: '新建桌面提示' }));

    await waitFor(() => expect(onSaveDesktopNoticeInstance).toHaveBeenCalledTimes(1));
    expect(onSaveDesktopNoticeInstance.mock.calls[0][0]).toMatchObject({
      variant: 'custom-lightbar',
      idleBehavior: 'hidden',
      enabled: true,
    });
  });

  test('opens a desktop notice preview from the desktop notice tab', async () => {
    const onPreviewDesktopNoticeInstance = vi.fn().mockResolvedValue(undefined);
    render(
      <SettingsHubPage
        {...props}
        config={{
          ...props.config,
          desktopNoticeInstances: [
            {
              id: 'desk-1',
              name: '顶部提示',
              variant: 'custom-lightbar',
              enabled: true,
              showOnStartup: false,
              alwaysOnTop: true,
              idleBehavior: 'hidden',
              customLightbar: {
                presetPosition: 'top-center',
                direction: 'horizontal',
                size: { width: 640, height: 28 },
                opacityPercent: 100,
                cornerRadiusPercent: 0,
                boundsOverride: null,
              },
              edgeLightbar: null,
            },
          ],
        }}
        onPreviewDesktopNoticeInstance={onPreviewDesktopNoticeInstance}
      />
    );
    fireEvent.mouseDown(screen.getByRole('tab', { name: '桌面提示' }), { button: 0 });

    fireEvent.click(screen.getByRole('button', { name: '显示预览' }));

    await waitFor(() => expect(onPreviewDesktopNoticeInstance).toHaveBeenCalledWith('desk-1'));
  });

  test('opens the desktop pet tab when requested by desktop pet navigation', () => {
    render(<SettingsHubPage {...props} initialTab="desktop-pet" />);

    expect(screen.getByTestId('desktop-pet-settings')).toBeInTheDocument();
    expect(screen.queryByTestId('general-settings')).not.toBeInTheDocument();
  });

  test('keeps primary tabs horizontally scrollable in narrow containers', () => {
    render(<SettingsHubPage {...props} />);

    expect(screen.getByRole('tablist')).toHaveClass('overflow-x-auto');
    for (const tab of screen.getAllByRole('tab')) {
      expect(tab).toHaveClass('shrink-0');
    }
  });
});
