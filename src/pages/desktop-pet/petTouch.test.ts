import { describe, expect, it } from 'vitest';
import { Touch, regions, zones, type Pet, type BodyZone } from './petTouch';
const cats = ['calico', 'ginger', 'doudou', 'dengpao'] as const;
const pets: Pet[] = [...cats, 'panda'];
function fixture(id: Pet, dt: number) {
  const g = new Touch(id);
  let t = 0;
  function run(ms: number, part?: BodyZone | 'head', sleep = false) {
    let nudge = 0,
      after = 0,
      peak = 0,
      speed = 0,
      eye = 0,
      high = 0;
    for (let i = 0; i < ms; i += dt) {
      t += dt;
      const before = g.wrist(false)[0],
        lid = g.eyeRelax;
      if (part === 'head') {
        const x = 160 + 23 * Math.sin(i / 135);
        g.sample(x, 60, x, 60, t);
      } else if (part) g.sample(270, 150 + 12 * Math.sin(i / 122), 0, 0, t, part);
      g.step(t, dt, sleep, false);
      speed = Math.max(speed, (Math.abs(before - g.wrist(false)[0]) * 16) / dt);
      eye = Math.max(eye, (Math.abs(lid - g.eyeRelax) * 16) / dt);
      peak = Math.max(peak, g.guard);
      if (g.guard > 0.94) high += dt;
      nudge = Math.max(nudge, g.nudge);
      after = Math.max(after, g.after);
    }
    return { peak, speed, eye, high, nudge, after };
  }
  return { g, run };
}
describe.each([8, 16, 33])('局部抚摸 %ims', (dt) => {
  it.each(pets)('%s 六个部位的经过、慢抚与快晃', (id) => {
    for (const z of zones)
      for (const mode of [0, 1, 2]) {
        const g = new Touch(id),
          [x, y, w] = regions(id)[z];
        let purr = false,
          fast = false;
        for (let ms = dt; ms < [570, 3550, 1120][mode]; ms += dt) {
          const px =
              x +
              (mode === 0
                ? ((ms / 570) * 2 - 1) * w * 0.89
                : Math.sin((ms * Math.PI * 2) / (mode === 1 ? 890 : 178)) * w * 0.68),
            py = y + Math.sin(ms / 135) * 2;
          g.sample(px, py, px, py, ms);
          g.step(ms, dt, false, false);
          purr ||= g.purr;
          fast ||= g.startled;
        }
        expect([purr, fast], z).toEqual([mode === 1, mode === 2]);
      }
  });
  it.each(pets)('%s 绕圈跨区、离开和续摸', (id) => {
    const g = new Touch(id);
    const [cx, cy] = regions(id).forehead;
    let t = 0;
    for (; t < 4600; t += dt) {
      const x = cx + 50 * Math.cos((t * Math.PI) / 920),
        y = cy + 27 + 36 * Math.sin((t * Math.PI) / 920);
      g.sample(x, y, x, y, t);
      g.step(t, dt, false, false);
    }
    expect(g.purr).toBe(true);
    g.leave();
    for (let i = 0; i < 1100; i += dt) g.step((t += dt), dt, false, false);
    const low = g.level;
    expect(low).toBeGreaterThan(0.38);
    expect(low).toBeLessThan(0.99);
    for (let i = 0; i < 720; i += dt) {
      g.sample(160, 170 + 12 * Math.sin(i / 100), 0, 0, (t += dt), 'chest');
      g.step(t, dt, false, false);
    }
    expect(g.level).toBeGreaterThan(low + 0.08);
    g.interrupt();
    expect(g.level).toBe(0);
  });
  it.each(cats)('%s 擦过、持续触尾、第三次中途移开', (id) => {
    const { g, run } = fixture(id, dt);
    run(2200, 'head');
    run(120, 'tail');
    run(180);
    expect(g.eyeRelax).toBeGreaterThan(0.8);
    expect(g.touches).toBe(0);
    run(800, 'head');
    const mid = run(320, 'tail');
    expect(mid.eye).toBeLessThan(0.115);
    expect(g.eyeRelax).toBeGreaterThan(0.08);
    expect(g.eyeRelax).toBeLessThan(0.97);
    run(700, 'tail');
    expect(g.touches).toBe(1);
    expect(g.purr).toBe(false);
    g.leave();
    run(600);
    run(1100, 'tail');
    g.leave();
    run(600);
    const up = run(720, 'tail');
    g.leave();
    const down = run(1700);
    expect(g.touches).toBe(3);
    expect(up.high + down.high).toBeGreaterThan(170);
    if (id === 'ginger') expect(Math.max(up.speed, down.speed)).toBeLessThan(1.6);
    expect(g.guard).toBe(0);
    run(5200);
    expect(g.touches).toBe(0);
  });
  it.each(pets)('%s 长抚、停手、睡眠、减少动态与中断', (id) => {
    const { g, run } = fixture(id, dt);
    expect(run(4900, 'head').nudge).toBe(0);
    expect(run(1800, 'head').nudge).toBeGreaterThan(0.9);
    g.leave();
    expect(run(1700).after).toBeGreaterThan(0.9);
    g.interrupt();
    expect(run(6700, 'head', true).nudge).toBe(0);
    g.interrupt();
    g.reduced = true;
    expect(run(6700, 'head').nudge).toBe(0);
    g.interrupt();
    g.reduced = false;
    run(2500, 'tail');
    expect(g.purr).toBe(id === 'panda');
    g.step(g.now + dt, dt, false, true);
    expect([g.level, g.tail, g.guard, g.after]).toEqual([0, 0, 0, 0]);
  });
});

