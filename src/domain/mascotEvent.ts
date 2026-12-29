import type { DesktopMascotState } from './desktopMascot';

export type MascotPhase =
  | 'idle'
  | 'queued'
  | 'thinking'
  | 'tool'
  | 'waiting'
  | 'asking'
  | 'helper'
  | 'done'
  | 'failed';

export type MascotInterruptPolicy =
  | 'interruptible'
  | 'replace-lower-priority'
  | 'non-interruptible';

export type MascotEvent = {
  eventId: string;
  source: string;
  occurredAt: string;
  sessionId?: string | null;
  phase: MascotPhase;
  detail?: string | null;
  textContext?: Record<string, string>;
};

export type MascotIntent = {
  internalEvent?: string;
  petReaction?: import('@/domain/petReaction').PetReaction;
  eventId: string;
  phase: MascotPhase;
  priority: number;
  durationMs: number | null;
  interruptPolicy: MascotInterruptPolicy;
  source: string;
  createdAt: string;
  expiresAt: string | null;
  bubble?: {
    text: string;
    durationMs?: number | null;
  };
};

export type MascotPlaybackContext = {
  phase: MascotPhase;
  activeEventId: string | null;
  recoveryEventId: string | null;
  userAppearanceId?: string | null;
};

const legacyStateToPhase: Record<DesktopMascotState, MascotPhase> = {
  'task-received': 'queued',
  working: 'tool',
  'waiting-input': 'waiting',
  thinking: 'thinking',
  success: 'done',
  warning: 'waiting',
  error: 'failed',
  idle: 'idle'
};

export function mascotPhaseFromLegacyState(state: DesktopMascotState): MascotPhase {
  return legacyStateToPhase[state];
}

export function isMascotIntentExpired(intent: MascotIntent, now: Date): boolean {
  if (!intent.expiresAt) {
    return false;
  }

  return now.getTime() >= new Date(intent.expiresAt).getTime();
}
