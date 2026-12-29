export const calicoPresets = [
  'native',
  'classic',
  'cream',
  'cloud',
  'snow',
  'tortoise',
  'ember',
  'sunset',
  'island',
] as const;
export type CalicoPreset = (typeof calicoPresets)[number];
export type CalicoCode = `HJ1-${string}`;
export type CalicoChoice = CalicoPreset | CalicoCode;
export function isCalico(value: unknown): value is CalicoChoice {
  return (
    typeof value === 'string' &&
    (calicoPresets.some((n) => n === value) || /^HJ1-\d{6}(-[1-4])?$/.test(value))
  );
}
export const patterns = [
  {
    eyes: '#b9af64',
    ears: ['#30252a', '#28252a'],
    nose: '#433137',
    cap: 'M55 17L250 4L256 78Q245 104 230 108L234 103Q216 113 202 108L205 110C184 114 183 101 175 106Q173 114 167 114L148 116L140 104Q135 104 124 107L126 104Q111 109 95 96L97 99Q84 97 81 80L56 82Z',
    apricot:
      'M172 37Q176 46 183 47L181 42C190 49 202 52 204 62L204 57Q208 68 216 71C212 79 195 72 186 85L187 80Q180 87 171 79Q174 69 169 62L167 65Q165 53 172 37Z M98 75Q107 73 120 83L115 79Q127 97 141 95C136 108 118 111 101 99L105 100Q92 98 95 88L92 90Z M179 98C204 92 215 75 240 81L233 95L228 93Q227 105 219 104L222 103C209 116 193 113 179 106Z M101 24C119 41 130 30 140 26L130 12Z',
    fleck:
      'M145 25Q150 29 148 37L146 33L142 40L142 33L134 31Z M180 25L188 23L194 37L186 33L185 37Z M203 35Q221 46 219 52L211 45L213 51Z M93 57L104 55L110 60L101 58L100 61Z',
    ink: 'M183 46Q201 57 193 63Q193 55 184 53ZM214 87Q219 91 215 99L214 95L204 99ZM100 74Q103 67 118 74L110 74L116 79Z',
    bib: 'M58 86H256V240H65Z',
    back: 'M68 112L101 114Q128 128 120 147L117 143C110 163 116 178 98 181Q91 180 90 194Q75 194 72 210Z M183 99C179 126 195 143 205 144L203 140Q227 146 231 161L228 156L245 166V102Z M210 166C210 183 225 192 216 212Q229 224 247 213L245 179Z',
    collar:
      'M96 123Q106 130 126 133C151 138 149 157 142 173L142 168Q135 183 115 182L109 193Q102 200 98 186L101 176Q86 159 96 123Z M200 132Q230 157 235 169L235 185Q224 183 218 177L220 181Q203 173 204 158Z',
    spot: 'M109 126C125 136 119 146 111 150Q104 157 101 158L104 148L96 149L91 131Z M203 145Q219 150 219 161L211 153L210 158L202 153Z',
    snip: 'M147 80Q154 85 162 78Q167 83 170 94Q168 100 174 107L171 106Q179 111 176 115Q172 114 168 118L164 117L152 119L147 117Q142 120 133 116L138 115Q131 112 142 107L138 108Q150 98 147 80Z',
    lip: 'M136 116Q142 117 146 115L145 117Q150 116 152 119Q147 123 143 121L145 122Q138 122 136 116Z M167 119Q173 115 176 117L174 120Z',
  },
  {
    eyes: '#9db16d',
    ears: ['#b86842', '#362d35'],
    nose: '#db837f',
    cap: 'M52 9H257V92Q230 116 210 114L215 110Q201 114 194 109Q180 110 166 92Q160 84 158 70C143 75 154 95 139 99L142 95Q129 103 114 95L109 100L67 86Z',
    apricot:
      'M60 0H180Q182 25 173 40C165 48 168 60 164 64L162 60L155 75L155 70C141 82 147 95 133 103Q105 115 88 98L91 102L66 101Z M217 48C216 67 209 70 211 76L216 71L218 82Q226 72 247 76V49Z M179 87Q184 93 201 99L197 97Q215 101 209 109Q189 116 181 100Z',
    ink: 'M85 11Q93 52 116 53L112 49Q137 56 141 33L138 38Q151 22 142 9Z M105 83Q118 85 115 94Q106 97 100 103L103 99Q94 101 91 95Z M146 65Q142 58 149 51Q147 62 149 63Z',
    fleck: 'M176 33Q190 25 196 41L188 35L188 38L182 38Z M227 103Q218 107 217 102L226 99Z',
    bib: 'M60 107H250V239H60Z',
    back: 'M180 93Q207 136 205 148C200 161 218 166 210 186C229 201 241 197 251 192V99Z M61 159C83 161 110 172 112 196L106 191Q103 210 87 212L91 207L67 215Z',
    collar:
      'M189 132Q180 156 200 166L198 162Q205 177 229 176L237 146Z M85 174Q98 172 109 185L108 180L116 195L98 211L84 206Z',
    spot: 'M195 115L236 131L216 159C211 150 198 148 195 115Z',
    snip: 'M166 98C168 103 176 103 173 112L176 111Q178 118 170 118L172 116L165 117Q167 111 164 108Z',
    lip: 'M130 112Q133 108 138 112L136 115L131 116Z',
  },
  {
    eyes: '#8dbca0',
    ears: ['#393039', '#d38a55'],
    nose: '#e59491',
    cap: 'M70 19L165 7C179 32 143 36 145 58Q135 70 141 80L139 77C151 95 124 114 107 105L111 102Q87 108 71 88Z M204 18L253 21L241 73Q218 78 205 62L202 65Q189 53 204 18Z',
    apricot:
      'M91 22Q95 52 118 58L115 53Q129 59 138 41Q139 30 149 17Z M181 30C169 47 193 54 192 68Q193 87 210 94L206 91Q218 105 237 106L254 69L224 79Q208 61 216 41Z M90 87L107 98L104 96Q119 111 118 115L112 111Q103 113 96 108L92 103L87 106Z',
    fleck: 'M159 33Q161 27 165 29Q168 35 164 39L163 36L159 37Z',
    ink: 'M113 30Q107 40 115 44L125 36L120 38L124 31Z M223 83Q216 87 220 94L236 95L240 90Z',
    bib: 'M63 112C105 115 128 157 99 173Q88 186 70 170Z M201 177C217 166 236 164 257 173V246H216Z',
    back: 'M56 117L110 109Q117 155 100 167L101 162Q91 174 71 168Z M211 207Q210 183 233 185Q251 197 230 227Q215 224 211 207Z',
    collar: 'M100 122Q119 127 113 148L110 145L109 157L95 169Z',
    spot: 'M189 184Q178 185 179 192Q183 201 194 192L191 193Z',
    snip: '',
    lip: '',
  },
];
// 版本号属于花纹编号。编号决定全部毛色与几何，动画时钟不参与。
// 胸腹只用一种毛色，四档同色明暗用于颈下投影、胸毛和收边。旧编号永远是原白胸。
export const bibs = [
  { name: '白', shadow: '#958383', mid: '#eae2da', light: '#fffdf5', edge: '#d2c9c4' },
  { name: '浅橘', shadow: '#a35f39', mid: '#e9a664', light: '#ffd399', edge: '#ce843f' },
  { name: '狸棕', shadow: '#553c30', mid: '#98704f', light: '#bb9670', edge: '#77563e' },
  { name: '银灰', shadow: '#626775', mid: '#aab2be', light: '#d5dce4', edge: '#8892a0' },
  { name: '墨黑', shadow: '#171821', mid: '#353440', light: '#504d58', edge: '#292832' },
];
export const span = 1_000_000;
export const bibIndex = (n: number) => Math.floor(n / span);
export const code = (n: number): CalicoCode =>
  `HJ1-${String(n % span).padStart(6, '0')}${bibIndex(n) ? '-' + bibIndex(n) : ''}`;
