import {
  builtInMascotRendererRegistry,
  resolveBuiltInMascotPlayback,
  type MascotPlaybackRequest,
} from './mascotRenderer';
import { desktopMascotRuntimePackById } from './desktopMascot';

function request(overrides: Partial<MascotPlaybackRequest> = {}): MascotPlaybackRequest {
  return {
    actionId: 'working.loop',
    state: 'working',
    idleState: 'idle',
    playMode: 'default',
    ...overrides,
  };
}

describe('built-in mascot renderer adapters', () => {
  test('registers GIF and Lottie adapters without optional plugins', () => {
    expect(builtInMascotRendererRegistry.rendererIds()).toEqual(['gif', 'lottie']);
  });

  test('creates a looping GIF playback plan', () => {
    const pack = desktopMascotRuntimePackById('g7-buddy')!;

    expect(resolveBuiltInMascotPlayback(pack, request())).toMatchObject({
      ok: true,
      plan: {
        renderer: 'gif',
        actionId: 'working.loop',
        animationId: 'working',
        loop: true,
        completion: 'none',
      },
    });
  });

  test('normalizes once then idle and once then hold completion semantics', () => {
    const gif = desktopMascotRuntimePackById('g7-buddy')!;
    const lottie = desktopMascotRuntimePackById('warm-buddy')!;

    expect(
      resolveBuiltInMascotPlayback(
        gif,
        request({
          actionId: 'task-received.wave',
          state: 'task-received',
          playMode: 'once-then-idle',
        })
      )
    ).toMatchObject({ ok: true, plan: { loop: false, completion: 'idle' } });
    expect(
      resolveBuiltInMascotPlayback(
        lottie,
        request({ actionId: 'success.jump', state: 'success', playMode: 'once-then-hold' })
      )
    ).toMatchObject({ ok: true, plan: { loop: false, completion: 'hold' } });
  });

  test('falls back to state and idle actions in order', () => {
    const pack = desktopMascotRuntimePackById('g7-buddy')!;

    expect(
      resolveBuiltInMascotPlayback(pack, request({ actionId: 'missing', state: 'success' }))
    ).toMatchObject({ ok: true, plan: { actionId: 'success.ok' } });
    expect(
      resolveBuiltInMascotPlayback(pack, request({ actionId: 'missing', state: 'missing' }))
    ).toMatchObject({ ok: true, plan: { actionId: 'idle.sleep' } });
  });

  test('returns stable diagnostics for missing actions and animations', () => {
    const pack = desktopMascotRuntimePackById('g7-buddy')!;
    const noActions = { ...pack, actions: [] };
    const missingAnimation = {
      ...pack,
      animations: {},
      actions: [pack.actions[0]],
    };

    expect(resolveBuiltInMascotPlayback(noActions, request())).toEqual({
      ok: false,
      diagnostic: {
        code: 'MASCOT_RENDERER_ACTION_NOT_FOUND',
        renderer: 'gif',
        packId: 'g7-buddy',
      },
    });
    expect(
      resolveBuiltInMascotPlayback(
        missingAnimation,
        request({ actionId: pack.actions[0].id, state: pack.actions[0].state })
      )
    ).toEqual({
      ok: false,
      diagnostic: {
        code: 'MASCOT_RENDERER_ASSET_NOT_FOUND',
        renderer: 'gif',
        packId: 'g7-buddy',
      },
    });
  });
});
