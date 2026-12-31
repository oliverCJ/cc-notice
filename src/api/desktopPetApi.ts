import { invoke } from '@tauri-apps/api/core';

import type { MascotPhase } from '@/domain/mascotEvent';
import type { MascotTargetSnapshot } from './mascotEventApi';

export type DesktopSurfaceBounds = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type DesktopSurfaceConfig = {
  id: string;
  transparent: boolean;
  alwaysOnTop: boolean;
  skipTaskbar: boolean;
  selectedMonitorId: string | null;
  bounds: DesktopSurfaceBounds;
};

export type DesktopSurfaceHitRegion =
  'model-body' | 'head' | 'tail' | 'bubble' | 'panel' | 'transparent';

export type DesktopSurfaceState = DesktopSurfaceConfig & {
  ignoreCursorEvents: boolean;
  visibility: 'visible' | 'hidden-by-user' | 'hidden-by-runtime';
  scaleFactorMilli: number;
};

export type MascotPluginHostState = 'stopped' | 'starting' | 'running' | 'degraded' | 'failed';

export type MascotHostStartRequest = {
  protocolVersion: string;
  requestId: string;
  pluginId: string;
  pluginVersion: string;
  nonce: string;
  deadlineAtMs: number;
};

export type DesktopPetTestSessionStatus = {
  mode: 'live' | 'test';
  phase: MascotPhase;
  testEventId: string | null;
  expiresAt: string | null;
  latestLiveEventId: string | null;
};

export type DesktopPetMonitorView = {
  id: string;
  name: string;
  primary: boolean;
  workArea: DesktopSurfaceBounds;
  scaleFactorMilli: number;
};

export type MascotPluginHostStatus = {
  pluginId: string;
  pluginVersion: string;
  state: MascotPluginHostState;
  errorCode: string | null;
  errorMessage: string | null;
  exitCode: number | null;
  nextRestartAtMs: number | null;
  crashCount: number;
};

export function registerDesktopSurface(config: DesktopSurfaceConfig): Promise<DesktopSurfaceState> {
  return invoke<DesktopSurfaceState>('register_desktop_surface', { config });
}

export function getDesktopSurfaceState(surfaceId: string): Promise<DesktopSurfaceState> {
  return invoke<DesktopSurfaceState>('desktop_surface_state', { request: { surfaceId } });
}

export function updateDesktopSurfaceHitTest(
  surfaceId: string,
  region: DesktopSurfaceHitRegion
): Promise<DesktopSurfaceState> {
  return invoke<DesktopSurfaceState>('update_desktop_surface_hit_test', {
    request: { surfaceId, region },
  });
}

export function beginMascotPluginHost(
  pluginId: string,
  pluginVersion: string,
  timeoutMs: number
): Promise<MascotHostStartRequest> {
  return invoke<MascotHostStartRequest>('begin_mascot_plugin_host', {
    request: { pluginId, pluginVersion, timeoutMs },
  });
}

export function getMascotPluginHostStatus(pluginId: string): Promise<MascotPluginHostStatus> {
  return invoke<MascotPluginHostStatus>('mascot_plugin_host_status', {
    request: { pluginId },
  });
}

export type DesktopPetControlSnapshot = {
  sizePercent?: number;
  showOnStartup?: boolean;
  surface: DesktopSurfaceState | null;
  target: MascotTargetSnapshot;
  host: MascotPluginHostStatus | null;
  rendererMode: 'none' | 'canvas-procedural' | 'plugin-host' | 'protocol-test';
  rendererUnavailableReason: string | null;
  protocolTestAvailable: boolean;
  testSession: DesktopPetTestSessionStatus;
};

export type DesktopPetStatusType =
  'ready' | 'local-hover' | 'hit-test' | 'bounds-changed' | 'bounds-settled' | 'runtime-diagnostic' | 'interaction-state';

export function getDesktopPetControlSnapshot(): Promise<DesktopPetControlSnapshot> {
  return invoke<DesktopPetControlSnapshot>('desktop_pet_control_snapshot');
}

export function previewDesktopPetSize(percent: number): Promise<void> {
  return invoke('preview_desktop_pet_size', { percent });
}

export function setDesktopPetSize(percent: number): Promise<void> {
  return invoke('set_desktop_pet_size', { percent });
}

export function setDesktopPetStartup(enabled: boolean): Promise<void> {
  return invoke<void>('set_desktop_pet_startup', { enabled });
}

export function getDesktopPetMonitors(): Promise<DesktopPetMonitorView[]> {
  return invoke<DesktopPetMonitorView[]>('desktop_pet_monitors');
}

export function startDesktopPetTestSession(
  phase: MascotPhase,
  bubbleText: string | null,
  durationMs: number
): Promise<DesktopPetTestSessionStatus> {
  return invoke<DesktopPetTestSessionStatus>('start_desktop_pet_test_session', {
    request: { phase, bubbleText, durationMs },
  });
}

export function triggerDesktopPetTestReaction(
  phase: MascotPhase,
  durationMs: number
): Promise<DesktopPetTestSessionStatus> {
  return invoke<DesktopPetTestSessionStatus>('trigger_desktop_pet_test_reaction', {
    request: { phase, durationMs },
  });
}

export function stopDesktopPetTestSession(): Promise<DesktopPetTestSessionStatus> {
  return invoke<DesktopPetTestSessionStatus>('stop_desktop_pet_test_session');
}

export function openDesktopPetWindow(): Promise<void> {
  return invoke<void>('open_desktop_pet_window');
}

export function openDesktopPetProtocolTestWindow(): Promise<void> {
  return invoke<void>('open_desktop_pet_protocol_test_window');
}

export function hideDesktopPet(): Promise<void> {
  return invoke<void>('hide_desktop_pet');
}

export function resetDesktopPetPosition(): Promise<void> {
  return invoke<void>('reset_desktop_pet_position');
}

export function openDesktopPetSettings(): Promise<void> {
  return invoke<void>('open_desktop_pet_settings');
}

export function setDesktopPetMonitor(monitorId: string): Promise<void> {
  return invoke<void>('set_desktop_pet_monitor', { request: { monitorId } });
}

export function reportDesktopPetStatus(
  statusType: DesktopPetStatusType,
  payload: unknown
): Promise<void> {
  return invoke<void>('report_desktop_pet_status', { request: { statusType, payload } });
}

export function shutdownDesktopPet(): Promise<void> {
  return invoke<void>('shutdown_desktop_pet');
}

export type PetHome = { monitorId:string; x:number; y:number };
export const getDesktopPetHome=()=>invoke<PetHome|null>('get_desktop_pet_home');
export const setDesktopPetHome=(home:PetHome|null)=>invoke<void>('set_desktop_pet_home',{home});
