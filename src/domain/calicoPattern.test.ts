import { expect, test, vi } from 'vitest';
import { batch, bibIndex, code, generate, parseCode, span, calicoPresets } from './calicoPattern';

test('HJ1 旧编号、胸腹后缀和非法输入', () => {
  expect(parseCode('284622')).toBe(284622);
  expect(parseCode('HJ1-284622-4')).toBe(4284622);
  expect(parseCode(' hj1-000000 ')).toBe(0);
  expect(code(0)).toBe('HJ1-000000');
  for (const bad of ['284622-5', '284622-0', 'HJ2-284622', '12345', 'abcdef', '284622-1-2'])
    expect(parseCode(bad)).toBeNull();
  expect(calicoPresets).toHaveLength(9);
  const seen = new Set();
  for (let i = 0; i < 1000; i++) {
    const n = i + (i % 5) * span;
    expect(parseCode(code(n))).toBe(n);
    expect(bibIndex(n)).toBe(i % 5);
    const c = generate(n);
    expect(c).toEqual(generate(i));
    seen.add(c.black + c.orange);
  }
  expect(seen.size).toBe(1000);
});
// 审定样机连续十二个编号的主斑、五官、前肢与尾部指纹，防止改变伪随机取值顺序。
test('样机 HJ1 284613–284624 可复现', () => {
  const hashes = Array.from({ length: 12 }, (_, i) => {
    const c = generate(284613 + i);
    return Array.from(
      JSON.stringify([c.black, c.orange, c.eyes, c.ears, c.legs, c.tail, c.tip])
    ).reduce((a, b) => (Math.imul(a, 31) + b.charCodeAt(0)) >>> 0, 0);
  });
  expect(hashes).toEqual([
    1512878174, 3365717369, 3139215190, 98778913, 1209937488, 1457694367, 4181879383, 1355392386,
    2350308161, 2843129446, 218860358, 2719265321,
  ]);
});
test('九宫格排除相同主纹，即使随机源重复也能结束', () => {
  const spy = vi.spyOn(Math, 'random').mockReturnValue(0);
  try {
    const ids = batch(9, [0, 1000001]);
    const unique = new Set(ids.map((n) => n % span));
    expect(unique.size).toBe(9);
    expect(unique.has(0)).toBe(false);
    expect(unique.has(1)).toBe(false);
  } finally {
    spy.mockRestore();
  }
});
