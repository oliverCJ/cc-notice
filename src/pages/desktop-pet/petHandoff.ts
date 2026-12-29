import { passive, type Notice } from './petAttention';
import type { Signal, PetGoal as Goal, PetSituation as Situation } from './petScene';
import { smoothStep as ease } from '@/pages/desktop-pet/calicoMotion';
export const cycle = {
  auto: 0,
  wave: 1140,
  wag: 1200,
  pat: 1760,
  cheer: 1200,
  call: 1120,
  sulk: 1400,
  nod: 950,
  tilt: 1280,
  bounce: 1450,
  rest: 1800,
  still: 0,
};
export type NoticeInput = {
  now: number;
  dt: number;
  signal: Signal | null;
  goal: Goal | null;
  state: Situation;
  fold: number;
  lift: number;
  lick: number;
  leftBusy: boolean;
  rightBusy: boolean;
  airborne: boolean;
};
export type NoticeFrame = {
  notice: Notice;
  id: string;
  stage: 'idle' | 'observe' | 'release' | 'respond' | 'hold' | 'return';
  mark: Goal['mark'];
  fold: number;
  lift: number;
  lick: number;
  opening: number;
  action: Goal['action'];
  start: number;
  age: number;
  played: boolean;
  releaseAt: number;
  fromFold: number;
  fromLift: number;
  fromLick: number;
  busyUntil: number;
  awake: boolean;
  first: number;
};
export const initial = (): NoticeFrame => ({
  notice: passive(),
  id: '',
  stage: 'idle',
  mark: '',
  fold: 0,
  lift: 0,
  lick: 0,
  opening: 1,
  action: 'auto',
  start: 0,
  age: 0,
  played: false,
  releaseAt: -1,
  fromFold: 0,
  fromLift: 0,
  fromLick: 0,
  busyUntil: 0,
  awake: false,
  first: 0,
});
export function stepNotice(prev: NoticeFrame, i: NoticeInput): NoticeFrame {
  const { now, state, goal: g } = i,
    e = i.signal && now < i.signal.until ? i.signal : null;
  const changed = prev.id !== (e?.id ?? '');
  const f: NoticeFrame = {
    ...prev,
    id: e?.id ?? '',
    mark: e && g ? g.mark : '',
    stage: e ? 'observe' : 'idle',
    action: 'auto',
    age: 0,
  };
  if (changed) {
    f.played = false;
    f.first = now;
  }
  const elapsed = now - f.first,
    remaining = e ? e.until - now : 0,
    busy = i.leftBusy || i.rightBusy;
  if (busy) f.busyUntil = now + 180;
  if (state.reduced)
    return {
      ...initial(),
      id: f.id,
      mark: f.mark,
      stage: e ? 'hold' : 'idle',
    };
  // 已腾空的动作必须完成本轮落地，即使接到新消息或消息过期。
  const continuing = prev.action !== 'auto' && now - prev.start < cycle[prev.action];
  const landing = changed || !e || prev.stage === 'return';
  if (continuing && (prev.action === 'bounce' || i.airborne || (!changed && !busy && e))) {
    return {
      ...f,
      action: prev.action,
      age: now - prev.start,
      stage: landing ? 'return' : 'respond',
    };
  }
  if (f.releaseAt < 0 && !f.awake) {
    f.fold = i.fold;
    f.lift = i.lift;
    f.lick = i.lick;
    f.opening = state.life === 'sleep' ? 0 : 1;
  }
  const high = g?.attention === 'high',
    resting = f.fold > 0,
    cleaning = f.lift > 0 || f.lick > 0;
  // 先算剩余时间，再决定是否为手选动作起身。
  if (
    e &&
    g &&
    g.explicit &&
    !busy &&
    f.releaseAt < 0 &&
    (resting || cleaning) &&
    cycle[g.action] &&
    remaining < 640 + cycle[g.action]
  )
    return { ...f, stage: 'hold' };
  if (g?.action === 'still' && f.releaseAt < 0 && !cleaning && !resting)
    return { ...f, stage: 'hold', action: 'still' };
  const shouldRise = !!(
    e &&
    g &&
    (g.explicit ? g.action !== 'still' && g.action !== 'rest' : high && e.phase === 'failed')
  );
  if (f.releaseAt < 0 && (resting || cleaning) && (busy || shouldRise)) {
    f.releaseAt = now;
    f.fromFold = f.fold;
    f.fromLift = f.lift;
    f.fromLick = f.lick;
  }
  if (f.releaseAt >= 0) {
    const t = now - f.releaseAt,
      delay = f.fromLick > 0 ? 120 : 0;
    f.lick = f.fromLick * (1 - ease(t / 120));
    f.lift = f.fromLift * (1 - ease((t - delay) / 520));
    f.fold = f.fromFold * (1 - ease(t / 640));
    f.opening = state.life === 'sleep' ? ease(t / 240) : 1;
    if (f.lift || f.fold || f.lick)
      return {
        ...f,
        stage: 'release',
      };
    f.releaseAt = -1;
    f.awake = true;
  }
  if (!e || !g) return { ...f, stage: prev.action !== 'auto' ? 'return' : 'idle' };
  if (resting && !shouldRise && !f.awake) {
    return { ...f, stage: 'hold' };
  }
  if (cleaning && !shouldRise && !f.awake) return { ...f, stage: 'hold' };
  if (g.action === 'auto' || g.action === 'still') return { ...f, stage: 'hold' };
  if (busy && !high && !g.explicit) return { ...f, played: true, stage: 'hold' };
  if (f.played && g.play === 'once') return { ...f, stage: 'hold' };
  if (now < f.busyUntil) {
    if (!g.explicit && !high) f.played = true;
    return { ...f, stage: 'hold' };
  }
  if (elapsed < 160) return f;
  if (remaining < Math.max(700, cycle[g.action]))
    return {
      ...f,
      stage: 'hold',
    };
  return { ...f, stage: 'respond', action: g.action, start: now, age: 0, played: true };
}
