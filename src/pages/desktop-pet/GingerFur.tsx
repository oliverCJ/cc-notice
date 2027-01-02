import { IrisDisk, type Tint } from './PetIris';
import type { GingerCoat } from './petCoat';
export const looks: Record<
  GingerCoat,
  {
    fur: string[];
    body: string[];
    bib: string[];
    eye: string[];
    tip: string;
    edge: string;
    mark: string;
  }
> = {
  orangeWhite: {
    fur: ['#fff0ce', '#ffd79a', '#edaa62', '#c7763c', '#9b5535'],
    body: ['#fff4de', '#f5c285', '#da884a', '#9f532b'],
    bib: ['#fffefa', '#fffaf1', '#f0e3d4', '#d8baa0'],
    eye: ['#f5db92', '#cbaa5a', '#936730', '#41281d'],
    tip: '#fff1d7',
    edge: '#a76740',
    mark: '#913f20',
  },
  orangeTabby: {
    fur: ['#ffe1a6', '#ffc477', '#ec9d4e', '#c5662e', '#934321'],
    body: ['#ffe1a8', '#f4b865', '#d7813e', '#934120'],
    bib: ['#fff1cc', '#ffe3a8', '#f8c37a', '#d98742'],
    eye: ['#f6de93', '#c0ad57', '#85612f', '#402a1a'],
    tip: '#91431f',
    edge: '#98502e',
    mark: '#873514',
  },
  golden: {
    fur: ['#ffedca', '#f4cc90', '#e4ac66', '#c28a4d', '#895831'],
    body: ['#fff2d1', '#f0c389', '#c98e52', '#7b4b30'],
    bib: ['#fff9e9', '#fceacb', '#ebc795', '#b37747'],
    eye: ['#ecdf94', '#acbb68', '#68804e', '#26352d'],
    tip: '#4d352a',
    edge: '#845839',
    mark: '#603319',
  },
};
const mirror = 'translate(320 0) scale(-1 1)';
// 少量顺毛笔触按颜色合并，以免头部运动时逐根重排。
const hair = (count: number, seed: number, make: (r: () => number) => string) => {
  let n = seed;
  const r = () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
  return Array.from({ length: count }, () => make(r)).join('');
};
const f = (x: number) => x.toFixed(1);
const crown = [0, 1, 2].map((i) =>
  hair(160, 510 * i + 3, (r) => {
    const x = 160 + (r() - 0.5) * 177,
      y = 23 + r() * 81,
      dx = (x - 160) * 0.075 * (0.4 + r()),
      dy = 2 + r() * 6;
    return `M${f(x)} ${f(y)}q${f(dx * 0.56)} ${f(-dy * 0.36)} ${f(dx)} ${f(-dy)}`;
  })
);
const cheek = [0, 1].map((i) =>
  hair(115, 104 * i + 7, (r) => {
    const x = 85 + r() * 64,
      y = 88 + r() * 43;
    return `M${f(x)} ${f(y)}q-3 1 -${f(3 + r() * 7)} ${f((y - 105) * 0.17)}`;
  })
);
const nap = [0, 1].map((i) =>
  hair(196, 17 + i, (r) => {
    const x = 65 + r() * 190,
      y = 137 + r() * 90;
    return `M${f(x)} ${f(y)}l${f((x - 160) * 0.058)} ${f(1.3 + r() * 6)}`;
  })
);
export function Pigment({ id, coat }: { id: string; coat: GingerCoat }) {
  const c = looks[coat],
    gold = coat === 'golden';
  return (
    <>
      {Object.entries({
        fur: c.fur,
        coat: c.body,
        milk: c.bib,
        eye: c.eye,
        glass: ['#3d443e', '#212624', '#111515', '#0c1010'],
        shell: ['#f9dbc3', '#efb69e', '#d98d76', '#a45946'],
        rose: ['#ffc0a9', '#eb9984', '#cf7567', '#a14b47'],
        chin: ['#fffdf4', '#fff6df', '#f5dec2', '#dbaf87'],
      }).map(([k, colors]) => (
        <radialGradient
          key={k}
          id={id + k}
          cx={k === 'glass' ? '.44' : '.5'}
          cy={
            k === 'eye'
              ? '.96'
              : k === 'glass'
                ? '.02'
                : k === 'fur'
                  ? '.82'
                  : k === 'coat'
                    ? '.76'
                    : '.4'
          }
          r={k === 'eye' ? '.96' : k === 'fur' || k === 'coat' ? '.87' : '.7'}
        >
          {colors.map((v, i) => (
            <stop key={i} offset={i / (colors.length - 1)} stopColor={v} />
          ))}
        </radialGradient>
      ))}
      {Object.entries({
        dawn: ['#fffbea', '#fff0cb'],
        warm: ['#fff9ed', '#fff8e1'],
        shadow: ['#67351e', '#683c26'],
        suede: ['#fdf4df', '#f4dab6'],
      }).map(([k, colors]) => (
        <radialGradient id={id + k} key={k} r=".5">
          <stop stopColor={colors[0]} />
          <stop offset=".56" stopColor={colors[1]} stopOpacity=".68" />
          <stop offset="1" stopColor={colors[1]} stopOpacity="0" />
        </radialGradient>
      ))}
      <linearGradient id={id + 'cap'} x2="0" y2="1">
        <stop stopColor={gold ? '#62402a' : c.edge} stopOpacity={gold ? 0.37 : 0.22} />
        <stop offset=".94" stopColor={c.mark} stopOpacity="0" />
      </linearGradient>
      <linearGradient id={id + 'tailPaint'} x1=".16" y1="1" x2=".7" y2="0">
        <stop stopColor={c.body[3]} />
        <stop offset=".52" stopColor={c.fur[2]} />
        <stop offset=".76" stopColor={c.fur[1]} />
        <stop offset=".93" stopColor={gold ? '#9a6c44' : c.fur[2]} />
        <stop offset="1" stopColor={c.tip} />
      </linearGradient>
    </>
  );
}
export function FaceFur({ id, coat }: { id: string; coat: GingerCoat }) {
  const c = looks[coat],
    gold = coat === 'golden',
    white = coat === 'orangeWhite';
  const p = (s: string) => `url(#${id + s})`;
  return (
    <>
      <path d="M63 18H257V97Q218 55 174 74L160 90L146 74Q103 56 63 97Z" fill={p('cap')} />
      <ellipse
        cx="160"
        cy="132"
        rx="105"
        ry="50"
        fill={p('warm')}
        opacity={white ? 1 : gold ? 0.91 : 0.55}
      />
      {white && (
        <path
          d="M68 115Q108 120 130 107C148 102 148 80 160 62C173 80 171 102 190 107Q213 119 252 115V165H68"
          fill="#fff9ee"
        />
      )}
      <path
        d="M62 98Q90 99 117 109L111 106Q147 111 160 100Q175 111 209 106L204 109Q228 101 257 98V160H62Z"
        fill={p('suede')}
        opacity={white ? 0.18 : gold ? 0.65 : 0.4}
      />
      {[0, 1].map((side) => (
        <g key={side} transform={side ? mirror : undefined}>
          <path
            d="M68 63Q91 72 111 66Q94 75 80 78L92 79Q83 86 65 86M64 92Q86 88 109 94Q89 94 77 101L84 99L70 109M71 115Q92 102 115 104L103 107Q84 111 76 120"
            fill={c.mark}
            opacity={gold ? 0.12 : 0.48}
          />
          <path
            d="M82 106Q100 94 122 98Q104 101 97 106L100 103Q92 104 82 106"
            fill={c.mark}
            opacity=".28"
          />
          <ellipse cx="126" cy="82" rx="33" ry="24" fill={p('shadow')} opacity=".32" />
          <path
            d="M93 78Q117 52 141 67L134 62Q148 66 151 78L145 72Q123 59 93 78"
            fill="#fff3ca"
            opacity=".24"
          />
          <path d="M103 89Q120 111 140 95Q122 115 103 89" fill="#fff5d7" opacity=".84" />
          <path
            d="M119 22Q138 37 141 55Q131 42 124 40L129 41Q117 32 110 30M136 18Q148 24 152 54L149 49L151 62Q145 46 136 39L143 43Q141 32 136 18M147 27L154 39L157 59L154 55Z"
            fill={c.mark}
            opacity={gold ? 0.38 : 0.61}
          />
          <path
            d="M127 30Q139 35 144 57M145 28L150 46M151 39L154 54"
            stroke="#fff0c5"
            opacity=".43"
            strokeWidth="1.2"
            fill="none"
          />
          <ellipse
            cx="143"
            cy="62"
            rx="12"
            ry="22"
            transform="rotate(-11 143 62)"
            fill={p('dawn')}
            opacity=".37"
          />
          {cheek.map((d, i) => (
            <path
              key={i}
              d={d}
              fill="none"
              stroke={i ? '#fff5dc' : c.edge}
              opacity={i ? 0.14 : 0.09}
              strokeWidth=".54"
            />
          ))}
        </g>
      ))}
      <path
        d="M154 18Q159 25 160 43Q163 24 168 20Q166 40 164 47L162 45L160 75L158 54L156 56Z"
        fill={c.mark}
        opacity=".7"
      />
      <path
        d="M154 49Q160 64 159 79L156 59M164 45Q161 62 162 75L166 56"
        fill={c.mark}
        opacity=".3"
      />
      {crown.map((d, i) => (
        <path
          key={i}
          d={d}
          fill="none"
          stroke={i === 0 ? c.mark : i === 1 ? '#ffe9bf' : '#fff7e7'}
          opacity={i === 0 ? 0.105 : 0.125}
          strokeWidth={i === 1 ? '.64' : '.43'}
        />
      ))}
      <ellipse cx="160" cy="101" rx="22" ry="17" fill={p('shadow')} opacity={white ? 0.12 : 0.26} />
    </>
  );
}
export function CoatNap({ coat }: { coat: GingerCoat }) {
  return (
    <>
      {nap.map((d, i) => (
        <path
          key={i}
          d={d}
          stroke={i ? '#fff4d8' : looks[coat].mark}
          strokeWidth=".58"
          fill="none"
          opacity={i ? 0.22 : 0.1}
        />
      ))}
    </>
  );
}
export function JuziEye({ id, side, tint }: { tint: Tint; id: string; side: -1 | 1 }) {
  const p = (k: string) => `url(#${id + k})`;
  return (
    <g transform={`translate(${160 + 32.5 * side} 84)`}>
      <g data-part={side < 0 ? 'eyeL' : 'eyeR'}>
        <g transform={`scale(${-side} 1)`}>
          <g data-part="openEye" clipPath={p('lids')}>
            <path
              d="M-21 -9Q-20 -8 -17 -10C-7 -19 7 -18 14 -11Q18 -7 18 4L19 10L15 9C4 19 -17 17 -19 -5Z"
              fill="#241c18"
            />
            <g clipPath={p('orb')}>
              <IrisDisk r={21} fill={p('eye')} tint={tint} />
              {Array.from({ length: 21 }, (_, i) => (
                <path
                  key={i}
                  d={`M0 ${10 + (i % 4)}l.4 6`}
                  transform={`rotate(${i * 9 - 90})`}
                  stroke={i % 3 ? (tint?.[0] ?? '#ffef9f') : (tint?.[3] ?? '#474218')}
                  opacity=".35"
                  strokeWidth=".65"
                />
              ))}
              <g transform={`scale(${-side} 1)`}>
                <g
                  data-part="pupil"
                  data-testid={
                    side < 0 ? 'desktop-pet-canvas-eye-left' : 'desktop-pet-canvas-eye-right'
                  }
                >
                  <g data-part="pupilScale">
                    <ellipse rx="12.4" ry="13.3" cy="-1.6" fill={p('glass')} />
                    <path d="M-11 -4Q-6 -17 8 -10L5 -6Q1 -8 -3 -5Z" fill="#677974" opacity=".36" />
                    <ellipse cx="-5.4" cy="-7.1" rx="2.38" ry="2.03" fill="#fffef4" />
                    <circle cx="-1.4" cy="-9.2" r="1.15" fill="#fff" />
                    <circle cx="6.6" cy="6.9" r="1.05" fill="#fff5cb" opacity=".72" />
                  </g>
                </g>
              </g>
              <path d="M-22 -5Q-3 -14 21 2V-23H-22Z" fill={tint?.[4] ?? '#221a15'} opacity=".31" />
            </g>
            <path d="M-21 -10Q-9 -20 7 -15Q-7 -17 -21 -8" fill="#352019" />
            <path
              d="M-14 6Q-8 16 6 13"
              stroke={tint?.[0] ?? '#fff5bc'}
              strokeWidth="1.2"
              opacity=".58"
              fill="none"
            />
          </g>
          <path
            data-part="closedEye"
            opacity="0"
            d="M-17 0Q-2 12 16 2"
            stroke="#38261e"
            strokeWidth="3.15"
            fill="none"
          />
          <path
            data-part="brow"
            opacity="0"
            d="M-11 -21Q-3 -21 8 -17"
            stroke="#834d2e"
            strokeWidth="2.2"
            fill="none"
          />
        </g>
      </g>
    </g>
  );
}
export function Pads({ id }: { id: string }) {
  const p = (k: string) => `url(#${id + k})`;
  return (
    <>
      <ellipse cx="160" cy="130" rx="45" ry="14" fill={p('shadow')} opacity=".25" />
      <ellipse cx="160" cy="136" rx="32" ry="14" fill={p('warm')} />
      {[0, 1].map((i) => (
        <g key={i} transform={i ? mirror : undefined}>
          <ellipse cx="143" cy="117" rx="31" ry="17" fill={p('warm')} />
          <ellipse cx="145" cy="117" rx="23" ry="14" fill={p('warm')} opacity=".8" />
          <path
            d="M116 117Q123 109 140 110L135 112L139 111Q128 111 116 117M128 127Q142 124 149 123Q138 127 128 127"
            fill="#ae825b"
            opacity=".24"
          />
          <path
            d="M145 91Q148 104 154 108L146 105L142 107Q151 99 145 91Z"
            fill="#875332"
            opacity=".23"
          />
        </g>
      ))}
    </>
  );
}
