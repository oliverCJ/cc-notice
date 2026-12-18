import { useId } from 'react';
import { PetDesk } from './PetDesk';

type Breed = 'calico' | 'ginger';
const palettes = {
  calico: ['#fffdf2', '#fff7e5', '#dbc6b0', '#cd5b4f', '#853548', '#83b8a1'],
  ginger: ['#ffdc89', '#f79b43', '#c86426', '#6894b4', '#304a71', '#a2b854'],
} as const;
const faces = {
  calico:
    'M88 95 Q86 50 139 47 L146 43 L148 46 Q210 39 221 90 L227 97 L222 98 L226 105 Q205 128 174 130 Q155 139 130 130 Q98 126 83 105 L89 102 L83 97Z',
  ginger:
    'M81 97 Q80 52 141 47 L150 43 L149 46 C219 42 231 85 227 103 L232 103 Q223 124 194 129 Q154 142 116 130 Q86 122 77 105 L82 105Z',
};
const ink = '#392827';
const milk = '#fff7e5';
const coal = '#464044';
const rust = '#dc782e';

// 两只猫共享工作台与颈部坐标，脸型、耳廓、花纹和尾巴分别绘制。
export function GardenPet({ breed, body }: { breed: Breed; body: React.Ref<SVGPathElement> }) {
  const id = useId().replace(/:/g, '');
  const paint = (name: string) => `url(#${id}${name})`;
  const tri = breed === 'calico';
  const [light, mid, dark, mint, deep, iris] = palettes[breed];
  const outline = faces[breed];
  const tail =
    'M193 214 Q250 225 254 182 C256 148 230 134 248 110 Q263 89 285 100 C300 108 293 127 280 123 Q263 119 270 140 C298 220 246 241 195 227Z';
  const torso =
    breed === 'ginger'
      ? 'M112 106 C100 144 68 178 86 209 Q108 235 197 222 C253 213 213 145 196 108Z'
      : 'M111 106 Q109 128 97 153 Q73 215 109 220 Q153 229 202 221 Q236 210 212 153 L194 106Z';
  return (
    <g stroke={ink} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
      <defs>
        {[
          ['coat', light, mid, dark],
          ['milk', '#fffef7', '#fff8e9', '#ebd1ad'],
          ['sleeve', tri ? '#fffbef' : '#df762c', tri ? '#f7ead4' : '#ffb557', '#fff3d9'],
          ['iris', '#433631', iris, '#e4e99f'],
        ].map(([name, a, b, c]) => (
          <linearGradient key={name} id={id + name} x2="0" y2="1">
            <stop stopColor={a} />
            <stop offset=".58" stopColor={b} />
            <stop offset="1" stopColor={c} />
          </linearGradient>
        ))}
        {[
          ['mask', outline],
          ['ring', tail],
          ['bib', torso],
        ].map(([key, d]) => (
          <clipPath key={key} id={id + key}>
            <path d={d} />
          </clipPath>
        ))}
      </defs>
      <ellipse cx="160" cy="278" rx="146" ry="11" fill={ink} opacity=".16" stroke="none" />
      <g data-part="tail">
        <path d={tail} fill={paint('coat')} />
        <g clipPath={paint('ring')} stroke="none">
          <>
            <path
              d="M239 94 H297 V134 Q265 115 235 142Z M242 150 Q264 133 291 143 V161 Q265 150 242 166Z M245 180 Q266 166 292 179 V198 Q262 181 241 194Z M233 198 Q259 198 267 220 L249 231 Q244 214 224 210Z"
              fill={tri ? coal : '#bf5822'}
            />
            {tri && <path d="M238 163 Q256 147 295 165 L289 178 Q270 167 242 183Z" fill={rust} />}
          </>
        </g>
        <path d={tail} fill="none" />
      </g>
      <g data-part="torso">
        <path ref={body} data-testid="desktop-pet-canvas-body" d={torso} fill={paint('coat')} />
        <g clipPath={paint('bib')} stroke="none">
          {tri ? (
            <>
              <path d="M80 115 L126 115 Q141 163 89 193Z" fill={coal} />
              <path d="M225 149 Q186 140 192 177 Q217 201 189 225 H240Z" fill={rust} />
            </>
          ) : (
            <path
              d="M77 139 L121 152 L79 151Z M76 164 L115 175 L80 176Z M232 139 L192 152 L236 151Z M233 165 L197 176 L234 176Z"
              fill="#b75221"
            />
          )}
          <path
            d="M110 124 Q155 136 201 124 L191 157 L197 153 Q215 207 159 220 Q104 214 115 166 L120 169Z"
            fill={paint('milk')}
          />
        </g>
        <path d="M110 121 Q151 143 200 121 L197 136 Q155 153 112 136Z" fill={mint} />
        <>
          <circle cx="155" cy="146" r="8" fill="#ffd063" />
          <path d="M149 145 h12 M155 150 v4" strokeWidth="1.6" />
        </>
        {[104, 206].map((x) => (
          <g key={x} transform={`translate(${x} 216)`}>
            <path d="M-15 1 Q-12 -10 0 -9 Q14 -10 14 2 Q14 9 0 8 Q-16 9 -15 1" fill={milk} />
            <path d="M-5 7 v-4 M3 7 v-4" strokeWidth="1.3" stroke="#ad795a" />
          </g>
        ))}
      </g>
      <PetDesk mint={mint} deep={deep} paint={paint} />
      <g data-part="head">
        {[0, 1].map((i) => (
          <g key={i} transform={i ? 'translate(310 0) scale(-1 1)' : undefined}>
            <g data-part={i ? 'earR' : 'earL'}>
              <>
                <path
                  d="M92 90 Q81 21 90 22 Q103 21 134 55Z"
                  fill={tri && !i ? coal : paint('coat')}
                />
                <path d="M96 73 L93 32 Q105 39 120 59Z" fill="#f3aaa0" strokeWidth="1.7" />
                <path d="M97 72 L97 50 L104 60 L106 53 L116 61Z" fill={milk} stroke="none" />
              </>
            </g>
          </g>
        ))}
        <path d={outline} fill={paint('coat')} />
        <g clipPath={paint('mask')} stroke="none">
          <g data-part="markings">
            {tri ? (
              <>
                <path d="M73 43 L148 37 Q152 66 131 77 C122 98 103 105 80 97Z" fill={coal} />
                <path d="M157 42 Q172 76 165 86 Q183 108 223 91 L230 30Z" fill={rust} />
                <path
                  d="M170 43 L179 67 L186 40 M202 53 L193 72 L214 57 M220 76 L203 81 L228 85"
                  fill="#a14629"
                />
                <path d="M97 53 L114 72 L108 52 M120 44 L130 65 L135 43" fill="#241f29" />
              </>
            ) : (
              <>
                <path
                  d="M126 44 L142 70 L141 43 L155 65 L165 44 L166 70 L183 44Z M76 73 L110 83 L76 84Z M75 88 L107 96 L77 99Z M234 73 L201 83 L234 84Z M234 88 L203 96 L233 99Z"
                  fill="#b95321"
                />
                <path
                  d="M77 106 Q111 121 137 104 Q155 93 173 104 Q200 120 232 105 V142 H78Z"
                  fill={milk}
                />
              </>
            )}
          </g>
        </g>
        <path d={outline} fill="none" />
        <g data-part="face">
          {[123, 187].map((x, i) => (
            <g key={x} transform={`translate(${x} 88)`}>
              <g data-part={i ? 'eyeR' : 'eyeL'}>
                <g data-part="openEye">
                  <ellipse rx={14} ry="13" fill={paint('iris')} />
                  <g
                    data-part="pupil"
                    stroke="none"
                    data-testid={`desktop-pet-canvas-eye-${i ? 'right' : 'left'}`}
                  >
                    <ellipse rx={5.8} ry="10" fill="#211b1a" />
                    <circle cx="-3" cy="-5" r="3.6" fill="white" />
                    <circle cx="3" cy="2" r="1.35" fill="#fff3b5" />
                  </g>
                </g>
                <path
                  data-part="closedEye"
                  opacity="0"
                  d="M-10 0 Q0 -9 10 0"
                  strokeWidth="3.5"
                  fill="none"
                />
                <path data-part="brow" d={i ? 'M-8 -20 l17 6' : 'M8 -20 l-17 6'} opacity="0" />
              </g>
            </g>
          ))}
          <g data-part="muzzle">
            <>
              <path
                d="M91 99 L128 104 M88 110 L127 109 M219 99 L182 104 M222 110 L183 109"
                strokeWidth="1.45"
                fill="none"
                stroke="#754a38"
              />
              <path
                d="M130 109 Q136 98 155 101 Q171 98 180 109 Q176 123 155 120 Q132 122 130 109"
                fill="#fffaf1"
                stroke="none"
              />
            </>
            <path d="M149 103 Q155 100 161 103 L155 109Z" fill="#f9958a" strokeWidth="1.9" />
            <g transform="translate(155 112)" pointerEvents="none">
              <path
                data-part="concern"
                opacity="0"
                d="M-7 4 Q0 -4 7 4"
                fill="none"
                strokeWidth="2.6"
              />
              <ellipse
                data-part="wonder"
                opacity="0"
                cy="2"
                rx="3.6"
                ry="4.2"
                fill="#683638"
                strokeWidth="1.6"
              />
              <g data-part="blush" opacity="0" fill="#ef7e78" stroke="none">
                <ellipse cx="-28" cy="-8" rx="8" ry="3.8" />
                <ellipse cx="28" cy="-8" rx="8" ry="3.8" />
              </g>
            </g>
            <path
              data-part="mouth"
              d="M155 108 V111 M142 111 Q147 117 155 111 Q163 117 168 111"
              fill="none"
              strokeWidth="2.1"
            />
            <g data-part="smile" opacity="0">
              <path
                d="M142 112 Q155 118 168 112 Q165 128 155 128 Q145 128 142 112"
                fill="#562926"
              />
              <path
                d="M148 121 Q155 117 162 121 Q155 132 148 121"
                fill="#fc9489"
                strokeWidth="1.6"
              />
            </g>
          </g>
        </g>
        <g data-part="emotion" opacity="0">
          <circle cx="247" cy="82" r="18" fill={milk} />
          <text
            data-part="mark"
            x="247"
            y="90"
            textAnchor="middle"
            fill={ink}
            fontWeight="bold"
            fontSize="23"
            stroke="none"
          >
            ♥
          </text>
        </g>
      </g>
    </g>
  );
}