it.each(pets)('%s 抚摸尾巴离开后让回低频空闲', (id) => {
  const { g, run } = fixture(id, 16);
  run(2200, 'tail');
  g.leave();
  run(6000);
  expect(g.active).toBe(false);
  expect(g.touches).toBe(0);
});

it('重要提醒先接管表情，缩起的爪子从当前腕点退让，不突然落回桌面', () => {
  const { g, run } = fixture('doudou', 16);
  run(2100, 'leftPaw');
  const y = g.wrist(true)[0];
  expect(y).toBeGreaterThan(20);
  g.step(g.now + 16, 16, false, true);
  expect(g.level).toBe(0);
  expect(g.wrist(true)[0]).toBeGreaterThan(y * 0.85);
  for (let j = 0; j < 11; j++) g.step(g.now + 16, 16, false, true);
  expect(g.wrist(true)[0]).toBe(0);
  expect(g.active).toBe(false);
});

it.each(cats)('%s 两只前爪只抬爪，不闭眼、不呼噜，离开爪子不补播享受', (id) => {
  for (const side of ['leftPaw', 'rightPaw'] as const) {
    const { g, run } = fixture(id, 16);
    run(2200, side);
    expect(g.wrist(side === 'leftPaw')[0]).toBeGreaterThan(7);
    expect(g.eyeRelax).toBeLessThan(0.1);
    expect(g.purr).toBe(false);
    g.leave();
    run(420);
    expect(g.purr).toBe(false);
    run(2400, 'head');
    expect(g.purr).toBe(true);
    run(680, side);
    expect(g.eyeRelax).toBeLessThan(0.1);
    expect(g.purr).toBe(false);
  }
});

