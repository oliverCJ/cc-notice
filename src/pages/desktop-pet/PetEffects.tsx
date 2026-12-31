import type { Character } from './characters';
const accent: Partial<Record<Character, string>> = {
  calico: '#ee8c85',
  ginger: '#f1a34b',
  doudou: '#a79bdf',
  dengpao: '#dd91ac',
  panda: '#e56851',
};
const heart = 'M0 9C-17 -1 -7 -13 0 -6C8 -13 16 -1 0 9Z',
  star = 'M0 -11Q1 -2 9 0Q1 1 0 11Q-1 1 -9 0Q-1 -2 0 -11Z';
const kinds = ['sleep', 'heart', 'star'] as const;
export function PetEffects({ character }: { character: Character }) {
  return (
    <g
      pointerEvents="none"
      aria-hidden="true"
      strokeLinecap="round"
      strokeLinejoin="round"
      stroke="#fff5e3"
      strokeWidth="1.35"
    >
      <g data-part="purr" opacity="0" fill="none">
        {[-1, 1].map((dir) => (
          <g key={dir} transform={`scale(${dir} 1)`}>
            {['#fff9ef', '#96644b'].map((stroke, i) => (
              <path
                key={stroke}
                d="M89 -14Q97 -1 90 13M97 -19Q108 0 99 17"
                stroke={stroke}
                strokeWidth={i ? 1.7 : 4.7}
              />
            ))}
          </g>
        ))}
      </g>
      {kinds.map((k) => (
        <g
          key={k}
          data-part={k === 'heart' ? 'pat' : k === 'star' ? 'cheer' : 'fxsleep'}
          data-fx={k}
          opacity="0"
        >
          {[0, 1, 2].map((i) => (
            <g key={i} data-part={k + i} opacity="0">
              {k === 'sleep' ? (
                <g fill="none">
                  <path d="M-6 -7H6L-6 7H6" strokeWidth="5" />
                  <path d="M-6 -7H6L-6 7H6" stroke="#715946" strokeWidth="2.3" />
                </g>
              ) : (
                <path
                  d={k === 'heart' ? heart : star}
                  fill={k === 'heart' ? (accent[character] ?? '#ee8c85') : '#ffc653'}
                />
              )}
            </g>
          ))}
        </g>
      ))}
      {[0, 1, 2].map((n) => (
        <path
          key={n}
          data-part={'hit' + n}
          opacity="0"
          d="M-6 -9l-4 -6M0 -11v-7M6 -9l4 -6"
          stroke="#ffc967"
          strokeWidth="2.1"
        />
      ))}
    </g>
  );
}
type SetPart = (name: string, key: string, value: string) => void;
const r = (v: number) => Math.round(v * 100) / 100;
// 仅更新处于活动期的节点；不另开 RAF 或粒子定时器。
export function effects(attr: SetPart) {
  const group = (k: string) => (k === 'heart' ? 'pat' : k === 'star' ? 'cheer' : 'fxsleep');
  let kind = '',
    since = 0,
    lastId = '';
  const hits = [0, 1, 2].map(() => ({ on: false, at: -Infinity }));
  function hit(i: number, down: boolean, x: number, y: number, now: number, still: boolean) {
    const h = hits[i];
    if (down && !h.on) h.at = now;
    h.on = down;
    const p = (now - h.at) / 235;
    const part = 'hit' + i;
    if (still || p >= 1) {
      if (h.at !== -Infinity) {
        attr(part, 'opacity', '0');
        h.at = -Infinity;
      }
      return;
    }
    attr(part, 'transform', `translate(${r(x)} ${r(y)}) scale(${r(0.8 + p * 0.6)})`);
    attr(part, 'opacity', String(r(1 - p * p)));
  }
  function draw(next: string, id: string, now: number, still: boolean) {
    if (kind !== next || lastId !== id) {
      if (kind) attr(group(kind), 'opacity', '0');
      since = now;
      kind = next;
      lastId = id;
      if (kind) attr(group(kind), 'opacity', '1');
    }
    if (!kind) return;
    const sleep = kind === 'sleep',
      love = kind === 'heart';
    for (let i = 0; i < 3; i++) {
      const age = now - since - (sleep ? 850 + i * 730 : i * 115),
        p = still
          ? i
            ? 2
            : 0.5
          : age < 0
            ? -1
            : sleep
              ? (age % 2470) / 2470
              : age / (love ? 1090 : 1180);
      const key = kind + i;
      if (p <= 0 || p >= 1) {
        attr(key, 'opacity', '0');
        continue;
      }
      const d = i % 2 ? -1 : 1,
        x = sleep
          ? 251 + 24 * p + Math.sin(p * 5) * 4
          : 160 + d * (95 + i * 11 + 8 * Math.sin(Math.PI * p)),
        y = sleep ? 68 - 75 * p : 67 - p * 54 + (i % 2) * 13;
      const size = sleep
        ? 0.65 + p * 0.66
        : 0.87 * (1 - i * 0.14) * (0.42 + 0.72 * Math.sin(Math.PI * p));
      attr(
        key,
        'transform',
        `translate(${r(x)} ${r(y)}) rotate(${r(sleep ? 6 : d * (love ? 14 : 30 * p))}) scale(${r(size)})`
      );
      attr(key, 'opacity', String(r(Math.min(1, p * 5, (1 - p) * 2.3))));
    }
  }
  return { draw, hit };
}
