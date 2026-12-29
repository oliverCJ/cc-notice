import type { MascotIntent, MascotPhase } from './mascotEvent';
import type { DesktopSurfaceHitRegion } from '@/api/desktopPetApi';

export type DesktopPetLifecycle = 'stopped' | 'running';
export type DesktopPetVisibility = 'visible' | 'hidden-by-user' | 'hidden-by-runtime';

export type DesktopPetRendererCommand =
  | { type: 'set-phase'; phase: MascotPhase; eventId: string | null }
  | { type: 'set-bubble'; text: string | null }
  | { type: 'set-gaze'; x: number; y: number }
  | { type: 'set-hit-region'; region: DesktopSurfaceHitRegion };

export type DesktopPetBubble = {
  text: string;
  expiresAt: string;
};

export type DesktopPetReaction = {
  reactionId: string;
  phase: MascotPhase;
  expiresAt: string;
  recoveryIntent: MascotIntent | null;
};

export type DesktopPetRuntimeState = {
  lifecycle: DesktopPetLifecycle;
  visibility: DesktopPetVisibility;
  phase: MascotPhase;
  activeIntent: MascotIntent | null;
  reaction: DesktopPetReaction | null;
  bubble: DesktopPetBubble | null;
  gaze: { x: number; y: number };
  hitRegion: DesktopSurfaceHitRegion;
  selectedMonitorId: string | null;
  commands: DesktopPetRendererCommand[];
};

export type DesktopPetRuntimeEvent =
  | { type: 'start' }
  | { type: 'stop' }
  | { type: 'show' }
  | { type: 'runtime-show' }
  | { type: 'hide'; userInitiated: boolean }
  | { type: 'intent'; intent: MascotIntent }
  | { type: 'reaction'; reactionId: string; phase: MascotPhase; durationMs: number }
  | { type: 'bubble'; text: string; durationMs: number }
  | { type: 'gaze'; x: number; y: number }
  | { type: 'hit-test'; region: DesktopSurfaceHitRegion }
  | { type: 'set-monitor'; monitorId: string }
  | { type: 'tick' };

export function createDesktopPetRuntime(): DesktopPetRuntimeState {
  return {
    lifecycle: 'stopped',
    visibility: 'visible',
    phase: 'idle',
    activeIntent: null,
    reaction: null,
    bubble: null,
    gaze: { x: 0, y: 0 },
    hitRegion: 'transparent',
    selectedMonitorId: null,
    commands: [{ type: 'set-phase', phase: 'idle', eventId: null }],
  };
}

export function reduceDesktopPetRuntime(
  state: DesktopPetRuntimeState,
  event: DesktopPetRuntimeEvent,
  now: string
): DesktopPetRuntimeState {
  const current = expireTransientState(state, now);
  switch (event.type) {
    case 'start':
      return { ...current, lifecycle: 'running', commands: phaseCommands(current) };
    case 'stop':
      return {
        ...current,
        lifecycle: 'stopped',
        phase: 'idle',
        activeIntent: null,
        reaction: null,
        bubble: null,
        commands: [
          { type: 'set-phase', phase: 'idle', eventId: null },
          { type: 'set-bubble', text: null },
        ],
      };
    case 'show':
      return { ...current, visibility: 'visible', commands: [] };
    case 'runtime-show':
      return current.visibility === 'hidden-by-user'
        ? { ...current, commands: [] }
        : { ...current, visibility: 'visible', commands: [] };
    case 'hide':
      return {
        ...current,
        visibility: event.userInitiated ? 'hidden-by-user' : 'hidden-by-runtime',
        commands: [],
      };
    case 'intent':
      return applyIntent(current, event.intent, now);
    case 'reaction': {
      const expiresAt = addMilliseconds(now, event.durationMs);
      return {
        ...current,
        phase: event.phase,
        reaction: {
          reactionId: event.reactionId,
          phase: event.phase,
          expiresAt,
          recoveryIntent: current.activeIntent,
        },
        commands: [{ type: 'set-phase', phase: event.phase, eventId: event.reactionId }],
      };
    }
    case 'bubble':
      return {
        ...current,
        bubble: { text: event.text, expiresAt: addMilliseconds(now, event.durationMs) },
        commands: [{ type: 'set-bubble', text: event.text }],
      };
    case 'gaze': {
      const gaze = { x: clampUnit(event.x), y: clampUnit(event.y) };
      return { ...current, gaze, commands: [{ type: 'set-gaze', ...gaze }] };
    }
    case 'hit-test':
      return {
        ...current,
        hitRegion: event.region,
        commands: [{ type: 'set-hit-region', region: event.region }],
      };
    case 'set-monitor':
      return { ...current, selectedMonitorId: event.monitorId, commands: [] };
    case 'tick':
      return current;
  }
}

