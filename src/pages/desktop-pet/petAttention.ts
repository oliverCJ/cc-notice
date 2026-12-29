import { smoothStep as ease } from '@/pages/desktop-pet/calicoMotion';
import type { Signal, PetGoal as Goal, PetSituation as Situation } from './petScene';
// 事件与姿态共用一条时间轴。只把反应时间、幅度与造型安全范围交给角色。
export const profiles = {
  panda: { delay: 75, raise: 12, reach: 1, side: -1 },
  calico: { delay: 55, raise: 9, reach: 0.97, side: -1 },
  doudou: { delay: 110, raise: 12, reach: 0.9, side: 1 },
  ginger: { delay: 48, raise: 11, reach: 1, side: -1 },
  dengpao: { delay: 155, raise: 9, reach: 0.88, side: -1 },
};
export const passive = () => ({
  id: '',
  since: 0,
  side: 0,
  gaze: 0,
  lift: 0,
  opening: 0,
  point: 0,
  tap: 0,
  fromEye: 1,
  pointStart: -1,
  ear: 0,
  active: false,
  kind: 'none',
  until: 0,
});
export type Notice = ReturnType<typeof passive>;
export function layout(e: Signal) {
  const style = e.reaction.messageStyle ?? 'auto';
  return !e.text
    ? 'none'
    : style !== 'auto'
      ? style
      : e.phase === 'failed' || Array.from(e.text).length > 12
        ? 'strip'
        : 'bubble';
}
export function perceive(
  old: Notice,
  e: Signal | null,
  g: Goal | null,
  s: Situation,
  now: number,
  merged: boolean,
  blocked: boolean,
  eye = s.life === 'sleep' ? 0 : 1,
  measuredSide?: number
) {
  if (!e || !g || s.reduced || g.action === 'still' || now >= e.until) return passive();
  const p = profiles[s.cat as keyof typeof profiles] ?? profiles.panda,
    kind = layout(e),
    text = kind !== 'none',
    same = old.id === e.id;
  const chain = (same || merged) && !!old.id && old.until + 100 > e.at;
  const since = chain ? old.since : e.at,
    t = now - since,
    age = now - e.at;
  const side =
    measuredSide ??
    (same
      ? old.side
      : kind === 'bubble'
        ? s.input === 'mouse' || s.input === 'scroll'
          ? 1
          : p.side
        : 0);
  const low = g.attention === 'low',
    high = g.attention === 'high',
    resting = s.life === 'sleep' || s.life === 'loaf';
  // 抬臂是一次连续动作；只有腕点沿目标方向往返，不能把整条手臂放下再挥。
  const budget = e.until - e.at;
  const allow =
    side !== 0 &&
    !blocked &&
    !g.explicit &&
    g.strength > 0 &&
    ['auto', 'call', 'tilt'].includes(g.action) &&
    s.input !== 'typing' &&
    s.input !== 'pet' &&
    !(side < 0 && ['mouse', 'scroll'].includes(s.input)) &&
    !low &&
    (!resting || high);
  const fromEye = chain ? old.fromEye : eye;
  const start = (fromEye < 0.9 ? 435 : 275) + p.delay;
  // 过短的消息只观察；两秒窗口缩为一次明确的点按，不加快双点。
  const pointStart = chain ? old.pointStart : allow && budget >= 1900 ? start : -1;
  const pointing = pointStart >= 0 && allow;
  const twice = budget >= 2700;
  const end = twice ? 2770 : Math.min(2200, budget - 50);
  const duration = Math.min(budget, pointStart >= 0 ? end + 150 : low ? 1780 : high ? 2220 : 2000);
  const pause = ease((duration - age) / Math.min(380, duration * 0.28));
  const weight = ease(t / 180) * pause;
  const opening = stagedEye(fromEye, t) * pause;
  const lift =
    p.raise * (low ? 0.64 : 1) * ease((t - p.delay - (fromEye < 0.9 ? 155 : 0)) / 360) * pause;
  const glance = pointStart >= 0 ? (twice ? 1940 : end - 660) : Math.min(980, duration * 0.63);
  const gaze = text
    ? ease(t / (fromEye > 0.9 ? 115 : 370)) * (1 - ease((t - glance) / 320)) * pause
    : 0;
  const point = pointing ? p.reach * ease((t - pointStart) / 525) * ease((end - t) / 520) : 0;
  const pulse = (ms: number) => ease((t - ms) / 170) * ease((ms + 380 - t) / 210);
  const tap = point * (twice ? pulse(1130) + pulse(1600) : pulse(Math.min(1120, end - 740)));
  const ear = Math.sin(Math.PI * Math.min(1, age / 320)) * (chain && merged ? 5 : 9);
  const active = weight > 0 || ear > 0.001;
  return {
    id: e.id,
    since,
    side,
    gaze,
    lift,
    opening,
    point,
    tap,
    fromEye,
    pointStart,
    ear,
    kind,
    active,
    until: e.at + duration,
  };
}

// 从当前开度接续；如果已经过半，直接完成剩余行程。
export function stagedEye(from: number, t: number) {
  if (from >= 0.5) return from + (1 - from) * ease(t / 310);
  return from + (0.5 - from) * ease(t / 300) + 0.5 * ease((t - 450) / 330);
}

// 以 320×368 画布的耳尖为参照。阅读期间保留消息到达时的姿态。
export function messagePlacement(
  character: import('./characters').Character,
  folded: boolean,
  height: number
) {
  if (character === 'panda') return Math.round((folded ? 35 : 10) - height / 2);
  return height > 40 ? -37 : folded ? -20 : -38;
}
