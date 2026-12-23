import { caps } from '@/domain/desktopPetCaps';
const ink = '#332320',
  cream = '#fff5dc';
export function PetDesk({
  mint,
  deep,
  paint,
  armStroke,
  armPaint,
  armId,
}: {
  armStroke?: string;
  armPaint?: [string, string];
  armId?: string;
  mint: string;
  deep: string;
  paint: (name: string) => string;
}) {
  return (
    <>
      <g data-part="keyboard" transform="translate(45 0)">
        <path d="M22 274 H238" stroke="#392334" opacity=".3" strokeWidth="13" />
        <path
          d="M38 227 H227 L243 269 V278 Q243 283 236 283 H24 Q16 283 17 275 V268Z"
          fill={deep}
        />
        <path
          d="M38 225 H224 Q229 225 230 231 L243 269 Q244 275 236 275 H24 Q15 275 18 268 L31 231 Q32 225 38 225Z"
          fill={mint}
        />
        <path d="M30 276 H226" stroke="#fff2bd" strokeWidth="1.4" opacity=".9" />
        <circle cx="229" cy="278" r="1.7" fill="#ffe095" stroke="none" />
        {caps.map(({ name, x, y, width }) => (
          <g key={name} transform={`translate(${x} ${y})`}>
            <rect width={width} height="7" rx="2.5" fill={deep} strokeWidth="1.1" />
            <rect
              width={width}
              height="5.4"

              rx="2.3"
              fill={width > 16 ? '#ffc568' : cream}
              strokeWidth="1.1"
              data-part={'cap-' + name}
            />
            <path
              d={`M${width * 0.32} 3.2 h${width * 0.36}`}
              stroke={deep}
              opacity=".45"
              strokeWidth="1.15"
            />
          </g>
        ))}
      </g>
      <g transform="translate(-241 0)">
        <g data-part="mouse">
          <g transform="translate(271 251) scale(.82 .92) translate(-271 -251)">
            <ellipse cx="271" cy="271" rx="22" ry="8" opacity=".2" fill={ink} stroke="none" />
            <path
              d="M251 260 C251 245 257 226 271 226 C285 226 292 244 292 260 C292 282 251 282 251 260Z"
              fill={deep}
            />
            <path
              d="M251 256 C251 241 257 225 271 225 C285 225 292 241 292 256 C292 277 251 277 251 256Z"
              fill={paint('milk')}
              strokeWidth="2.6"
            />
            <g data-part="click-left" opacity="0">
              <path d="M273 251 L290 249 Q290 264 273 268Z" fill={mint} stroke="none" />
              <path d="M294 256 l7 3 M291 266 l5 6" stroke={mint} strokeWidth="3.5" />
            </g>
            <g data-part="click-right" opacity="0">
              <path d="M269 251 L253 249 Q253 264 269 268Z" fill="#ffb64b" stroke="none" />
              <path d="M248 256 l-7 3 M251 266 l-5 6" stroke="#ffb64b" strokeWidth="3.5" />
            </g>
            <path d="M253 248 Q271 252 290 248 M271 250 V271" strokeWidth="2" fill="none" />
            <rect x="266" y="244" width="10" height="17" rx="5" fill="#ffbd53" strokeWidth="1.8" />
            <path
              data-part="wheel-tread"
              d="M269 250h4 M269 254h4"
              stroke="#89532e"
              strokeWidth="1.7"
            />
            <g data-part="scroll-arrow" opacity="0" fill="none" strokeWidth="2.7" stroke={deep}>
              <path d="M-5 1 L0 -4 L5 1 M-5 7 L0 2 L5 7" />
            </g>
            <path d="M261 237 Q263 231 270 230" stroke="#fff" strokeWidth="3" fill="none" />
          </g>
        </g>
      </g>
      <g
        fill={armPaint ? undefined : paint('sleeve')}
        stroke={armStroke}
        strokeWidth={armStroke ? 1.5 : 2.4}
      >
        <path
          fill={armPaint?.[0]}
          id={armId}
          data-part="leftArm"
          d="M83 180 Q82 247 118 235 Q138 231 118 180Z"
        />
        <path
          fill={armPaint?.[1]}
          data-part="arm"
          d="M185 180 Q182 244 218 235 Q238 231 221 180Z"
        />
      </g>
      <g data-part="tapL" opacity="0" strokeWidth="3.5" stroke="#fff1a8">
        <path d="M59 215 l-8 -7 M63 205 l-2 -9" />
      </g>
      <g data-part="tapR" opacity="0" strokeWidth="3.5" stroke="#fff1a8">
        <path d="M211 213 l8 -7 M208 202 l2 -8" />
      </g>
      <g data-part="wag" opacity="0" fill="none" stroke={mint} strokeWidth="4">
        <path d="M268 120 q12 -13 29 -5 M275 108 q11 -8 20 -5" />
      </g>
      <g data-part="cheer" opacity="0" strokeWidth="2" fill="#ffda5a">
        <path d="M30 56 l6 13 14 5 -14 6 -6 14 -5 -14 -13 -6 13 -5Z M273 32 l4 11 11 4 -11 5 -4 11 -5 -11 -10 -5 10 -4Z" />
        <path stroke={mint} strokeWidth="6" d="M21 109 l-6 -8 M292 79 l9 -5 M69 31 l-6 -10" />
      </g>
      <g data-part="call" opacity="0" strokeWidth="5" stroke="#ffb832" fill="none">
        <path d="M269 85 l16 -12 M274 99 h22 M272 111 l14 8" />
      </g>
      <g data-part="sulk" opacity="0" fill="#7cdbff" strokeWidth="2">
        <path d="M85 170 Q68 191 85 192 Q101 192 85 170Z" />
      </g>
      <g data-part="pat" opacity="0" stroke="#fff5dc" strokeWidth="3" fill="none">
        <path d="M55 63 L47 57 M65 52 L62 42 M78 47 L81 39" />
      </g>
      {[112, 212].map((x, i) => (
        <g
          key={x}
          id={!i && armId ? armId + 'Toes' : undefined}
          data-part={i ? 'right' : 'left'}
          data-testid={i ? 'desktop-pet-canvas-paw-right' : 'desktop-pet-canvas-paw-left'}
        >
          <g transform={`translate(${x} 222)`}>
            {(!i || armId) && (
              <g data-part={i ? 'padR' : 'pad'} opacity="0" stroke="none" fill="#cc917b">
                <path d="M-8 0 Q-9 -5 -4 -6 Q0 -10 4 -6 Q10 -5 8 0 Q7 4 0 2 Q-8 4 -8 0" />
                <ellipse cx="-8" cy="6" rx="2.7" ry="3" />
                <ellipse cx="0" cy="8" rx="2.8" ry="3.4" />
                <ellipse cx="8" cy="6" rx="2.7" ry="3" />
              </g>
            )}
            <g data-part={i ? 'toesR' : 'toesL'} fill="none" stroke="#947365" strokeWidth="1.6">
              <path d="M-9 10 q2 -4 1 -7 M-1 12 v-7 M7 11 q-1 -6 0 -7" />
              <path d="M-10 12 l-1 2 M-1 14 v1 M8 12 l1 2" stroke="#ebc7a1" strokeWidth="2" />
            </g>
          </g>
        </g>
      ))}
    </>
  );
}
