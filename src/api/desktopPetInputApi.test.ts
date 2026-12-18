import { beforeEach, describe, expect, test, vi } from 'vitest';

const invoke = vi.hoisted(() => vi.fn());
vi.mock('@tauri-apps/api/core', () => ({ invoke }));

import {
  getDesktopPetInputSnapshot,
  openDesktopPetInputSystemSettings,
  requestDesktopPetInputPermission,
  saveDesktopPetInputSettings,
  startDesktopPetInput,
  stopDesktopPetInput,
} from './desktopPetInputApi';

const settings = {
  enabled: true,
  mouseGazeEnabled: true,
  keyboardActivityEnabled: true,
  consentVersion: 'desktop-pet-input/v1',
};

describe('desktop pet input API', () => {
  beforeEach(() => invoke.mockReset());

  test('uses exact privacy and lifecycle command contracts', async () => {
    await getDesktopPetInputSnapshot();
    await saveDesktopPetInputSettings(settings);
    await requestDesktopPetInputPermission();
    await openDesktopPetInputSystemSettings();
    await startDesktopPetInput();
    await stopDesktopPetInput();

    expect(invoke.mock.calls).toEqual([
      ['desktop_pet_input_snapshot'],
      ['save_desktop_pet_input_settings', { settings }],
      ['request_desktop_pet_input_permission'],
      ['open_desktop_pet_input_system_settings'],
      ['start_desktop_pet_input'],
      ['stop_desktop_pet_input'],
    ]);
  });
});
