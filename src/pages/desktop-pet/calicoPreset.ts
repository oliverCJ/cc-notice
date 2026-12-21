import type { PetReaction } from '@/domain/petReaction';
import { smoothStep } from './calicoMotion';

// 相对花卷的坐姿，分别控制承重、腕部和表情。自动和静止不额外驱动四肢。
export function calicoPreset(action: PetReaction['action'], ms: number, strength: number) {
  const v = {
    leftX: 0,
    leftY: 0,
    rightX: 0,
    rightY: 0,
    tilt: 0,
    nod: 0,
    shift: 0,
    ears: 0,
    tail: 0,
    fold: 0,
    bodyY: 0,
    squat: 0,
    hindLift: 0,
    hindTuck: 0,
    jump: 0,
    pad: 0,
    pat: 0,
  };
  if (!strength || action === 'auto' || action === 'still') return v;
  const swing = Math.sin(ms / 158),
    slow = Math.sin(ms / 330),
    beat = (1 - Math.cos(ms / 152)) / 2;
  switch (action) {
    case 'wave':
      v.leftX = -51 + 10 * swing;
      v.leftY = -88 - 4 * slow;
      v.tilt = -5 + 2 * slow;
      v.shift = 4;
      v.ears = 4 * slow;
      v.pad = 1;
      break;
    case 'wag':
      v.tail = 13 * Math.sin(ms / 185);
      v.shift = 3 * slow;
      v.tilt = -4 * slow;
      v.ears = -3;
      break;
    case 'pat': {
      // 沿脸外绕到耳根，头向爪子靠近；离开时先松腕再落肘。
      const t = ms % 1760;
      const open = smoothStep(t / 245) * smoothStep((1760 - t) / 290);
      const contact = smoothStep((t - 205) / 345) * smoothStep((1490 - t) / 340);
      const rub = Math.sin((t - 485) / 113) * contact;
      v.pat = contact;
      v.leftX = -64 * open + 43 * contact + 6 * rub;
      v.leftY = -61 * open - 72 * contact - 5 * rub;
      v.shift = 4 * open;
      v.nod = 15 * contact;
      v.tilt = -15 * contact - 2 * rub;
      v.ears = -9 * contact;
      break;
    }
    case 'cheer':
      v.leftX = -53;
      v.rightX = 44;
      v.leftY = -80 - 11 * beat;
      v.rightY = -75 - 12 * beat;
      v.bodyY = -7 * beat;
      v.tilt = 4 * swing;
      v.ears = 5;
      v.pad = 1;
      break;
    case 'call':
      // 同样露掌，但呼叫向内勾腕，挥手则左右摆动。
      v.pad = 1;
      v.leftX = -55 + 12 * beat;
      v.leftY = -75 - 14 * beat;
      v.shift = 5;
      v.tilt = 5 * swing;
      v.nod = 5 * beat;
      v.ears = 6 + 4 * slow;
      break;
    case 'sulk':
      v.ears = -19;
      v.nod = 13 + 2 * slow;
      v.tilt = -6;
      v.leftX = 13;
      v.rightX = -12;
      v.tail = -10;
      v.bodyY = 5;
      break;
    case 'nod':
      v.nod = 12 * beat;
      v.bodyY = 2 * beat;
      v.ears = -6 * beat;
      break;
    case 'tilt':
      v.tilt = -12 + 3 * slow;
      v.shift = -4;
      v.ears = -7;
      v.rightY = -6;
      break;
    case 'bounce': {
      // 身体先下压，后爪踩住地面蹬直，腾空才收腿，落地后屈膝回弹。
      const t = ms % 1450;
      const ramp = (start: number, end: number) => smoothStep((t - start) / (end - start));
      const arc = (start: number, end: number) => {
        const f = Math.max(0, Math.min(1, (t - start) / (end - start)));
        return 4 * f * (1 - f);
      };
      const air = arc(310, 735);
      const launch = ramp(195, 335) - ramp(560, 750);
      const landing = ramp(675, 790) - ramp(790, 1060);
      v.jump = ramp(0, 175) - ramp(865, 1100);
      v.squat = ramp(0, 190) - ramp(190, 330) + 0.68 * landing;
      v.bodyY = -14 * launch - 22 * air;
      // 腹部先升，足底仍撑地；接近最高点收腿，回落时先伸腿接住身体。
      // 后爪只在离地时略向内收，蹬地和落地保持同一肩宽。
      v.hindLift = 29 * (ramp(345, 520) - ramp(520, 660));
      v.hindTuck = ramp(375, 515) - ramp(525, 640);
      // 前爪先抱向胸前，后脚承重后才放下，避免下降时四只爪叠在一条线上。
      const gather = ramp(225, 380) - ramp(640, 750);
      v.leftY = v.bodyY - 17 * gather;
      v.rightY = v.bodyY - 16 * gather;
      v.leftX = -6 * v.squat + 21 * gather;
      v.rightX = 6 * v.squat - 25 * gather;
      v.nod = 5 * v.squat - 4 * launch;
      v.ears = -10 * v.squat + 6 * air;
      v.tail = -7 * v.squat + 11 * arc(350, 840);
      break;
    }
    case 'rest':
      v.fold = smoothStep(ms / 1120);
      v.ears = -10 * v.fold;
      v.tilt = -3 * v.fold;
      break;
  }
  for (const key of Object.keys(v) as (keyof typeof v)[]) v[key] *= strength;
  return v;
}
