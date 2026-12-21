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
