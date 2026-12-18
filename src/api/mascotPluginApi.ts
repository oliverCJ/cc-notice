import { invoke } from '@tauri-apps/api/core';

import type { MascotPluginPermission, MascotPluginState } from '@/domain/mascotPlugin';

export type InstalledMascotPackageKind = 'plugin' | 'runtime' | 'asset';

export type InstalledMascotPackage = {
  kind: InstalledMascotPackageKind;
  id: string;
  activeVersion: string;
  rollbackVersion: string | null;
  installedVersions: string[];
  state: MascotPluginState;
  license: string;
  sha256: string;
  installPath: string;
  requestedPermissions: MascotPluginPermission[];
  grantedPermissions: MascotPluginPermission[];
  licenseAccepted: boolean;
  lastError: string | null;
};

export type MascotPluginServiceErrorCode =
  | 'PACKAGE_INVALID'
  | 'PACKAGE_ALREADY_INSTALLED'
  | 'PACKAGE_NOT_FOUND'
  | 'PACKAGE_DEPENDENCY_MISSING'
  | 'LICENSE_ACCEPTANCE_REQUIRED'
  | 'PERMISSION_REQUIRED'
  | 'PERMISSION_NOT_REQUESTED'
  | 'INVALID_STATE_TRANSITION'
  | 'ROLLBACK_UNAVAILABLE'
  | 'STORAGE_FAILED';

export type MascotPluginDiagnostic = {
  pluginId: string;
  state: MascotPluginState;
  code: string;
  message: string;
};

export type MascotPluginServiceError = {
  code: MascotPluginServiceErrorCode;
  message: string;
};

export function getMascotPlugins(): Promise<InstalledMascotPackage[]> {
  return invoke<InstalledMascotPackage[]>('mascot_plugins');
}

export function getMascotPluginDiagnostics(): Promise<MascotPluginDiagnostic[]> {
  return invoke<MascotPluginDiagnostic[]>('mascot_plugin_diagnostics');
}

export function installLocalMascotPlugin(path: string): Promise<InstalledMascotPackage> {
  return invoke<InstalledMascotPackage>('install_local_mascot_plugin', {
    request: { path },
  });
}

export function acceptMascotPluginLicense(pluginId: string): Promise<InstalledMascotPackage> {
  return invoke<InstalledMascotPackage>('accept_mascot_plugin_license', {
    request: { pluginId },
  });
}

export function grantMascotPluginPermissions(
  pluginId: string,
  permissions: MascotPluginPermission[]
): Promise<InstalledMascotPackage> {
  return invoke<InstalledMascotPackage>('grant_mascot_plugin_permissions', {
    request: { pluginId, permissions },
  });
}

export function enableMascotPlugin(pluginId: string): Promise<InstalledMascotPackage> {
  return invoke<InstalledMascotPackage>('enable_mascot_plugin', {
    request: { pluginId },
  });
}

export function disableMascotPlugin(pluginId: string): Promise<InstalledMascotPackage> {
  return invoke<InstalledMascotPackage>('disable_mascot_plugin', {
    request: { pluginId },
  });
}

export function rollbackMascotPlugin(pluginId: string): Promise<InstalledMascotPackage> {
  return invoke<InstalledMascotPackage>('rollback_mascot_plugin', {
    request: { pluginId },
  });
}

export function selectMascotAsset(assetId: string): Promise<string> {
  return invoke<string>('select_mascot_asset', { request: { assetId } });
}

export function setMascotPluginSetting(
  pluginId: string,
  key: string,
  value: unknown
): Promise<void> {
  return invoke<void>('set_mascot_plugin_setting', {
    request: { pluginId, key, value },
  });
}

export function getMascotPluginSetting(pluginId: string, key: string): Promise<unknown | null> {
  return invoke<unknown | null>('mascot_plugin_setting', {
    request: { pluginId, key },
  });
}

export function uninstallMascotPlugin(pluginId: string): Promise<void> {
  return invoke<void>('uninstall_mascot_plugin', {
    request: { pluginId },
  });
}
