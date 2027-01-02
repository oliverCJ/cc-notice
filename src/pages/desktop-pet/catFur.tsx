import { IrisDisk, type Tint } from './PetIris';
import { memo } from 'react';
import { Grain } from './catGrain';

// 耳壳和耳绒在同一关节内，保留原有耳朵宽度。底绒贴耳缘，较长的毛束只出现在耳窝下部。
function tint(color: string, target: string, t: number) {
  const rgb = (s: string, i: number) => parseInt(s.slice(i, i + 2), 16);
  return (
    '#' +
    [1, 3, 5]
      .map((i) =>
        Math.round(rgb(color, i) * (1 - t) + rgb(target, i) * t)
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
  );
}

// 原耳窝长弧保持完整。只在耳侧两个位置越出轮廓，按耳壳而不是耳窝的颜色提亮。
export const Ear = memo(function Ear({
  v,
  side = 0,
  edge,
}: {
  v: number;
  side?: number;
  edge?: string;
}) {
  const silver = v === 8,
    ginger = v === 6 || v === 7;
  const rim = silver ? '#b4bece' : ginger ? '#dc914e' : (edge ?? coats[v].ears[side]);
  const soft = silver ? '#fffdf6' : ginger ? '#ffe5b9' : v === 2 ? '#fff2e7' : '#ffebd4';
  const outside = silver
    ? 'M84 30Q80 27 79 21Q82 26 84 27Q81 21 82 16Q83 22 86 27ZM85 45Q81 43 79 36Q82 41 85 42Q81 34 81 30Q83 37 87 42ZM86 49Q83 47 82 44Q85 47 87 47Z'
    : ginger
      ? 'M80 27Q76 21 76 15Q78 19 80 20L79 10Q82 18 82 24ZM82 49Q77 44 75 34L80 41Q76 32 77 27Q82 37 85 45Z'
      : 'M75 25Q70 20 69 14Q72 20 74 20Q72 14 73 9Q74 16 77 22ZM79 45Q73 41 71 33Q74 39 78 41Q73 33 73 27Q76 37 81 43Z';
  const tips = silver
    ? 'M83 25Q80 21 80 17M85 39Q80 34 79 30M87 49Q81 45 80 41'
    : ginger
      ? 'M80 22Q77 18 77 13M81 38Q77 32 76 27M84 49Q79 45 77 40'
      : 'M74 22Q71 17 70 10M77 35Q73 29 71 23M80 46Q74 41 73 36';
  return (
    <g data-fur="ear" stroke="none" data-edge="soft">
      <path d={outside} fill={tint(rim, soft, 0.14)} opacity=".94" />
      <path d={tips} fill="none" stroke={tint(rim, soft, 0.36)} strokeWidth=".52" opacity=".82" />
      <g
        transform={
          silver ? 'translate(6 5) scale(.99 .94)' : ginger ? 'translate(4 2)' : 'translate(0 0)'
        }
      >
        <path
          d="M79 13Q92 16 106 35Q94 25 83 24Q91 29 97 37Q89 32 83 33Q94 38 99 46L89 43Q94 51 101 56L111 52Q108 38 101 30Q88 14 79 13Z"
          fill={tint(rim, soft, 0.62)}
          opacity=".42"
        />
        <path
          d="M81 24Q96 27 108 42Q99 37 93 36Q103 41 112 52L102 48Q108 53 110 57L98 64Q93 57 88 44L97 49Q89 39 83 35L94 39Q89 31 81 24Z"
          fill={soft}
          opacity=".68"
        />
        <path
          d="M82 19Q91 22 102 33M83 26Q94 29 103 39M85 33Q95 36 104 45M88 39Q99 42 106 50M92 47Q99 48 104 55"
          fill="none"
          stroke={tint(soft, '#ffffff', 0.66)}
          opacity=".65"
          strokeWidth=".73"
        />
        <path
          d="M89 47Q88 37 83 28Q92 36 95 46Q91 32 88 27Q99 37 102 49L101 42Q109 48 110 57L98 61Z"
          fill={soft}
          opacity=".59"
        />
        <path
          d="M95 50Q89 39 82 34M95 47Q92 36 86 30M100 50Q97 40 92 35M104 47Q101 37 95 32M97 56Q91 49 87 48"
          fill="none"
          stroke={soft}
          strokeWidth=".74"
          opacity=".87"
        />
      </g>
    </g>
  );
});
export function Tail({
  v,
  palette,
}: {
  v: number;
  palette?: { ink: string; light: string } | null;
}) {
  const silver = v === 8,
    ginger = v === 6 || v === 7;
  const light = silver
    ? '#fffffb'
    : ginger
      ? '#ffe3a4'
      : tint(palette?.light ?? coats[v].light, palette?.ink ?? coats[v].dark, 0.18);
  const dark = silver
    ? '#63748b'
    : ginger
      ? '#95481e'
      : tint(palette?.ink ?? coats[v].dark, '#1d1922', 0.42);
  const alpha = silver
    ? [0.29, 0.2, 0.38, 0.16, 0.44, 0.19]
    : ginger
      ? [0.15, 0.14, 0.22, 0.12, 0.29, 0.15]
      : [0.14, 0.17, 0.18, 0.17, 0.22, 0.17];
  return (
    <g data-flow="silk" data-fur="tail" data-variant={v} fillRule="nonzero" stroke="none">
      {alpha.map((opacity, i) => (
        <path key={i} data-part={'nap' + i} fill={i % 2 ? dark : light} opacity={opacity} />
      ))}
    </g>
  );
}

// 每款单独定义额斑、脸颊、发际、背部、环尾和虹膜，而非整头调色。
export const coats = [
  {
    name: '原生狸花',
    note: '橄榄绿眼 · 琥珀狸纹 · 双侧嘴斑',
    dark: '#483636',
    warm: '#d68a45',
    light: '#ffe2a6',
    iris: '#98aa5b',
    base: '#624334',
    tip: '#35282b',
    tail: '15 8 8 7 8 10 6 10 6 10 7 10',
    legs: ['', ''],
    ears: ['#654338', '#a76640'],
  },
  {
    name: '经典三花',
    note: '暖墨左脸 · 软杏右脸 · 白鼻梁',
    dark: '#494047',
    warm: '#da8857',
    light: '#ffcf90',
    iris: '#9dbd81',
    base: '#e69d69',
    tip: '#28262f',
    tail: '26 17 18 9 38 100',
    legs: ['#51454c', ''],
    ears: ['#40363e', '#d88956'],
  },
  {
    name: '奶油三花',
    note: '雾蓝灰 · 淡杏色 · 浅青绿眼',
    dark: '#9896a7',
    warm: '#e8ac88',
    light: '#ffe1be',
    iris: '#8ebdb4',
    base: '#b3afbb',
    tip: '#777989',
    tail: '16 16 11 9 21 8 18 88',
    legs: ['', '#efbc97'],
    ears: ['#e4b17c', '#9294a1'],
  },
  {
    name: '乌云三花',
    note: '蓝黑面罩 · 蜜桃眉斑 · 蜜金眼',
    dark: '#42404d',
    warm: '#d78854',
    light: '#ffcf8d',
    iris: '#e1b565',
    base: '#312832',
    tip: '#1e202a',
    tail: '34 7 18 7 35 90',
    legs: ['#32313e', '#2c2a35'],
    ears: ['#302f39', '#372833'],
  },
  {
    name: '雪白三花',
    note: '白色主调 · 异色双耳 · 花尾',
    dark: '#625562',
    warm: '#e5966a',
    light: '#ffda9b',
    iris: '#79b7ae',
    base: '#fff9f1',
    tip: '#453c45',
    tail: '21 23 8 11 20 10 16 80',
    legs: ['', ''],
    ears: ['#df8b4a', '#39363f'],
  },
  {
    name: '玳瑁白',
    note: '栗棕底 · 蜜杏云斑 · 白鼻梁与青玉眼',
    dark: '#553c3b',
    warm: '#c4774b',
    light: '#f6be87',
    iris: '#8fbd91',
    base: '#805342',
    tip: '#37292a',
    tail: '12 6 13 4 8 5 10 7 4 6 16 6 9 20',
    legs: ['#684847', ''],
    ears: ['#86513e', '#4b3437'],
  },
];
export const names = ['橘白', '全橘'];
export type Coat = (typeof coats)[number];
const n = (v: number) => Math.round(v * 10) / 10;
// 稳定的笔触：以额心、颧骨、胸骨为梳理轴，沿不同方向收尖；不在每帧重新抽样。
export function StudioDefs({ id, c }: { id: string; c: Coat }) {
  return (
    <>
      {Object.entries({
        ink: [c.dark, c === coats[5] ? '#342329' : c === coats[4] ? '#504857' : '#25212d'],
        sun: [c.light, c.warm],
        linen: ['#fffefb', '#ddd3cf'],
        socket: ['#442524', '#4d3128'],
        flash: ['#fff5cf', '#fff5cf'],
        bridge: ['#fffdf6', '#fffdf8'],
        shade: ['#4e3032', '#53302e'],
        mink: ['#fff8f1', '#c79f85'],
        light: ['#fffdf8', '#fffdf8'],
      }).map(([key, [a, b]]) => (
        <radialGradient
          key={key}
          id={id + key}
          cx={['ink', 'sun', 'linen'].includes(key) ? '.43' : '.5'}
          cy={['ink', 'sun', 'linen'].includes(key) ? '.29' : '.5'}
          r={['ink', 'sun', 'linen'].includes(key) ? '.75' : '.5'}
        >
          <stop stopColor={a} />
          <stop
            offset="1"
            stopColor={b}
            stopOpacity={['ink', 'sun', 'linen', 'mink'].includes(key) ? 1 : 0}
          />
        </radialGradient>
      ))}
      <radialGradient
        id={id + 'form'}
        gradientUnits="userSpaceOnUse"
        gradientTransform="translate(81 23) scale(158 130)"
        cx=".49"
        cy=".36"
        r=".63"
      >
        <stop stopColor="#fff8dd" stopOpacity=".12" />
        <stop offset=".54" stopColor="#fff6d7" stopOpacity="0" />
        <stop offset=".87" stopColor="#6e3d34" stopOpacity=".15" />
        <stop offset="1" stopColor="#452c32" stopOpacity=".36" />
      </radialGradient>
      <linearGradient id={id + 'lash'} x2="0" y2="1">
        <stop stopColor="#170f1f" stopOpacity=".84" />
        <stop offset=".55" stopColor="#3a2a24" stopOpacity="0" />
      </linearGradient>
      <linearGradient id={id + 'iris'} x2=".15" y2="1">
        <stop stopColor="#17242a" />
        <stop offset=".35" stopColor={c.iris} stopOpacity=".62" />
        <stop offset=".76" stopColor={c.iris} />
        <stop offset="1" stopColor="#fff0b2" />
      </linearGradient>
      <linearGradient id={id + 'noseShade'} x2=".16" y2="1">
        <stop stopColor="#ffd3bb" />
        <stop offset=".4" stopColor="#f29a8b" />
        <stop offset="1" stopColor="#a65659" />
      </linearGradient>
    </>
  );
}
// 给眼眶与鼻梁留出完整的浅色区，眉斑顺着眼尾向耳根收束。
const patches = [
  ['', ''],
  [
    'M64 18L138 8C175 19 152 45 146 59Q140 70 145 86L141 83C139 100 125 108 109 107L114 104Q89 108 66 90Z',
    'M161 8C152 34 175 46 176 65L174 61Q169 88 185 99L181 95Q209 110 246 87L251 13Z',
  ],
  [
    'M184 14C146 22 153 49 177 54Q209 60 209 86L210 81Q224 104 246 94V21Z M69 70Q92 57 107 70Q121 83 105 93Q91 101 68 94Z',
    'M68 12H159Q140 22 148 38Q155 52 135 61L137 58Q123 68 105 59Q87 54 71 77Z M199 81C216 61 244 74 248 95L245 113Q221 113 207 102L213 103Z',
  ],
  [
    'M63 8H263V108Q228 125 205 116L211 115Q181 116 171 97C161 83 165 68 159 62Q153 71 152 84Q145 111 115 111L121 108Q97 116 68 110Z',
    'M167 21Q186 29 182 44C180 56 188 64 201 62L197 60Q213 61 225 72Q223 44 203 27Z M73 89Q100 90 113 106L108 104Q98 112 76 109Z',
  ],
  [
    'M179 17C176 38 193 54 220 55L215 52Q232 57 246 49V8Z',
    'M64 13H149C145 25 142 45 121 52L125 48Q107 57 82 58Z M210 99C220 91 241 84 247 87L236 108Q219 111 210 99Z',
  ],
  [
    'M54 8H256V86C242 105 211 114 194 106L199 106C176 99 174 90 169 76Q167 64 158 54C150 63 150 80 144 90L145 84Q133 110 101 108L106 105Q84 104 65 94Z',
    'M74 15H145Q157 33 143 46L146 40Q137 54 121 54C105 54 102 65 86 69L91 64Q74 70 65 65Z M183 19C179 34 200 36 205 53Q202 48 196 47Q206 65 225 67L221 63Q239 69 252 88V23Z M183 100Q199 96 206 88Q217 79 243 85L240 103Q219 113 202 109L207 107Q192 107 183 100Z',
  ],
];
export function MaskPattern({ id, v }: { id: string; v: number }) {
  const c = coats[v];
  return (
    <g data-pattern={v}>
      <path d={patches[v][0]} fill={v === 2 ? c.dark : `url(#${id}ink)`} />
      <path d={patches[v][1]} fill={`url(#${id}sun)`} />
      {v === 5 && (
        <g>
          <path
            d="M122 26Q142 36 121 51Q133 49 129 55C154 44 140 36 153 23Z M200 31Q212 52 220 53L213 43Q223 48 228 60Q225 42 211 30Z M217 84Q217 95 198 103Q219 100 228 88L224 97L238 83Z"
            fill={c.dark}
            opacity=".58"
          />
          <path
            d="M101 45Q112 32 124 34Q114 37 111 46L111 40Z M152 28Q154 42 147 49Q156 44 158 35L160 42Q164 33 161 27Z M172 47Q183 51 182 61Q177 59 172 47Z M87 89Q98 95 109 96Q94 99 85 97Z"
            fill={c.warm}
            opacity=".88"
          />
          <path
            d="M111 40Q122 34 133 37Q124 40 121 45L122 41Z M202 103Q210 102 220 95Q214 104 202 103Z M209 40Q217 41 222 49L212 45Z"
            fill={c.light}
            opacity=".77"
          />
        </g>
      )}
      {v === 1 && (
        <path
          d="M181 31Q200 46 197 59L194 51L192 57Q191 44 181 31M201 36Q216 43 218 58Q211 46 201 45Z"
          fill="#bd7142"
          opacity=".4"
        />
      )}
    </g>
  );
}
export function FaceLight({ id, v }: { id: string; v: number }) {
  const p = (key: string) => `url(#${id + key})`;
  return (
    <>
      <ellipse cx="153" cy="44" rx="57" ry="31" fill={p('flash')} opacity=".19" />
      {[-1, 1].map((side) => (
        <g key={side} transform={side === 1 ? 'translate(320 0) scale(-1 1)' : undefined}>
          <ellipse cx="126" cy="85" rx="30" ry="26" opacity=".42" fill={p('socket')} />
          <path
            d="M95 82Q113 53 139 70L143 77Q119 60 95 82"
            fill="#ffe4bd"
            opacity={v < 0 ? 0.16 : v === 3 || v === 5 ? 0.22 : 0.37}
          />
          <path
            d="M89 100Q111 115 139 98L132 105L141 102Q122 118 88 103"
            fill="#ffefe0"
            opacity={v < 0 ? 0.16 : 0.44}
          />
          <ellipse
            cx="144"
            cy="99"
            rx="8.5"
            ry="21"
            transform="rotate(19 144 99)"
            fill={p('shade')}
            opacity=".16"
          />
          <ellipse cx="109" cy="119" rx="28" ry="21" fill={p('light')} opacity=".39" />
        </g>
      ))}
      <ellipse
        cx="160"
        cy="94"
        rx="10"
        ry="25"
        fill={p('light')}
        opacity={v === -1 ? 0.05 : v < 0 ? 0.29 : 0.58}
      />
      <Grain v={v} />
    </>
  );
}
export function Iris({ id, tint }: { id: string; tint: Tint }) {
  return (
    <g>
      <IrisDisk r={20} fill={`url(#${id}iris)`} tint={tint} />
      {[0, 1].map((j) => (
        <path
          key={j}
          d={Array.from({ length: 38 }, (_, i) => {
            const a = (Math.PI * (i + j * 0.53)) / 19;
            const l = 8 + ((i * 13) % 5);
            return `M${n(l * Math.cos(a))} ${n(l * Math.sin(a))}L${n(18 * Math.cos(a + 0.038))} ${n(17 * Math.sin(a + 0.038))}`;
          }).join('')}
          fill="none"
          stroke={j ? (tint?.[0] ?? '#fff6bd') : (tint?.[3] ?? '#433222')}
          strokeWidth=".53"
          opacity=".26"
        />
      ))}
      <path d="M-20 2Q-3 16 19 5Q10 21 -12 14Z" fill="#fff3c3" opacity=".19" />
    </g>
  );
}
export function Muzzle({ id }: { id: string }) {
  return (
    <>
      {[-1, 1].map((side) => (
        <g key={side} transform={side === 1 ? 'translate(320 0) scale(-1 1)' : undefined}>
          <ellipse cx="143" cy="119" rx="21" ry="13" fill={`url(#${id}shade)`} opacity=".38" />
          <ellipse cx="143" cy="116" rx="18" ry="12" fill={`url(#${id}light)`} opacity=".79" />
          {[0, 1, 2, 3, 4, 5].map((k) => (
            <circle
              key={k}
              cx={134 + 5 * (k % 3) + (k > 2 ? 2 : 0)}
              cy={113 + Math.floor(k / 3) * 4 + Math.sin(k) * 1.6}
              r=".77"
              fill="#82523a"
              opacity=".64"
            />
          ))}
        </g>
      ))}
    </>
  );
}
export function Brisket({
  id,
  v,
  highlight = '#fffdfa',
}: {
  id: string;
  v: number;
  highlight?: string;
}) {
  return (
    <g>
      <ellipse cx="160" cy="146" rx="58" ry="35" fill={`url(#${id}shade)`} opacity=".43" />
      {[0, 1, 2].map((i) => (
        <g
          key={i}
          transform={`translate(${i * 13} ${i * 29}) scale(${1 - i * 0.081} ${1 - i * 0.09})`}
        >
          <path
            d="M115 146Q134 166 161 164L151 160Q183 166 203 146Q194 165 180 170L184 165Q165 177 146 172L152 175Q122 168 115 146"
            fill="#936850"
            opacity=".084"
          />
          <path
            d="M112 140Q132 155 148 155L142 151Q170 165 204 140Q197 152 183 160L187 155Q161 169 143 162L147 166Q120 158 112 140"
            fill={highlight}
            opacity=".32"
          />
        </g>
      ))}
      <Grain v={v} body />
    </g>
  );
}
