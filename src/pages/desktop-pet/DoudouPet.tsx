import { IrisDisk, useIris, type Tint, silverIris } from './PetIris';
import { RestFur } from './RestFur';
import { Ear, Tail } from './catFur';
import { ShoulderBloom } from './ShoulderBloom';
import { useId } from 'react';
import { PetDesk } from './PetDesk';

// 眼缘和虹膜固定在眼眶里，只有深瞳与高光跟随；头部倾斜不改变眼线厚度。
function SilverEye({
  side,
  paint,
  tint,
}: {
  tint: Tint;
  side: -1 | 1;
  paint: (part: string) => string;
}) {
  return (
    <g transform={`translate(${160 + 34 * side} 83)`}>
      <g data-part={side < 0 ? 'eyeL' : 'eyeR'}>
        <g data-part="openEye" clipPath={paint('lids')}>
          <g transform={`scale(${-side} 1)`}>
            <g data-part="silverEye" transform="scale(.9 .96)">
              <path d="M-23 -11Q-4 -28 16 -14Q-5 -24 -23 -11" fill="#7f8490" opacity=".4" />
              <path
                data-part="eyeliner"
                d="M-22 -9Q-20 -9 -17 -11C-9 -21 6 -20 14 -13C20 -8 19 -1 20 6Q20 9 21 12Q18 10 15 12C1 21 -18 16 -22 -9Z"
                fill="#221f23"
              />
              <IrisDisk r={21} fill={paint('iris')} tint={tint} clipPath={paint('irisClip')} />
              <g clipPath={paint('irisClip')}>
                <path
                  d="M-22 -2Q-3 -23 22 -4V-25H-23Z"
                  fill={tint?.[4] ?? '#29272a'}
                  opacity=".5"
                />
                {Array.from({ length: 15 }, (_, i) => (
                  <path
                    key={i}
                    d="M0 14L.6 18"
                    transform={`rotate(${i * 12 - 78})`}
                    stroke={tint?.[0] ?? '#fff2b3'}
                    opacity=".32"
                    strokeWidth=".8"
                  />
                ))}
                <g transform={`scale(${-side} 1) translate(${-side * 0.8} -1)`}>
                  <g
                    data-part="pupil"
                    data-testid={
                      side < 0 ? 'desktop-pet-canvas-eye-left' : 'desktop-pet-canvas-eye-right'
                    }
                  >
                    <g data-part="silverPupil">
                      <ellipse rx="12.9" ry="13.6" fill={paint('glass')} />
                      <path d="M-10 -6Q-3 -18 9 -9Q2 -5 -10 -6" fill="#70817c" opacity=".4" />
                      <ellipse cx="-6" cy="-7.6" rx="3.1" ry="2.6" fill="#fffef6" />
                      <circle cx="-1.5" cy="-11.2" r="1.3" fill="white" />
                      <circle cx="7" cy="7" r="1.05" fill="#f5ecca" opacity=".8" />
                    </g>
                  </g>
                </g>
              </g>
              <path
                d="M-14 6Q-7 15 6 12"
                stroke={tint?.[0] ?? '#ffeca4'}
                opacity=".57"
                strokeWidth="1.1"
                fill="none"
              />
            </g>
          </g>
        </g>
        <path
          data-part="closedEye"
          opacity="0"
          d="M-17 0 Q0 12 17 0"
          stroke="#26252a"
          strokeWidth="3.5"
          fill="none"
        />
        <path
          data-part="brow"
          opacity="0"
          d={side < 0 ? 'M-11 -21l19 5' : 'M11 -21l-19 5'}
          fill="none"
          stroke="#737681"
          strokeWidth="2.3"
        />
      </g>
    </g>
  );
}

// 同色短绒按颜色合并笔画，不在动画帧内重新生成。
const wisps = [0, 1, 2].map((group) =>
  Array.from({ length: 74 }, (_, i) => {
    if (i % 3 !== group) return '';
    const x = 97 + ((i * 71) % 128),
      y = 33 + ((i * 13) % 26) + Math.abs(x - 160) * 0.13;
    return `M${x} ${y}q${(x - 160) * -0.04} 3 ${(x - 160) * -0.08} ${4 + (i % 5)}`;
  }).join('')
);

