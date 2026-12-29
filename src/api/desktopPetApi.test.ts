import { beforeEach, describe, expect, test, vi } from 'vitest';

const invoke = vi.hoisted(() => vi.fn());
vi.mock('@tauri-apps/api/core', () => ({ invoke }));

import {
  beginMascotPluginHost,
  getDesktopSurfaceState,
  getMascotPluginHostStatus,
  getDesktopPetControlSnapshot,
  getDesktopPetMonitors,
  hideDesktopPet,
  openDesktopPetProtocolTestWindow,
  openDesktopPetSettings,
  openDesktopPetWindow,
  registerDesktopSurface,
  reportDesktopPetStatus,
  resetDesktopPetPosition,
  setDesktopPetMonitor,
  shutdownDesktopPet,
  startDesktopPetTestSession,
  stopDesktopPetTestSession,
  triggerDesktopPetTestReaction,
  updateDesktopSurfaceHitTest,
} from './desktopPetApi';

describe('desktop pet surface and host API', () => {
  beforeEach(() => invoke.mockReset());

  test('uses versioned surface and host command payloads', async () => {
    const config = {
      id: 'desktop-pet',
      transparent: true,
      alwaysOnTop: true,
      skipTaskbar: true,
      selectedMonitorId: 'primary',
      bounds: { x: 100, y: 100, width: 260, height: 260 },
    } as const;
    await registerDesktopSurface(config);
    await getDesktopSurfaceState('desktop-pet');
    await updateDesktopSurfaceHitTest('desktop-pet', 'model-body');
    await beginMascotPluginHost('cc-notice.renderer', '1.0.0', 5_000);
    await getMascotPluginHostStatus('cc-notice.renderer');
    await getDesktopPetControlSnapshot();
    await getDesktopPetMonitors();
    await startDesktopPetTestSession('thinking', '测试气泡', 10_000);
    await triggerDesktopPetTestReaction('helper', 1_200);
    await stopDesktopPetTestSession();
    await openDesktopPetWindow();
    await openDesktopPetProtocolTestWindow();
    await hideDesktopPet();
    await resetDesktopPetPosition();
    await openDesktopPetSettings();
    await setDesktopPetMonitor('monitor-2');
    await reportDesktopPetStatus('ready', { renderer: 'protocol-test' });
    await shutdownDesktopPet();

    expect(invoke.mock.calls).toEqual([
      ['register_desktop_surface', { config }],
      ['desktop_surface_state', { request: { surfaceId: 'desktop-pet' } }],
      [
        'update_desktop_surface_hit_test',
        { request: { surfaceId: 'desktop-pet', region: 'model-body' } },
      ],
      [
        'begin_mascot_plugin_host',
        {
          request: {
            pluginId: 'cc-notice.renderer',
            pluginVersion: '1.0.0',
            timeoutMs: 5_000,
          },
        },
      ],
      ['mascot_plugin_host_status', { request: { pluginId: 'cc-notice.renderer' } }],
      ['desktop_pet_control_snapshot'],
      ['desktop_pet_monitors'],
      [
        'start_desktop_pet_test_session',
        { request: { phase: 'thinking', bubbleText: '测试气泡', durationMs: 10_000 } },
      ],
      ['trigger_desktop_pet_test_reaction', { request: { phase: 'helper', durationMs: 1_200 } }],
      ['stop_desktop_pet_test_session'],
      ['open_desktop_pet_window'],
      ['open_desktop_pet_protocol_test_window'],
      ['hide_desktop_pet'],
      ['reset_desktop_pet_position'],
      ['open_desktop_pet_settings'],
      ['set_desktop_pet_monitor', { request: { monitorId: 'monitor-2' } }],
      [
        'report_desktop_pet_status',
        { request: { statusType: 'ready', payload: { renderer: 'protocol-test' } } },
      ],
      ['shutdown_desktop_pet'],
    ]);
  });
});
import {getDesktopPetHome,setDesktopPetHome} from './desktopPetApi';
test('默认位置的读、显式保存与清除不调用显示窗口',async()=>{invoke.mockReset();const home={monitorId:'work',x:0.5,y:1};await getDesktopPetHome();await setDesktopPetHome(home);await setDesktopPetHome(null);expect(invoke.mock.calls).toEqual([['get_desktop_pet_home'],['set_desktop_pet_home',{home}],['set_desktop_pet_home',{home:null}]])});
