import { allowedFaces, normalizePetReaction, type PetReaction } from '@/domain/petReaction';
import type { MascotIntent } from '@/domain/mascotEvent';
import type { Character } from './characters';
export type PetSituation = {
  cat: Character;
  life: 'sleep' | 'loaf' | 'groom' | 'watch' | 'sit';
  input: 'typing' | 'mouse' | 'scroll' | 'pet' | 'none';
  reduced: boolean;
};
export type Signal = {
  id: string;
  event: string;
  phase: MascotIntent['phase'];
  source: string;
  at: number;
  until: number;
  reaction: ReturnType<typeof normalizePetReaction>;
  text: string;
};
export type MessageAnchor = { id: string; x: number; y: number; side: number };
export function makeSignal(i: MascotIntent, now: number, wall: number): Signal {
  const duration = i.durationMs ?? 3000;
  const left = i.expiresAt ? Date.parse(i.expiresAt) - wall : duration;
  const remaining = Number.isFinite(left) ? Math.min(duration, left) : duration;
  const reaction = normalizePetReaction(i.petReaction ?? { action: 'auto', expression: 'auto' });
  return {
    id: i.eventId,
    event: i.internalEvent ?? i.phase,
    source: i.source,
    phase: i.phase,
    at: now,
    until: now + remaining,
    reaction,
    text:
      reaction.showText === false || reaction.messageStyle === 'symbol'
        ? ''
        : (i.bubble?.text ?? reaction.bubbleText ?? '').trim(),
  };
}
const low = (e: Pick<Signal, 'event' | 'phase'>) =>
  ['queued', 'tool', 'thinking'].includes(e.phase) || e.event === 'context.compacting';
export function canContinue(a: Signal, b: Signal) {
  return (
    low(a) &&
    a.event === b.event &&
    a.source === b.source &&
    a.until > b.at &&
    b.at >= a.at &&
    b.at - a.at < 2000 &&
    a.reaction.mode === 'smart' &&
    b.reaction.mode === 'smart' &&
    a.text === b.text &&
    a.reaction.messageStyle === b.reaction.messageStyle
  );
}
export type PetGoal = Pick<PetReaction, 'action' | 'expression'> & {
  mark: '' | '✓' | '?' | '!' | '•';
  attention: 'low' | 'medium' | 'high';
  play: 'once' | 'repeat';
  strength: number;
  explicit: boolean;
};
const joy = {
  panda: ['nod', 'wave', 'cheer'],
  calico: ['nod', 'wave', 'cheer'],
  doudou: ['tilt', 'nod', 'wave'],
  ginger: ['wag', 'cheer', 'bounce'],
  dengpao: ['auto', 'wag', 'wave'],
} as const;
export function resolveScene(i: MascotIntent, s: PetSituation): PetGoal {
  const e = { phase: i.phase, event: i.internalEvent ?? i.phase };
  const r = normalizePetReaction(i.petReaction ?? { action: 'auto', expression: 'auto' });
  const waiting = ['waiting', 'asking'].includes(e.phase),
    failed = e.phase === 'failed',
    done = e.phase === 'done';
  const level =
    r.mode === 'intent' && (r.level === 'quiet' || r.level === 'warm') ? r.level : 'normal';
  const goal: PetGoal = {
    mark: failed ? '!' : waiting ? '?' : done ? '✓' : low(e) ? '' : '•',
    attention: failed || waiting ? 'high' : low(e) ? 'low' : 'medium',
    action: 'auto',
    expression: 'auto',
    play: 'once',
    strength: { quiet: 0.55, normal: 1, warm: 1.15 }[level],
    explicit: r.mode === 'custom',
  };
  if (r.mode === 'custom')
    return {
      ...goal,
      action: r.action,
      expression:
        r.expression === 'auto' || allowedFaces[r.action].includes(r.expression)
          ? r.expression
          : allowedFaces[r.action][0],
      play: r.play,
    };
  const intent =
    r.mode === 'intent'
      ? r.intent
      : failed
        ? 'concern'
        : waiting
          ? 'help'
          : done
            ? 'joy'
            : low(e)
              ? 'focus'
              : 'notify';
  switch (intent) {
    case 'joy':
      goal.action = (s.cat in joy ? joy[s.cat as keyof typeof joy] : joy.panda)[
        level === 'quiet' ? 0 : level === 'normal' ? 1 : 2
      ];
      goal.expression = 'smile';
      break;
    case 'help':
      goal.action = level === 'quiet' ? 'tilt' : 'call';
      goal.expression = 'curious';
      break;
    case 'notify':
      goal.action = level === 'warm' ? 'wave' : 'auto';
      break;
    case 'concern':
      goal.action = s.cat === 'ginger' || level === 'warm' ? 'sulk' : 'nod';
      goal.expression = 'worried';
      break;
    case 'affection':
      goal.action = level === 'warm' ? 'pat' : 'wag';
      goal.expression = 'love';
      break;
    case 'rest':
      goal.action = 'rest';
      goal.expression = 'sleepy';
      break;
    case 'quiet':
      goal.strength = 0;
      break;
    case 'focus':
      goal.action = 'auto';
      break;
  }
  return goal;
}
