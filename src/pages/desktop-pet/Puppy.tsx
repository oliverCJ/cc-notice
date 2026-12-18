import { useId } from 'react';
import { PetDesk } from './PetDesk';

const cream = '#fff8e8';
const edge = '#543328';
const head = {
  corgi:
    'M85 86 Q87 53 125 43 Q139 39 145 42 L143 38 Q151 37 158 41 C200 38 222 62 225 89 L230 96 L226 96 L231 103 L226 102 Q222 119 200 124 C179 137 133 137 110 124 Q90 119 84 105 L79 106 L84 98 L80 98Z',
  yellowDog:
    'M88 87 C88 59 113 37 145 39 Q151 36 162 39 C190 37 220 54 222 88 Q230 105 217 116 Q209 124 193 125 C171 137 139 137 117 126 Q92 123 86 108 Q83 99 88 87Z',
};
const curl =
  'M201 202 C226 207 259 193 259 168 C259 149 235 150 236 165 Q237 171 245 166 C248 190 215 185 215 159 C216 119 281 113 289 161 Q299 224 211 226Z';
const brush =
  'M194 213 C250 217 229 171 272 148 L271 153 L282 151 Q271 167 276 183 L280 179 Q276 209 250 220 Q218 232 195 224Z';

// 两只幼犬共用颈部支点，耳廓、面罩、尾巴和配饰各自绘制。
export function Puppy({
  breed,
  body,
}: {
  breed: 'yellowDog' | 'corgi';
  body: React.Ref<SVGPathElement>;
}) {
  const corgi = breed === 'corgi';
  const id = useId().replace(/:/g, '');
  const paint = (part: string) => `url(#${id}${part})`;
  const face = head[breed],
    tail = corgi ? brush : curl;
  const [gold, honey, shade, scarf, deep] = corgi
    ? ['#ffcd78', '#e9883d', '#ad5126', '#44acaa', '#225b68']
    : ['#ffe199', '#f6b543', '#b96924', '#e36046', '#8c3432'];
  return (
    <g stroke={edge} strokeWidth="2.35" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        {[
          ['coat', gold, honey, shade],
          ['milk', '#fffdf6', cream, '#f0cea2'],
          ['sleeve', honey, corgi ? '#ffe6c5' : '#ffd589', corgi ? cream : '#ffe5ad'],
          ['iris', '#24191c', '#492824', '#bd7641'],
          ['nose', '#583938', '#26191e', '#21171b'],
        ].map(([name, a, b, c]) => (
          <linearGradient key={name} id={id + name} x2="0" y2="1">
            <stop stopColor={a} />
            <stop offset=".68" stopColor={b} />
            <stop offset="1" stopColor={c} />
          </linearGradient>
        ))}
        <radialGradient id={id + 'light'} cx=".48" cy=".28" r=".76">
          <stop stopColor={gold} />
          <stop offset=".68" stopColor={honey} />
          <stop offset="1" stopColor={shade} />
        </radialGradient>
        <radialGradient id={id + 'blush'}>
          <stop stopColor="#f28269" stopOpacity=".72" />
          <stop offset="1" stopColor="#f28269" stopOpacity="0" />
        </radialGradient>
        <clipPath id={id + 'face'}>
          <path d={face} />
        </clipPath>
        <clipPath id={id + 'tail'}>
          <path d={tail} />
        </clipPath>
        <clipPath id={id + 'eye'}>
          <ellipse rx="13.5" ry="15" />
        </clipPath>
      </defs>
      <ellipse cx="158" cy="279" rx="148" ry="12" stroke="none" fill="#311e21" opacity=".15" />
      <g data-part="tail">
        <path d={tail} fill={paint('light')} />
        <g clipPath={paint('tail')} stroke="none">
          <path
            d={
              corgi
                ? 'M225 153 L249 186 L250 179 L265 191 L264 183 L291 201 L288 135Z'
                : 'M214 163 L228 174 L226 167 L251 174 L250 186 L217 189Z'
            }
            fill={corgi ? cream : gold}
          />
          <path
            d={corgi ? 'M254 168 Q245 194 229 202' : 'M228 145 C243 123 278 136 280 161'}
            fill="none"
            stroke="#fff2c5"
            opacity=".52"
            strokeWidth="3"
          />
        </g>
        <path d={tail} fill="none" />
      </g>
      <g data-part="torso">
        <path
          ref={body}
          data-testid="desktop-pet-canvas-body"
          d="M111 109 Q106 136 92 157 C77 180 73 204 97 215 Q152 235 213 215 C237 205 233 179 219 157 Q204 133 199 109Z"
          fill={paint('coat')}
        />
        <path
          d="M102 150 Q90 168 99 187 L101 181 Q110 216 155 221 Q197 218 210 182 L212 188 Q217 159 202 140 L194 121 H115Z"
          fill={paint('milk')}
          stroke="none"
        />
        <path
          d="M124 162 Q140 169 157 166 L151 171 L183 165 Q167 184 147 185 L151 181Z"
          fill="#efd5ae"
          opacity=".65"
          stroke="none"
        />
        {[0, 1].map((i) => (
          <g key={i} transform={i ? 'translate(310 0) scale(-1 1)' : undefined}>
            <path d="M92 162 Q65 186 91 211 Q101 216 110 202" fill={paint('coat')} />
            <path
              d="M83 212 C84 201 109 199 115 213 Q118 222 106 222 H89 Q80 222 83 212Z"
              fill={corgi ? cream : '#ffe1a0'}
            />
            <path
              d="M92 220 q-1 -4 1 -6 M101 221 q-1 -4 1 -6"
              fill="none"
              stroke="#bf8a61"
              strokeWidth="1.5"
            />
          </g>
        ))}
        {corgi ? (
          <>
            <path
              d="M106 119 Q155 139 205 118 L199 140 L159 165 Q156 168 151 164 L110 141Z"
              fill={scarf}
            />
            <path
              d="M116 139 L155 159 L193 138"
              stroke="#caffdf"
              strokeWidth="1.8"
              strokeDasharray="3 4"
              fill="none"
            />
            <path
              d="M155 136 l3 6 6 1 -5 5 1 6 -5 -3 -6 3 1 -6 -5 -5 7 -1Z"
              strokeWidth="1.3"
              fill="#ffe194"
            />
          </>
        ) : (
          <>
            <path d="M106 117 Q155 140 205 117 L202 136 Q154 154 108 136Z" fill={scarf} />
            <circle cx="155" cy="149" r="10" fill="#ffc347" />
            <path d="M150 146 q4 -6 10 -2" stroke={cream} fill="none" />
            <circle cx="155" cy="151" r="2" stroke="none" fill={deep} />
          </>
        )}
      </g>
      <PetDesk mint={corgi ? '#84d5c8' : '#f89a77'} deep={deep} paint={paint} />
      <g data-part="head">
        {[0, 1].map((i) => (
          <g key={i} transform={i ? 'translate(310 0) scale(-1 1)' : undefined}>
            <g data-part={i ? 'earR' : 'earL'}>
              {corgi ? (
                <>
                  <path d="M91 86 C72 77 57 26 73 19 Q88 12 125 53Z" fill={paint('light')} />
                  <path d="M90 74 Q70 44 79 29 Q88 26 114 58Z" fill="#b85d42" stroke="none" />
                  <path
                    d="M89 68 Q79 48 82 36 Q96 41 107 59 L97 57 L99 63 L91 59Z"
                    fill="#ffa38c"
                    stroke="none"
                  />
                  <path d="M73 32 Q73 19 84 24" strokeWidth="2" stroke="#fff1b1" fill="none" />
                </>
              ) : (
                <>
                  <path d="M89 91 Q74 59 91 33 Q100 23 131 51Z" fill={paint('light')} />
                  <path d="M92 70 Q85 49 97 38 L117 56Z" fill="#bf643b" stroke="none" />
                  <path
                    d="M89 42 L99 32 Q107 32 119 42 L111 40 L98 54Z"
                    fill={shade}
                    stroke="none"
                  />
                </>
              )}
            </g>
          </g>
        ))}
        <path d={face} fill={paint('light')} />
        <g clipPath={paint('face')} stroke="none">
          <g data-part="markings">
            {corgi ? (
              <path
                d="M154 40 C146 54 151 68 141 83 Q125 103 108 98 L111 102 Q94 101 80 89 L76 140 H237 L237 87 Q220 101 201 102 L206 98 Q183 102 168 82 C159 69 164 50 154 40Z"
                fill={paint('milk')}
              />
            ) : (
              <path
                d="M77 99 Q90 112 118 111 Q155 87 192 111 Q218 112 234 95 V143 H78Z"
                fill="#ffd58b"
              />
            )}
            <path
              d="M115 58 Q127 45 143 46 M161 45 Q180 44 195 58"
              stroke="#fff1c6"
              opacity=".45"
              fill="none"
              strokeWidth="2"
            />
          </g>
        </g>
        <path d={face} fill="none" />
        <g data-part="face">
          {[121, 189].map((x, i) => (
            <g key={x} transform={`translate(${x} 86)`}>
              <g data-part={i ? 'eyeR' : 'eyeL'}>
                <ellipse
                  cx={i ? 8 : -8}
                  cy="18"
                  rx="14"
                  ry="6.5"
                  fill={paint('blush')}
                  stroke="none"
                />
                <path
                  d="M-11 -19 Q-3 -30 8 -23 Q12 -17 4 -18 Q-3 -20 -11 -16Z"
                  fill={corgi ? '#fff1ce' : '#ffe7a9'}
                  transform={i ? 'scale(-1 1)' : undefined}
                  stroke="none"
                />
                <g
                  data-part="openEye"
                  transform={corgi ? undefined : `rotate(${i ? 7 : -7}) scale(1.03 .91)`}
                >
                  <ellipse cy="-1" rx="15" ry="16" fill="#9f5931" opacity=".38" stroke="none" />
                  <ellipse
                    rx="13.5"
                    ry="15"
                    fill={paint('iris')}
                    stroke="#472825"
                    strokeWidth="1.8"
                  />
                  <g clipPath={paint('eye')}>
                    <g
                      data-part="pupil"
                      data-testid={`desktop-pet-canvas-eye-${i ? 'right' : 'left'}`}
                      stroke="none"
                    >
                      <ellipse cy="-1" rx="10.6" ry="12.2" fill="#251922" />
                      <path d="M-8 6 Q0 11 8 6 Q0 15 -8 6" fill="#854728" />
                      <circle cx="-4" cy="-6" r="4.2" fill="#fff" />
                      <circle cx="5" cy="2" r="1.9" fill="#fff8db" />
                    </g>
                  </g>
                </g>
                <path
                  data-part="closedEye"
                  d="M-10 2 Q0 -10 10 2"
                  strokeWidth="3.8"
                  fill="none"
                  opacity="0"
                />
                <path
                  data-part="brow"
                  d={i ? 'M-10 -21 q7 6 18 5' : 'M10 -21 q-7 6 -18 5'}
                  fill="none"
                  opacity="0"
                />
              </g>
            </g>
          ))}
          <g data-part="muzzle">
            <path
              d="M131 110 C130 96 143 93 155 94 C171 93 181 100 179 111 Q176 130 155 130 Q135 131 131 110"
              fill={corgi ? '#fffaf0' : '#ffedc2'}
              stroke="none"
            />
            <g transform="translate(155 114)" pointerEvents="none">
              <path
                data-part="concern"
                opacity="0"
                d="M-8 4 Q0 -4 8 4"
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
                <ellipse cx="-32" cy="-8" rx="8" ry="3.8" />
                <ellipse cx="32" cy="-8" rx="8" ry="3.8" />
              </g>
            </g>
            <g data-part="mouth">
              {corgi && (
                <>
                  <path
                    d="M142 109 Q155 113 168 109 Q164 122 155 122 Q146 122 142 109Z"
                    fill="#5a2926"
                    strokeWidth="1.4"
                  />
                  <path
                    d="M148 117 Q155 113 162 117 Q161 126 155 126 Q149 126 148 117Z"
                    fill="#ff9890"
                    strokeWidth="1.4"
                  />
                </>
              )}
              <path
                d={
                  corgi
                    ? 'M155 106 V110 M139 106 Q144 114 155 110 Q166 114 171 106'
                    : 'M155 106 V111 M141 108 Q145 117 155 111 Q165 117 169 108'
                }
                strokeWidth="2.2"
                fill="none"
              />
            </g>
            <g data-part="smile" opacity="0">
              <path
                d="M141 107 Q155 114 169 107 Q168 124 155 126 Q142 124 141 107Z"
                fill="#602a2b"
              />
              <g data-part="dogTongue">
                <path
                  d="M146 117 Q155 113 164 117 Q165 132 155 132 Q145 132 146 117Z"
                  strokeWidth="1.6"
                  fill="#fb8a88"
                />
                <path d="M155 117 v6" stroke="#c2595d" strokeWidth="1.5" />
              </g>
            </g>
            <path
              d="M144 99 C144 93 165 93 166 99 Q165 106 155 108 Q145 106 144 99Z"
              fill={paint('nose')}
              strokeWidth="1.6"
              stroke="#352023"
            />
            <path d="M148 98 Q151 96 157 97" stroke="#b9927f" strokeWidth="1.9" fill="none" />
            {[136, 174].map((x) => (
              <g key={x} fill="#b97449" opacity=".75" stroke="none">
                <circle cx={x} cy="104" r="1" />
                <circle cx={x + 2} cy="109" r="1" />
              </g>
            ))}
          </g>
        </g>
        <g data-part="emotion" opacity="0">
          <circle cx="249" cy="94" r="17" fill={cream} />
          <text
            data-part="mark"
            x="249"
            y="102"
            textAnchor="middle"
            fontSize="22"
            fontWeight="bold"
            fill={edge}
            stroke="none"
          >
            ♥
          </text>
        </g>
      </g>
    </g>
  );
}