const upperLip = 'M147 119C150 122.5 155 122 160 118C165 122 170 122.5 173 119';

export function DoudouPet({
  shoulder,
  body,
}: {
  shoulder?: boolean;
  body: React.Ref<SVGPathElement>;
}) {
  const iris = useIris('doudou');
  const id = useId().replace(/:/g, '');
  const paint = (n: string) => `url(#${id}${n})`;
  return (
    <g data-character="doudou" strokeLinecap="round" strokeLinejoin="round" stroke="none">
      <defs>
        <radialGradient id={id + 'silver'} cx=".49" cy=".4" r=".64">
          <stop offset="0" stopColor="#fffef9" />
          <stop offset="0.44" stopColor="#faf9f5" />
          <stop offset="0.76" stopColor="#e1e3e6" />
          <stop offset="1" stopColor="#a7aeb9" />
        </radialGradient>
        <radialGradient id={id + 'face'} cx=".49" cy=".64" r=".64">
          <stop offset="0" stopColor="#fffcf5" />
          <stop offset="0.44" stopColor="#fcfbf6" />
          <stop offset="0.76" stopColor="#e8e9eb" />
          <stop offset="1" stopColor="#b6bcc8" />
        </radialGradient>
        <radialGradient id={id + 'snow'} cx=".49" cy=".4" r=".64">
          <stop offset="0" stopColor="#fffefa" />
          <stop offset="0.44" stopColor="#fffcf6" />
          <stop offset="0.76" stopColor="#f3f1ec" />
          <stop offset="1" stopColor="#dbdce0" />
        </radialGradient>
        <radialGradient id={id + 'ear'} cx=".49" cy=".4" r=".64">
          <stop offset="0" stopColor="#ffede7" />
          <stop offset="0.44" stopColor="#eccdc6" />
          <stop offset="0.76" stopColor="#c59999" />
          <stop offset="1" stopColor="#99808a" />
        </radialGradient>
        <radialGradient id={id + 'iris'} cx=".49" cy=".88" r=".9">
          <stop offset="0" stopColor={silverIris[0]} />
          <stop offset="0.44" stopColor={silverIris[1]} />
          <stop offset="0.76" stopColor={silverIris[2]} />
          <stop offset="1" stopColor={silverIris[3]} />
        </radialGradient>
        <radialGradient id={id + 'glass'} cx=".49" cy=".04" r=".64">
          <stop offset="0" stopColor="#46504c" />
          <stop offset="0.44" stopColor="#20272a" />
          <stop offset="0.76" stopColor="#101419" />
          <stop offset="1" stopColor="#090c10" />
        </radialGradient>
        <radialGradient id={id + 'nose'} cx=".38" cy=".4" r=".64">
          <stop offset="0" stopColor="#f6ac99" />
          <stop offset="0.44" stopColor="#d98b79" />
          <stop offset="0.76" stopColor="#df736b" />
          <stop offset="1" stopColor="#bc635d" />
        </radialGradient>
        <radialGradient id={id + 'body'} cx=".49" cy=".4" r=".64">
          <stop offset="0" stopColor="#fffffa" />
          <stop offset="0.44" stopColor="#f8f6f0" />
          <stop offset="0.76" stopColor="#d6d9df" />
          <stop offset="1" stopColor="#99a1ae" />
        </radialGradient>
        <radialGradient id={id + 'armLine'} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="49">
          <stop offset=".3" stopColor="#a6a8b0" stopOpacity="0" />
          <stop offset=".69" stopColor="#adb0ba" stopOpacity=".82" />
          <stop offset="1" stopColor="#858b98" />
        </radialGradient>
        <linearGradient id={id + 'top'} x2=".06" y2="1">
          <stop stopColor="#808b9e" />
          <stop offset=".46" stopColor="#bdc4d0" stopOpacity=".56" />
          <stop offset="1" stopColor="#eaebed" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id + 'floof'} x2=".25" y2="1">
          <stop stopColor="#e6e6e9" />
          <stop offset=".37" stopColor="#fdfbf5" />
          <stop offset=".75" stopColor="#fffdf8" />
          <stop offset="1" stopColor="#dfdfe1" />
        </linearGradient>
        <linearGradient id={id + 'tail'} x1="0" y1="0" x2="1" y2="0">
          <stop stopColor="#828d9d" />
          <stop offset=".12" stopColor="#c6cbd3" />
          <stop offset=".28" stopColor="#ececf0" />
          <stop offset=".7" stopColor="#fcfbf4" />
          <stop offset="1" stopColor="#a1aaba" />
        </linearGradient>
        <path
          id={id + 'skull'}
          fill={paint('face')}
          d="M82 96Q80 71 96 55Q111 31 145 30L141 28Q151 26 158 28L156 25Q167 25 174 30Q207 30 226 55Q239 72 238 95L242 90Q243 102 237 110L241 108Q232 128 214 134L217 135Q194 145 177 148Q160 151 143 148Q126 145 103 135L107 134Q85 125 79 108L83 109Q77 100 78 91Z"
        />
        <clipPath id={id + 'skullClip'}>
          <use href={'#' + id + 'skull'} />
        </clipPath>
        <g id={id + 'pinna'}>
          <path
            fill={paint('silver')}
            stroke="#717883"
            strokeWidth="1.5"
            d="M95 78C84 65 79 35 82 15Q85 3 96 8Q117 16 133 42L112 65Z"
          />
          <path fill={paint('ear')} d="M94 64C86 46 84 20 89 15Q96 9 118 39L117 56Z" />
          <Ear v={8} />
        </g>
        <g id={id + 'cheek'}>
          <path
            d="M76 64Q99 71 116 62Q100 74 91 77L104 78Q89 86 76 85M75 87Q95 99 118 94Q103 102 87 101L98 106Q90 106 73 99"
            fill="#aab2bf"
            opacity=".26"
          />
          <path
            d="M85 98Q93 110 119 108L109 112Q125 111 138 104Q127 124 98 127L104 123Q93 125 85 118L92 119Z"
            fill="#fffef8"
            opacity=".64"
          />
          <path
            d="M113 66Q127 59 138 69M112 104Q124 112 137 106"
            stroke="#fffcf5"
            strokeWidth="1.4"
            opacity=".45"
            fill="none"
          />
          <path
            d="M118 43Q132 47 142 62L133 56L136 60Q125 52 118 43M88 73L100 75L94 77M84 96L102 99L92 100"
            fill="#848e9d"
            opacity=".26"
          />
        </g>
        <path
          id={id + 'orb'}
          d="M-19 -7C-13 -16 0 -19 10 -13C16 -9 18 -3 17 6Q16 9 14 10C3 19 -15 15 -19 -7Z"
        />
        <clipPath id={id + 'irisClip'}>
          <use href={'#' + id + 'orb'} />
        </clipPath>
        <clipPath id={id + 'lipEdge'}>
          <path d={upperLip + 'V146H147Z'} />
        </clipPath>
        <clipPath id={id + 'lids'}>
          <path data-part="lidOpening" d="M-28 -24H28V22H-28Z" />
        </clipPath>
        <clipPath id={id + 'pawWindow'}>
          <circle data-part="wristClip" r="29" />
        </clipPath>
        <path
          id={id + 'tailLine'}
          data-part="silverTail"
          d="M155 201C105 219 26 213 26 174Q21 153 30 145"
        />
      </defs>
      <ellipse cx="160" cy="278" rx="145" ry="10" fill="#192b37" opacity=".18" />
      <g data-part="tailTurn">
        <g data-part="tail" fill="none">
          <use href={'#' + id + 'tailLine'} stroke="#8893a6" strokeWidth="27.4" />
          <use href={'#' + id + 'tailLine'} stroke={paint('tail')} strokeWidth="25" />
          <use
            href={'#' + id + 'tailLine'}
            stroke="#f8fbff"
            strokeWidth="8"
            transform="translate(-2 -3)"
            opacity=".12"
          />
          <Tail v={8} />
        </g>
      </g>
      <ellipse data-part="jumpShadow" cx="160" cy="222" rx="67" ry="5" fill="#302938" opacity="0" />
      <g data-part="hindLegs" visibility="hidden" pointerEvents="none">
        {[0, 1].map((i) => (
          <g key={i} transform={i ? 'translate(320 0) scale(-1 1)' : undefined}>
            <g data-part="hindPaw">
              <path
                d="M-14 -24Q-11 -11 -16 -2Q-19 8 -10 7Q-4 10 0 7Q9 10 14 6Q17 3 14 -7L14 -24Z"
                fill={paint('floof')}
                stroke="#8d929f"
                strokeWidth="1.4"
              />
              <path d="M-9 7Q-11 3 -8 0M0 7Q-1 3 1 1M10 6Q11 2 8 0" fill="none" stroke="#a6a2a3" />
            </g>
          </g>
        ))}
      </g>
      <g data-part="seated">
        <g data-part="torso">
          <g transform="translate(0 -18)">
            <path
              ref={body}
              data-testid="desktop-pet-canvas-body"
              d="M114 106C98 116 86 143 79 172L75 169L76 186L72 183C66 207 69 230 92 240Q140 253 208 244C243 242 248 216 244 187L248 190L239 164L243 167C234 138 213 118 202 109Q154 86 114 106Z"
              fill={paint('body')}
              stroke="#848b96"
              strokeWidth="1.5"
            />
            <path
              d="M111 122C99 142 96 163 98 183L94 179C91 210 108 243 146 246Q191 250 211 227C229 203 224 170 206 126Q166 100 111 122Z"
              fill={paint('snow')}
            />
            <path
              d="M110 125Q97 151 118 168L112 166Q126 180 147 183L143 179Q160 190 177 181L174 185Q198 178 209 161L203 164L215 135L208 117Z"
              fill={paint('floof')}
              opacity=".48"
            />
          </g>
        </g>
      </g>
      <g stroke="#4c4750" strokeWidth="2">
        <PetDesk
          mint="#99b7bf"
          deep="#536c7e"
          paint={(name) => paint(name === 'milk' ? 'snow' : 'floof')}
          armId={id + 'arm'}
          armStroke={paint('armLine')}
        />
      </g>
      <g data-part="loaf" visibility="hidden" pointerEvents="none">
        <RestFur id={id} coat="silver" />
        {shoulder && <ShoulderBloom color="#fffefa" />}
      </g>
      <g data-part="headPose">
        <g data-part="lookUp">
          <g data-part="head">
            <use data-part="earL" href={'#' + id + 'pinna'} />
            <g transform="translate(320 0) scale(-1 1)">
              <g data-part="silverEar">
                <use data-part="earR" href={'#' + id + 'pinna'} />
              </g>
            </g>
            <use href={'#' + id + 'skull'} stroke="#868c97" strokeWidth="1.25" />
            <g clipPath={paint('skullClip')}>
              <g data-part="markings">
                <path
                  d="M72 20H251V103Q198 57 168 78L160 90L150 78Q120 64 72 103Z"
                  fill={paint('top')}
                />
                <use href={'#' + id + 'cheek'} />
                <use href={'#' + id + 'cheek'} transform="translate(320 0) scale(-1 1)" />
                <path
                  d="M121 37Q136 40 149 64Q133 50 121 37M132 30Q151 37 155 68L149 53L150 60Q145 43 132 30M157 27Q167 36 160 65Q159 42 151 31M173 28Q172 49 166 62Q185 37 173 28M189 29Q186 49 171 64Q199 42 189 29"
                  fill="#818b9c"
                  opacity=".34"
                />
                <path
                  d="M110 63Q135 49 149 70L151 63L156 76L160 64L163 76L168 65L168 71Q189 49 210 64Q178 62 170 88L176 103L145 103L151 89Q142 62 110 63"
                  fill="#fffef8"
                  opacity=".34"
                />
                {wisps.map((d, i) => (
                  <path
                    key={i}
                    d={d}
                    stroke={i ? '#fff' : '#788492'}
                    strokeWidth={0.5 + i * 0.23}
                    opacity=".29"
                    fill="none"
                  />
                ))}
              </g>
            </g>
            <g data-part="face">
              <g data-part="silverFace">
                {([-1, 1] as const).map((side) => (
                  <g key={side} transform={`translate(160 0) scale(${side} 1)`}>
                    <path
                      d="M13 87Q17 95 24 98L19 98L26 102Q19 101 15 96L16 100L11 109L7 107Q12 102 13 87Z"
                      fill="#b8b1a5"
                      opacity=".22"
                    />
                    <path d="M20 99Q37 109 54 94Q40 106 20 99" fill="#9f9182" opacity=".19" />
                    <path d="M6 104Q11 95 8 83L6 90L5 77L0 96Z" fill="#c5b9ae" opacity=".16" />
                  </g>
                ))}
                <SilverEye tint={iris(-1)} side={-1} paint={paint} />
                <SilverEye tint={iris(1)} side={1} paint={paint} />
                <g data-part="muzzle">
                  <g data-part="silverSnout" transform="translate(0 3)">
                    {/* 开口和舌头只在 W 下缘显露，鼻下线与上唇在最前。 */}
                    <g clipPath={paint('lipEdge')}>
                      <g data-part="smile" opacity="0">
                        <path d="M149 117H171C170 134 150 134 149 117Z" fill="#603942" />
                        <path d="M154 127Q160 122 166 127Q160 132 154 127" fill="#eb9894" />
                      </g>
                      <ellipse
                        data-part="wonder"
                        opacity="0"
                        cx="160"
                        cy="123"
                        rx="4.5"
                        ry="6"
                        fill="#704448"
                      />
                      <g data-part="peek" opacity="0">
                        <path d="M154 117H166Q165 126 160 126Q155 126 154 117" fill="#5a4241" />
                        <path d="M157 123Q160 120 163 123Q160 127 157 123" fill="#e99d91" />
                      </g>
                      <g data-part="tongue" opacity="0">
                        <path
                          d="M153 115H167L166 134Q160 144 154 134Z"
                          fill="#ef928f"
                          stroke="#934c51"
                          strokeWidth="1.15"
                        />
                        <path d="M160 121V128" stroke="#c96871" strokeWidth="1" />
                      </g>
                    </g>
                    <g data-part="mouth">
                      <path d="M160 112L160 118" stroke="#594044" strokeWidth="1.55" />
                      <path d={upperLip} stroke="#664948" strokeWidth="1.45" fill="none" />
                    </g>
                    <path
                      data-part="concern"
                      opacity="0"
                      d="M160 112V118M150 124Q160 113 170 124"
                      fill="none"
                      stroke="#64484e"
                      strokeWidth="1.6"
                    />
                    <g data-part="blush" opacity="0" fill="#e99293" fillOpacity=".5">
                      <ellipse cx="110" cy="108" rx="10" ry="4" />
                      <ellipse cx="210" cy="108" rx="10" ry="4" />
                    </g>
                    <path
                      d="M151 106Q151 102 160 103Q169 102 169 106C169 110 164 109 160 115C156 109 151 110 151 106Z"
                      fill={paint('nose')}
                      stroke="#503638"
                      strokeWidth="1.35"
                    />
                    <path
                      d="M151 106Q152 111 157 109L154 107M169 106Q168 111 163 109L166 107"
                      fill="#39282c"
                    />
                    <path d="M155 105Q158 104 161 105" fill="none" stroke="#ffe1db" />
                    {([-1, 1] as const).map((side) => (
                      <g key={side} transform={`translate(160 0) scale(${side} 1)`}>
                        <g fill="#afa69f" opacity=".44">
                          <circle cx="19" cy="111" r=".8" />
                          <circle cx="24" cy="114" r=".9" />
                          <circle cx="18" cy="117" r=".8" />
                        </g>
                        <path
                          d="M23 111Q69 98 105 102M24 114Q70 111 100 122M21 118Q63 123 88 140M28 120Q54 131 68 146M27 55Q34 43 45 35M34 58Q44 46 56 42"
                          stroke="#fffefb"
                          strokeWidth=".85"
                          opacity=".94"
                          fill="none"
                        />
                      </g>
                    ))}
                  </g>
                </g>
              </g>
            </g>
            <g data-part="emotion" opacity="0">
              <circle cx="260" cy="72" r="15" fill="#fff8e6" stroke="#5c5454" strokeWidth="1.6" />
              <text
                data-part="mark"
                x="260"
                y="79"
                fontSize="21"
                textAnchor="middle"
                fill="#624b41"
              />
            </g>
          </g>
        </g>
      </g>
      <g data-part="pawInFront" clipPath={paint('pawWindow')} display="none" pointerEvents="none">
        <use
          href={'#' + id + 'arm'}
          fill={paint('floof')}
          stroke={paint('armLine')}
          strokeWidth="1.5"
        />
        <use href={'#' + id + 'armToes'} />
      </g>
    </g>
  );
}
