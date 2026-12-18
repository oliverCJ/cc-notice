import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

const getMascotPlugins = vi.hoisted(() => vi.fn());
const getMascotPluginDiagnostics = vi.hoisted(() => vi.fn());
const enableMascotPlugin = vi.hoisted(() => vi.fn());
const disableMascotPlugin = vi.hoisted(() => vi.fn());
const acceptMascotPluginLicense = vi.hoisted(() => vi.fn());
const grantMascotPluginPermissions = vi.hoisted(() => vi.fn());
const selectMascotAsset = vi.hoisted(() => vi.fn());
const openDesktopPetWindow = vi.hoisted(() => vi.fn());

vi.mock('@/api/mascotPluginApi', () => ({
  getMascotPlugins,
  getMascotPluginDiagnostics,
  enableMascotPlugin,
  disableMascotPlugin,
  acceptMascotPluginLicense,
  grantMascotPluginPermissions,
  selectMascotAsset,
}));
vi.mock('@/api/desktopPetApi', () => ({ openDesktopPetWindow }));

import { DesktopPetPluginPanel } from './DesktopPetPluginPanel';

describe('DesktopPetPluginPanel', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getMascotPlugins.mockResolvedValue([]);
    getMascotPluginDiagnostics.mockResolvedValue([]);
  });

  test('shows renderer, runtime, and asset requirements when no plugin is installed', async () => {
    render(<DesktopPetPluginPanel />);

    expect(await screen.findByText('未安装桌宠 renderer')).toBeInTheDocument();
    expect(screen.getByText('未安装 runtime provider')).toBeInTheDocument();
    expect(screen.getByText('未安装角色资源')).toBeInTheDocument();
  });

  test('shows declared permissions and can disable a plugin', async () => {
    getMascotPlugins.mockResolvedValue([
      {
        kind: 'plugin',
        id: 'cc-notice.renderer',
        activeVersion: '1.0.0',
        rollbackVersion: null,
        installedVersions: ['1.0.0'],
        state: 'enabled',
        license: 'MIT',
        sha256: 'a'.repeat(64),
        installPath: '/tmp/plugin',
        requestedPermissions: ['network'],
        grantedPermissions: ['network'],
        licenseAccepted: true,
        lastError: null,
      },
    ]);
    disableMascotPlugin.mockResolvedValue({});

    render(<DesktopPetPluginPanel />);

    expect(await screen.findByText('cc-notice.renderer')).toBeInTheDocument();
    expect(screen.getByText('network')).toBeInTheDocument();
    expect(screen.queryByText('MASCOT_HOST_EXITED')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '停用 cc-notice.renderer' }));
    await waitFor(() => expect(disableMascotPlugin).toHaveBeenCalledWith('cc-notice.renderer'));
  });

  test('can confirm license, grant declared permissions, and select an asset', async () => {
    getMascotPlugins.mockResolvedValue([
      {
        kind: 'plugin',
        id: 'cc-notice.renderer',
        activeVersion: '1.0.0',
        rollbackVersion: null,
        installedVersions: ['1.0.0'],
        state: 'installed',
        license: 'MIT',
        sha256: 'a'.repeat(64),
        installPath: '/tmp/plugin',
        requestedPermissions: ['network'],
        grantedPermissions: [],
        licenseAccepted: false,
        lastError: null,
      },
      {
        kind: 'runtime',
        id: 'cc-notice.runtime',
        activeVersion: '1.0.0',
        rollbackVersion: null,
        installedVersions: ['1.0.0'],
        state: 'installed',
        license: 'Vendor',
        sha256: 'b'.repeat(64),
        installPath: '/tmp/runtime',
        requestedPermissions: [],
        grantedPermissions: [],
        licenseAccepted: false,
        lastError: null,
      },
      {
        kind: 'asset',
        id: 'cc-notice.character',
        activeVersion: '1.0.0',
        rollbackVersion: null,
        installedVersions: ['1.0.0'],
        state: 'installed',
        license: 'Asset License',
        sha256: 'c'.repeat(64),
        installPath: '/tmp/asset',
        requestedPermissions: [],
        grantedPermissions: [],
        licenseAccepted: false,
        lastError: null,
      },
    ]);
    acceptMascotPluginLicense.mockResolvedValue({});
    grantMascotPluginPermissions.mockResolvedValue({});
    selectMascotAsset.mockResolvedValue('cc-notice.character');

    render(<DesktopPetPluginPanel />);

    expect(await screen.findByText('cc-notice.runtime')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '授权 cc-notice.renderer 权限' }));
    await waitFor(() =>
      expect(grantMascotPluginPermissions).toHaveBeenCalledWith('cc-notice.renderer', ['network'])
    );

    fireEvent.click(screen.getByRole('button', { name: '选择资源 cc-notice.character' }));
    await waitFor(() => expect(selectMascotAsset).toHaveBeenCalledWith('cc-notice.character'));

    fireEvent.click(screen.getByRole('button', { name: '确认 cc-notice.renderer 许可证' }));
    await waitFor(() =>
      expect(acceptMascotPluginLicense).toHaveBeenCalledWith('cc-notice.renderer')
    );
  });
});
