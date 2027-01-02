import { IrisDisk, useIris, palettes } from './PetIris';
import { useId } from 'react';
import { PetDesk } from './PetDesk';
import type { DengpaoCoat } from './petCoat';

import { MistFace, mistColors } from './DengpaoMist';
const sides = [-1, 1] as const;
const mirror = (side: number) => (side < 0 ? undefined : 'translate(320 0) scale(-1 1)');
const head =
  'M83 76C87 47 116 27 147 27L144 24Q153 23 161 27L158 22Q168 23 174 28C214 31 234 52 238 77L242 72Q245 79 244 87L248 84Q249 94 244 104L250 101Q246 114 235 121L240 120Q228 132 210 135L215 136Q195 145 177 144Q159 149 143 144Q123 145 104 136L109 135Q91 132 80 120L85 121Q73 113 70 101L76 104Q71 94 72 84L76 87Q75 78 78 72Z';
const scarf =
  'M99 81Q71 99 64 132L71 126Q56 147 60 165L66 157Q59 182 76 193L75 182Q85 202 109 203L105 195Q125 215 146 211L143 205Q154 216 161 218Q173 211 177 204L176 210Q199 206 214 195L210 203Q238 196 245 177L244 187Q261 173 253 147L261 156Q261 138 250 123L256 126Q247 99 220 83Z';
const torso =
  'M107 112C76 124 50 163 56 195L60 191C57 218 84 224 112 222Q160 228 212 222C239 221 265 210 261 184L265 187Q260 145 219 115Z';
const eye = 'M-18 -6C-10 -13 6 -11 14 -2Q18 3 14 9C2 16 -14 10 -18 -6Z';
const lip = 'M148 123Q155 124 160 119Q165 124 172 123';
// 同色毛丝合并到一条路径，动画只移动整个面纹层。
const forehead = [0, 1].map((group) =>
  Array.from({ length: 65 }, (_, i) => {
    if (Number(i % 4 !== 0) !== group) return '';
    const x = 106 + ((i * 37) % 106);
    return `M${x} ${24 + ((i * 17) % 32)}l${(160 - x) * 0.06} ${4 + (i % 8)}`;
  }).join('')
);
const earHair = Array.from(
  { length: 11 },
  (_, i) =>
    `M${81 + (i % 4) * 2} ${18 + i * 3}q${12 + (i % 6)} ${3 + (i % 3)} ${18 + (i % 5) * 3} ${10 - i * 0.45}`
).join('');