function applyIntent(
  state: DesktopPetRuntimeState,
  intent: MascotIntent,
  now: string
): DesktopPetRuntimeState {
  if (intent.expiresAt && Date.parse(intent.expiresAt) <= Date.parse(now)) {
    return state;
  }
  if (state.activeIntent && intent.priority < state.activeIntent.priority) {
    return { ...state, commands: [] };
  }
  // 延迟到达或从设置测试恢复时，正文不能超过原生事件的剩余期限。
  const bubbleMs = intent.bubble?.durationMs ?? intent.durationMs ?? 3000;
  const remaining =
    intent.petReaction && intent.expiresAt ? Date.parse(intent.expiresAt) - Date.parse(now) : NaN;
  return {
    ...state,
    phase: intent.phase,
    activeIntent: intent,
    reaction: null,
    bubble: intent.bubble
      ? {
          text: intent.bubble.text,
          expiresAt: addMilliseconds(
            now,
            Number.isFinite(remaining) ? Math.min(remaining, bubbleMs) : bubbleMs
          ),
        }
      : intent.petReaction
        ? null
        : state.bubble,
    commands: [
      { type: 'set-phase', phase: intent.phase, eventId: intent.eventId },
      ...(intent.bubble || (intent.petReaction && state.bubble)
        ? [{ type: 'set-bubble' as const, text: intent.bubble?.text ?? null }]
        : []),
    ],
  };
}

function expireTransientState(state: DesktopPetRuntimeState, now: string): DesktopPetRuntimeState {
  const nowMs = Date.parse(now);
  if (!state.commands.length && !state.bubble && !state.reaction && !state.activeIntent)
    return state;
  let next = { ...state, commands: [] as DesktopPetRendererCommand[] };

  if (next.bubble && Date.parse(next.bubble.expiresAt) <= nowMs) {
    next = {
      ...next,
      bubble: null,
      commands: [...next.commands, { type: 'set-bubble', text: null }],
    };
  }

  if (next.reaction && Date.parse(next.reaction.expiresAt) <= nowMs) {
    const recovery = validIntent(next.reaction.recoveryIntent, now)
      ? next.reaction.recoveryIntent
      : null;
    next = {
      ...next,
      reaction: null,
      activeIntent: recovery,
      phase: recovery?.phase ?? 'idle',
      commands: [
        ...next.commands,
        { type: 'set-phase', phase: recovery?.phase ?? 'idle', eventId: recovery?.eventId ?? null },
      ],
    };
  } else if (!next.reaction && next.activeIntent && !validIntent(next.activeIntent, now)) {
    next = {
      ...next,
      activeIntent: null,
      phase: 'idle',
      commands: [...next.commands, { type: 'set-phase', phase: 'idle', eventId: null }],
    };
  }
  return next;
}

function validIntent(intent: MascotIntent | null, now: string): intent is MascotIntent {
  return Boolean(intent && (!intent.expiresAt || Date.parse(intent.expiresAt) > Date.parse(now)));
}

function phaseCommands(state: DesktopPetRuntimeState): DesktopPetRendererCommand[] {
  return [{ type: 'set-phase', phase: state.phase, eventId: state.activeIntent?.eventId ?? null }];
}

function addMilliseconds(timestamp: string, durationMs: number): string {
  return new Date(Date.parse(timestamp) + Math.max(0, durationMs)).toISOString();
}

function clampUnit(value: number): number {
  return Math.max(-1, Math.min(1, value));
}
