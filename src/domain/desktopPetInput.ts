export const CURRENT_DESKTOP_PET_INPUT_CONSENT_VERSION = 'desktop-pet-input/v1';

export type DesktopPetInputPermissionStatus =
  'disabled' | 'checking' | 'authorized' | 'denied' | 'unavailable' | 'error';

export type DesktopPetInputSettings = {
  enabled: boolean;
  mouseGazeEnabled: boolean;
  keyboardActivityEnabled: boolean;
  keyboardGridEnabled?: boolean;
  consentVersion: string | null;
};

export type DesktopPetInputEvent =
  | { type: 'local-hover'; x: number; y: number }
  | { type: 'local-leave' }
  | { type: 'pointer-reset' }
  | { type: 'scroll'; x: number; y: number; continuous: boolean }
  | { type: 'keyboard-regions'; held: number; tapped: number }
  | { type: 'keyboard-hold'; active: boolean; regular?: number; modifiers?: number }
  | { type: 'mouse-click'; button: 'left' | 'right' }
  | {
      type: 'pointer-target';
      normalizedX: number;
      normalizedY: number;
      monitorId: string | null;
      occurredAtMs: number;
    }
  | {
      type: 'keyboard-activity';
      intensity: number;
      active: boolean;
      occurredAtMs: number;
    };

export function createDefaultDesktopPetInputSettings(): DesktopPetInputSettings {
  return {
    enabled: false,
    mouseGazeEnabled: false,
    keyboardActivityEnabled: false,
    consentVersion: null,
  };
}

export function desktopPetInputSettingsWithFeatures(
  settings: DesktopPetInputSettings,
  mouseGazeEnabled: boolean,
  keyboardActivityEnabled: boolean
): DesktopPetInputSettings {
  return {
    ...settings,
    ...(settings.keyboardGridEnabled && !keyboardActivityEnabled
      ? { keyboardGridEnabled: false }
      : {}),
    enabled: mouseGazeEnabled || keyboardActivityEnabled,
    mouseGazeEnabled,
    keyboardActivityEnabled,
  };
}

export function normalizeLegacyDesktopPetInputSettings(
  settings: DesktopPetInputSettings
): DesktopPetInputSettings {
  if (!settings.enabled) {
    return {
      ...settings,
      enabled: false,
      mouseGazeEnabled: false,
      keyboardActivityEnabled: false,
    };
  }
  return desktopPetInputSettingsWithFeatures(
    settings,
    settings.mouseGazeEnabled,
    settings.keyboardActivityEnabled
  );
}

export function desktopPetInputSettingsAreConsented(settings: DesktopPetInputSettings): boolean {
  return settings.enabled && settings.consentVersion === CURRENT_DESKTOP_PET_INPUT_CONSENT_VERSION;
}

export const normalizedDesktopPetInputEvent = {
  pointerTarget(
    normalizedX: number,
    normalizedY: number,
    monitorId: string | null,
    occurredAtMs: number
  ): DesktopPetInputEvent {
    return {
      type: 'pointer-target',
      normalizedX: clampUnit(normalizedX),
      normalizedY: clampUnit(normalizedY),
      monitorId,
      occurredAtMs,
    };
  },
  keyboardActivity(intensity: number, occurredAtMs: number): DesktopPetInputEvent {
    const normalized = clampUnitPositive(intensity);
    return {
      type: 'keyboard-activity',
      intensity: normalized,
      active: normalized > 0,
      occurredAtMs,
    };
  },
};

export function keyboardIntensityAfterActivity(current: number, pulseCount: number): number {
  return clampUnitPositive(current + Math.max(0, pulseCount) * 0.28);
}

export function keyboardIntensityAfterDecay(current: number, elapsedMs: number): number {
  return clampUnitPositive(current - Math.max(0, elapsedMs) / 1800);
}

function clampUnit(value: number): number {
  return Math.max(-1, Math.min(1, value));
}

function clampUnitPositive(value: number): number {
  return Math.max(0, Math.min(1, value));
}
