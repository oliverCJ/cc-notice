import { useIris } from './PetIris';
import { RestFur } from './RestFur';
import { looks, JuziEye, FaceFur, CoatNap, Pigment, Pads } from './GingerFur';
import type { GingerCoat } from './petCoat';
import { Ear, Tail, Brisket, StudioDefs, coats } from './catFur';
import { ShoulderBloom } from './ShoulderBloom';
import { useId } from 'react';
import { PetDesk } from './PetDesk';
const face =
  'M78 82C80 57 96 37 122 30Q139 24 157 25L154 23Q161 23 166 26Q195 25 216 42Q239 60 242 87L245 84Q246 94 243 102L247 99Q247 110 241 118L244 117Q236 130 222 136L225 136Q206 149 181 151Q160 156 139 151Q113 149 95 136L98 136Q81 129 76 116L79 118Q72 108 73 98L77 101Q73 94 75 85L78 88Z';
const torso =
  'M108 107C106 124 87 139 76 163L76 159Q63 186 69 204L67 201C71 225 106 229 160 228C211 229 248 226 253 201L251 203Q258 181 244 154L245 162C232 131 214 125 211 105Z';
const ear = 'M89 74C81 60 74 26 79 14Q82 3 93 10Q118 22 134 46L115 63Z';
const ring = 'M200 206C257 232 289 194 275 164C267 143 250 131 264 110Q269 102 277 100';
const lip = 'M147 124Q154 128 160 123Q166 128 173 124';
const sides = [-1, 1] as const;
const mirror = (side: number) => (side < 0 ? undefined : 'translate(320 0) scale(-1 1)');
export function GingerPet({
  shoulder,
  body,
  coat,
}: {
  shoulder?: boolean;
  body: React.Ref<SVGPathElement>;
  coat: GingerCoat;
}) {
  const iris = useIris('ginger');
  const id = useId().replace(/:/g, '');
  const paint = (name: string) => `url(#${id}${name})`;
  const c = looks[coat],
    stroke = c.edge,
    dark = c.mark,
    white = coat === 'orangeWhite',
    gold = coat === 'golden',
    pale = white ? '#fffaf1' : gold ? '#fae8cb' : '#ffdda6';
  return (
    <g stroke="none" strokeWidth="1.65" strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <StudioDefs id={id} c={{ ...coats[0], iris: white ? '#d59c46' : '#d0a857' }} />
        <Pigment id={id} coat={coat} />
        {/* 渐变跟着嘴垫的局部坐标走。只把上排主须靠根的一段染深，左右长度略有差别。 */}
        {sides.map((side) => (
          <linearGradient
            key={side}
            id={id + 'whisker' + side}
            gradientUnits="userSpaceOnUse"
            x1="141"
            x2="44"
            y1="0"
            y2="0"
          >
            <stop stopColor="#84522e" stopOpacity=".52" />
            <stop offset=".09" stopColor="#493123" />
            <stop offset={side < 0 ? 0.25 : 0.17} stopColor="#503724" />
            <stop offset={side < 0 ? 0.39 : 0.31} stopColor="#fff2d8" />
            <stop offset=".67" stopColor="#fffdf2" />
            <stop offset="1" stopColor="#fffef4" stopOpacity=".32" />
          </linearGradient>
        ))}
        <radialGradient id={id + 'ivory'}>
          <stop stopColor="#fffef9" />
          <stop offset="1" stopColor="#f6e7d4" />
        </radialGradient>
        <radialGradient id={id + 'chest'} cx=".5" cy=".65" r=".62">
          {c.bib.map((v, i) => (
            <stop key={i} stopColor={v} offset={i / 3} />
          ))}
        </radialGradient>
        <radialGradient id={id + 'root'} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="45">
          <stop offset=".25" stopColor={c.edge} stopOpacity="0" />
          <stop offset=".68" stopColor={c.edge} stopOpacity=".46" />
          <stop offset="1" stopColor={c.edge} />
        </radialGradient>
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
            <stop stopColor={c.body[2]} />
            <stop offset=".28" stopColor={c.fur[2]} />
            <stop offset=".40" stopColor={c.fur[1]} />
            <stop offset=".44" stopColor={gold ? '#e0af75' : '#cb7b3d'} />
            <stop offset=".48" stopColor={gold ? '#dfb37b' : c.fur[2]} />
            <stop offset=".57" stopColor={gold ? '#e5bc86' : c.fur[1]} />
            <stop offset=".6" stopColor={gold ? '#e6b77e' : '#d98d4e'} />
            <stop offset=".68" stopColor={gold ? '#eac38e' : c.fur[1]} />
            <stop offset=".73" stopColor={white ? '#fff9ec' : gold ? '#edc892' : '#ffd695'} />
            <stop offset="1" stopColor={white ? '#f7e6d4' : gold ? '#dba666' : '#e99d50'} />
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
          <path d="M-17 -6C-10 -16 4 -16 12 -9Q17 -3 15 6C5 18 -15 16 -17 -6Z" />
        </clipPath>
        <clipPath id={id + 'lip'}>
          <path d={lip + 'V145H147Z'} />
        </clipPath>
      </defs>
      <ellipse cx="160" cy="278" rx="146" ry="11" opacity=".18" fill="#1e1914" />
      <g data-part="tailTurn">
        <g data-part="tail">
          <use href={'#' + id + 'tail'} stroke={stroke} strokeWidth="32" />
          <use href={'#' + id + 'tail'} stroke={paint('tailPaint')} strokeWidth="29" />
          <use
            href={'#' + id + 'tail'}
            stroke={c.mark}
            opacity={gold ? 0.065 : 0.65}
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
            stroke={c.tip}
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
            fill={paint('coat')}
            stroke={stroke}
          />
          <g clipPath={paint('chestClip')}>
            {sides.map((side) => (
              <g key={side} transform={mirror(side)}>
                <path
                  d="M78 132Q87 158 116 167L102 165L106 169Q78 163 69 148M61 159Q72 175 94 183L87 183L95 188Q71 184 58 176M57 186Q75 204 93 203Q67 208 55 201"
                  fill={dark}
                  opacity={gold ? 0.09 : 0.43}
                />
                <path
                  d="M68 181Q80 190 91 191L79 192Q69 190 68 181"
                  fill="#ffdb8a"
                  opacity={gold ? 0.15 : 0.65}
                />
              </g>
            ))}
            <path
              d="M110 122Q114 144 98 167L109 159Q105 182 99 191L109 187Q99 205 120 227Q155 235 203 227Q217 210 213 186L220 190Q206 174 210 161L218 167Q203 144 209 117Z"
              data-part="gingerChest"
              fill={paint('milk')}
            />
            <path
              d="M114 131Q155 161 207 131L194 148L200 147Q186 159 164 161L168 164Q129 158 114 131"
              fill="#9b5228"
              opacity=".16"
            />
            <path
              d="M122 154Q143 168 157 164L152 168Q177 167 198 153L181 171L182 168Q143 184 122 154M130 178Q154 191 185 177L174 188L177 184Q145 195 130 178"
              fill={white ? '#ecd4ba' : '#bb632b'}
              opacity={gold ? 0.08 : 0.23}
            />
            <CoatNap coat={coat} />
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
        <RestFur id={id} coat={coat} />
        {shoulder && <ShoulderBloom color={pale} />}
      </g>
      <g data-part="headPose">
        <g data-part="head">
          {sides.map((side) => (
            <g key={side} transform={mirror(side)}>
              <g data-part={side < 0 ? 'earL' : 'earR'}>
                <path fill={paint('fur')} stroke={stroke} strokeWidth="1.65" d={ear} />
                <path d="M92 63C83 45 79 17 86 15Q96 13 121 44L112 56Z" fill={paint('shell')} />
                <g transform="translate(4 8) scale(.97 .84)">
                  <Ear v={white ? 6 : 7} side={side === 1 ? 1 : 0} />
                </g>
                <path
                  d="M81 24Q80 9 90 12Q108 17 124 38Q106 21 90 16Q84 14 81 24"
                  fill="#fff1cf"
                  opacity=".7"
                />
              </g>
            </g>
          ))}
          <path d={face} fill={paint('fur')} stroke="none" />
          <g clipPath={paint('mask')}>
            <g data-part="markings">
              <FaceFur id={id} coat={coat} />
            </g>
            <ellipse cx="160" cy="89" rx="97" ry="84" fill={paint('form')} opacity=".65" />
          </g>
          <path d={face} fill="none" stroke={stroke} strokeWidth="1.35" opacity=".92" />
          <g data-part="face">
            {sides.map((side) => (
              <JuziEye tint={iris(side)} key={side} id={id} side={side} />
            ))}
            <g data-part="muzzle">
              <Pads id={id} />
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
                <path d="M160 118V123" stroke="#724330" />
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
                  d="M150 110Q152 107 160 108Q168 107 170 110Q170 114 165 114L161 119Q160 120 159 119L155 114Q150 114 150 110Z"
                  fill={paint('rose')}
                  stroke="#924e37"
                  strokeWidth="1.15"
                />
                <path
                  d="M151 111Q156 109 157 115Q155 112 152 113M169 111Q164 109 163 115Q165 112 168 113"
                  fill="#6a3928"
                />
                <path d="M154 109Q158 108 162 109" stroke="#fff1de" />
                {sides.map((side) => (
                  <g key={side} transform={mirror(side)}>
                    <g fill="#b8804b" opacity=".26">
                      <circle cx="135" cy="111" r="1" />
                      <circle cx="140" cy="114" r="1" />
                      <circle cx="133" cy="117" r="1.05" />
                    </g>
                    <path
                      d={
                        side < 0
                          ? 'M141 113C119 111 92 119 47 131'
                          : 'M140 113C120 114 85 111 46 124'
                      }
                      stroke={paint('whisker' + side)}
                      strokeWidth="1.04"
                      fill="none"
                    />
                    <path
                      d="M139 116Q126 116 117 120M136 119Q130 120 123 123"
                      stroke="#8c5935"
                      strokeWidth=".76"
                      opacity=".43"
                      fill="none"
                    />
                    <path
                      d="M134 111Q94 104 55 113M135 116Q92 119 50 146M135 119Q97 126 66 157M137 121Q106 131 85 157M129 118Q85 123 63 142"
                      fill="none"
                      stroke="#fff9e8"
                      opacity=".88"
                      strokeWidth=".83"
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
