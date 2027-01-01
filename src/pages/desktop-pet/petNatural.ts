import type { Character } from './characters';
import { smoothStep as ease } from './calicoMotion';

// 每个角色只定义动作与间隔；预览与自然空闲共用时长和姿态，不写入 AI 动作契约。
const profiles = {
  calico: {
    breath: 577,
    gap: 6000,
    limit: 3,
    chance: 0.76,
    actions: [
      { name: 'earScan', duration: 2410 },
      { name: 'tailTap', duration: 1550 },
    ],
  },
  ginger: {
    breath: 660,
    gap: 10200,
    limit: 2,
    chance: 0.23,
    actions: [
      { name: 'lipLick', duration: 2230 },
      { name: 'sleepyNod', duration: 2680 },
    ],
  },
  doudou: {
    breath: 475,
    gap: 4800,
    limit: 4,
    chance: 0.96,
    actions: [
      { name: 'peekUp', duration: 1980 },
      { name: 'listenTilt', duration: 1830 },
    ],
  },
  dengpao: {
    breath: 625,
    gap: 8500,
    limit: 2,
    chance: 0.55,
    actions: [
      { name: 'plumeSweep', duration: 2830 },
      { name: 'softBlink', duration: 2570 },
    ],
  },
  panda: {
    breath: 434,
    gap: 4300,
    limit: 4,
    chance: 0.93,
    actions: [
      { name: 'sniff', duration: 1700 },
      { name: 'earSearch', duration: 1720 },
    ],
  },
} as const;
type Profile = (typeof profiles)[keyof typeof profiles];
export type NaturalAction = Profile['actions'][number];
function profile(pet: Character) {
  return pet === 'yellowDog' || pet === 'corgi' ? undefined : profiles[pet];
}
export function naturalActions(pet: Character): readonly NaturalAction[] {
  return profile(pet)?.actions ?? [];
}
export function findNatural(name: string) {
  for (const p of Object.values(profiles)) {
    const a = p.actions.find((v) => v.name === name);
    if (a) return a;
  }
}
const neutral = {
  x: 0,
  y: 0,
  tilt: 0,
  dx: 0,
  dy: 0,
  earL: 0,
  earR: 0,
  lid: 0,
  lick: 0,
  tail: 0,
  sniff: 0,
  breath: 0,
};
export function sampleNatural(action: NaturalAction, ms: number, s: number) {
  if (ms <= 0 || ms >= action.duration) return neutral;
  const out = { ...neutral },
    u = ms / action.duration;
  const pulse = (a: number, b: number, c: number, d: number, lag = 0) =>
    ease((u - a - lag) / (b - a)) * (1 - ease((u - c - lag) / (d - c)));
  const look = pulse(0.06, 0.19, 0.56, 0.83),
    lift = pulse(0.13, 0.34, 0.53, 0.87),
    later = 0.048;
  const twitch = (at: number) => pulse(at, at + 0.082, at + 0.101, at + 0.22, later);
  const ear = (v: number) => {
    if (s < 0) out.earL += v;
    else out.earR += v;
  };
  const nod = pulse(0.15, 0.54, 0.62, 0.88),
    back = pulse(0.78, 0.86, 0.89, 0.99);
  switch (action.name) {
    case 'earScan':
      ear(-18 * twitch(0.015) - 8 * twitch(0.32));
      out.x = s * 0.88 * look;
      out.y = -0.32 * look;
      out.tilt = 4 * s * lift;
      out.dy = -3 * lift;
      break;
    case 'tailTap':
      out.tail = -6 * twitch(0.1) + 4 * twitch(0.36) - 2 * twitch(0.64);
      ear(7 * twitch(0.4));
      out.x = 0.35 * lift;
      break;
    case 'lipLick':
      out.lid = pulse(0.08, 0.28, 0.39, 0.6);
      out.lick = pulse(0.48, 0.57, 0.6, 0.71);
      out.dy = 3.4 * lift;
      out.tilt = s * 3 * lift;
      break;
    case 'sleepyNod':
      out.lid = 0.98 * pulse(0.03, 0.43, 0.62, 0.81);
      out.dy = 10 * nod - 2.6 * back;
      out.tilt = s * (7 * nod - 2 * back);
      out.breath = -0.03 * nod;
      out.earL = out.earR = -6 * nod;
      break;
    case 'peekUp':
      out.earL = out.earR = 10 * pulse(0.02, 0.14, 0.46, 0.68, later);
      out.x = 0.55 * s * look;
      out.y = -0.68 * look;
      out.dx = s * (6 * lift - 1.3 * back);
      out.dy = -11 * lift + 2 * back;
      out.tilt = s * 9 * lift;
      out.breath = 0.049 * lift;
      break;
    case 'listenTilt':
      ear(-14 * twitch(0.02));
      out.x = s * (0.94 * look - 0.55 * pulse(0.53, 0.62, 0.7, 0.87));
      out.tilt = s * (13 * lift - 3 * back);
      out.dy = -5 * lift;
      break;
    case 'plumeSweep':
      out.tail = -12 * pulse(0.025, 0.35, 0.43, 0.84, later) + 3 * back;
      out.tilt = -4 * lift;
      out.x = 0.38 * look;
      out.lid = 0.55 * pulse(0.23, 0.36, 0.4, 0.6);
      break;
    case 'softBlink':
      out.lid = pulse(0.26, 0.48, 0.59, 0.86);
      out.dy = -8 * lift;
      out.y = -0.49 * look;
      out.tilt = s * (8 * lift - back);
      out.tail = -4 * pulse(0.15, 0.38, 0.48, 0.9, later);
      break;
    case 'sniff':
      out.sniff = twitch(0.12) + 0.85 * twitch(0.37) + 0.5 * twitch(0.64);
      out.dy = -6 * lift - 2.8 * out.sniff;
      out.dx = s * 5 * lift;
      out.y = -0.6 * look;
      out.tilt = 4 * s * lift;
      out.breath = 0.028 * out.sniff;
      break;
    case 'earSearch':
      ear(-16 * twitch(0.03) - 12 * twitch(0.39));
      out.x = s * 0.88 * look;
      out.tilt = s * (9 * lift - 2 * back);
      out.tail = -8 * pulse(0.07, 0.38, 0.51, 0.88, later);
      break;
  }
  return out;
}

