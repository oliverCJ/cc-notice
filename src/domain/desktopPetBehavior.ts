import type { MascotPhase } from './mascotEvent';

export type DesktopPetBehaviorLifecycle = 'enter' | 'active-loop' | 'exit' | 'recover';

export type DesktopPetBehaviorState = {
  behaviorId: string;
  phase: MascotPhase;
  lifecycle: DesktopPetBehaviorLifecycle;
  startedAtMs: number;
  lastTickAtMs: number;
  elapsedMs: number;
  recoveryPhase: MascotPhase;
  reducedMotion: boolean;
  animationOffset: number;
  priority: number;
  cooldownMs: number;
};

const behaviorByPhase: Record<MascotPhase, string> = {
  idle: 'idle-breathe',
  queued: 'thinking',
  thinking: 'thinking',
  tool: 'tool-working',
  waiting: 'waiting-input',
  asking: 'waiting-input',
  helper: 'temporary-reaction',
  done: 'success',
  failed: 'failed',
};

export function beginDesktopPetBehavior(
  phase: MascotPhase,
  nowMs: number
): DesktopPetBehaviorState {
  const behaviorId = behaviorByPhase[phase];
  return {
    behaviorId,
    phase,
    lifecycle: 'enter',
    startedAtMs: nowMs,
    lastTickAtMs: nowMs,
    elapsedMs: 0,
    recoveryPhase: phase,
    reducedMotion: false,
    animationOffset: 0,
    priority: phase === 'failed' || phase === 'done' ? 8 : 3,
    cooldownMs: behaviorId === 'idle-breathe' ? 1_200 : 400,
  };
}

export function interruptDesktopPetBehavior(
  current: DesktopPetBehaviorState,
  phase: MascotPhase,
  nowMs: number,
  durationMs: number
): DesktopPetBehaviorState {
  const next = beginDesktopPetBehavior(phase, nowMs);
  return {
    ...next,
    recoveryPhase: current.phase,
    priority: Math.max(current.priority + 1, next.priority),
    cooldownMs: durationMs,
  };
}

export function tickDesktopPetBehavior(
  state: DesktopPetBehaviorState,
  nowMs: number
): DesktopPetBehaviorState {
  if (nowMs < state.lastTickAtMs) return state;
  const elapsedMs = nowMs - state.startedAtMs;
  const interrupted = state.recoveryPhase !== state.phase;
  const lifecycle =
    interrupted && elapsedMs >= state.cooldownMs
      ? 'recover'
      : state.lifecycle === 'enter'
        ? 'active-loop'
        : state.lifecycle;
  const animationOffset = state.reducedMotion ? 0 : (Math.sin(nowMs / 450) + 1) * 0.5;
  return { ...state, lifecycle, elapsedMs, lastTickAtMs: nowMs, animationOffset };
}
