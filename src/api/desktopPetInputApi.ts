import { invoke } from '@tauri-apps/api/core';

import type {
  DesktopPetInputPermissionStatus,
  DesktopPetInputSettings,
} from '@/domain/desktopPetInput';

export type DesktopPetInputSnapshot = {
  supported?: boolean;
  supportsRegions?: boolean;
  usesActivityClock?: boolean;
  settings: DesktopPetInputSettings;
  permissionStatus: DesktopPetInputPermissionStatus;
  running: boolean;
  pointerTarget: {
    normalizedX: number;
    normalizedY: number;
    monitorId: string | null;
    occurredAtMs: number;
  } | null;
  keyboardIntensity: number;
  keyboardActive: boolean;
  lastErrorCode: string | null;
};

export function getDesktopPetInputSnapshot(): Promise<DesktopPetInputSnapshot> {
  return invoke<DesktopPetInputSnapshot>('desktop_pet_input_snapshot');
}

export function saveDesktopPetInputSettings(
  settings: DesktopPetInputSettings
): Promise<DesktopPetInputSnapshot> {
  return invoke<DesktopPetInputSnapshot>('save_desktop_pet_input_settings', { settings });
}

export function requestDesktopPetInputPermission(): Promise<DesktopPetInputSnapshot> {
  return invoke<DesktopPetInputSnapshot>('request_desktop_pet_input_permission');
}

export function openDesktopPetInputSystemSettings(): Promise<void> {
  return invoke<void>('open_desktop_pet_input_system_settings');
}

export function startDesktopPetInput(): Promise<DesktopPetInputSnapshot> {
  return invoke<DesktopPetInputSnapshot>('start_desktop_pet_input');
}

export function stopDesktopPetInput(): Promise<DesktopPetInputSnapshot> {
  return invoke<DesktopPetInputSnapshot>('stop_desktop_pet_input');
}
