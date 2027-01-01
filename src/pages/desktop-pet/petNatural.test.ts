import { expect, test } from 'vitest';
import { createCalicoMotion } from './calicoMotion';
import { createNatural, naturalActions, sampleNatural } from './petNatural';
const pets = ['calico', 'ginger', 'doudou', 'dengpao', 'panda'] as const;
test('自然调度可读取下一次实际清洁时刻，不单独抽签', () => {
  const cat = createCalicoMotion(() => 0);
  cat.step({ now: 0, quiet: 0, pointer: false, sleep: false, blocked: false, still: false });
  expect(cat.nextGroom).toBe(7500);
});
test.each(pets)('%s 两个动作可独立预览并完整回正', (pet) => {
  const list = naturalActions(pet);
  expect(list).toHaveLength(2);
  for (const action of list) {
    const frames = Array.from({ length: 101 }, (_, i) =>
      sampleNatural(action, (action.duration * i) / 100, 1)
    );
    expect(frames[0]).toEqual(frames[100]);
    expect(frames.some((x) => Object.values(x).some((v) => Math.abs(v) > 0.3))).toBe(true);
    expect(frames.every((x) => Object.values(x).every(Number.isFinite))).toBe(true);
  }
});
test.each(pets)('%s 低频采样也让开清洁、仰望、睡眠；同一随机源可以复现', (pet) => {
  const run = () => {
    const a = createNatural(pet, () => 0.38);
    const cat = createCalicoMotion(() => 0.5);
    const seen = new Set<string>();
    for (let t = 0; t < 35000; t += 64) {
      const life = cat.step({
        now: t,
        quiet: t,
        pointer: false,
        blocked: false,
        still: false,
        sleep: t >= 30000,
      });
      const blocked = life.mode === 'groom' || t >= 26200;
      const f = a.step(t, blocked, cat.nextGroom);
      if (f.name) seen.add(f.name);
      if (blocked || (t >= 8600 && t < 9000) || (pet === 'doudou' && t >= 3700 && t <= 6900))
        expect(f.name).toBeUndefined();
      if (blocked) expect(f.pose.lid).toBe(0);
    }
    return [...seen];
  };
  const one = run();
  expect(one.length).toBeGreaterThan(0);
  expect(run()).toEqual(one);
});
test('打断后不补播，跳时不从中段入场，空闲归零后能再次启动', () => {
  const a = createNatural('ginger', () => 0);
  const start = () => {
    for (let t = 0; t < 6500; t += 32) if (a.step(t, false).name) return t;
    throw Error('未播放');
  };
  const t = start();
  expect(a.step(t + 540, true).name).toBeUndefined();
  expect(a.step(t + 650, false).name).toBeUndefined();
  expect(a.step(19000, false).name).toBeUndefined();
  expect(start()).toBe(t);
});

test.each(['doudou', 'dengpao'] as const)('%s 原有仰望与清洁不能提前消耗整轮的专属动作', (pet) => {
  const cat = createCalicoMotion(() => 0.96),
    a = createNatural(pet, () => 0.99);
  let showed = false;
  for (let quiet = 0; quiet < 26000; quiet += 64) {
    const life = cat.step({
      now: quiet,
      quiet,
      blocked: false,
      sleep: false,
      pointer: false,
      still: false,
    });
    const f = a.step(
      quiet,
      life.mode === 'groom' || (pet === 'doudou' && life.mode === 'watch' && quiet < 7000),
      cat.nextGroom
    );
    if (f.name) showed = true;
  }
  expect(showed).toBe(true);
});
