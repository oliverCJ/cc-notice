import { expect, test } from 'vitest';
import { calicoArm } from './calicoArm';
const neutral = { fold: 0, lift: 0, lick: 0 };

test('抬爪时肩截面跟着上臂转动，两边不从正反方向接到手腕', () => {
  for (const [x, y] of [
    [54, 136],
    [65, 155],
    [76, 105],
    [258, 139],
  ]) {
    const sx = x < 160 ? 104 : 216;
    const arm = calicoArm(x < 160, sx, 146, x, y, neutral);
    const coords = arm.path.match(/-?[\d.]+/g)!.map(Number);
    // 左右边界相对肩腕向量的叉积方向必须相反，不能扭成蝴蝶结。
    const cross = (i: number) => (x - sx) * coords[i + 1] - (y - 146) * coords[i];
    expect(cross(0)).toBeGreaterThan(0);
    expect(cross(6)).toBeLessThan(0);
  }
});
test('舔爪和折腕的末端在相邻帧平滑移动', () => {
  for (const key of ['lift', 'fold']) {
    let last = [0, 0];
    for (let i = 0; i <= 100; i++) {
      const arm = calicoArm(true, 104, 146, 112, 222, { ...neutral, [key]: i / 100 });
      const pt = arm.paw.match(/-?[\d.]+/g)!.map(Number);
      expect(Math.hypot(pt[0] - last[0], pt[1] - last[1])).toBeLessThan(2);
      last = pt;
    }
  }
});

test('舔爪时肩根保持连接，肘部先向外打开，腕部再迎向下巴', () => {
  const at = (lift: number) => calicoArm(true, 122, 167, 128, 222, { ...neutral, lift });
  expect(at(0.5).px).toBeLessThan(117);
  expect(at(1).px).toBeGreaterThan(140);
  expect(at(1).py).toBeLessThan(167);
  expect(at(1).path).not.toMatch(/NaN|Infinity/);
  for (const lick of [0, 0.5, 1]) {
    const arm = calicoArm(true, 122, 167, 128, 222, { ...neutral, lift: 1, lick });
    const coords = arm.path.match(/-?[\d.]+/g)!.map(Number);
    const [root, elbow, wrist, end] = [coords[6], coords[8], coords[10], coords[12]];
    expect(elbow).toBeGreaterThanOrEqual(root);
    expect(wrist).toBeGreaterThanOrEqual(elbow);
    expect(end).toBeGreaterThan(wrist);
  }
});

test('舔爪全过程肩根只小幅移动，抬爪不把两肩拉开', () => {
  for (let i = 0; i <= 100; i++) {
    const gesture = { ...neutral, lift: i / 100 };
    const root = (left: boolean) =>
      calicoArm(left, left ? 122 : 198, 167, left ? 128 : 192, 222, gesture)
        .root.match(/-?[\d.]+/g)!
        .map(Number);
    const [x, y] = root(true);
    expect(Math.hypot(x - 122, y - 167)).toBeLessThanOrEqual(5);
    expect(root(false)[0] - x).toBeLessThanOrEqual(82);
  }
});

test.each([
  ['花卷', 120, 169, 128, 222, 166],
  ['豆豆', 122, 176, 128, 222, 166],
  ['年糕', 115, 174, 118, 225, 174],
  ['灯泡', 117, 179, 122, 222, 170],
] as const)('%s 舔爪进出时腕部绕过肩根，肘缘与趾纹逐帧连续', (name, sx, sy, x, y, target) => {
  const at = (lift: number) => calicoArm(true, sx, sy, x, y, { ...neutral, lift }, 0, 0, target);
  for (const ms of [792, 756]) {
    let last = at(0),
      maxTurn = 0,
      maxStep = 0,
      minSpan = Infinity;
    const angle = (arm: typeof last) => Number(arm.rotation.match(/-?[\d.]+/)![0]);
    const points = (arm: typeof last) => arm.path.match(/-?[\d.]+/g)!.map(Number);
    for (let t = 16; t < ms + 16; t += 16) {
      const u = Math.min(1, t / ms);
      const arm = at(u * u * (3 - 2 * u));
      const prev = points(last),
        next = points(arm);
      for (let i = 0; i < next.length; i += 2)
        maxStep = Math.max(maxStep, Math.hypot(next[i] - prev[i], next[i + 1] - prev[i + 1]));
      minSpan = Math.min(minSpan, Math.hypot(arm.wristX, arm.wristY));
      maxTurn = Math.max(maxTurn, Math.abs(angle(arm) - angle(last)));
      last = arm;
    }
    expect(minSpan).toBeGreaterThan(13);
    expect(maxTurn).toBeLessThan(6);
    expect(maxStep).toBeLessThan(5);
    expect([last.px, last.py]).toEqual([143, target]);
  }
});

test('折腕翻掌时内肘不能被爪尖反向穿过', () => {
  // 内缘从肩内侧到掌根，再接到趾尖。两段三次曲线不能多出交点。
  const cross = (a: number[], b: number[], c: number[]) =>
    (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const curve = (c: number[]) =>
    Array.from({ length: 17 }, (_, i) => {
      const t = i / 16,
        u = 1 - t;
      return [0, 1].map(
        (j) =>
          u ** 3 * c[j] + 3 * u * u * t * c[j + 2] + 3 * u * t * t * c[j + 4] + t ** 3 * c[j + 6]
      );
    });
  for (const [sx, sy, x, y, target] of [
    [120, 169, 128, 222, 166],
    [122, 176, 128, 222, 166],
    [115, 174, 118, 225, 174],
    [117, 179, 122, 222, 170],
  ]) {
    for (let step = 1; step <= 100; step++) {
      const arm = calicoArm(true, sx, sy, x, y, { ...neutral, lift: step / 100 }, 0, 0, target);
      const pts = arm.path.match(/-?[\d.]+/g)!.map(Number);
      const elbow = curve(pts.slice(6, 14)),
        paw = curve(pts.slice(12, 20));
      for (let i = 1; i < elbow.length; i++)
        for (let j = 1; j < paw.length; j++) {
          const a = elbow[i - 1],
            b = elbow[i],
            c = paw[j - 1],
            d = paw[j];
          if (cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0)
            throw Error(`肩根 ${sx},${sy} 进度 ${step}% 内肘自交`);
        }
    }
  }
});

test('橘子伸爪饱满肩根但不改变腕点，未伸展时复用原曲线', () => {
  const shape = (stretch: number) => calicoArm(true, 94, 181, 30, 231, neutral, 0, 1, 174, stretch);
  expect(shape(0)).toEqual(calicoArm(true, 94, 181, 30, 231, neutral, 0, 1, 174));
  for (let i = 0; i <= 20; i++) {
    const arm = shape(i / 20),
      v = arm.path.match(/-?[\d.]+/g)!.map(Number);
    expect([arm.px, arm.py]).toEqual([30, 231]);
    expect(Math.hypot(v[0] - v[6], v[1] - v[7])).toBeCloseTo(34 + (7 * i) / 20, 1);
  }
});
