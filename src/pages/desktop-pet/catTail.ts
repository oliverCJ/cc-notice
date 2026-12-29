const r = (v: number) => Math.round(v * 10) / 10;
// 采样现有尾部 M/C/Q 的局部曲线。以弧长布置方向稳定的毛束，不再引入独立尾尖轨迹。
type Point = [number, number];
function curve(d: string) {
  const list: Point[] = [];
  let x = 0,
    y = 0;
  for (const match of d.matchAll(/([MCQ])([^MCQ]+)/g)) {
    const p = match[2].trim().split(/[ ,]+/).map(Number);
    if (match[1] === 'M') {
      [x, y] = p;
      list.push([x, y]);
      continue;
    }
    const cubic = match[1] === 'C';
    for (let k = 1; k <= 24; k++) {
      const t = k / 24,
        s = 1 - t;
      const at = (v: number, j: number) =>
        cubic
          ? s * s * s * v + 3 * s * s * t * p[j] + 3 * s * t * t * p[j + 2] + t * t * t * p[j + 4]
          : s * s * v + 2 * s * t * p[j] + t * t * p[j + 2];
      list.push([at(x, 0), at(y, 1)]);
    }
    [x, y] = list[list.length - 1];
  }
  return list;
}
export function tailCoat(d: string, v: number) {
  const silver = v === 8,
    ginger = v === 6 || v === 7,
    rev = !ginger && !silver,
    points = curve(d);
  if (rev) points.reverse();
  const lengths = [0];
  for (let i = 1; i < points.length; i++)
    lengths.push(
      lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1])
    );
  const total = lengths[lengths.length - 1];
  const at = (dist: number): Point => {
    const u = Math.max(0, Math.min(total, dist));
    let k = 1;
    while (k < lengths.length - 1 && lengths[k] < u) k++;
    const t = (u - lengths[k - 1]) / Math.max(0.001, lengths[k] - lengths[k - 1]);
    return [
      points[k - 1][0] * (1 - t) + points[k][0] * t,
      points[k - 1][1] * (1 - t) + points[k][1] * t,
    ];
  };
  // 两条连续明暗带顺中心线转弯；一束只在末端分叉，不沿轮廓排短刺。
  // 局部法线与弧长一起求，弯折的内侧也不越过原描边。
  function strand(from: number, to: number, root: number, mid: number, tip: number, width: number) {
    const points: string[] = [];
    for (const dir of [1, -1]) {
      for (let k = 0; k <= 18; k++) {
        const t = dir > 0 ? k / 18 : 1 - k / 18;
        const u = total * (from + (to - from) * t);
        const [x, y] = at(u),
          a = at(u - 3),
          b = at(u + 3);
        const len = Math.max(0.01, Math.hypot(b[0] - a[0], b[1] - a[1]));
        const s = 1 - t;
        const offset =
          (root * s * s +
            2 * mid * t * s +
            tip * t * t +
            dir * width * Math.sin(t * Math.PI) * (0.72 + 0.56 * t)) *
          (ginger ? 1.12 : 1);
        points.push(
          `${r(x - ((b[1] - a[1]) * offset) / len)} ${r(y + ((b[0] - a[0]) * offset) / len)}`
        );
      }
    }
    return `M${points.join('L')}Z`;
  }
  const flip = silver ? 1 : -1;
  const lock = (a: number, b: number, c: number, e: number, f: number, w: number) =>
    strand(a, b, c * flip, e * flip, f * flip, w);
  return [
    lock(0.18, 0.98, 8, 3, 6, 4.1),
    lock(0.2, 0.96, -8, -6, -3, 3.4),
    lock(0.42, 0.98, 1, 6, -1, 1.9) + lock(0.59, 0.895, 4, 2, 6, 1.25),
    lock(0.24, 0.64, -1, -3, 1, 1.45) + lock(0.55, 0.945, -6, -2.5, -0.3, 1.3),
    lock(0.38, 0.77, 7, 5, 8, 0.67) + lock(0.71, 0.98, 6, 2, 3, 0.77),
    lock(0.33, 0.76, -8, -6, -5, 0.78) + lock(0.69, 0.97, -3, -6, -8, 0.82),
  ];
}
