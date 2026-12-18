import type { MascotPhase } from './mascotEvent';

export type DesktopPetKeyboardActivityState = {
  side: number;
  intensity: number;
  active: boolean;
  behaviorId: string;
  recoveryPhase: MascotPhase;
  lastActivityAtMs: number | null;
  lastTickAtMs: number | null;
};

export function createDesktopPetKeyboardActivityState(
  phase: MascotPhase
): DesktopPetKeyboardActivityState {
  return {
    side: -1,
    intensity: 0,
    active: false,
    behaviorId: behaviorForPhase(phase),
    recoveryPhase: phase,
    lastActivityAtMs: null,
    lastTickAtMs: null,
  };
}

export function recordDesktopPetKeyboardActivity(
  state: DesktopPetKeyboardActivityState,
  pulseCount: number,
  nowMs: number,
  latestPhase: MascotPhase
): DesktopPetKeyboardActivityState {
  const intensity = Math.min(1, state.intensity + Math.max(0, pulseCount) * 0.18);
  return {
    ...state,
    side: -state.side,
    intensity,
    active: intensity > 0,
    behaviorId: intensity > 0 ? 'typing' : behaviorForPhase(latestPhase),
    recoveryPhase: latestPhase,
    lastActivityAtMs: nowMs,
    lastTickAtMs: nowMs,
  };
}

export type DesktopPetTypingFrame = {
  leftPawOffset: number;
  rightPawOffset: number;
  bodyRotation: number;
};

export function createDesktopPetTypingFrame(
  state: DesktopPetKeyboardActivityState,
  nowMs: number,
  reducedMotion: boolean
): DesktopPetTypingFrame {
  if (!state.active || reducedMotion) {
    return { leftPawOffset: 0, rightPawOffset: 0, bodyRotation: 0 };
  }
  // 每个活动包只落爪一次。相位相对事件起点，不跟随全局时钟循环。
  const elapsed = Math.max(0, nowMs - (state.lastActivityAtMs ?? nowMs));
  const stroke = Math.sin(Math.PI * Math.min(1, elapsed / 112)) * (9 + 5 * state.intensity);
  return {
    leftPawOffset: state.side > 0 ? stroke : 0,
    rightPawOffset: state.side < 0 ? stroke : 0,
    bodyRotation: state.side * stroke * 0.1,
  };
}

export function tickDesktopPetKeyboardActivity(
  state: DesktopPetKeyboardActivityState,
  nowMs: number,
  latestPhase: MascotPhase
): DesktopPetKeyboardActivityState {
  if (state.lastTickAtMs !== null && nowMs < state.lastTickAtMs) return state;
  const elapsedMs = state.lastTickAtMs === null ? 0 : nowMs - state.lastTickAtMs;
  const intensity = Math.max(0, state.intensity - elapsedMs / 1800);
  const active =
    state.lastActivityAtMs !== null && nowMs - state.lastActivityAtMs < 112 && intensity > 0;
  return {
    ...state,
    intensity: active ? intensity : 0,
    active,
    behaviorId: active ? 'typing' : behaviorForPhase(latestPhase),
    recoveryPhase: latestPhase,
    lastTickAtMs: nowMs,
  };
}

function behaviorForPhase(phase: MascotPhase): string {
  switch (phase) {
    case 'idle':
      return 'idle-breathe';
    case 'tool':
      return 'tool-working';
    case 'waiting':
    case 'asking':
      return 'waiting-input';
    case 'done':
      return 'success';
    case 'failed':
      return 'failed';
    case 'helper':
      return 'temporary-reaction';
    case 'queued':
    case 'thinking':
      return 'thinking';
  }
}
