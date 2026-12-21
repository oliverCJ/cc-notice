import { test, expect } from 'vitest';
import { createCalicoMotion, paintCalico } from './calicoMotion';

const nap = { now: 31000, quiet: 31000, sleep: true, pointer: false, blocked: false, still: false };
const wake = { ...nap, now: 32000, quiet: 0, sleep: false, pointer: true };
test('花卷巡看、舔爪、半眯和揣爪依次出现，保持睡眠不自行起身', () => {
  const m = createCalicoMotion(() => 0.5);
  const idle = (quiet: number) => m.step({ ...nap, quiet, now: quiet, sleep: quiet >= 30000 });
  expect(idle(0).mode).toBe('idle');
  expect(idle(4600).mode).toBe('watch');
  expect(idle(10300).mode).toBe('groom');
  expect(idle(28000).mode).toBe('loaf');
  expect(idle(31000).mode).toBe('loaf');
  expect(idle(90000).mode).toBe('loaf');
});
test('轻移唤醒后直接松腕蹲坐，重复移动不延长起身', () => {
  const m = createCalicoMotion();
  m.step(nap);
  let last = 1;
  for (let i = 0; i <= 600; i += 16) {
    const frame = m.step({ ...wake, now: wake.now + i });
    expect(frame.mode).toBe('wake');
    const g = paintCalico(frame, () => {}, i);
    expect(g.fold).toBeLessThanOrEqual(last);
    expect(last - g.fold).toBeLessThan(0.07);
    last = g.fold;
  }
  expect(last).toBeLessThan(0.05);
  expect(m.step({ ...wake, now: 32700 }).mode).toBe('idle');
  expect(m.step({ ...wake, now: 37000 }).mode).toBe('idle');
});
test('趴卧从当前进度起身，半途唤醒不先趴到底', () => {
  const m = createCalicoMotion();
  const rest = m.step({ ...nap, quiet: 27600, sleep: false });
  const first = m.step(wake);
  expect(first.mode).toBe('wake');
  expect(first.progress).toBeCloseTo(rest.progress);
  expect(paintCalico(first, () => {}, 0).closed).toBe(false);
});
test.each(['blocked', 'still', 'reset'])('%s 取消后不补播', (kind) => {
  const m = createCalicoMotion();
  m.step(nap);
  m.step(wake);
  if (kind === 'reset') m.reset();
  else expect(m.step({ ...wake, now: 33000, [kind]: true }).mode).toBe('idle');
  expect(m.step({ ...wake, now: 34000 }).mode).toBe('idle');
});

test('每段空闲只抽取一次首个时刻，每次舔完才安排下一轮', () => {
  let samples = 0;
  const m = createCalicoMotion(() => {
    samples++;
    return 0;
  });
  const at = (quiet: number) => m.step({ ...wake, pointer: false, quiet, now: quiet });
  for (let t = 0; t < 7500; t += 50) expect(at(t).mode).not.toBe('groom');
  expect(samples).toBe(1);
  expect(at(7500)).toEqual({ mode: 'groom', progress: 0 });
  expect(at(9300).progress).toBeCloseTo(0.5);
  expect(samples).toBe(1);
  expect(at(11100).mode).toBe('idle');
  expect(samples).toBe(2);
  expect(at(17099).mode).not.toBe('groom');
  expect(at(17100).mode).toBe('groom');
  expect(at(20700).mode).not.toBe('groom');
  expect(at(26200).mode).toBe('loaf');
});
test('接近趴卧不再启动清洁，键鼠恢复后重新计算首次间隔', () => {
  const m = createCalicoMotion(() => 1);
  const at = (quiet: number) => m.step({ ...wake, quiet, now: quiet, pointer: false });
  expect(at(10499).mode).not.toBe('groom');
  expect(at(10500).mode).toBe('groom');
  expect(at(14100).mode).toBe('idle');
  expect(at(24200).mode).not.toBe('groom');
  expect(at(26200).mode).toBe('loaf');
  expect(m.step({ ...wake, blocked: true }).mode).toBe('idle');
  expect(at(10900).mode).toBe('groom');
  expect(at(0).mode).toBe('idle');
  expect(at(9000).mode).not.toBe('groom');
  expect(at(10500).mode).toBe('groom');
});
