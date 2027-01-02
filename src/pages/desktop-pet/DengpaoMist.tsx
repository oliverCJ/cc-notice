// 雾银：柔化眼周，白鼻梁上端细窄，向两侧嘴垫铺开。所有光影随原面纹层转动。
export const mistColors = {
  snow: ['#fffefa', '#faf9f6', '#eeeae6', '#cfcbca'],
  ruff: ['#fffffc', '#fffcf8', '#f7f6f4', '#e2dfdd', '#b4b1b3'],
  coat: ['#fffefa', '#f5f3ef', '#d7d4d1', '#a6a3a5'],
  fur: ['#bcb1a7', '#d2c9bf', '#f3eee8', '#dad7d4'],
  plume: ['#e5dfd7', '#cfc6bc', '#b1a7a0', '#867d7b'],
  ear: ['#f8e8db', '#e8c7bb', '#c49d96', '#8d7877'],
  nose: ['#ffd8d6', '#eba2ab', '#ba717d'],
};
const tufts = Array.from({ length: 46 }, (_, i) => {
  const x = 83 + ((i * 13) % 62),
    y = 62 + ((i * 11) % 43);
  return `M${x} ${y}q-4 3 -${4 + (i % 9)} ${i % 7}`;
}).join('');
export function MistFace({ id }: { id: string }) {
  const paint = (k: string) => `url(#${id + k})`;
  return (
    <>
      <defs>
        {[
          ['mistEye', '#655b56'],
          ['mistIvory', '#fffef9'],
          ['mistRoot', '#786a64'],
        ].map(([k, c]) => (
          <radialGradient key={k} id={id + k} r=".5">
            <stop stopColor={c} />
            <stop offset=".52" stopColor={c} stopOpacity=".59" />
            <stop offset="1" stopColor={c} stopOpacity="0" />
          </radialGradient>
        ))}
      </defs>
      <ellipse cx="160" cy="34" rx="94" ry="51" fill={paint('mistRoot')} opacity=".48" />
      {[0, 1].map((i) => (
        <g key={i} transform={i ? 'translate(320 0) scale(-1 1)' : undefined}>
          <path
            d="M84 75Q103 68 118 44Q125 34 146 36L155 75Q155 107 139 111L143 107Q105 124 84 102L97 104Q81 94 84 75"
            fill={paint('mistEye')}
            opacity=".8"
          />
          <ellipse cx="130" cy="85" rx="39" ry="38" fill={paint('mistRoot')} opacity=".69" />
          <path
            d="M104 76Q112 56 138 59L131 63Q152 60 151 89L145 84Q139 90 116 89Z"
            fill="#816f63"
            opacity=".14"
          />
          <path
            d="M129 30Q141 44 141 58L137 54L142 66Q135 58 129 30M144 36Q150 45 152 66L148 59L147 64Z"
            fill="#706157"
            opacity=".26"
          />
          <path
            d="M107 92Q127 104 141 94L137 97Q126 106 111 100L114 101Z"
            fill="#655c5b"
            opacity=".24"
          />
          <path d={tufts} stroke="#fffbef" fill="none" opacity=".21" strokeWidth=".78" />
          <ellipse cx="110" cy="117" rx="50" ry="22" fill={paint('mistIvory')} />
        </g>
      ))}
      <path
        d="M92 125Q131 112 143 97L141 101Q151 89 151 72L153 75Q153 52 160 42Q166 52 167 77L169 71Q169 89 180 101L177 96Q193 115 230 123L211 151H99Z"
        fill={paint('snow')}
      />
      <ellipse cx="160" cy="77" rx="14" ry="40" fill={paint('mistIvory')} />
    </>
  );
}