export function DengpaoPet({ body, coat }: { body: React.Ref<SVGPathElement>; coat: DengpaoCoat }) {
  const id = useId().replace(/:/g, '');
  const paint = (name: string) => `url(#${id}${name})`;
  // 两款雾银共用白鼻梁和长毛层，眼色只影响虹膜和反光。
  const mist = coat === 'mist';
  const iris = useIris('dengpao');
  const bi = coat !== 'lynx';
  const ink = mist ? '#918888' : '#685958';
  const colors = [
    [
      'snow',
      0.48,
      0.4,
      0.68,
      mist ? mistColors.snow : ['#fffef9', '#fffaf2', '#eee5dc', '#c5b6ac'],
    ],
    [
      'ruff',
      0.49,
      0.53,
      0.67,
      mist ? mistColors.ruff : ['#fffffa', '#fffaf2', '#f7f0e7', '#d5c9be', '#ab9d98'],
    ],
    [
      'coat',
      0.45,
      0.68,
      0.68,
      mist ? mistColors.coat : ['#fcf2dd', '#eee1ce', '#baa69a', '#827372'],
    ],
    [
      'fur',
      0.5,
      0.25,
      0.74,
      mist
        ? mistColors.fur
        : bi
          ? ['#fff9ef', '#f3eae0', '#d5c7bf', '#9d8e8c']
          : ['#cbb196', '#ddc5a8', '#eee1ce', '#d1bda8'],
    ],
    ['brow', 0.5, 0.25, 0.67, ['#45383a', '#5b4945', '#927566', '#c5aa8d']],
    [
      'mask',
      0.56,
      0.4,
      0.6,
      bi
        ? ['#342f36', '#493f43', '#645454', '#94807a']
        : ['#493637', '#6f564b', '#aa866a', '#dcc3a5'],
    ],
    [
      'plume',
      0.48,
      0.23,
      0.81,
      mist ? mistColors.plume : ['#ab958a', '#796665', '#52474c', '#392f36'],
    ],
    ['ear', 0.47, 0.72, 0.67, mist ? mistColors.ear : ['#f4d6bf', '#cb9e8c', '#84645d', '#43363b']],
    ['blue', 0.51, 0.94, 0.86, palettes.ice],
    ['pupil', 0.3, 0.06, 0.82, ['#3c4958', '#182437', '#101624', '#080e19']],
    [
      'nose',
      0.45,
      0.27,
      0.73,
      mist
        ? mistColors.nose
        : bi
          ? ['#ffd6c7', '#ef9d94', '#b86367']
          : ['#fdd1ae', '#d4997d', '#965b54'],
    ],
  ] as const;
  return (
    <g data-character="dengpao" stroke="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        {colors.map(([name, cx, cy, r, stops]) => (
          <radialGradient id={id + name} key={name} cx={cx} cy={cy} r={r}>
            {stops.map((c, i) => (
              <stop key={i} offset={i / (stops.length - 1)} stopColor={c} />
            ))}
          </radialGradient>
        ))}
        <linearGradient id={id + 'chin'} x2="0" y2="1">
          <stop stopColor="#55474b" />
          <stop offset=".64" stopColor="#685958" />
          <stop offset="1" stopColor="#bfae9e" stopOpacity=".55" />
        </linearGradient>
        <linearGradient id={id + 'lock'} x2=".34" y2="1">
          <stop stopColor="#fffcf5" />
          <stop offset=".65" stopColor="#f6eee3" />
          <stop offset="1" stopColor={mist ? '#d2d0d1' : '#cabcaf'} />
        </linearGradient>{' '}
        <linearGradient id={id + 'shade'} x2="0" y2="1">
          <stop stopColor="#645353" stopOpacity="0" />
          <stop offset="1" stopColor="#786568" />
        </linearGradient>
        {(['sleeveL', 'sleeveR'] as const).map((name) => (
          <linearGradient
            key={name}
            data-part={name}
            id={id + name}
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="0"
            x2="0"
            y2="47"
          >
            <stop stopColor={mist ? '#ddd9d5' : '#b5a098'} />
            <stop offset=".36" stopColor={mist ? '#f4f1ec' : '#b9a399'} />
            <stop offset=".65" stopColor={mist ? '#fbfaf7' : bi ? '#dac8bd' : '#b69d88'} />
            <stop offset=".78" stopColor="#f7f0e7" />
            <stop offset="1" stopColor="#fffaf1" />
          </linearGradient>
        ))}
        <clipPath id={id + 'skull'}>
          <path d={head} />
        </clipPath>
        <clipPath id={id + 'mane'}>
          <path d={scarf} />
        </clipPath>
        <clipPath id={id + 'orb'}>
          <path d={eye} />
        </clipPath>
        <clipPath id={id + 'lip'}>
          <path d={lip + 'V149H148Z'} />
        </clipPath>
        <clipPath id={id + 'lids'}>
          <path data-part="lidOpening" d="M-28 -24H28V22H-28Z" />
        </clipPath>
        <clipPath id={id + 'pawWindow'}>
          <circle data-part="wristClip" r="29" />
        </clipPath>
      </defs>
      <ellipse cx="160" cy="278" rx="144" ry="11" fill="#182031" opacity=".18" />
      <g data-part="tailTurn">
        <g data-part="tail">
          <path
            d="M186 205C219 225 242 179 249 145L251 153C252 111 286 102 302 125Q309 134 299 155L305 150Q307 167 300 179L305 175C298 206 266 225 229 222Z"
            fill={paint('plume')}
            stroke={mist ? '#827977' : '#443840'}
            strokeWidth="1.7"
          />
          <path
            d="M217 214C264 201 247 114 291 120Q274 122 269 149L276 140Q258 193 235 211M244 214Q285 192 288 147Q298 162 282 183L293 176Q278 205 244 214"
            fill={mist ? '#fffaf4' : '#e7cab2'}
            opacity=".28"
          />
          <path
            d="M240 209C278 178 261 137 291 123Q276 138 278 152L282 145Q273 186 240 209M269 210Q288 204 298 179Q279 201 269 210"
            fill={mist ? '#978d87' : '#211f2b'}
            opacity=".4"
          />
        </g>
      </g>
      <ellipse data-part="jumpShadow" cx="160" cy="222" rx="67" ry="5" fill="#393645" opacity="0" />
      <g data-part="hindLegs" visibility="hidden" pointerEvents="none">
        {sides.map((side) => (
          <g key={side} transform={mirror(side)}>
            <g data-part="hindPaw">
              <path
                d="M-14 -24Q-11 -11 -16 -2Q-19 8 -10 7Q-4 10 0 7Q9 10 14 6Q17 3 14 -7L14 -24Z"
                fill={paint('snow')}
                stroke={ink}
                strokeWidth="1.4"
              />
              <path
                d="M-9 7Q-11 3 -8 0M0 7Q-1 3 1 1M10 6Q11 2 8 0"
                stroke="#a48c7d"
                strokeWidth="1.2"
                fill="none"
              />
            </g>
          </g>
        ))}
      </g>
      <g data-part="seated">
        <g data-part="torso">
          <path
            ref={body}
            data-testid="desktop-pet-canvas-body"
            d={torso}
            fill={paint('coat')}
            stroke={ink}
            strokeWidth="1.5"
          />
          {sides.map((side) => (
            <g key={side} transform={mirror(side)}>
              <path
                d="M73 152Q61 176 68 197L72 189Q72 210 96 219L91 214Q107 220 119 219L90 177Z"
                fill="#987f74"
                opacity=".33"
              />
            </g>
          ))}
          <path d="M110 160Q94 191 117 223Q159 228 203 223Q224 191 209 159Z" fill={paint('snow')} />
        </g>
      </g>
      <g stroke="#383546" strokeWidth="1.7">
        <PetDesk
          mint="#8498b0"
          deep="#434661"
          paint={() => paint('snow')}
          armId={id + 'arm'}
          armPaint={[paint('sleeveL'), paint('sleeveR')]}
          armStroke={paint('shade')}
        />
      </g>
      {/* 与背部共用坐姿及躯干关节。分层只为让胸毛压在肩根前、腕端后。 */}
      <g data-part="seated">
        <g data-part="torso">
          <g data-part="ruff" transform="translate(160 -8) scale(1 .89) translate(-160 0)">
            <path
              d={scarf}
              fill={paint('ruff')}
              stroke={mist ? '#b9b5b3' : '#ad9d92'}
              strokeWidth="1.15"
            />
            <g clipPath={paint('mane')}>
              {sides.map((side) => (
                <g key={side} transform={mirror(side)}>
                  <path
                    d="M82 102C75 143 85 149 96 158L94 151Q106 175 130 186L120 177Q135 191 139 203C102 181 97 174 90 158L88 171Q70 153 82 102"
                    fill="#b49e8d"
                    opacity=".18"
                  />
                  <path
                    d="M92 119Q77 146 94 179Q82 166 79 156L78 162Q67 143 92 119M106 134Q94 161 109 185L104 168Q113 183 119 196Q125 182 106 134"
                    fill={paint('lock')}
                    opacity=".78"
                  />
                  <path
                    d="M100 118Q122 146 130 175L122 164Q133 189 149 198L143 185Q143 168 136 155L140 157L132 130"
                    fill={paint('lock')}
                  />
                  <path
                    d="M80 132Q65 155 73 168M89 155Q95 177 105 182M103 145Q100 170 121 188M118 149Q120 167 135 177M129 152Q142 167 145 181"
                    fill="none"
                    stroke="#fffef9"
                    strokeWidth="1.1"
                    opacity=".6"
                  />
                </g>
              ))}
              <path
                d="M117 127Q147 154 153 181L154 173Q165 188 158 207Q179 189 174 167L178 173Q183 150 202 132Z"
                fill={paint('lock')}
              />
              <path
                d="M140 157Q158 174 160 193Q159 172 149 163L154 165M174 157L161 182L167 160"
                fill="#dacdc3"
                opacity=".26"
              />
            </g>
          </g>
        </g>
      </g>
      <g data-part="headPose">
        <g data-part="head">
          {sides.map((side) => (
            <g key={side} transform={mirror(side)}>
              <g data-part={side < 0 ? 'earL' : 'earR'}>
                <path
                  d="M87 78Q76 57 80 32L77 36Q79 24 82 14L81 5L85 10L85 -2L89 7L91 3L93 8C103 9 124 25 136 46Z"
                  fill={paint('plume')}
                  stroke={mist ? '#897d78' : '#52464a'}
                  strokeWidth="1.55"
                />
                <path d="M90 66Q80 36 89 13Q107 21 124 46Z" fill={paint('ear')} />
                <path
                  d="M84 21Q104 30 113 44L102 40L112 49Q96 40 87 41L98 47L84 45Q91 52 105 55L94 56L101 65L121 47Z"
                  fill="#f7dfc8"
                  opacity=".66"
                />
                <path d={earHair} fill="none" stroke="#ffeddb" opacity=".62" strokeWidth=".8" />
              </g>
            </g>
          ))}
          <path d={head} fill={paint('fur')} stroke={paint('chin')} strokeWidth="1.5" />
          <g clipPath={paint('skull')}>
            <g data-part="markings">
              {mist ? (
                <MistFace id={id} />
              ) : (
                <>
                  <path
                    d="M79 34Q161 -8 242 34Q196 36 179 91L162 113L138 92Q118 36 79 34"
                    fill={paint('brow')}
                    opacity={bi ? 0.34 : 0.55}
                  />
                  {sides.map((side) => (
                    <g key={side} transform={mirror(side)}>
                      <path
                        d="M73 78Q95 74 107 61Q131 42 153 62L163 92L154 111Q127 116 110 111L115 115Q94 110 81 95L91 97Z"
                        fill={paint('mask')}
                        opacity={bi ? 0.94 : 0.75}
                      />
                      <path
                        d="M79 90Q101 95 119 89Q102 98 91 99L95 102L73 96M76 109Q108 115 130 102Q117 113 89 117L96 120L75 118"
                        fill="#fff3df"
                        opacity=".33"
                      />
                      {!bi && (
                        <>
                          <path
                            d="M118 27Q131 34 139 72L135 66Q129 42 118 27M135 23Q150 38 151 65L146 57L147 68Q144 44 135 23M150 24Q157 36 160 72L153 50L152 57Z"
                            fill="#483738"
                            opacity=".54"
                          />
                          <path
                            d="M98 65Q114 64 130 70L126 65L133 66Q117 56 98 65M136 38Q145 62 145 74L140 62L142 71L134 56"
                            fill="#f5d6ae"
                            opacity=".32"
                          />
                          <path
                            d="M104 73Q113 75 124 80L112 80L114 83L97 75M94 106Q109 106 130 99Q116 106 99 109L105 107"
                            fill="#5a4039"
                            opacity=".66"
                          />
                        </>
                      )}
                    </g>
                  ))}
                  {bi ? (
                    <path
                      d="M110 124C122 109 139 103 145 82Q148 68 156 58L155 62L161 45Q167 54 170 64L171 62Q177 93 209 112L224 147H99Z"
                      fill={paint('snow')}
                    />
                  ) : (
                    <path
                      d="M138 62Q159 34 181 62Q169 91 179 108L159 112L141 108Q151 93 138 62Z"
                      fill={paint('brow')}
                      opacity=".28"
                    />
                  )}{' '}
                  <path
                    d="M75 104Q96 118 117 111L114 108Q133 110 149 104L160 113L171 104Q188 109 207 108L203 111Q224 119 245 104L221 148L161 159L104 149Z"
                    fill={paint('ruff')}
                  />
                </>
              )}
              {forehead.map((d, i) => (
                <path
                  key={i}
                  d={d}
                  stroke={i ? '#fff5de' : '#4c3836'}
                  opacity={bi ? 0.12 : 0.24}
                  strokeWidth=".85"
                />
              ))}
            </g>
          </g>
          {sides.map((side) => (
            <g key={side} transform={mirror(side)}>
              <path
                d="M80 97Q95 115 124 110L112 114Q130 117 136 113Q124 125 94 121L103 126Q87 122 80 111L86 113Z"
                fill="#fff9ec"
                opacity=".39"
              />
              <path
                d="M80 101Q91 114 99 114M82 111Q91 122 116 124M92 125Q102 132 121 134"
                fill="none"
                stroke="#fffcf3"
                opacity=".7"
              />
            </g>
          ))}
          <path d={head} fill="none" stroke={paint('chin')} strokeWidth="1.15" />
          <g data-part="face">
            {sides.map((side) => {
              const tint = iris(side);
              // 蓝眼和橄榄金沿用雾银旧版的高光、睑影，左右独立处理。
              const gold = tint === palettes.olive;
              const custom = tint !== palettes.ice && !gold ? tint : undefined;
              return (
                <g key={side} transform={`translate(${160 + 33 * side} 84)`}>
                  <g data-part={side < 0 ? 'eyeL' : 'eyeR'}>
                    <g transform={`scale(${-side} 1)`}>
                      <path
                        data-part="closedEye"
                        d="M-16 -1Q-4 11 14 4"
                        fill="none"
                        stroke="#241c23"
                        opacity="0"
                        strokeWidth="3"
                      />
                      <g data-part="openEye" clipPath={paint('lids')}>
                        <g data-part="slowLid">
                          <path
                            d="M-22 -9Q-18 -7 -14 -10C-5 -15 10 -11 16 -2Q18 1 17 11L14 10C0 17 -16 10 -20 -5Z"
                            fill="#2c2225"
                          />
                          <g clipPath={paint('orb')}>
                            <IrisDisk r={22} fill={paint('blue')} tint={tint} />
                            {Array.from({ length: 19 }, (_, i) => (
                              <path
                                key={i}
                                d="M0 9V16"
                                transform={`rotate(${i * 10 - 90})`}
                                stroke={custom?.[0] ?? (gold ? '#fff3b6' : '#dbf9ff')}
                                opacity=".32"
                                strokeWidth=".75"
                              />
                            ))}
                            <g transform={`scale(${-side} 1)`}>
                              <g
                                data-part="pupil"
                                data-testid={
                                  side < 0
                                    ? 'desktop-pet-canvas-eye-left'
                                    : 'desktop-pet-canvas-eye-right'
                                }
                              >
                                <ellipse rx="10" ry="12.2" fill={paint('pupil')} />
                                <ellipse cx="-5" cy="-4.7" rx="2.8" ry="2.1" fill="#fff" />
                                <circle cx="4" cy="4" r="1.05" fill="#d1eeff" />
                              </g>
                            </g>
                            <path
                              d="M-20 -2Q0 -11 19 3V-16H-22Z"
                              opacity=".33"
                              fill={custom?.[4] ?? (gold ? '#31291c' : '#081223')}
                            />
                          </g>
                          <path
                            d="M-16 1Q-6 17 12 11"
                            stroke={custom?.[0] ?? '#fbdfb6'}
                            opacity=".9"
                            strokeWidth="1.45"
                            fill="none"
                          />
                        </g>
                      </g>
                      <path
                        data-part="brow"
                        d="M-14 -14Q-8 -17 7 -15"
                        fill="none"
                        stroke="#49363c"
                        opacity="0"
                        strokeWidth="2"
                      />
                    </g>
                  </g>
                </g>
              );
            })}
            <g data-part="muzzle">
              <g transform="translate(0 2)">
                {sides.map((side) => (
                  <g key={side} transform={mirror(side)}>
                    <path
                      d="M123 117Q134 104 150 105Q157 111 157 119Q134 130 114 122Z"
                      fill={paint('snow')}
                      opacity=".19"
                    />
                    {!bi && (
                      <path
                        d="M129 110Q137 106 148 110Q138 109 129 110M125 115Q135 111 146 115L139 115L142 116ZM127 120Q138 116 145 119L141 119L142 120Z"
                        fill="#63493e"
                        opacity=".66"
                      />
                    )}
                    <path
                      d="M139 111Q96 98 49 112M138 115Q92 110 51 131M139 119Q100 119 68 147M134 121Q107 127 90 151"
                      fill="none"
                      stroke="#fffaf0"
                      strokeWidth=".92"
                      opacity=".94"
                    />
                  </g>
                ))}
                <g clipPath={paint('lip')}>
                  <g data-part="smile" opacity="0">
                    <path d="M150 118H170C167 134 153 134 150 118Z" fill="#5e3841" />
                    <path d="M155 128Q160 123 165 128Q160 132 155 128" fill="#ed9590" />
                  </g>
                  <ellipse
                    data-part="wonder"
                    opacity="0"
                    cx="160"
                    cy="123"
                    rx="4"
                    ry="6"
                    fill="#563640"
                  />
                  <g data-part="tongue" opacity="0">
                    <path
                      d="M153 116H167L166 136Q160 146 154 136Z"
                      fill="#ef9694"
                      stroke="#99545c"
                      strokeWidth="1.1"
                    />
                    <path d="M160 122V129" stroke="#c86574" />
                  </g>
                </g>
                <path d="M160 111V119" stroke="#654748" strokeWidth="1.6" />
                <path data-part="mouth" d={lip} fill="none" stroke="#654748" strokeWidth="1.6" />
                <path
                  data-part="concern"
                  opacity="0"
                  d="M150 126Q160 112 170 126"
                  fill="none"
                  stroke="#654748"
                  strokeWidth="1.7"
                />
                <g data-part="blush" opacity="0" fill="#db8985" fillOpacity=".35">
                  <ellipse cx="108" cy="105" rx="10" ry="4" />
                  <ellipse cx="212" cy="105" rx="10" ry="4" />
                </g>
                <path
                  d="M151 106Q151 103 160 104Q169 103 169 106Q164 109 160 115Q156 109 151 106Z"
                  stroke={bi ? '#9e6662' : '#3d2d2c'}
                  fill={paint('nose')}
                  strokeWidth="1.5"
                />
                <path
                  d="M151 106Q157 105 157 111M169 106Q163 105 163 111"
                  fill={bi ? '#ac615e' : '#33272a'}
                />
                <path d="M157 106L161 105.5" stroke="#ffd8c2" strokeWidth="1.1" />
              </g>
            </g>
          </g>
          <g data-part="emotion" opacity="0">
            <circle cx="257" cy="63" r="18" fill="#fff7e5" />
            <text
              data-part="mark"
              x="257"
              y="71"
              textAnchor="middle"
              fill="#463d44"
              fontWeight="bold"
              fontSize="23"
              stroke="none"
            >
              ♥
            </text>
          </g>
        </g>
      </g>
      <g data-part="pawInFront" clipPath={paint('pawWindow')} display="none" pointerEvents="none">
        <use
          href={'#' + id + 'arm'}
          fill={paint('sleeveL')}
          stroke={paint('shade')}
          strokeWidth="1.5"
        />
        <use href={'#' + id + 'armToes'} />
      </g>
    </g>
  );
}
