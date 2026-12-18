import { beforeEach, describe, expect, test, vi } from 'vitest';

const invoke = vi.hoisted(() => vi.fn());
vi.mock('@tauri-apps/api/core', () => ({ invoke }));

import { getDesktopNoticeMonitors, reportDesktopNoticeWindowReady } from './tauriApi';

describe('desktop notice monitor API', () => {
  beforeEach(() => invoke.mockReset());

  test('reports desktop notice renderer readiness with the instance id', async () => {
    invoke.mockResolvedValue(undefined);

    await reportDesktopNoticeWindowReady('edge-1');

    expect(invoke).toHaveBeenCalledWith('desktop_notice_window_ready', {
      request: { instanceId: 'edge-1' },
    });
  });

  test('loads the desktop notice monitor catalog without a request payload', async () => {
    const monitors = [
      {
        id: 'Studio Display',
        name: 'Studio Display',
        primary: true,
        workArea: { x: 0, y: 25, width: 2560, height: 1415 },
        scaleFactorMilli: 2000,
      },
    ];
    invoke.mockResolvedValue(monitors);

    await expect(getDesktopNoticeMonitors()).resolves.toEqual(monitors);
    expect(invoke).toHaveBeenCalledWith('desktop_notice_monitors');
  });
});
