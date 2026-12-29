import { Ear, Tail, Brisket, Iris, FaceLight, Muzzle, StudioDefs, coats } from './catFur';
import { ShoulderBloom } from './ShoulderBloom';
import { useId } from 'react';
import { PetDesk } from './PetDesk';
import type { GingerCoat } from './petCoat';

const stroke = '#874f32',
  dark = '#884025';
const face =
  'M76 90C75 53 104 24 147 25L144 22Q156 21 164 25L162 22Q207 23 228 55Q242 73 240 99L245 91Q245 104 239 110L244 107Q241 116 232 123L236 122C224 137 199 146 174 149Q152 154 127 146Q97 139 83 122L87 123Q77 116 73 107L78 110Q72 101 73 90L77 99Z';
const torso =
  'M112 103C106 125 88 136 78 160L77 155C63 177 61 207 82 218Q103 230 155 227Q217 233 238 217C257 203 252 167 238 152L239 158C227 138 205 122 201 102Z';
const ear = 'M85 79C77 59 72 7 82 3C89 0 122 24 135 45Z';
const ring = 'M200 206C257 232 289 194 275 164C267 143 250 131 264 110Q269 102 277 100';
const lip = 'M147 124C150 127 156 127 160 123C165 127 170 127 173 124';
const sides = [-1, 1] as const;
const mirror = (side: number) => (side < 0 ? undefined : 'translate(320 0) scale(-1 1)');
const colors = {
  fur: ['#ffdfa7', '#f6bc73', '#d98443', '#974623'],
  ivory: ['#fffefa', '#fffaf0', '#f9ecdb', '#e1c7aa'],
  chest: ['#ffe9bf', '#ffdc94', '#efae5d', '#d78134'],
  pink: ['#ffe9cc', '#f5ba9a', '#dc8a74', '#b25842'],
  amber: ['#ffe39b', '#e5b65b', '#ab7336', '#503222'],
  glass: ['#514638', '#271f1b', '#170f0d', '#100c0a'],
  rose: ['#ffc5ab', '#ef977e', '#d66d56'],
};
// 两种花色共用一套轮廓和关节，换色不替换已被动画时钟缓存的节点。
export function GingerPet({
  shoulder,
  body,
  coat,
}: {
  shoulder?: boolean;
  body: React.Ref<SVGPathElement>;
  coat: GingerCoat;
}) {
  const id = useId().replace(/:/g, '');
  const paint = (name: string) => `url(#${id}${name})`;
  const white = coat === 'orangeWhite',
    pale = white ? '#fff9e9' : '#ffdda6';
  return (
    <g stroke="none" strokeWidth="1.65" strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <StudioDefs id={id} c={{ ...coats[0], iris: white ? '#d59c46' : '#d0a857' }} />
        {Object.entries(colors).map(([name, stops]) => (
          <radialGradient
            key={name}
            id={id + name}
            cx={name === 'glass' ? '.35' : '.48'}
            cy={name === 'glass' ? '.05' : name === 'amber' ? '.85' : '.4'}
            r={name === 'glass' || name === 'amber' ? '.86' : '.66'}
          >
            {stops.map((color, i) => (
              <stop key={color} offset={i / (stops.length - 1)} stopColor={color} />
            ))}
          </radialGradient>
        ))}
        <radialGradient id={id + 'root'} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="45">
          <stop offset=".25" stopColor="#985124" stopOpacity="0" />
          <stop offset=".68" stopColor="#9e6137" stopOpacity=".65" />
          <stop offset="1" stopColor="#815033" />
        </radialGradient>
        <linearGradient id={id + 'bib'} x2="0" y2="1">
          <stop stopColor={pale} stopOpacity="0" />
          <stop offset=".68" stopColor={pale} />
          <stop offset="1" stopColor={white ? '#ead7bf' : '#efb666'} />
        </linearGradient>
        {(['sleeveL', 'sleeveR'] as const).map((name) => (
          <linearGradient
            key={name}
            data-part={name}
            id={id + name}
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="-10"
            x2="0"
            y2="64"
          >
            <stop stopColor="#eca050" />
            <stop offset=".4" stopColor="#f0b775" />
            <stop offset=".43" stopColor="#c4773b" />
            <stop offset=".49" stopColor="#ec9c49" />
            <stop offset=".57" stopColor="#edb366" />
            <stop offset=".59" stopColor="#cf7c41" />
            <stop offset=".65" stopColor="#efa453" />
            <stop offset=".68" stopColor="#ffc87a" />
            <stop offset=".71" stopColor={white ? '#fff9ea' : '#ffcf86'} />
            <stop offset="1" stopColor={white ? '#f8e7d3' : '#eca454'} />
          </linearGradient>
        ))}
        <clipPath id={id + 'lids'}>
          <path data-part="lidOpening" d="M-28 -24H28V22H-28Z" />
        </clipPath>
        <clipPath id={id + 'pawWindow'}>
          <circle data-part="wristClip" r="29" />
        </clipPath>
        <path data-part="gingerTail" id={id + 'tail'} d={ring} fill="none" />
        <clipPath id={id + 'mask'}>
          <path d={face} />
        </clipPath>
        <clipPath id={id + 'chestClip'}>
          <path d={torso} />
        </clipPath>
        <clipPath id={id + 'orb'}>
          <path d="M-17 -4C-12 -14 1 -17 10 -10Q16 -6 15 6Q12 14 0 14Q-14 13 -17 -4" />
        </clipPath>
        <clipPath id={id + 'lip'}>
          <path d={lip + 'V145H147Z'} />
        </clipPath>
      </defs>
      <ellipse cx="160" cy="278" rx="146" ry="11" opacity=".18" fill="#1e1914" />
      <g data-part="tailTurn">
        <g data-part="tail">
          <use href={'#' + id + 'tail'} stroke={stroke} strokeWidth="32" />
          <use href={'#' + id + 'tail'} stroke="#e99f55" strokeWidth="29" />
          <use
            href={'#' + id + 'tail'}
            stroke="#ab5329"
            strokeWidth="29"
            strokeDasharray="12 16 12 13 11 13 14 19 8 12 7 14 11 79"
            strokeLinecap="butt"
          />
          <use
            href={'#' + id + 'tail'}
            stroke="#ffe5a1"
            strokeWidth="6"
            opacity=".09"
            transform="translate(-5 -5)"
          />
          <path
            data-part="gingerTip"
            d="M271 103Q275 100 277 100"
            stroke={white ? '#fff1d5' : '#ae5928'}
            strokeWidth="29"
            fill="none"
          />
          <Tail v={white ? 6 : 7} />
        </g>
      </g>
      <ellipse data-part="jumpShadow" cx="160" cy="222" rx="67" ry="5" fill="#56372e" opacity="0" />
      <g data-part="hindLegs" visibility="hidden" pointerEvents="none">
        {sides.map((side) => (
          <g key={side} transform={mirror(side)}>
            <g data-part="hindPaw">
              <path
                d="M-14 -24Q-11 -11 -16 -2Q-19 8 -10 7Q-4 10 0 7Q9 10 14 6Q17 3 14 -7L14 -24Z"
                fill={paint(white ? 'ivory' : 'chest')}
                stroke={stroke}
                strokeWidth="1.4"
              />
              <path
                d="M-9 7Q-11 3 -8 0M0 7Q-1 3 1 1M10 6Q11 2 8 0"
                stroke="#a87852"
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
            fill={paint('fur')}
            stroke={stroke}
          />
          <g clipPath={paint('chestClip')}>
            {sides.map((side) => (
              <g key={side} transform={mirror(side)}>
                <path
                  d="M78 132Q87 158 116 167L102 165L106 169Q78 163 69 148M61 159Q72 175 94 183L87 183L95 188Q71 184 58 176M57 186Q75 204 93 203Q67 208 55 201"
                  fill={dark}
                  opacity=".47"
                />
                <path d="M68 181Q80 190 91 191L79 192Q69 190 68 181" fill="#ffdb8a" />
              </g>
            ))}
            <path
              d="M110 122Q114 144 98 167L109 159Q105 182 99 191L109 187Q99 205 120 227Q155 235 203 227Q217 210 213 186L220 190Q206 174 210 161L218 167Q203 144 209 117Z"
              data-part="gingerChest"
              fill={paint(white ? 'ivory' : 'chest')}
            />
            <path
              d="M114 131Q155 161 207 131L194 148L200 147Q186 159 164 161L168 164Q129 158 114 131"
              fill="#9b5228"
              opacity=".16"
            />
            <path
              d="M122 154Q143 168 157 164L152 168Q177 167 198 153L181 171L182 168Q143 184 122 154M130 178Q154 191 185 177L174 188L177 184Q145 195 130 178"
              fill={white ? '#ecd4ba' : '#bb632b'}
              opacity=".32"
            />
            <Brisket id={id} v={white ? 6 : 7} />
          </g>
        </g>
      </g>
      <g stroke="#503938" strokeWidth="1.85">
        <PetDesk
          mint="#6894b4"
          deep="#304a71"
          paint={() => paint('ivory')}
          armId={id + 'arm'}
          armPaint={[paint('sleeveL'), paint('sleeveR')]}
          armStroke={paint('root')}
        />
      </g>
      <g data-part="loaf" visibility="hidden" pointerEvents="none">
        <path data-part="chestTuft" fill={paint('bib')} />
        <path data-part="chestRim" stroke={white ? '#d4b091' : '#c07b39'} fill="none" />
        {shoulder && <ShoulderBloom color={white ? '#fff9e9' : '#ffdda6'} />}
      </g>
      <g data-part="headPose">
        <g data-part="head">
          {sides.map((side) => (
            <g key={side} transform={mirror(side)}>
              <g data-part={side < 0 ? 'earL' : 'earR'}>
                <path fill={paint('fur')} stroke={stroke} strokeWidth="1.65" d={ear} />
                <path d="M89 65Q76 13 86 11Q101 17 123 45Z" fill={paint('pink')} />
                <Ear v={white ? 6 : 7} side={side === 1 ? 1 : 0} />
              </g>
            </g>
          ))}
          <path d={face} fill={paint('fur')} stroke={stroke} />
          <g clipPath={paint('mask')}>
            <g data-part="markings">
              {sides.map((side) => (
                <g key={side} transform={mirror(side)}>
                  <path
                    d="M78 53Q108 64 129 57L123 61L135 59Q119 69 94 65M70 79Q83 82 105 77Q96 83 81 87L88 88Q79 90 70 90"
                    fill="#e49040"
                    opacity=".58"
                  />
                  <path
                    d="M69 96Q86 82 111 83Q91 89 81 101L82 97L71 106M73 111Q91 101 118 102L106 105L111 106Q98 106 78 120M82 125Q98 114 123 114Q105 117 96 127"
                    fill={dark}
                    opacity=".6"
                  />
                  <path
                    d="M93 73Q111 58 141 70Q111 65 93 75M94 99Q119 91 139 97Q120 95 94 99"
                    fill="#ffe1a4"
                    opacity=".64"
                  />
                  <path
                    d="M115 38Q129 40 137 59L130 51L131 55Q123 43 115 38M133 25Q144 31 150 53L149 61L145 52L145 56Q143 40 133 25M145 34Q152 37 157 49L156 56Q153 44 145 42M158 22L160 22V39L157 33Z"
                    fill="#ae5523"
                    opacity=".68"
                  />
                  <path
                    d="M115 44Q125 49 130 58M133 38L140 54M152 30Q156 38 156 40"
                    stroke="#ffde95"
                    strokeWidth="2.2"
                    fill="none"
                  />
                </g>
              ))}
              <path
                d={
                  white
                    ? 'M70 113C111 133 117 108 137 105Q149 103 151 90Q154 73 157 73L160 68Q165 78 168 88Q171 100 182 105C205 107 212 135 250 113V162H70Z'
                    : 'M70 113C111 133 117 108 137 105Q149 103 151 90Q154 94 157 95L160 97Q165 94 168 88Q171 100 182 105C205 107 212 135 250 113V162H70Z'
                }
                fill={pale}
              />
              <path
                d="M119 121Q136 106 160 110Q185 108 201 121Q191 146 160 149Q130 146 119 121"
                fill="#fffdf4"
                opacity={white ? 0.65 : 0.44}
              />
              <path
                d="M113 35Q132 33 139 56L132 47L132 52Q125 42 113 35M146 37Q154 42 159 54L164 39L165 47L173 36Q168 53 161 60L160 56L157 62L152 50L150 55Z M193 34Q187 38 181 54L186 49L185 55Q192 43 206 39L196 39L204 34Z"
                fill="#8b4525"
                opacity=".59"
              />
              <path
                d="M80 96Q98 86 112 90L104 93L110 93L86 101 M83 117Q99 107 120 106L100 114L106 114L93 119M209 101Q226 96 239 87L236 96L228 97L232 99Z"
                fill="#ad5527"
                opacity=".66"
              />
            </g>
            <ellipse cx="160" cy="88" rx="98" ry="84" fill={paint('form')} />
            <g data-part="markings">
              <FaceLight id={id} v={white ? 6 : 7} />
            </g>
          </g>
          <path d={face} fill="none" stroke={stroke} strokeWidth="1.35" />
          <g data-part="face">
            {sides.map((side) => (
              <g key={side} transform={`translate(${160 + 33 * side} 85)`}>
                <g data-part={side < 0 ? 'eyeL' : 'eyeR'}>
                  <g data-part="openEye" clipPath={paint('lids')}>
                    <g transform={`scale(${-side * 1.05} 1.04)`}>
                      <path
                        d="M-20 -7Q-19 -6 -16 -9C-5 -19 13 -18 16 -4Q17 3 16 8L14 8Q10 16 0 15Q-15 15 -18 -3Z"
                        fill="#573420"
                      />
                      <g clipPath={paint('orb')}>
                        <Iris id={id} />
                        <g transform={`scale(${-side * 1.05} 1.04)`}>
                          <g
                            data-part="pupil"
                            data-testid={
                              side < 0
                                ? 'desktop-pet-canvas-eye-left'
                                : 'desktop-pet-canvas-eye-right'
                            }
                          >
                            <ellipse rx="9.6" ry="13.5" fill={paint('glass')} />
                            <ellipse cx="-5" cy="-6" rx="3.1" ry="2.6" fill="#fff" />
                            <circle cx="5" cy="5" r="1.35" fill="#fff5d6" />
                          </g>
                        </g>
                        <rect
                          x="-19"
                          y="-15"
                          width="38"
                          height="29"
                          fill={paint('lash')}
                          opacity=".57"
                        />
                      </g>
                      <path d="M-8 11Q0 15 9 11" stroke="#ffe4aa" strokeWidth="1.15" fill="none" />
                    </g>
                  </g>
                  <path
                    data-part="closedEye"
                    opacity="0"
                    d="M-15 0Q0 10 15 0"
                    stroke="#583520"
                    strokeWidth="3"
                    fill="none"
                  />
                  <path
                    data-part="brow"
                    opacity="0"
                    d={side < 0 ? 'M-10 -22l17 6' : 'M10 -22l-17 6'}
                    stroke={stroke}
                    strokeWidth="2.3"
                  />
                </g>
              </g>
            ))}
            <g data-part="muzzle">
              <Muzzle id={id} />
              <g transform="translate(0 2)">
                <g clipPath={paint('lip')}>
                  <g data-part="tongue" opacity="0">
                    <path
                      d="M153 120H167L166 139Q160 149 154 139Z"
                      fill="#f59389"
                      stroke="#94483d"
                      strokeWidth="1.2"
                    />
                    <path d="M160 126v7" stroke="#cf7167" />
                  </g>
                  <ellipse
                    data-part="wonder"
                    opacity="0"
                    cx="160"
                    cy="127"
                    rx="5"
                    ry="6"
                    fill="#753728"
                  />
                  <g data-part="smile" opacity="0">
                    <path d="M149 122H171C169 139 151 139 149 122" fill="#703325" />
                    <path d="M154 132Q160 127 166 132Q160 137 154 132" fill="#f99289" />
                  </g>
                </g>
                <path d="M160 115V123" stroke="#724330" />
                <path data-part="mouth" d={lip} stroke="#724330" fill="none" />
                <path
                  data-part="concern"
                  opacity="0"
                  d="M150 129Q160 117 170 129"
                  fill="none"
                  stroke="#724330"
                />
                <g data-part="blush" opacity="0" fill="#ef8468" fillOpacity=".52">
                  <ellipse cx="111" cy="106" rx="10" ry="4" />
                  <ellipse cx="209" cy="106" rx="10" ry="4" />
                </g>
                <path
                  d="M151 111Q151 108 160 109Q169 108 169 111C168 115 163 115 160 119C157 115 152 115 151 111Z"
                  fill={paint('noseShade')}
                  stroke="#924e37"
                  strokeWidth="1.15"
                />
                <path
                  d="M151 111Q155 111 157 115L153 114M169 111Q165 111 163 115L167 114"
                  fill="#6a3928"
                />
                <path d="M155 110L160 110" stroke="#fff1de" />
                {sides.map((side) => (
                  <g key={side} transform={mirror(side)}>
                    <g fill="#b8804b" opacity=".26">
                      <circle cx="135" cy="111" r="1" />
                      <circle cx="140" cy="114" r="1" />
                      <circle cx="133" cy="117" r="1.05" />
                    </g>
                    <path
                      d="M137 112Q95 100 57 105M135 115Q93 109 52 123M135 119Q103 122 70 141M133 121Q103 131 87 150"
                      fill="none"
                      stroke="#fff9e8"
                      opacity=".96"
                      strokeWidth=".95"
                    />
                  </g>
                ))}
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
              fill="#392827"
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
          stroke={paint('root')}
          strokeWidth="1.5"
        />
        <use href={'#' + id + 'armToes'} />
      </g>
    </g>
  );
}
