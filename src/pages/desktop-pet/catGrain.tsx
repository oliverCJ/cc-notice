import { memo } from 'react';
import { colors } from './catFurSamples';
// 同一簇沿毛色底图取样；色斑突变处缩短笔锋，不让暗毛横穿白鼻梁。
function sample(v: number, x: number, y: number) {
  const map = colors[v],
    col = Math.floor((x - 64) / 2),
    row = Math.floor((y - 20) / 2);
  if (col < 0 || col >= 96 || row < 0 || row >= 105) return;
  const color = map.colors[map.grid.charCodeAt(row * 96 + col) - 65];
  if (color) return [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
}
const styles = [
  [34, 24, 18, 1],
  [31, 26, 24, 0.91],
  [19, 20, 24, 0.85],
  [27, 27, 34, 0.9],
  [19, 17, 17, 0.78],
  [37, 24, 17, 1.04],
  [31, 24, 14, 0.87],
  [30, 20, 11, 0.9],
];
const round = (x: number) => Math.round(x * 10) / 10;
function build(v: number, body: boolean) {
  const [r, g, b, length] = styles[v];
  const orange = v >= 6;
  let seed = 380 + v * 397 + Number(body) * 17;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const paths = new Map<string, string>();
  function tuft(x: number, y: number, dx: number, dy: number, amount: number, spread: number) {
    for (let j = 0; j < amount; j++) {
      const offset = (j + rand() * 0.7) / amount - 0.5;
      const a = x + offset * spread,
        b0 = y + rand() * 3 - 1.5 + Math.abs(offset) * 2;
      const base = sample(v, a, b0);
      if (!base) continue;
      const ivory = base[2] > 169 && base[0] - base[2] < 49;
      const pale = ivory || base[1] > 216;
      const light = rand() < (pale ? 0.76 : 0.64);
      if (ivory && !light && rand() < 0.8) continue;
      const l = (0.56 + rand() * 0.51) * length;
      let u = (dx + offset * 3) * l,
        w = dy * l;
      for (const t of [0.32, 0.64, 0.92]) {
        const next = sample(v, a + u * t, b0 + w * t);
        if (!next || next.some((n, i) => Math.abs(n - base[i]) > 47)) {
          u *= t;
          w *= t;
          break;
        }
      }
      const span = Math.hypot(u, w);
      if (span < 3.1) continue;
      const adj = (light ? 1 : -0.74) * (ivory ? 0.58 : 1) * (base[1] < 70 ? 0.83 : 1);
      const color =
        '#' +
        base
          .map((n, i) =>
            Math.min(255, Math.max(0, Math.round((n + adj * [r, g, b][i]) / 8) * 8))
              .toString(16)
              .padStart(2, '0')
          )
          .join('');
      const weight = (0.62 + rand() * 0.78) * (body ? 1.03 : 1);
      const nx = -w / span,
        ny = u / span;
      const arc = span * 0.073 * (a < 160 ? 1 : -1);
      const mid = (h: number) =>
        `${round(u * 0.48 + nx * (arc + h))} ${round(w * 0.48 + ny * (arc + h))}`;
      const d = `M${round(a)} ${round(b0)}q${mid(weight)} ${round(u)} ${round(w)}Q${round(a + u * 0.48 + nx * (arc - weight * 0.42))} ${round(b0 + w * 0.48 + ny * (arc - weight * 0.42))} ${round(a)} ${round(b0)}Z`;
      paths.set(color, (paths.get(color) ?? '') + d);
    }
  }
  // 只在毛流明确的位置落笔，口鼻、眼窝和白胸中部留出干净的亮面。
  for (const sign of [-1, 1]) {
    const draw = (x: number, y: number, dx: number, dy: number, count: number, spread: number) =>
      tuft(160 + sign * x, y, dx * sign, dy, count, spread);
    if (body) {
      for (let j = 0; j < 5; j++) draw(61, 155 + j * 13, 6, 10, 6, 20);
      for (let j = 0; j < 3; j++) draw(21, 157 + j * 15, -5, 9, 7, 32);
      continue;
    }
    for (let j = 0; j < 4; j++) {
      draw(10 + j * 13, 46 + j * 4, 2 + j * 2.3, -13 + j, 8, 15);
      draw(12 + j * 12, 60 + j * 2, 2 + j * 2, -10, 6, 14);
    }
    draw(46, 69, 12, -7, 9, 23);
    draw(60, 77, 12, -3, 6, 14);
    for (let k = 0; k < 5; k++) draw(56, 89 + k * 6, orange ? 16 : 14, k * 1.7 - 3, 7, 14);
    draw(44, 115, 12, 6, 8, 20);
    draw(34, 129, 10, 6, 7, 19);
    draw(22, 137, 5, 7, 6, 16);
  }
  return [...paths];
}
const cache = new Map<number, ReturnType<typeof build>>();
export const Grain = memo(function Grain({ v, body = false }: { v: number; body?: boolean }) {
  if (v < 0) return <NeutralGrain v={v} body={body} />;
  const key = v * 2 + Number(body);
  if (!cache.has(key)) cache.set(key, build(v, body));
  return (
    <g data-grain={key} stroke="none" opacity={body ? 0.41 : v >= 6 ? 0.51 : 0.59}>
      {cache.get(key)!.map(([color, d]) => (
        <path key={color} fill={color} d={d} />
      ))}
    </g>
  );
});

function NeutralGrain({ body = false }: { body?: boolean; v: number }) {
  return (
    <g opacity={body ? 0.045 : 0.095} stroke="none">
      {[0, 1].map((i) => (
        <path key={i} fill={i ? '#46282b' : '#fff5dd'} d={fibers[(body ? 2 : 0) + i]} />
      ))}
    </g>
  );
}
const fibers = Array.from({ length: 4 }, (_, i) =>
  Array.from({ length: i >= 2 ? 90 : 170 }, (_, k) => {
    const x = 86 + ((k * 53 + i * 17) % 149),
      y = i >= 2 ? 146 + ((k * 37 + i * 19) % 70) : 28 + ((k * 43 + i * 73) % 104);
    const u = (x - 160) * (i >= 2 ? 0.056 : 0.12),
      v = i >= 2 ? 8 : (y - 83) * 0.17;
    return `M${x} ${y}q${u * 0.4 + 1} ${v * 0.56 - 0.75} ${u} ${v}q${-u * 0.48} ${-v * 0.34 + 0.45} ${-u} ${-v}Z`;
  }).join('')
);
