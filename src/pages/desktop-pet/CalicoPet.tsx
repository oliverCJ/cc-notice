import type { CalicoChoice } from '@/domain/calicoPattern';
import { resolveCalico, MarkingDefs, Markings } from './CalicoMarkings';
import {
  Ear,
  Tail,
  Brisket,
  Iris,
  FaceLight,
  Muzzle,
  StudioDefs,
  coats,
  MaskPattern,
} from './catFur';
import { ShoulderBloom } from './ShoulderBloom';
import { useId, useMemo } from 'react';
import { PetDesk } from './PetDesk';

// 裁剪与描边沿用同一条上唇，张嘴时不挪动原先的嘴角和嘴斑。
const upperLip = 'M142 124C147 131 155 130 160 124C165 130 173 131 178 124';

// 画面中可能同时存在设置预览和桌面实例，所有画笔和裁剪区域按实例分配。
export function CalicoPet({
  coat = 'native',
  portrait = false,
  shoulder,
  body,
}: {
  coat?: CalicoChoice;
  portrait?: boolean;
  shoulder?: boolean;
  body: React.Ref<SVGPathElement>;
}) {
  const look = useMemo(() => resolveCalico(coat), [coat]);
  const { v, c, random, natural, ink, tone, bib } = look;
  const custom = !!(random || natural);
  const grain = custom ? (ink ? -1 : -2) : v;
  const tail = coats[v];
  const id = useId().replace(/:/g, '');
  const paint = (name: string) => 'url(#' + id + name + ')';
  return (
    <g strokeLinecap="round" strokeLinejoin="round" stroke="none">
      <defs>
        <StudioDefs c={c} id={id} />
        <MarkingDefs id={id} look={look} />
        <clipPath id={id + 'torsoClip'}>
          <path d="M114 112C119 150 85 150 85 199Q79 225 111 229H207Q240 227 235 199C235 153 203 150 206 112Q159 88 114 112Z" />
        </clipPath>
        {c.legs.map((leg, j) => (
          <linearGradient
            key={j}
            id={id + 'sock' + j}
            data-part={j ? 'sleeveR' : 'sleeveL'}
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="0"
            x2="0"
            y2="60"
          >
            <stop stopColor={leg || '#dfd6ca'} />
            <stop offset=".31" stopColor={leg || '#fffdf4'} />
            <stop offset=".43" stopColor={leg || '#fffdf4'} />
            <stop offset=".51" stopColor={leg ? '#d5c4b8' : '#fffdf4'} />
            <stop offset=".61" stopColor="#fffaf3" />
            <stop offset=".83" stopColor="#fffcf4" />
            <stop offset="1" stopColor="#fbf5ed" />
          </linearGradient>
        ))}
        <clipPath id={id + 'lipEdge'}>
          <path d={upperLip + 'V148H142Z'} />
        </clipPath>
        <linearGradient id={id + 'white'} x2=".24" y2="1">
          <stop stopColor="#fffef7" />
          <stop offset=".55" stopColor="#fffaf1" />
          <stop offset=".89" stopColor="#eee7e0" />
          <stop offset="1" stopColor="#c5b9b9" />
        </linearGradient>
        <radialGradient id={id + 'fur'} cx=".35" cy=".25" r=".8">
          <stop stopColor="#ca935b" />
          <stop offset=".43" stopColor="#946746" />
          <stop offset=".77" stopColor="#594539" />
          <stop offset="1" stopColor="#302c30" />
        </radialGradient>
        <linearGradient id={id + 'inner'} x2=".25" y2="1">
          <stop stopColor="#fcd4ab" />
          <stop offset=".6" stopColor="#da9783" />
          <stop offset="1" stopColor="#854f4b" />
        </linearGradient>
        <linearGradient id={id + 'jade'} x2=".05" y2="1">
          <stop stopColor="#162525" />
          <stop offset=".37" stopColor="#536348" />
          <stop offset=".72" stopColor="#a0ac6c" />
          <stop offset="1" stopColor="#e7e39c" />
        </linearGradient>
        <linearGradient id={id + 'amber'}>
          <stop stopColor="#865439" />
          <stop offset=".55" stopColor="#d9904d" />
          <stop offset="1" stopColor="#efba70" />
        </linearGradient>
        <linearGradient id={id + 'chest'} x2=".25" y2="1">
          <stop stopColor={bib.shadow} />
          <stop offset=".39" stopColor={bib.mid} />
          <stop offset=".72" stopColor={bib.light} />
          <stop offset="1" stopColor={bib.edge} />
        </linearGradient>
        <radialGradient id={id + 'snout'} cx=".48" cy=".25" r=".8">
          <stop stopColor="#fffdf3" />
          <stop offset=".8" stopColor="#f5ecdf" />
          <stop offset="1" stopColor="#cfb6a6" />
        </radialGradient>
        <path
          id={id + 'skull'}
          data-part="skull"
          d="M86 87C84 52 113 27 147 26L144 23L154 25L151 21Q157 22 163 25L161 22L168 25C203 24 234 48 234 87L237 83Q237 96 234 102L239 98Q238 109 230 115L234 114Q230 121 221 125L225 124Q215 136 204 139L207 140L188 144Q160 155 132 144L113 140L116 139Q100 133 95 124L100 125Q89 120 86 113L90 115Q80 107 81 98L86 102Q82 93 83 84Z"
        />
        <clipPath id={id + 'maskH'}>
          <use href={'#' + id + 'skull'} />
        </clipPath>
        {c.ears.map((ear, j) => (
          <g key={j} id={id + 'ear' + j}>
            <path
              d="M91 78C81 61 71 27 72 8C73 -2 80 -4 90 2Q113 16 132 46L103 75Z"
              fill={ear}
              stroke={v === 2 || v === 4 ? '#8a7779' : '#4b3936'}
              strokeWidth="1.55"
            />
            <path d="M93 63Q77 28 78 10Q79 4 89 11Q109 27 120 51Z" fill={paint('inner')} />
            <Ear v={v} side={j} edge={ear} />
          </g>
        ))}
        <path
          id={id + 'eyeShape'}
          d="M-19 -5C-12 -19 10 -19 17 -4Q19 3 16 11Q4 18 -8 12Q-17 8 -19 -5Z"
        />
        <clipPath id={id + 'eyeClip'}>
          <use href={'#' + id + 'eyeShape'} />
        </clipPath>

        <clipPath id={id + 'lids'}>
          <path data-part="lidOpening" d="M-28 -24H28V22H-28Z" />
        </clipPath>
        <g id={id + 'spark'} fill="#fff">
          <ellipse cx="-6" cy="-7" rx="3.1" ry="2.6" />
          <circle cx="-1" cy="-9" r="1.1" />
          <circle cx="8" cy="6" r="1.35" fill="#ffffcd" />
        </g>
        <linearGradient id={id + 'sleeveSoft'} x2="0" y2="1">
          <stop stopColor="#efe5dc" />
          <stop offset=".35" stopColor="#fffaf1" />
          <stop offset=".75" stopColor="#fffdf6" />
          <stop offset="1" stopColor="#ded4cf" />
        </linearGradient>
        {/* 以肩为圆心衰减轮廓，抬起爪子也不会在胸前多出一道袖口。 */}
        <radialGradient id={id + 'legEdge'} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="56">
          <stop offset=".24" stopColor="#997866" stopOpacity="0" />
          <stop offset=".58" stopColor="#a68e7d" stopOpacity=".76" />
          <stop offset="1" stopColor="#796154" />
        </radialGradient>

        <linearGradient id={id + 'chestLight'} x2="0" y2="1">
          <stop stopColor={tone ? bib.mid : '#fcf6ec'} stopOpacity="0" />
          <stop offset=".44" stopColor={tone ? bib.mid : '#fcf6ec'} stopOpacity=".25" />
          <stop offset=".65" stopColor={tone ? bib.light : '#fffdf6'} />
          <stop offset="1" stopColor={tone ? bib.edge : '#dad0c6'} />
        </linearGradient>
        <linearGradient id={id + 'tailFur'} x2=".22" y2="1">
          <stop stopColor="#bea080" />
          <stop offset=".6" stopColor="#96694c" />
          <stop offset="1" stopColor="#705448" />
        </linearGradient>
      </defs>
      {!portrait && (
        <>
          <ellipse cx="160" cy="278" rx="145" ry="10" fill="#262524" opacity=".16" />

          {/* 尾纹沿同一条中心线分段着色，尾尖转向时不会穿出外轮廓。 */}
          <g data-part="tailTurn">
            <g data-part="tail" fill="none">
              <defs>
                <path
                  data-part="tailSpine"
                  id={id + 'tailLine'}
                  pathLength="100"
                  d="M275 97C251 103 246 122 263 149C280 176 271 226 203 211"
                />
              </defs>
              <use
                href={'#' + id + 'tailLine'}
                stroke={v === 2 ? '#68616a' : '#433735'}
                strokeWidth="27"
              />
              <use
                href={'#' + id + 'tailLine'}
                stroke={
                  random?.warm ?? (v === 0 ? paint('tailFur') : v === 4 ? '#eb9a52' : tail.base)
                }
                strokeWidth="24"
              />
              <use
                href={'#' + id + 'tailLine'}
                stroke={
                  random?.ink ??
                  ['#483636', '#2c2931', '#868694', '#25242d', '#484048', '#423031'][v]
                }
                strokeWidth="24"
                strokeLinecap="butt"
                strokeDasharray={random?.tail ?? tail.tail}
              />
              <use
                href={'#' + id + 'tailLine'}
                stroke={random?.tip ?? tail.tip}
                strokeWidth="24"
                strokeDasharray="9 400"
              />
              <use
                href={'#' + id + 'tailLine'}
                stroke="#ffdeb0"
                strokeWidth="2"
                strokeDasharray="8 4 19 4 28 52"
                opacity=".06"
                transform="translate(-6 -4)"
              />
              <Tail v={v} palette={random} />
            </g>
          </g>
          {/* 脚踝向上延伸到腹部轮廓内，前景的肚皮自然挡住多余的腿长。 */}
          <ellipse
            data-part="jumpShadow"
            cx="160"
            cy="222"
            rx="67"
            ry="5"
            fill="#211818"
            opacity="0"
            pointerEvents="none"
          />
          <g data-part="hindLegs" visibility="hidden" pointerEvents="none">
            {[false, true].map((right) => (
              <g key={String(right)} transform={right ? 'translate(320 0) scale(-1 1)' : undefined}>
                <g data-part="hindPaw" transform="translate(122 217)">
                  <path
                    d="M-13 -25C-13 -14 -12 -8 -15 -3Q-18 3 -11 6Q-6 9 0 7Q7 9 13 5Q16 2 13 -5L13 -25Z"
                    fill={paint('white')}
                    stroke="#70584b"
                    strokeWidth="1.4"
                  />
                  <path
                    d="M-10 6Q-11 3 -8 0M0 7Q-1 3 1 1M9 6Q10 3 8 0"
                    stroke="#ae9381"
                    strokeWidth="1.15"
                    fill="none"
                  />
                </g>
              </g>
            ))}
          </g>
          <g data-part="seated">
            <g data-part="torso">
              <path
                d="M114 112C119 150 85 150 85 199Q79 225 111 229H207Q240 227 235 199C235 153 203 150 206 112Q159 88 114 112Z"
                fill={custom ? paint('white') : v ? c.base : paint('fur')}
                stroke={v === 2 || v === 4 ? '#91838c' : '#4c3b34'}
                strokeWidth="2"
                data-testid="desktop-pet-canvas-body"
                ref={body}
              />
              <path
                fill={v === 0 ? '#382f2d' : 'none'}
                d="M90 175Q102 158 124 162Q101 164 87 186M86 194Q105 175 123 187Q104 182 86 204M230 175Q213 157 198 162Q219 165 233 186M234 193Q216 175 198 183Q221 183 234 203"
              />
              <g clipPath={paint('torsoClip')}>
                <Markings id={id} look={look} part="coat" />
                {!custom && v > 0 && (
                  <path
                    fill={v === 4 ? c.warm : c.dark}
                    d={
                      [
                        '',
                        'M76 100H174L144 171Q94 175 112 239H72Z',
                        'M65 116H255V173Q199 193 215 209L232 241H178L161 193L69 167Z',
                        'M67 94H258V236H64Z',
                        'M201 105Q206 174 239 165L250 95Z',
                        'M68 109H245V237H65Z',
                      ][v]
                    }
                  />
                )}
                {!custom && v === 5 && (
                  <path
                    fill={c.warm}
                    d="M76 148C104 141 116 167 100 181Q106 179 111 174Q104 194 78 196Z M200 205Q216 179 241 180V211Q231 223 214 228L223 217Q206 222 200 205Z"
                  />
                )}
                {v === 2 && <path fill={c.warm} d="M74 202Q89 164 128 175L118 234H76Z" />}
              </g>
              <path
                d="M114 117Q116 142 106 159L109 157L103 177L110 173Q107 202 123 219L121 216Q133 231 160 229Q208 229 211 175L216 178L209 156L213 158Q204 136 206 117Z"
                fill={paint('chest')}
              />
              <path
                d="M115 147Q122 164 143 169L136 164L160 174L178 164L175 170L201 148Q194 169 164 185L166 180L151 185L154 181Q127 175 115 147"
                fill={bib.light}
                opacity=".76"
              />
              <g clipPath={paint('torsoClip')}>
                <Markings id={id} look={look} part="collar" />
                <Brisket id={id} v={grain} highlight={tone ? bib.light : undefined} />
              </g>
            </g>
          </g>
          <g stroke="#473c38" strokeWidth="2">
            <PetDesk
              mint="#78928b"
              deep="#435557"
              paint={(name) => paint(name === 'milk' ? 'white' : 'sleeveSoft')}
              armStroke={paint('legEdge')}
              armPaint={[paint('sock0'), paint('sock1')]}
              armId={id + 'forepaw'}
            />
          </g>
          {/* 胸毛在腕部上方逐渐垂落，遮住内折的脚趾，不使用第二套趴卧身体。 */}
          <g data-part="loaf" pointerEvents="none" visibility="hidden">
            <path data-part="chestTuft" fill={paint('chestLight')} />
            <path
              data-part="chestRim"
              fill="none"
              stroke={tone ? bib.edge : '#c9b7ab'}
              strokeWidth="1.15"
            />
            {shoulder && <ShoulderBloom color={tone ? bib.light : '#fffaf1'} />}
          </g>
        </>
      )}
      <g data-part="headPose">
        <g transform="translate(160 118) scale(0.95) translate(-160 -118)">
          <g data-part="head">
            {[false, true].map((right) => (
              <g key={String(right)} transform={right ? 'translate(320 0) scale(-1 1)' : undefined}>
                <use data-part={right ? 'earR' : 'earL'} href={'#' + id + 'ear' + Number(right)} />
              </g>
            ))}
            <use href={'#' + id + 'skull'} fill={paint('white')} />
            <g clipPath={paint('maskH')}>
              <g data-part="markings">
                <g display={v ? 'none' : 'inline'}>
                  {' '}
                  <path
                    data-part="cap"
                    d="M70 15H250V94L211 111L214 107Q192 114 177 99L171 75L164 57L159 66L154 56L151 67L147 61L142 84L139 105Q128 111 116 109L120 113Q85 111 70 95Z"
                    fill={paint('fur')}
                  />
                  <path
                    data-part="browFur"
                    d="M75 60Q99 61 117 49L109 60L134 46L129 54L145 38L144 65L135 72Q110 58 95 84L82 84Z"
                    fill={paint('amber')}
                  />
                  <path
                    data-part="cheekStripes"
                    d="M83 59Q97.5 62.5 112 66L86 65L104 73L79 69ZM75 78Q90 82.5 105 87L101 92L78 88ZM84 94Q103 104 119 104L93 103Z"
                    fill="#392c2b"
                    opacity=".85"
                  />
                  <g data-part="foreheadFur">
                    <path
                      d="M143 25Q146 42 135 63L136 51L122 61L129 46L111 54Q120 39 106 41ZM158 24Q151 30 152 54L149 44L145 59L143 24ZM162 28Q177 34 179 63L174 57L172 64L162 43ZM181 30Q205 32 213 62L201 53L204 60L190 49L196 64Z"
                      fill="#392c2b"
                      opacity=".85"
                    />
                    <path
                      d="M93 51L121 56L116 59L137 48M155 32L160 51L161 40L168 55M183 45L188 58L177 49"
                      fill="#e9b778"
                    />
                  </g>
                  <g data-part="nearPatch">
                    <path d="M84 90L107 99L91 96" fill="#e9b778" />
                    <path
                      d="M144 83Q151 92 150 111L141 119L143 105L135 102Z"
                      fill="#b89477"
                      opacity=".28"
                    />
                  </g>
                  <g data-part="farPatch">
                    <path
                      d="M174 69Q204 49 231 76L242 103L203 111L181 102L209 100L191 93L207 81Z"
                      fill={paint('amber')}
                    />
                    <path
                      d="M239 65L209 73L235 69L214 83L241 77ZM245 85Q221 97 201 99L239 96Z"
                      fill="#392c2b"
                      opacity=".85"
                    />
                    <path d="M212 64L231 70L210 68" fill="#e9b778" />
                    <path
                      d="M177 84Q168 98 170 113L184 108L177 104L184 102Z"
                      fill="#b89477"
                      opacity=".28"
                    />
                  </g>
                  <path
                    data-part="blaze"
                    d="M74 100Q100 110 115 105L107 101L132 108L127 105L144 99L149 77L148 84L151 66L155 73L158 65L160 72L163 62L168 83L170 78L175 98Q184 109 204 108L200 105L226 102L218 108L243 98L211 140H98Z"
                    fill={paint('white')}
                  />
                </g>
                {custom ? (
                  <Markings id={id} look={look} part="face" />
                ) : v !== 0 ? (
                  <MaskPattern v={v} id={id} />
                ) : null}
              </g>
              {/* 整体光影固定在头型坐标，侧视时花纹压缩也不会露出白底。 */}
              <ellipse cx="160" cy="88" rx="98" ry="84" fill={paint('form')} />
              <g data-part="markings">
                <FaceLight id={id} v={grain} />
              </g>
            </g>
            <use
              href={'#' + id + 'skull'}
              fill="none"
              stroke={v === 2 || v === 4 ? '#847676' : '#584039'}
              strokeWidth="1.37"
            />
            <g data-part="face">
              <g clipPath={paint('maskH')}>
                {[126, 194].map((x, i) => (
                  <g key={x} transform={'translate(' + x + ' 88)'}>
                    <g data-part={i ? 'eyeR' : 'eyeL'}>
                      <g data-part="openEye">
                        <g clipPath={paint('lids')}>
                          <g transform={i ? 'scale(-1 1)' : undefined}>
                            <path d="M-23 -10Q-6 -26 12 -14L19 -5Q5 -16 -23 -10" fill="#f3ce99" />
                            <path
                              d="M-25 -10Q-19 -8 -13 -13Q7 -25 18 -5L20 15L14 11Q-12 25 -20 -4Z"
                              fill="#332726"
                            />
                            <g clipPath={paint('eyeClip')}>
                              <Iris id={id} />
                              <g transform={i ? 'scale(-1 1)' : undefined}>
                                <g
                                  data-part="pupil"
                                  data-testid={
                                    i
                                      ? 'desktop-pet-canvas-eye-right'
                                      : 'desktop-pet-canvas-eye-left'
                                  }
                                >
                                  <ellipse rx="8.8" ry="13.8" cy="-2" fill="#101719" />
                                  <ellipse rx="5" ry="7" cy="-6" fill="#2a3535" />
                                </g>
                              </g>
                              <path
                                d="M-15 1Q-11 14 3 12M-13 6L-10 7M-7 11L-6 9M6 11L5 9M12 7L10 6"
                                stroke="#fff4b3"
                                strokeWidth="1.2"
                                opacity=".72"
                                fill="none"
                              />
                              <path
                                d="M-19 -5Q0 -21 18 -4Q3 -7 -7 -2Z"
                                fill="#212029"
                                opacity=".32"
                              />
                            </g>
                          </g>
                          <use href={'#' + id + 'spark'} />
                        </g>
                      </g>
                      <path
                        data-part="closedEye"
                        opacity="0"
                        d="M-18 0Q0 12 18 0"
                        stroke={
                          (custom ? (random?.mode ?? look.index - 6) !== 2 : v === 3 || v === 5)
                            ? '#bfa18b'
                            : '#372828'
                        }
                        strokeWidth="3.6"
                        fill="none"
                      />
                      <path
                        data-part="brow"
                        opacity="0"
                        d={i ? 'M-10 -20l18 5' : 'M10 -20l-18 5'}
                        fill="none"
                        stroke="#57382c"
                        strokeWidth="2.4"
                      />
                    </g>
                  </g>
                ))}
              </g>
              <g data-part="muzzle">
                <path d="M138 124Q158 136 182 124Q172 135 159 135Q147 135 138 124" fill="#e9d9cc" />
                <g data-part="tongue" opacity="0">
                  <path
                    d="M151 125Q161 119 169 125L167 143Q160 153 153 142Z"
                    fill="#f78c90"
                    stroke="#88484a"
                    strokeWidth="1.5"
                  />
                  <path d="M160 128v7" stroke="#ba606c" />
                </g>
                <path
                  d="M160 114C139 99 122 111 130 124Q136 136 160 125Q177 136 190 124C199 107 175 103 160 114"
                  fill={paint('snout')}
                />
                <Muzzle id={id} />
                <Markings id={id} look={look} part="nose" />
                {!custom && v !== 0 && (
                  <g fill={v === 3 ? '#cb8460' : '#df9785'} opacity=".22">
                    <ellipse cx="126" cy="113" rx="6.5" ry="2.1" />
                    <ellipse cx="194" cy="113" rx="6.5" ry="2.1" />
                  </g>
                )}
                <g opacity={v === 0 ? 1 : 0}>
                  <path
                    d="M151 114L143 110L144 113L133 110L136 114L126 113L131 119L126 119Q135 128 146 124L142 123L153 120ZM169 114Q179 108 185 111L183 113L193 112L188 116L196 117L190 120L193 121L181 124L183 121L168 119Z"
                    fill="#bb8054"
                  />
                  <path
                    fill={v === 0 ? '#865738' : 'none'}
                    d="M130 116L141 119L132 119M137 122L150 120L146 123M176 113L188 114L178 116M181 118L193 117L186 120L175 121Z"
                  />
                </g>
                <g clipPath={paint('lipEdge')}>
                  <ellipse
                    data-part="wonder"
                    opacity="0"
                    cx="160"
                    cy="128"
                    rx="5"
                    ry="6"
                    fill="#6e3936"
                  />
                  <g data-part="smile" opacity="0">
                    <path d="M147 123H173C171 141 149 141 147 123Z" fill="#633338" />
                    <path d="M154 133Q160 128 166 133Q160 139 154 133" fill="#f5918a" />
                  </g>
                </g>
                <path d="M160 119V124" stroke="#68463c" strokeWidth="1.65" />
                <path
                  data-part="mouth"
                  d={upperLip}
                  stroke="#68463c"
                  fill="none"
                  strokeWidth="1.65"
                />
                <path
                  d="M150 112Q152 109 160 110Q170 109 170 113Q164 117 162 120Q160 122 157 119L151 115Z"
                  fill={ink ? (natural?.nose ?? random?.dark) : paint('noseShade')}
                  stroke="#895455"
                  strokeWidth="1.2"
                />
                <path d="M150 113L156 116L152 116M170 113L164 116L168 116" fill="#7b4246" />
                <path
                  d="M155 112L161 111.9"
                  stroke={ink ? '#977375' : '#ffe1cd'}
                  strokeWidth="1.45"
                />
                <g fill="none" stroke="#fffbed" strokeWidth="1" opacity=".92">
                  <path d="M139 118Q97 106 53 114M137 121Q90 118 60 136M140 124Q106 126 82 149" />
                  <path d="M181 118Q226 106 269 115M184 121Q227 118 259 136M180 124Q214 126 241 148M188 67Q193 51 206 44M184 65Q184 51 194 43" />
                  <path d="M131 67Q128 52 113 42M135 66Q134 54 127 47" />
                </g>
                <path
                  data-part="concern"
                  opacity="0"
                  d="M151 130Q160 118 169 130"
                  stroke="#75483e"
                  strokeWidth="2.3"
                  fill="none"
                />
                <g data-part="blush" opacity="0" fill="#ef8581" fillOpacity=".63">
                  <ellipse cx="111" cy="109" rx="10" ry="4" />
                  <ellipse cx="209" cy="109" rx="10" ry="4" />
                </g>
              </g>
            </g>
            <g data-part="emotion" opacity="0">
              <circle cx="257" cy="74" r="16" fill="#fff4db" stroke="#61473a" strokeWidth="2" />
              <text
                x="257"
                y="82"
                textAnchor="middle"
                data-part="mark"
                fontWeight="bold"
                fontSize="22"
                fill="#623e34"
              />
            </g>
          </g>
        </g>
      </g>
      {/* 同一条前肢的腕端越过脸缘，肩肘仍在下巴后。 */}
      {!portrait && (
        <>
          <defs>
            <clipPath id={id + 'pawWindow'}>
              <circle data-part="wristClip" r="29" />
            </clipPath>
          </defs>
          <g
            data-part="pawInFront"
            clipPath={paint('pawWindow')}
            display="none"
            pointerEvents="none"
          >
            <use
              href={'#' + id + 'forepaw'}
              fill={paint('sock0')}
              stroke={paint('legEdge')}
              strokeWidth="1.5"
            />
            <use href={'#' + id + 'forepawToes'} />
          </g>
        </>
      )}
    </g>
  );
}
