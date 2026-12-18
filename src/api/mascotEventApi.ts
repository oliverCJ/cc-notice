import { invoke } from '@tauri-apps/api/core';

import type { MascotIntent, MascotPhase } from '@/domain/mascotEvent';

export type MascotTarget = 'desktop-notice' | 'desktop-pet';

export type MascotTargetSnapshot = {
  revision: number;
  target: MascotTarget;
  connected: boolean;
  phase: MascotPhase;
  intent: MascotIntent | null;
};

export function connectMascotTarget(target: MascotTarget): Promise<MascotTargetSnapshot> {
  return invoke<MascotTargetSnapshot>('connect_mascot_target', {
    request: { target },
  });
}

export function disconnectMascotTarget(target: MascotTarget): Promise<MascotTargetSnapshot> {
  return invoke<MascotTargetSnapshot>('disconnect_mascot_target', {
    request: { target },
  });
}

export function getMascotTargetSnapshot(target: MascotTarget): Promise<MascotTargetSnapshot> {
  return invoke<MascotTargetSnapshot>('mascot_target_snapshot', {
    request: { target },
  });
}
