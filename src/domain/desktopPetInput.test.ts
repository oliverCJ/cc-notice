import { describe, expect, test } from 'vitest';

import {
  CURRENT_DESKTOP_PET_INPUT_CONSENT_VERSION,
  createDefaultDesktopPetInputSettings,
  desktopPetInputSettingsAreConsented,
  keyboardIntensityAfterActivity,
  keyboardIntensityAfterDecay,
  normalizedDesktopPetInputEvent,
  normalizeLegacyDesktopPetInputSettings,
  desktopPetInputSettingsWithFeatures,
} from './desktopPetInput';

describe('desktop pet input domain', () => {
  test('input sensing defaults off with optional subfeatures prepared', () => {
    expect(createDefaultDesktopPetInputSettings()).toEqual({
      enabled: false,
      mouseGazeEnabled: false,
      keyboardActivityEnabled: false,
      consentVersion: null,
    });
  });

  test('derives the runtime enabled flag from feature switches', () => {
    const defaults = createDefaultDesktopPetInputSettings();
    expect(desktopPetInputSettingsWithFeatures(defaults, true, false)).toMatchObject({
      enabled: true,
      mouseGazeEnabled: true,
      keyboardActivityEnabled: false,
    });
    expect(desktopPetInputSettingsWithFeatures(defaults, false, false).enabled).toBe(false);
  });

  test('normalizes disabled legacy settings so switches do not look active', () => {
    expect(
      normalizeLegacyDesktopPetInputSettings({
        enabled: false,
        mouseGazeEnabled: true,
        keyboardActivityEnabled: true,
        consentVersion: null,
      })
    ).toEqual(createDefaultDesktopPetInputSettings());
  });

  test('consent is valid only for the current disclosure version', () => {
    expect(
      desktopPetInputSettingsAreConsented({
        ...createDefaultDesktopPetInputSettings(),
        enabled: true,
        mouseGazeEnabled: true,
        consentVersion: CURRENT_DESKTOP_PET_INPUT_CONSENT_VERSION,
      })
    ).toBe(true);
    expect(
      desktopPetInputSettingsAreConsented({
        ...createDefaultDesktopPetInputSettings(),
        enabled: true,
        consentVersion: 'outdated-disclosure',
      })
    ).toBe(false);
  });

  test('normalized events expose no key identity or input text', () => {
    const event = normalizedDesktopPetInputEvent.keyboardActivity(0.7, 1000);
    const serialized = JSON.stringify(event);

    expect(event).toEqual({
      type: 'keyboard-activity',
      intensity: 0.7,
      active: true,
      occurredAtMs: 1000,
    });
    expect(serialized).not.toMatch(/keyCode|keyName|character|text/i);
  });

  test('keyboard intensity grows and decays within bounds', () => {
    expect(keyboardIntensityAfterActivity(0.8, 3)).toBe(1);
    expect(keyboardIntensityAfterActivity(0, 1)).toBeGreaterThan(0);
    expect(keyboardIntensityAfterDecay(1, 500)).toBeLessThan(1);
    expect(keyboardIntensityAfterDecay(0.2, 10_000)).toBe(0);
  });
});
