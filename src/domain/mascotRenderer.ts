import {
  desktopMascotActionLoop,
  type DesktopMascotAction,
  type DesktopMascotPlayMode,
  type DesktopMascotRenderer,
  type DesktopMascotRuntimePack,
  type DesktopMascotState,
} from './desktopMascot';

export type MascotPlaybackCompletion = 'none' | 'idle' | 'hold';

export type MascotPlaybackRequest = {
  actionId?: string | null;
  state?: DesktopMascotState | string | null;
  idleState?: DesktopMascotState | string | null;
  playMode?: DesktopMascotPlayMode | null;
};

export type MascotPlaybackPlan = {
  renderer: DesktopMascotRenderer;
  actionId: string;
  animationId: string;
  playMode: DesktopMascotPlayMode;
  loop: boolean;
  completion: MascotPlaybackCompletion;
};

export type MascotRendererDiagnosticCode =
  | 'MASCOT_RENDERER_UNSUPPORTED'
  | 'MASCOT_RENDERER_ACTION_NOT_FOUND'
  | 'MASCOT_RENDERER_ASSET_NOT_FOUND';

export type MascotRendererDiagnostic = {
  code: MascotRendererDiagnosticCode;
  renderer: string;
  packId: string;
};

export type MascotPlaybackResolution =
  { ok: true; plan: MascotPlaybackPlan } | { ok: false; diagnostic: MascotRendererDiagnostic };

export interface MascotRendererAdapter {
  readonly id: DesktopMascotRenderer;
  resolve(pack: DesktopMascotRuntimePack, request: MascotPlaybackRequest): MascotPlaybackResolution;
}

class BuiltInMascotRendererRegistry {
  private readonly adapters = new Map<DesktopMascotRenderer, MascotRendererAdapter>();

  register(adapter: MascotRendererAdapter) {
    this.adapters.set(adapter.id, adapter);
  }

  resolve(pack: DesktopMascotRuntimePack, request: MascotPlaybackRequest) {
    const adapter = this.adapters.get(pack.renderer);
    if (!adapter) {
      return {
        ok: false,
        diagnostic: {
          code: 'MASCOT_RENDERER_UNSUPPORTED',
          renderer: pack.renderer,
          packId: pack.id,
        },
      } satisfies MascotPlaybackResolution;
    }
    return adapter.resolve(pack, request);
  }

  rendererIds(): DesktopMascotRenderer[] {
    return [...this.adapters.keys()].sort();
  }
}

function createBuiltInAdapter(id: DesktopMascotRenderer): MascotRendererAdapter {
  return {
    id,
    resolve(pack, request) {
      const action = selectAction(pack.actions, request);
      if (!action) {
        return diagnostic('MASCOT_RENDERER_ACTION_NOT_FOUND', pack);
      }
      if (!pack.animations[action.animation]) {
        return diagnostic('MASCOT_RENDERER_ASSET_NOT_FOUND', pack);
      }
      const playMode = effectivePlayMode(action, request.playMode);
      return {
        ok: true,
        plan: {
          renderer: id,
          actionId: action.id,
          animationId: action.animation,
          playMode,
          loop: playbackLoops(action, playMode),
          completion: playbackCompletion(playMode),
        },
      };
    },
  };
}

export const builtInMascotRendererRegistry = new BuiltInMascotRendererRegistry();
builtInMascotRendererRegistry.register(createBuiltInAdapter('gif'));
builtInMascotRendererRegistry.register(createBuiltInAdapter('lottie'));

export function resolveBuiltInMascotPlayback(
  pack: DesktopMascotRuntimePack,
  request: MascotPlaybackRequest
): MascotPlaybackResolution {
  return builtInMascotRendererRegistry.resolve(pack, request);
}

function selectAction(
  actions: DesktopMascotAction[],
  request: MascotPlaybackRequest
): DesktopMascotAction | null {
  return (
    actions.find((action) => action.id === request.actionId) ??
    actions.find((action) => action.state === request.state) ??
    actions.find((action) => action.state === request.idleState) ??
    null
  );
}

function effectivePlayMode(
  action: DesktopMascotAction,
  requested: DesktopMascotPlayMode | null | undefined
): DesktopMascotPlayMode {
  if (requested && requested !== 'default') {
    return requested;
  }
  return action.playMode ?? 'default';
}

function playbackLoops(action: DesktopMascotAction, playMode: DesktopMascotPlayMode): boolean {
  if (playMode === 'loop') {
    return true;
  }
  if (playMode === 'once-then-hold' || playMode === 'once-then-idle') {
    return false;
  }
  return desktopMascotActionLoop(action);
}

function playbackCompletion(playMode: DesktopMascotPlayMode): MascotPlaybackCompletion {
  if (playMode === 'once-then-idle') {
    return 'idle';
  }
  if (playMode === 'once-then-hold') {
    return 'hold';
  }
  return 'none';
}

function diagnostic(
  code: MascotRendererDiagnosticCode,
  pack: DesktopMascotRuntimePack
): MascotPlaybackResolution {
  return {
    ok: false,
    diagnostic: {
      code,
      renderer: pack.renderer,
      packId: pack.id,
    },
  };
}