export function parseCode(input: string) {
  const m = input.trim().match(/^(?:HJ1-)?(\d{6})(?:-([1-4]))?$/i);
  return m ? Number(m[1]) + Number(m[2] ?? 0) * span : null;
}
const palettes = [
  ['赤橘', '#302730', '#171820', '#ffbf83', '#c66532', '#78412e'],
  ['栗糖', '#513532', '#2b1e25', '#ffc783', '#c47b46', '#a75f37'],
  ['烟杏', '#726977', '#413d4b', '#ffd6a2', '#df9164', '#a86048'],
  ['奶油', '#afa7b3', '#767a8a', '#ffe7bf', '#e5ab88', '#ae7862'],
  ['琥珀', '#413439', '#211e29', '#ffcf83', '#dc883e', '#a85632'],
];
const styles = ['墨鼻', '分面', '雪肩', '花冠', '墨耳', '燕尾'];
const round = (x: number) => Math.round(x * 10) / 10;
export function generate(seed: number) {
  seed %= span;
  let state = seed + 19091;
  const random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const range = (a: number, b: number) => a + random() * (b - a),
    pick = <T>(xs: T[]) => xs[Math.floor(random() * xs.length)],
    coin = (p = 0.5) => random() < p;
  const family = pick([0, 1, 1, 2, 3, 4, 5]),
    shade = pick([0, 0, 1, 2, 3, 4]),
    [name, dark, ink, light, warm, toast] = palettes[shade];
  const mirror = coin(),
    swap = family !== 0 && coin(0.42),
    high = family === 2 || family === 3;
  const source = patterns[family < 3 ? family : family === 4 ? 0 : 1];
  // 以整块毛皮为单位变形。同一坐标使用同一位移，交错的轮廓仍然贴合。
  const shift = range(-12, 12),
    phase = range(0, 6.28),
    wave = range(3, 8),
    bias = range(-6, 5);
  function warp(d: string, scale = 1) {
    return d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, a, b) => {
      const x = Number(a),
        y = Number(b);
      const dx = shift + wave * Math.sin(y * 0.055 + phase) + 3 * Math.cos(x * 0.105 + y * 0.06);
      const dy = bias + 5 * Math.sin(x * 0.065 + phase) + 2 * Math.sin(x * 0.19 - y * 0.065);
      return `${round(x + dx * scale)} ${round(y + dy * scale)}`;
    });
  }
  // 闭合、不规则的斑块：用不同半径和倾角的曲线连接，不散布独立噪点。
  function island(x: number, y: number, w: number, h: number, angle = range(-0.8, 0.8)) {
    const count = 14,
      c = Math.cos(angle),
      s = Math.sin(angle),
      p = Array.from({ length: count }, (_, j) => {
        const t = (j * Math.PI * 2) / count;
        const radius = range(0.63, 1.22),
          u = w * radius * Math.cos(t),
          v = h * radius * Math.sin(t);
        return [x + c * u - s * v, y + s * u + c * v];
      });
    const mid = (j: number) => p[j].map((v, k) => round((v + p[(j + 1) % count][k]) / 2)).join(' ');
    return (
      'M' +
      mid(count - 1) +
      p.map(([x, y], i) => `Q${round(x)} ${round(y)} ${mid(i)}`).join('') +
      'Z'
    );
  }
  let black = warp(source.cap),
    orange = warp(source.apricot),
    isles = '',
    gold = '';
  if (family === 3) {
    black = island(112, 36, range(34, 60), range(32, 53)) + island(223, 76, 31, range(17, 43));
    orange =
      island(181, 30, range(32, 60), range(19, 40)) + island(102, 94, range(12, 25), range(11, 21));
  }
  if (family === 4) {
    black = warp('M54 3H260V83Q228 118 190 98Q154 88 141 61C111 58 126 107 94 109L57 91Z');
    orange = island(range(115, 175), 44, range(21, 42), range(16, 31)) + island(213, 96, 25, 14);
  }
  if (family === 5) {
    black =
      island(117, 57, range(38, 57), range(47, 63), -0.45) + island(193, 33, 36, range(13, 30));
    orange = island(202, 69, range(31, 50), range(26, 48)) + island(106, 45, 27, 18);
  }
  if (!high && coin(0.65))
    orange += island(range(98, 222), range(30, 62), range(10, 24), range(9, 22));
  const num = high ? 1 : 2 + Math.floor(random() * 3);
  for (let i = 0; i < num; i++) {
    const x = range(97, 223),
      y = range(29, 65);
    if (coin()) isles += island(x, y, range(4, 17), range(5, 13));
    else gold += island(x, y, range(5, 15), range(3, 12));
  }
  if (coin(0.58)) isles += island(pick([101, 216]), range(83, 102), range(7, 17), range(4, 11));
  if (coin(0.44)) gold += island(pick([110, 207]), range(96, 111), range(5, 15), range(4, 9));
  const bridge =
    family === 0
      ? warp(source.snip, 0.13)
      : family === 1 && coin(0.7)
        ? warp(source.snip, 0.22)
        : '';
  const lip =
    family === 0
      ? warp(source.lip, 0.12)
      : coin(0.38)
        ? island(pick([136, 181]), range(111, 118), range(2, 6), range(1.7, 4))
        : '';
  const white = high || coin(0.25);
  const body = white
    ? island(95, 148, 34, 43) + island(223, 191, 36, range(19, 42))
    : 'M55 92H262V250H55Z';
  const back =
    warp(source.back, 0.7) + island(pick([93, 227]), range(151, 216), range(15, 25), range(13, 32));
  const collar = white ? island(pick([108, 208]), 145, 19, 22) : warp(source.collar, 0.56);
  const spot = coin(0.7)
    ? warp(source.spot, 0.62)
    : island(pick([103, 214]), range(148, 181), 14, 24);
  const ears =
    family === 0
      ? [ink, coin(0.6) ? ink : toast]
      : [pick([dark, ink, warm, toast]), pick([dark, warm, ink])];
  const legs = [
    coin(white ? 0.16 : 0.52) ? pick([dark, warm, toast]) : '',
    coin(white ? 0.11 : 0.32) ? pick([dark, warm]) : '',
  ];
  if (mirror) {
    ears.reverse();
    legs.reverse();
  }
  const dash = [];
  let end = 0;
  while (end < 100) {
    const n = Math.round(range(5, 20));
    dash.push(n);
    end += n;
  }
  if (dash.length % 2) dash.push(30);
  return {
    seed,
    style: styles[family],
    name,
    shade,
    eyes: pick(['#90b9a1', '#b9b967', '#cfa653', '#a7be72', '#7fb6ac']),
    dark,
    ink,
    light,
    warm,
    toast,
    mirror,
    swap,
    black,
    orange,
    isles,
    gold,
    body,
    back,
    collar,
    spot,
    bridge,
    lip,
    legs,
    ears,
    tail: dash.join(' '),
    tip: coin(0.2) ? '#ffefd8' : coin(0.68) ? ink : toast,
    mode: family === 0 ? 0 : high ? 2 : 1,
  };
}
export type CalicoPattern = ReturnType<typeof generate>;

// 排除最近的主纹（同一只换胸腹不算新猫），碰撞时顺延，随机源恒定也能终止。
export function batch(count: number, skip: readonly number[] = []): number[] {
  const used = new Set(skip.map((n) => n % span));
  const result: number[] = [];
  while (result.length < count && used.size < span) {
    let n = Math.floor(Math.random() * span);
    while (used.has(n)) n = (n + 1) % span;
    used.add(n);
    const shade = generate(n).shade;
    const choices =
      shade === 3 || shade === 2 ? [0, 0, 0, 0, 1, 3, 3] : [0, 0, 0, 0, 0, 1, 1, 2, 4];
    result.push(n + span * choices[Math.floor(Math.random() * choices.length)]);
  }
  return result;
}
