const font = '-apple-system, BlinkMacSystemFont, PingFang SC, Microsoft YaHei, sans-serif';
const palette = {
  done: ['#e0f6e8', '#22715a', '#aff2c3'],
  waiting: ['#ffefbe', '#92500e', '#ffd272'],
  thinking: ['#f4eafa', '#775097', '#d5bcf6'],
  failed: ['#ffe1db', '#a33632', '#ff9181'],
  tool: ['#e3effb', '#35638e', '#9dc7ee'],
  idle: ['#fff5eb', '#765246', '#ff947e'],
} as const;
const glyphs = {
  done: 'M-5 0L-2 3.5 5 -4',
  waiting: 'M-3 -3Q-2 -7 2 -5Q6 -3 1 0Q0 1 0 2M0 5L0 5.2',
  failed: 'M0 -5L0 1M0 5L0 5.2',
  thinking: 'M-5 1h.1M0 1h.1M5 1h.1',
  tool: 'M-6 5L-1 0 -6 -5 M1 5H6',
  idle: '',
};

let canvas: CanvasRenderingContext2D | null | undefined;
// 只在换文案时量字。无绘图上下文的离线测试以字宽上界估计。
function measure(s: string, size: number) {
  if (canvas === undefined)
    canvas =
      typeof CanvasRenderingContext2D !== 'undefined'
        ? document.createElement('canvas').getContext('2d')
        : null;
  if (canvas) canvas.font = `800 ${size}px ${font}`;
  const width = canvas
    ? canvas.measureText(s).width
    : Array.from(s).reduce((n, c) => n + (c.codePointAt(0)! > 255 ? 1 : 0.64) * size, 0);

  return width;
}
function wrap(s: string, size: number, max: number) {
  const lines: string[] = [];
  let line = '';
  for (const ch of Array.from(s)) {
    if (measure(line + ch, size) > max && line) {
      lines.push(line);
      line = '';
    }
    line += ch;
  }
  lines.push(line);
  // 短尾行优先在标点处分割，否则均分，避免第二行只剩一两个字。
  if (lines.length === 2) {
    let score = Infinity;
    const chars = Array.from(s);
    for (let i = 1; i < chars.length; i++) {
      const a = chars.slice(0, i).join(''),
        b = chars.slice(i).join('');
      const wa = measure(a, size),
        wb = measure(b, size);
      if (wa > max || wb > max || /^[，。：；？！、,.!?:]/.test(b)) continue;
      const cost = Math.abs(wa - wb) - (/[，：；、,.: ]$/.test(a) ? size * 6 : 0);
      if (cost < score) {
        lines[0] = a;
        lines[1] = b;
        score = cost;
      }
    }
  }
  if (lines.length > 2) {
    let last = Array.from(lines[1]);
    while (measure(last.join('') + '…', size) > max && last.length) last.pop();
    return [lines[0], last.join('') + '…'];
  }
  return lines;
}
function oval(w: number, h: number) {
  return `M${-w / 2} 1C${-w / 2} ${-h * 0.64} ${w * 0.5} ${-h * 0.72} ${w / 2} -1 C${w * 0.54} ${h * 0.64} ${-w * 0.5} ${h * 0.73} ${-w / 2} 1Z`;
}

export { measure, wrap, oval, font, glyphs, palette };
