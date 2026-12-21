import { test, expect } from 'vitest';
import { petActions } from '@/domain/petReaction';
import { calicoPreset } from './calicoPreset';

test('预设均有花卷自己的姿态，静止和自动不强加肢体动作', () => {
  const neutral = calicoPreset('still', 900, 1);
  const signatures = new Set<string>();
  for (const action of Object.keys(petActions) as Array<keyof typeof petActions>) {
    const poses = [200, 450, 850, 1240].map((time) => calicoPreset(action, time, 1));
    if (action === 'still' || action === 'auto') {
      expect(poses.every((p) => JSON.stringify(p) === JSON.stringify(neutral))).toBe(true);
      continue;
    }
    expect(poses.some((p) => JSON.stringify(p) !== JSON.stringify(neutral))).toBe(true);
    signatures.add(JSON.stringify(poses));
    expect(calicoPreset(action, 550, 0)).toEqual(neutral);
  }
  expect(signatures.size).toBe(Object.keys(petActions).length - 2);
});

test('挥手露掌、招呼勾腕、摸头够到耳侧、欢呼双臂上举、休息收爪', () => {
  expect(calicoPreset('wave', 700, 1).leftY).toBeLessThan(-65);
  expect(calicoPreset('call', 700, 1).leftY).toBeLessThan(-35);
  expect(calicoPreset('pat', 700, 1).leftY).toBeLessThan(-100);
  expect(calicoPreset('cheer', 700, 1).rightY).toBeLessThan(-40);
  expect(calicoPreset('rest', 1500, 1).fold).toBe(1);
});

test('呼叫和挥手同样露出掌垫，呼叫时手腕招引、另一爪留在键盘', () => {
  for (const ms of [200, 460, 750, 1000]) {
    const call = calicoPreset('call', ms, 1);
    expect(call.pad).toBe(1);
    expect(call.leftY).toBeLessThan(-70);
    expect(call.rightY).toBe(0);
  }
});

test('跳跃先屈膝蓄力，再伸腿离地，后爪先触地，身体继续下沉缓冲', () => {
  const at = (ms: number) => calicoPreset('bounce', ms, 1);
  expect(at(190).squat).toBeGreaterThan(0.9);
  expect(at(190).hindLift).toBe(0);
  expect(at(310).bodyY).toBeLessThan(-10);
  expect(at(310).hindLift).toBe(0);
  expect(at(500).hindLift).toBeGreaterThan(24);
  expect(at(500).leftY).toBeLessThan(at(500).bodyY);
  expect(at(750).leftY).toBeCloseTo(0);
  for (let t = 390; t <= 660; t += 10) {
    const v = at(t);
    expect(Math.max(v.leftY, v.rightY)).toBeLessThan(v.bodyY - 8);
  }
  expect(at(660).hindLift).toBe(0);
  expect(at(660).bodyY).toBeLessThan(-12);
  expect(at(790).squat).toBeGreaterThan(0.45);
  expect(at(790).hindLift).toBe(0);
  expect(at(1100).squat).toBe(0);
  expect(at(1100).bodyY).toBeCloseTo(0);
});

test('先撑地再收腿，最高处只露趾尖，下落时后腿伸出并先触地', () => {
  const at = (t: number) => calicoPreset('bounce', t, 1);
  const exposed = (t: number) => -4 - at(t).bodyY - at(t).hindLift;
  expect(at(340).hindLift).toBe(0);
  expect(exposed(340)).toBeGreaterThan(exposed(290) + 5);
  expect(at(420).hindLift).toBeGreaterThan(0);
  expect(exposed(520)).toBeLessThan(5);
  expect(exposed(520)).toBeGreaterThan(0);
  expect(exposed(390) - exposed(520)).toBeGreaterThan(9);
  expect(exposed(630) - exposed(520)).toBeGreaterThan(9);
  expect(at(660).leftY).toBeLessThan(0);
  expect(exposed(660)).toBeGreaterThan(exposed(700));
  for (let t = 0; t <= 1450; t += 5) {
    expect(exposed(t)).toBeLessThan(20);
    if (t <= 195 || t >= 735) expect(exposed(t)).toBeLessThanOrEqual(0);
    if (at(t).hindLift === 0) expect(at(t).hindTuck).toBe(0);
  }
});

test('摸头先向脸外侧抬肘，再到耳根，不能从眼前直线抬臂', () => {
  const lift = calicoPreset('pat', 210, 1),
    touch = calicoPreset('pat', 720, 1);
  expect(lift.leftX).toBeLessThan(-45);
  expect(lift.leftY).toBeGreaterThan(-95);
  expect(touch.leftY).toBeLessThan(-125);
  expect(touch.leftY).toBeGreaterThan(-140);
  expect(touch.nod).toBeGreaterThan(12);
  expect(touch.tilt).toBeLessThan(-12);
  expect(touch.leftX).toBeGreaterThan(lift.leftX + 24);
});
