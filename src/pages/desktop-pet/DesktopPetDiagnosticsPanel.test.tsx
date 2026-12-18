import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

const getDesktopPetControlSnapshot = vi.hoisted(() => vi.fn());
const getMascotPluginDiagnostics = vi.hoisted(() => vi.fn());

vi.mock('@/api/desktopPetApi', () => ({ getDesktopPetControlSnapshot }));
vi.mock('@/api/mascotPluginApi', () => ({ getMascotPluginDiagnostics }));

import { DesktopPetDiagnosticsPanel } from './DesktopPetDiagnosticsPanel';

describe('DesktopPetDiagnosticsPanel', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getMascotPluginDiagnostics.mockResolvedValue([]);
  });

  test('shows renderer unavailable and absent host without treating it as fatal', async () => {
    getDesktopPetControlSnapshot.mockResolvedValue({
      surface: null,
      target: { target: 'desktop-pet', connected: false, phase: 'idle', intent: null },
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
    });

    render(<DesktopPetDiagnosticsPanel />);

    expect(await screen.findByText('none')).toBeInTheDocument();
    expect(screen.getByText('renderer-not-installed')).toBeInTheDocument();
    expect(screen.getByText('未启动')).toBeInTheDocument();
  });

  test('wraps long host and plugin diagnostic text', async () => {
    getDesktopPetControlSnapshot.mockResolvedValue({
      surface: null,
      target: { target: 'desktop-pet', connected: true, phase: 'failed', intent: null },
      host: {
        pluginId: 'cc-notice.renderer',
        pluginVersion: '1.0.0',
        state: 'failed',
        errorCode: 'MASCOT_HOST_PROTOCOL_INCOMPATIBLE_WITH_A_VERY_LONG_SUFFIX',
        errorMessage:
          'renderer host protocol is incompatible and this message is intentionally long',
        exitCode: 23,
        nextRestartAtMs: null,
        crashCount: 1,
      },
      rendererMode: 'none',
      rendererUnavailableReason: 'plugin-failed-host-failed',
      protocolTestAvailable: true,
      testSession: {
        mode: 'live',
        phase: 'failed',
        testEventId: null,
        expiresAt: null,
        latestLiveEventId: 'event-1',
      },
    });
    getMascotPluginDiagnostics.mockResolvedValue([
      {
        pluginId: 'cc-notice.renderer',
        state: 'failed',
        code: 'MASCOT_PLUGIN_RUNTIME_FAILED_WITH_A_VERY_LONG_SUFFIX',
        message: 'runtime failed with a long diagnostic message',
      },
    ]);

    render(<DesktopPetDiagnosticsPanel />);

    const hostCode = await screen.findByText(
      'MASCOT_HOST_PROTOCOL_INCOMPATIBLE_WITH_A_VERY_LONG_SUFFIX'
    );
    const pluginCode = screen.getByText('MASCOT_PLUGIN_RUNTIME_FAILED_WITH_A_VERY_LONG_SUFFIX');
    expect(hostCode).toHaveClass('break-all');
    expect(pluginCode).toHaveClass('break-all');
  });
});