export const stillNatural = { name: undefined, pose: neutral };
// 只保留当前或下一段。quiet 来自正式空闲时钟，绝不写回 lastAwake。
export function createNatural(pet: Character, random = Math.random) {
  const p = profile(pet),
    actions = naturalActions(pet);
  let previous = -1,
    start = 0,
    side = 1,
    count = 0,
    index = -1,
    blink = -1,
    next = 0;
  let action: NaturalAction | undefined;
  function reset() {
    previous = -1;
    action = undefined;
    count = 0;
    index = -1;
    blink = -1;
    next = 0;
  }
  function step(quiet: number, blocked: boolean, nextGroom = Infinity) {
    if (!p) return stillNatural;
    if (quiet < previous) reset();
    const jumped = previous >= 0 && quiet - previous > 300;
    previous = quiet;
    if (blocked || jumped || quiet >= 26200) {
      action = undefined;
      blink = -1;
      next = Math.max(next, quiet + 550);
      return stillNatural;
    }
    if (blink < 0) blink = quiet + 1400 + random() * 3600;
    if (action && quiet >= start + action.duration) action = undefined;
    if (!action && quiet >= next && count < p.limit) {
      if (count && random() > p.chance) count = p.limit;
      else {
        const pick =
          index < 0
            ? Math.floor(random() * actions.length) % actions.length
            : (index + 1 + Math.floor(random() * (actions.length - 1))) % actions.length;
        const candidate = actions[pick];
        // 第一段要能在既有仰望 / 慢眨之前完成，避免尚未出场就消耗一次机会。
        const room = pet === 'doudou' ? 3500 : pet === 'dengpao' ? 4600 : Infinity;
        const jitter = Math.max(0, Math.min(3400, room - quiet - 850 - candidate.duration));
        start = quiet + (count ? random() * 1800 : 850 + random() * (quiet < room ? jitter : 3400));
        // 让出豆豆的首次仰望、灯泡的慢眨以及真实清洁窗，不截断收势。
        if (pet === 'doudou' && start < 7100 && start + candidate.duration > 3500) {
          next = 7100;
          return stillNatural;
        }
        if (pet === 'dengpao' && start < 5540 && start + candidate.duration > 4600) start = 5540;
        if (start + candidate.duration > nextGroom - 350) next = nextGroom + 3950;
        else if (start + candidate.duration > 25600) count = p.limit;
        else {
          index = pick;
          action = candidate;
          side = random() < 0.5 ? -1 : 1;
          count++;
          next = start + p.gap;
        }
      }
    }
    if (blink + 235 <= quiet) blink = quiet + 3050 + random() * 3900;
    if (action && quiet >= start) {
      if (blink < start + action.duration + 300)
        blink = start + action.duration + 900 + random() * 2200;
      return { name: action.name, pose: sampleNatural(action, quiet - start, side) };
    }
    if (quiet >= blink && blink + 235 < Math.min(action ? start : Infinity, nextGroom, 26000))
      return {
        name: undefined,
        pose: { ...neutral, lid: Math.sin(((quiet - blink) / 235) * Math.PI) ** 2 },
      };
    return stillNatural;
  }
  return { step, reset, breath: p?.breath ?? 520, phase: random() * 5000 };
}
