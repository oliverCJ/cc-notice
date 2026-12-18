import { PetDesk } from './PetDesk';
import { useId } from 'react';

export const coats = {
  maple: ['#e99b53', '#c65328', '#732e22', '#66dac4', '#166768'],
  blueberry: ['#b5b4ff', '#7774d0', '#453674', '#ffb4cc', '#a14676'],
  matcha: ['#ffe8a6', '#c79659', '#7e4c38', '#bada70', '#49744e'],
} as const;
export type Coat = keyof typeof coats;
export const coatKey = 'cc-notice.pet.coat';
export function savedCoat(): Coat {
  try {
    const value = localStorage.getItem(coatKey);
    return value === 'blueberry' || value === 'matcha' ? value : 'maple';
  } catch {
    return 'maple';
  }
}

const ink = '#332320',
  cream = '#fff5dc';
const silhouette =
  'M58 132 Q65 82 114 76 Q124 67 135 70 L131 63 Q148 62 158 71 L165 65 L171 74 Q226 76 239 129 L246 141 L242 144 L251 154 L245 155 Q247 177 220 187 Q200 199 151 199 Q94 199 71 180 Q55 169 54 155 L47 154 L56 144 L51 141Z';
const tail = 'M204 239 C248 254 304 228 306 170 C310 125 275 115 260 137 C240 166 288 196 210 203Z';

