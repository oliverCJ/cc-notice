import type { MascotPhase } from './mascotEvent';
export const petActions = {
  auto: true,
  wave: true,
  wag: true,
  pat: true,
  cheer: true,
  call: true,
  sulk: true,
  nod: true,
  tilt: true,
  bounce: true,
  rest: true,
  still: true,
} as const;
export const petExpressions = {
  auto: true,
  smile: true,
  worried: true,
  curious: true,
  sleepy: true,
  love: true,
} as const;
export const petIntents = [
  'quiet',
  'focus',
  'joy',
  'notify',
  'help',
  'concern',
  'affection',
  'rest',
] as const;
export type PetReaction = {
  mode?: 'smart' | 'intent' | 'custom';
  intent?: (typeof petIntents)[number];
  level?: 'quiet' | 'normal' | 'warm';
  play?: 'once' | 'repeat';
  messageStyle?: 'auto' | 'bubble' | 'strip' | 'symbol';
  showText?: boolean;
  bubbleText?: string;
  action: keyof typeof petActions;
  expression: keyof typeof petExpressions;
};
// 只推导播放时的选择，不迁移原始规则：旧版预设与用户手选无法区分。
export function normalizePetReaction(value: PetReaction) {
  const mode = value.mode ?? (value.action === 'auto' ? 'smart' : 'custom');
  const play = value.play ?? (!value.mode && mode === 'custom' ? 'repeat' : 'once');
  return { ...value, mode, play };
}
export type PetKind = 'animal' | 'humanoid' | 'mechanical';
const restrictions: Partial<Record<PetReaction['action'], readonly PetKind[]>> = {
  wag: ['animal'],
};
export function supportsAction(action: PetReaction['action'], kind: PetKind) {
  return restrictions[action]?.includes(kind) ?? true;
}
export type PetMotionMap = {
  kind?: PetKind;
  actions?: Partial<Record<PetReaction['action'], PetReaction['action']>>;
  expressions?: Partial<Record<PetReaction['expression'], PetReaction['expression']>>;
};

// 角色只替换自身表现，规则和气泡仍由当前方案持有。
export function resolvePetReaction(value: PetReaction, map: PetMotionMap): PetReaction {
  const action = map.actions?.[value.action] ?? value.action;
  return {
    ...value,
    action: map.kind && !supportsAction(action, map.kind) ? 'auto' : action,
    expression: map.expressions?.[value.expression] ?? value.expression,
  };
}

export const defaultReaction: PetReaction = { action: 'wave', expression: 'smile' };
export const interactionKey = 'cc-notice.pet.interaction.v1';
export function readInteraction(): PetReaction {
  try {
    const value = JSON.parse(localStorage.getItem(interactionKey) ?? 'null');
    if (
      value &&
      Object.prototype.hasOwnProperty.call(petActions, value.action) &&
      Object.prototype.hasOwnProperty.call(petExpressions, value.expression)
    )
      return value;
  } catch {
    // 无法使用本地存储时仍可摸头。
  }
  return { action: 'wave', expression: 'love' };
}

export const bubbleLimit = 32;
export const limitBubble = (value: string) => Array.from(value).slice(0, bubbleLimit).join('');
// 首项为推荐表情，旧规则中不兼容的搭配只在播放时回退。
export const allowedFaces: Record<PetReaction['action'], PetReaction['expression'][]> = {
  auto: ['auto'],
  wave: ['smile', 'love', 'curious', 'worried'],
  wag: ['smile', 'love', 'curious'],
  pat: ['love', 'smile', 'sleepy'],
  cheer: ['smile', 'love'],
  call: ['curious', 'worried', 'smile'],
  sulk: ['worried', 'sleepy'],
  nod: ['auto', 'smile', 'curious'],
  tilt: ['curious', 'worried', 'love'],
  bounce: ['smile', 'love', 'curious'],
  rest: ['sleepy', 'love', 'worried'],
  still: ['auto', 'curious', 'sleepy'],
};
export const eventPresets: Record<MascotPhase, PetReaction> = {
  idle: { action: 'still', expression: 'auto' },
  queued: { action: 'nod', expression: 'auto' },
  thinking: { action: 'tilt', expression: 'curious' },
  tool: { action: 'nod', expression: 'curious' },
  waiting: { action: 'call', expression: 'curious' },
  asking: { action: 'call', expression: 'worried' },
  helper: { action: 'wave', expression: 'love' },
  done: { action: 'cheer', expression: 'smile' },
  failed: { action: 'sulk', expression: 'worried' },
};
export function phaseForEvent(event: string): MascotPhase {
  switch (event) {
    case 'agent.started':
      return 'queued';
    case 'agent.working':
    case 'tool.executing':
      return 'tool';
    case 'agent.waiting_input':
      return 'waiting';
    case 'agent.completed':
      return 'done';
    case 'agent.failed':
      return 'failed';
    case 'notification':
    case 'context.compacting':
      return 'helper';
    default:
      return 'thinking';
  }
}
export function effectiveReaction(value: PetReaction, phase: MascotPhase): PetReaction {
  if (value.action === 'auto') return { ...value, ...eventPresets[phase] };
  const choices = allowedFaces[value.action];
  return choices.includes(value.expression) ? value : { ...value, expression: choices[0] };
}
