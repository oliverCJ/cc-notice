import { beforeEach, describe, expect, test, vi } from 'vitest';

const invoke = vi.hoisted(() => vi.fn());
vi.mock('@tauri-apps/api/core', () => ({ invoke }));

import {
  connectMascotTarget,
  disconnectMascotTarget,
  getMascotTargetSnapshot,
} from './mascotEventApi';

describe('mascot event Tauri API', () => {
  beforeEach(() => invoke.mockReset());

  test('uses stable target status command names and payloads', async () => {
    await connectMascotTarget('desktop-pet');
    await getMascotTargetSnapshot('desktop-pet');
    await disconnectMascotTarget('desktop-pet');

    expect(invoke.mock.calls).toEqual([
      ['connect_mascot_target', { request: { target: 'desktop-pet' } }],
      ['mascot_target_snapshot', { request: { target: 'desktop-pet' } }],
      ['disconnect_mascot_target', { request: { target: 'desktop-pet' } }],
    ]);
  });
});
