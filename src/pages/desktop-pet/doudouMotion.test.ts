import { expect, test } from 'vitest';
import { doudouIdle, paintDoudou } from './doudouMotion';

test('豆豆仰望有停顿、缓慢回正，睡觉前已收回', () => {
  expect(doudouIdle(0).lookUp).toBe(0);
  expect(doudouIdle(5500).lookUp).toBe(1);
  expect(doudouIdle(6100).lookUp).toBe(1);
  expect(doudouIdle(9000).lookUp).toBe(0);
  let last = 0;
  for (let t = 0; t <= 31000; t += 16) {
    const { lookUp } = doudouIdle(t);
    expect(Math.abs(last - lookUp)).toBeLessThan(0.04);
    if (t >= 26200) expect(lookUp).toBe(0);
    last = lookUp;
  }
});

test('银尾摇动时由左边绕开工作台，弧线下沿不穿进鼠标', () => {
  for (const angle of [-15, 0, 15]) {
    let path = '';
    paintDoudou(
      (p, k, v) => {
        if (p === 'silverTail' && k === 'd') path = v;
      },
      0,
      0,
      angle
    );
    const pts = path.match(/-?[\d.]+/g)!.map(Number);
    for (let i = 0; i <= 100; i++) {
      const t = i / 100,
        u = 1 - t;
      const sample = (n: number) =>
        pts[n] * u ** 3 +
        3 * pts[n + 2] * t * u ** 2 +
        3 * pts[n + 4] * t * t * u +
        pts[n + 6] * t ** 3;
      if (sample(0) < 55) expect(sample(1) + 13.5).toBeLessThan(223);
    }
  }
});
