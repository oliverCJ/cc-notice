import type { GingerCoat } from './petCoat';
// 短毛从锁骨向胸骨聚拢，在两侧前臂上方朝外散开。笔触在模型创建前合并，呼吸只更新整组变换。
const strands = Array.from({ length: 4 }, (_, i) => {
  let seed = i + 91;
  const r = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const p = (n: number) => n.toFixed(1);
  return Array.from({ length: 135 }, () => {
    const x = (r() - 0.5) * 134,
      edge = Math.abs(x) / 66;
    const y = 156 + r() * (60 - 35 * edge * edge),
      dx = (x / 66) * (2 + 6 * r()) + (r() - 0.5) * 2,
      dy = (1.5 + r() * 4) * (1 - 0.55 * edge);
    return `M${p(160 + x)} ${p(y)}q${p(dx * 0.35)} ${p(dy * 0.65)} ${p(dx)} ${p(dy)}l${p(-dx * 0.68)} ${p(-dy * 0.76)}Z`;
  }).join('');
});
const hem =
  'M84 173Q98 181 103 181L100 178Q112 181 121 190L119 186Q128 194 130 196L128 192Q137 198 143 208L142 203Q147 210 154 212L152 208Q158 213 164 214L163 211Q172 211 179 203L177 208Q188 198 192 191L191 196Q201 184 208 183L206 186Q215 180 236 171Q230 148 209 144H108Q93 147 84 173Z';
type RestCoat = GingerCoat | 'silver' | 'calico';
type Chest = { light: string; mid: string; shadow: string; edge: string };
// 亮部、中间色、暗部与两级颌影。花卷的自定义胸色直接继承图鉴，不覆盖旧编号。
const palette: Record<RestCoat, readonly string[]> = {
  silver: ['#fffefb', '#efeff1', '#75798a', '#555662', '#838493'],
  calico: ['#fffdf7', '#f6eee4', '#977762', '#745549', '#9c7865'],
  orangeWhite: ['#fffdf6', '#f6e9da', '#ae8265', '#6e3d27', '#8d542d'],
  golden: ['#fff1d8', '#efd1a6', '#a66732', '#6e3d27', '#8d542d'],
  orangeTabby: ['#ffe2af', '#f4bd78', '#a75423', '#6e3d27', '#8d542d'],
};
export function RestFur({ id, coat, bib }: { id: string; coat: RestCoat; bib?: Chest }) {
  const [lit, mid, tone, jaw, edge] = bib
    ? [bib.light, bib.mid, bib.shadow, bib.shadow, bib.edge]
    : palette[coat];
  const paint = (k: string) => `url(#${id + k})`;
  return (
    <>
      <defs>
        <clipPath id={id + 'shoulderClip'}>
          <path data-part="chestTuft" />
        </clipPath>
        <path data-part="chestRim" fill="none" />
      </defs>
      <g data-part="restWindow" data-clip={paint('shoulderClip')}>
        <g data-part="restFur" opacity="0" stroke="none">
          <defs>
            <radialGradient id={id + 'restMilk'} cx=".5" cy=".50" r=".5">
              <stop stopColor={lit} />
              <stop offset=".49" stopColor={mid} />
              <stop offset=".77" stopColor={mid} stopOpacity=".46" />
              <stop offset="1" stopColor={mid} stopOpacity="0" />
            </radialGradient>
            <radialGradient id={id + 'underJaw'} r=".5">
              <stop stopColor={jaw} stopOpacity=".64" />
              <stop offset=".6" stopColor={edge} stopOpacity=".42" />
              <stop offset="1" stopColor={tone} stopOpacity="0" />
            </radialGradient>
            <linearGradient id={id + 'fringe'} x1="0" y1="0" x2="0" y2="1">
              <stop stopColor={lit} stopOpacity="0" />
              <stop offset=".45" stopColor={lit} stopOpacity=".30" />
              <stop offset=".76" stopColor={lit} stopOpacity=".19" />
              <stop offset="1" stopColor={mid} stopOpacity=".08" />
            </linearGradient>
          </defs>
          <ellipse cx="160" cy="179" rx="83" ry="49" fill={paint('restMilk')} />
          <ellipse cx="160" cy="201" rx="43" ry="21" fill={paint('restMilk')} />
          <path d={hem} fill={paint('fringe')} />
          <ellipse cx="160" cy="162" rx="77" ry="25" fill={paint('underJaw')} />
          <path
            d="M103 167Q129 178 158 176L151 174Q178 177 211 167Q194 181 174 181L180 179Q150 186 123 177L130 181Q110 176 103 167"
            fill={tone}
            opacity=".1"
          />
          <path
            d="M114 176Q141 187 149 183L147 181Q174 186 199 176Q187 185 171 187L179 187Q155 193 138 186L141 189Q122 184 114 176"
            fill={lit}
            opacity=".39"
          />
          <path
            d="M121 183Q144 192 154 190L151 188Q175 192 196 183Q185 191 169 192L174 193Q160 197 145 192L148 195Q127 189 121 183"
            fill={tone}
            opacity=".06"
          />
          {[false, true].map((flipped) => (
            <g
              key={String(flipped)}
              transform={flipped ? 'translate(320 0) scale(-1 1)' : undefined}
            >
              <path
                d="M104 187Q119 191 131 203L127 201Q133 207 142 211Q131 209 121 201L123 204Q115 194 104 187"
                fill={tone}
                opacity=".13"
              />
              <path
                d="M90 176Q109 185 120 191L114 184Q129 192 134 199L132 194Q141 201 149 210L145 202L156 211Q149 211 137 205L141 210Q127 202 124 196L126 201Q112 190 106 189L111 194Q97 186 90 176"
                fill={lit}
                opacity=".13"
              />
              <path
                d="M101 181Q109 187 117 190M107 188Q115 191 121 196M119 190Q126 193 132 201M124 198Q132 201 137 207M134 199Q140 207 145 208M141 209Q147 214 153 215"
                stroke={lit}
                opacity=".26"
                strokeWidth=".72"
                fill="none"
              />
            </g>
          ))}
          {strands.map((d, i) => (
            <path
              key={i}
              d={d}
              fill={i < 2 ? tone : (bib?.light ?? '#fffaf0')}
              stroke={i < 2 ? tone : (bib?.light ?? '#fffaf0')}
              strokeWidth={i % 2 ? 0.36 : 0.52}
              opacity={[0.085, 0.072, 0.17, 0.13][i]}
            />
          ))}
        </g>
      </g>
    </>
  );
}