describe.each([8, 16, 33])('身体与前爪双向交接 %ims', (dt) => {
  it.each(cats)('%s 短暂越界不打断，真正换区从当前动作接续', (id) => {
    const g = new Touch(id);
    let t = 0,
      delta = 0,
      eyes = 0,
      tilt = 0,
      changes = 0;
    const move = (z: BodyZone, ms: number) => {
      for (let i = 0; i < ms; i += dt) {
        const before = [...g.wrist(true), ...g.wrist(false)],
          a = g.angle,
          l = g.eyeRelax,
          old = g.zone;
        t += dt;
        g.sample(142 + 12 * Math.sin(t / 124), 209, 0, 0, t, z);
        g.step(t, dt, false, false);
        if (t > 1800) {
          if (g.zone !== old) changes++;
          delta = Math.max(
            delta,
            ...[...g.wrist(true), ...g.wrist(false)].map(
              (v, k) => (Math.abs(v - before[k]) * 16) / dt
            )
          );
          eyes = Math.max(eyes, (Math.abs(l - g.eyeRelax) * 16) / dt);
          tilt = Math.max(tilt, (Math.abs(a - g.angle) * 16) / dt);
        }
      }
    };
    move('belly', 2048);
    for (let j = 0; j < 8; j++) {
      move('leftPaw', 64);
      move('belly', 64);
    }
    expect(changes).toBe(0);
    expect(g.level).toBeGreaterThan(0.85);
    for (const z of ['leftPaw', 'rightPaw'] as const) {
      move(z, 1024);
      expect(g.zone).toBe(z);
      expect(g.eyeRelax).toBeLessThan(0.1);
      expect(g.purr).toBe(false);
      move('belly', 64);
      expect(g.zone).toBe(z);
      move(z, 100);
      move('belly', 1152);
      expect(g.zone).toBe('belly');
      expect(g.level).toBeGreaterThan(0.9);
    }
    expect(changes).toBe(4);
    expect(delta).toBeLessThan(2.2);
    expect(eyes).toBeLessThan(0.105);
    expect(tilt).toBeLessThan(1.4);
  });
});

it('接触到前爪时，年糕的主动伸展不能在一帧里被撤回', () => {
  const { g, run } = fixture('ginger', 16);
  run(5550, 'belly');
  expect(g.nudge).toBeGreaterThan(0.7);
  const progress = run(600, 'rightPaw');
  expect(progress.speed).toBeLessThan(2.2);
  expect(g.nudge).toBeLessThan(0.05);
  expect(g.purr).toBe(false);
});
it('年糕从抬爪回到肚子后不会立刻补播上一段的长抚伸展', () => {
  const { g, run } = fixture('ginger', 16);
  run(2300, 'belly');
  run(3900, 'leftPaw');
  expect(run(1500, 'belly').nudge).toBe(0);
});

it('身体转向爪子还没抬完时移开鼠标，不丢弃当前抬腕姿势', () => {
  const { g, run } = fixture('doudou', 16);
  run(2100, 'chest');
  run(400, 'rightPaw');
  const y = g.wrist(false)[0];
  expect(y).toBeGreaterThan(16);
  g.leave();
  run(16);
  expect(g.wrist(false)[0]).toBeGreaterThan(y * 0.8);
  run(5500);
  expect(g.active).toBe(false);
});

describe.each([8, 16, 33])('前肢和腹部独立升温 %ims', (dt) => {
  it.each(cats)('%s 摸几秒前肢后换到肚子，单程和停留不能闭眼，反复轻揉才升温', (id) => {
    const g = new Touch(id);
    let now = 0;
    const move = (ms: number, part: BodyZone, pos: (t: number) => number) => {
      for (let t = 0; t < ms; t += dt) {
        g.sample(pos(t), 199, 0, 0, (now += dt), part);
        g.step(now, dt, false, false);
      }
    };
    const paws = () => move(2350, 'leftPaw', (t) => 125 + 11 * Math.sin(t / 125));
    paws();
    expect(g.wrist(true)[0]).toBeGreaterThan(8);
    expect(g.purr).toBe(false);
    move(620, 'belly', (t) => 145 + (26 * t) / 620);
    move(650, 'belly', () => 171);
    expect(g.eyeRelax).toBeLessThan(0.25);
    expect(g.purr).toBe(false);
    for (let i = 0; i < 3; i++) {
      move(540, 'leftPaw', (t) => 128 + 8 * Math.sin(t / 100));
      move(630, 'belly', (t) => 160 + 11 * Math.sin(t / 118));
      expect(g.eyeRelax).toBeLessThan(0.45);
      expect(g.purr).toBe(false);
    }
    move(2400, 'belly', (t) => 160 + 11 * Math.sin(t / 128));
    if (id !== 'calico') {
      expect(g.eyeRelax).toBeGreaterThan(0.92);
      expect(g.purr).toBe(true);
    } else expect(g.purr).toBe(false);
    paws();
    expect(g.eyeRelax).toBeLessThan(0.1);
    expect(g.purr).toBe(false);
  });
});
