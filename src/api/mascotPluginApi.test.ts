import { beforeEach, describe, expect, test, vi } from 'vitest';

const invoke = vi.hoisted(() => vi.fn());
vi.mock('@tauri-apps/api/core', () => ({ invoke }));

import {
  acceptMascotPluginLicense,
  disableMascotPlugin,
  enableMascotPlugin,
  getMascotPluginDiagnostics,
  getMascotPluginSetting,
  getMascotPlugins,
  grantMascotPluginPermissions,
  installLocalMascotPlugin,
  rollbackMascotPlugin,
  selectMascotAsset,
  setMascotPluginSetting,
  uninstallMascotPlugin,
} from './mascotPluginApi';

describe('mascot plugin Tauri API', () => {
  beforeEach(() => invoke.mockReset());

  test('uses stable command names and request shapes', async () => {
    await getMascotPlugins();
    await getMascotPluginDiagnostics();
    await installLocalMascotPlugin('/tmp/cc-notice.renderer');
    await acceptMascotPluginLicense('cc-notice.renderer');
    await grantMascotPluginPermissions('cc-notice.renderer', ['network']);
    await enableMascotPlugin('cc-notice.renderer');
    await disableMascotPlugin('cc-notice.renderer');
    await rollbackMascotPlugin('cc-notice.renderer');
    await selectMascotAsset('cc-notice.character');
    await setMascotPluginSetting('cc-notice.renderer', 'quality', 'high');
    await getMascotPluginSetting('cc-notice.renderer', 'quality');
    await uninstallMascotPlugin('cc-notice.renderer');

    expect(invoke.mock.calls).toEqual([
      ['mascot_plugins'],
      ['mascot_plugin_diagnostics'],
      ['install_local_mascot_plugin', { request: { path: '/tmp/cc-notice.renderer' } }],
      ['accept_mascot_plugin_license', { request: { pluginId: 'cc-notice.renderer' } }],
      [
        'grant_mascot_plugin_permissions',
        { request: { pluginId: 'cc-notice.renderer', permissions: ['network'] } },
      ],
      ['enable_mascot_plugin', { request: { pluginId: 'cc-notice.renderer' } }],
      ['disable_mascot_plugin', { request: { pluginId: 'cc-notice.renderer' } }],
      ['rollback_mascot_plugin', { request: { pluginId: 'cc-notice.renderer' } }],
      ['select_mascot_asset', { request: { assetId: 'cc-notice.character' } }],
      [
        'set_mascot_plugin_setting',
        { request: { pluginId: 'cc-notice.renderer', key: 'quality', value: 'high' } },
      ],
      ['mascot_plugin_setting', { request: { pluginId: 'cc-notice.renderer', key: 'quality' } }],
      ['uninstall_mascot_plugin', { request: { pluginId: 'cc-notice.renderer' } }],
    ]);
  });
});
