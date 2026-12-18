import type { DesktopPetRuntimeState } from './desktopPet';
import { beginDesktopPetBehavior, tickDesktopPetBehavior } from './desktopPetBehavior';

export type DesktopPetCanvasPlan = {
  rendererMode: 'canvas-procedural';
  phase: DesktopPetRuntimeState['phase'];
  behaviorId: string;
  behaviorLifecycle: string;
  bubbleText: string | null;
  gaze: { x: number; y: number };
  hitRegions: Array<'model-body' | 'transparent'>;
  geometry: {
    body: { x: number; y: number; width: number; height: number };
    head: { x: number; y: number; width: number; height: number };
    eyeLeft: { x: number; y: number };
    eyeRight: { x: number; y: number };
  };
  animation: { breathingOffset: number; blinkProgress: number };
};

export function createDesktopPetCanvasPlan(
  runtime: DesktopPetRuntimeState,
  options: { reducedMotion: boolean; nowMs: number }
): DesktopPetCanvasPlan {
  const breathingOffset = options.reducedMotion ? 0 : (Math.sin(options.nowMs / 450) + 1) * 2;
  const blinkProgress = options.reducedMotion ? 0 : Math.max(0, Math.sin(options.nowMs / 1800));
  const behavior = tickDesktopPetBehavior(
    { ...beginDesktopPetBehavior(runtime.phase, 0), reducedMotion: options.reducedMotion },
    options.nowMs
  );
  const gaze = {
    x: clamp(runtime.gaze.x),
    y: clamp(runtime.gaze.y),
  };

  return {
    rendererMode: 'canvas-procedural',
    phase: runtime.phase,
    behaviorId: behavior.behaviorId,
    behaviorLifecycle: behavior.lifecycle,
    bubbleText: runtime.bubble?.text ?? null,
    gaze,
    hitRegions: ['model-body', 'transparent'],
    geometry: {
      body: { x: 74, y: 118 + breathingOffset, width: 172, height: 132 },
      head: { x: 92, y: 46 + breathingOffset, width: 136, height: 112 },
      eyeLeft: { x: 132 + gaze.x * 7, y: 98 + gaze.y * 5 },
      eyeRight: { x: 188 + gaze.x * 7, y: 98 + gaze.y * 5 },
    },
    animation: { breathingOffset, blinkProgress },
  };
}

export function mapGlobalCursorToGaze(
  cursor: { x: number; y: number },
  bounds: { x: number; y: number; width: number; height: number },
  workArea?: { x: number; y: number; width: number; height: number }
): { x: number; y: number } {
  if (bounds.width <= 0 || bounds.height <= 0) return { x: 0, y: 0 };
  if (workArea && workArea.width > 0 && workArea.height > 0) {
    const petCenterX = bounds.x + bounds.width / 2;
    const petCenterY = bounds.y + bounds.height / 2;
    return {
      x: clamp((cursor.x - petCenterX) / (workArea.width / 2)),
      y: clamp((cursor.y - petCenterY) / (workArea.height / 2)),
    };
  }
  return {
    x: clamp(((cursor.x - bounds.x) / bounds.width) * 2 - 1),
    y: clamp(((cursor.y - bounds.y) / bounds.height) * 2 - 1),
  };
}

function clamp(value: number): number {
  return Math.max(-1, Math.min(1, value));
}