// 分层绘制，旋转的耳朵、面部和设备都保留各自的局部坐标。
export function RedPanda({ coat, body }: { coat: Coat; body: React.Ref<SVGPathElement> }) {
  const id = useId().replace(/:/g, '');
  const [sun, fur, shade, mint, deep] = coats[coat];
  const paint = (key: string) => `url(#${id}${key})`;
  return (
    <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <linearGradient id={id + 'fur'} x2="0" y2="1">
          <stop stopColor={sun} />
          <stop offset=".56" stopColor={fur} />
          <stop offset="1" stopColor={shade} />
        </linearGradient>
        <radialGradient id={id + 'chest'} cx="48%" cy="28%" r="70%">
          <stop stopColor="#684739" />
          <stop offset=".7" stopColor="#402d2b" />
          <stop offset="1" stopColor="#271f21" />
        </radialGradient>
        <linearGradient id={id + 'sleeve'} x2=".2" y2="1">
          <stop stopColor="#604038" />
          <stop offset=".5" stopColor="#493331" />
          <stop offset="1" stopColor="#302526" />
        </linearGradient>
        <linearGradient id={id + 'dark'} x2="0" y2="1">
          <stop stopColor="#59403a" />
          <stop offset="1" stopColor={ink} />
        </linearGradient>
        <linearGradient id={id + 'milk'} x2="0" y2="1">
          <stop stopColor="#fffef3" />
          <stop offset="1" stopColor="#ffd69f" />
        </linearGradient>
        <clipPath id={id + 'mask'}>
          <path d={silhouette} />
        </clipPath>
        <clipPath id={id + 'tail'}>
          <path d={tail} />
        </clipPath>
      </defs>
      <ellipse cx="160" cy="278" rx="147" ry="13" fill="#251627" opacity=".19" stroke="none" />
      <g data-part="tail">
        <path d={tail} fill={paint('fur')} />
        <g clipPath={paint('tail')} stroke="none" fill={shade}>
          <path d="M243 159 Q278 141 317 169 L310 191 Q276 168 248 181Z M249 185 Q286 190 306 213 L290 231 Q265 202 238 201Z M224 201 Q260 216 263 254 L239 260 Q241 229 213 218Z" />
          <path d="M250 148 Q273 127 308 155 L304 115 H250Z" fill={cream} />
        </g>
        <path d={tail} fill="none" />
      </g>
      <g data-part="torso">
        <path
          ref={body}
          data-testid="desktop-pet-canvas-body"
          d="M71 242 C64 205 84 177 96 155 L103 121 H201 Q211 160 224 179 Q246 213 236 245Z"
          fill={paint('chest')}
        />
        <path
          d="M77 201 Q80 175 105 144 L203 143 Q227 161 231 195 L215 181 L211 189 Q190 169 167 174 L149 183 L125 171 Q96 178 77 201"
          fill={paint('fur')}
          stroke="none"
        />
        <path
          d="M105 166 Q137 184 201 161 L200 174 Q155 203 105 178Z"
          fill={deep}
          strokeWidth="2"
        />
        <circle cx="155" cy="189" r="8" fill="#dfa251" strokeWidth="2" />
        <path d="M151 188 Q155 183 159 188" stroke={cream} strokeWidth="1.8" fill="none" />
        <path
          d="M124 197 Q142 208 157 204 L152 210 L174 205 L167 214 L180 211 Q160 227 130 216 L138 213Z"
          fill="#875a43"
          opacity=".48"
          stroke="none"
        />
      </g>
      <PetDesk mint={mint} deep={deep} paint={paint} />
      {/* 脸部始终在肩膀与前爪之前，俯身时保持面部轮廓完整。 */}
      <g data-part="head">
        <g transform="translate(31 -5) scale(.81 .89)">
          <g stroke={ink} strokeWidth="2.4" fill="none">
            <path d="M69 158 l-31 7 m32 1 -25 12 M231 158 l31 7 m-32 1 25 12" />
          </g>
          {[0, 1].map((side) => (
            <g key={side} transform={side ? 'translate(300 0) scale(-1 1)' : undefined}>
              <g data-part={side ? 'earR' : 'earL'}>
                <path d="M65 131 C37 112 29 65 52 50 Q82 36 120 87 L96 117Z" fill={paint('milk')} />
                <path
                  d="M68 115 C48 94 38 55 67 62 Q87 66 105 96Z"
                  fill="#7e3b40"
                  strokeWidth="3"
                />
                <path d="M68 108 Q48 69 66 74 Q80 79 88 99" fill="#bd7a66" stroke="none" />
              </g>
            </g>
          ))}
          <path d={silhouette} fill={paint('fur')} />
          <g clipPath={paint('mask')} stroke="none">
            <g data-part="markings">
              <path
                fill={paint('milk')}
                d="M44 134 Q61 124 81 147 Q99 165 119 154 Q150 133 181 154 Q204 165 220 146 Q236 126 257 135 V208 H44Z"
              />
              {[0, 1].map((side) => (
                <g key={side} transform={side ? 'translate(300 0) scale(-1 1)' : undefined}>
                  <path
                    d="M73 116 Q86 108 109 115 Q129 120 125 139 Q114 148 110 162 L105 158 L97 176 L86 185 Q94 163 83 148 Q65 127 73 116Z"
                    fill={shade}
                  />
                  <path
                    d="M77 112 Q82 88 107 93 L103 95 Q118 95 120 110 Q110 103 99 108 L99 105 Q86 107 77 112Z"
                    fill={cream}
                  />
                  <path d="M55 144 L67 148 L62 143 L76 150 L70 151 L78 157 L55 152Z" fill={cream} />
                  <path
                    d="M66 159 l19 5 m-15 2 11 4"
                    fill="none"
                    stroke="#be845c"
                    strokeWidth="1.5"
                  />
                </g>
              ))}
              <path
                d="M126 79 Q137 78 147 89 L151 84 L154 91 Q164 80 172 81 L158 98 L157 95 L151 108 L146 95 L144 98Z"
                fill={sun}
              />
            </g>
          </g>
          <path d={silhouette} fill="none" />
          <g data-part="face">
            {[104, 196].map((x, i) => (
              <g key={x} transform={`translate(${x} 136)`}>
                <g data-part={i ? 'eyeR' : 'eyeL'}>
                  <g data-part="openEye">
                    <ellipse rx="15" ry="14" fill="#673d29" strokeWidth="2" />
                    <g
                      data-part="pupil"
                      data-testid={
                        i ? 'desktop-pet-canvas-eye-right' : 'desktop-pet-canvas-eye-left'
                      }
                      stroke="none"
                    >
                      <ellipse rx="11" ry="12" fill="#20191a" />
                      <path d="M-8 6 Q0 10 8 6 Q1 16 -8 6" fill="#aa6040" />
                      <circle cx="-5" cy="-7" r="3.5" fill="white" />
                      <circle cx="6" cy="1" r="1.45" fill={cream} />
                    </g>
                  </g>
                  <path
                    data-part="closedEye"
                    d="M-13 1 Q0 -13 13 1"
                    strokeWidth="5"
                    fill="none"
                    opacity="0"
                  />
                  <path data-part="brow" d={i ? 'M-12 -27 l20 6' : 'M12 -27 l-20 6'} opacity="0" />
                </g>
              </g>
            ))}
            <g data-part="muzzle">
              <path
                d="M116 165 Q127 135 150 135 Q173 135 184 165 Q176 187 150 186 Q124 187 116 165"
                fill={cream}
                stroke="none"
              />
              <path
                d="M139 150 C137 143 164 143 161 150 Q158 157 150 158 Q143 157 139 150"
                fill={ink}
                strokeWidth="2"
              />
              <path d="M144 149 q5 -3 10 -1" stroke="#caa693" fill="none" strokeWidth="2" />
              <g transform="translate(150 166)" pointerEvents="none">
                <path
                  data-part="concern"
                  opacity="0"
                  d="M-10 4 Q0 -4 10 4"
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
                  <ellipse cx="-40" cy="-8" rx="8" ry="3.8" />
                  <ellipse cx="40" cy="-8" rx="8" ry="3.8" />
                </g>
              </g>
              <path
                data-part="mouth"
                d="M150 158 V164 M137 165 Q145 170 150 164 Q155 170 163 165"
                fill="none"
                strokeWidth="3.5"
              />
              <path
                data-part="smile"
                d="M138 161 Q150 165 162 161 Q160 177 150 177 Q140 177 138 161"
                fill="#ff8885"
                strokeWidth="3"
                opacity="0"
              />
            </g>
          </g>
          <g stroke="#fff5dc" strokeWidth="1.8" fill="none">
            <path d="M87 157 Q68 152 39 154 M86 162 L43 174 M213 157 Q232 152 261 154 M214 162 L257 174" />
          </g>
        </g>
        <g data-part="emotion" opacity="0">
          <circle cx="251" cy="79" r="20" fill={cream} />
          <text
            data-part="mark"
            x="251"
            y="88"
            fontSize="26"
            textAnchor="middle"
            fontWeight="900"
            fill={shade}
            stroke="none"
          >
            ♥
          </text>
        </g>
      </g>
    </g>
  );
}
