type MotionInput = {
  now: number;
  quiet: number;
  sleep: boolean;
  pointer: boolean;
  blocked: boolean;
  still: boolean;
};
type Frame = {
  mode: 'idle' | 'watch' | 'groom' | 'loaf' | 'wake';
  progress: number;
  opening?: number;
};
const idle: Frame = { mode: 'idle', progress: 0 };
export function smoothStep(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

// 只反向展开当前的趴卧姿势。连续指针事件不重启起身，键鼠操作和通知立即接管。
export function createCalicoMotion(random = Math.random) {
  const groomDuration = 3600,
    loafAt = 26200;
  let nextGroom: number | undefined,
    previousQuiet = 0;
  let asleep = false,
    fold = 0,
    started: number | undefined;
  function reset() {
    nextGroom = undefined;
    previousQuiet = 0;
    asleep = false;
    fold = 0;
    started = undefined;
  }
  function step({ now, quiet, sleep, pointer, blocked, still }: MotionInput): Frame {
    if (still || blocked) {
      reset();
      return idle;
    }
    // 使用同一条空闲时间轴。新的输入开启新的一段空闲，不在持续移动时反复抽签。
    if (quiet < previousQuiet || pointer) nextGroom = undefined;
    previousQuiet = quiet;
    if (sleep || quiet >= loafAt) {
      started = undefined;
      asleep = sleep;
      fold = smoothStep((quiet - loafAt) / 2700);
      return { mode: 'loaf', progress: fold };
    }
    if (fold > 0 && pointer) started ??= now;
    if (started !== undefined) {
      const elapsed = now - started;
      if (elapsed < 640)
        return {
          mode: 'wake',
          progress: fold * (1 - smoothStep(elapsed / 640)),
          opening: asleep ? smoothStep(elapsed / 240) : 1,
        };
    }
    if (fold > 0) reset();
    if (pointer) return idle;
    nextGroom ??= 7500 + random() * 3000;
    if (quiet >= nextGroom + groomDuration) {
      nextGroom = quiet + 6000 + random() * 4000;
    }
    // 留出收爪余量，清洁不会重置睡眠倒计时，也不会打断趴卧。
    if (quiet >= nextGroom && nextGroom + groomDuration + 500 <= loafAt) {
      return { mode: 'groom', progress: (quiet - nextGroom) / groomDuration };
    }
    if ((quiet >= 3700 && quiet < 6900) || (quiet >= 19900 && quiet < 23100))
      return { mode: 'watch', progress: (quiet < 10000 ? quiet - 3700 : quiet - 19900) / 3200 };
    return idle;
  }
  return {
    step,
    reset,
    get nextGroom() {
      return nextGroom !== undefined && nextGroom + groomDuration + 500 <= loafAt
        ? nextGroom
        : undefined;
    },
  };
}

export function calicoLook({ mode, progress: p }: Frame) {
  if (mode === 'watch')
    return { x: 0.8 * Math.sin(2 * Math.PI * p), y: -0.22 * Math.sin(Math.PI * p) };
  if (mode === 'groom') return { x: -0.25, y: 0.6 };
  return null;
}

type SetPart = (part: string, key: string, value: string) => void;
export function paintCalico(
  { mode, progress: p, opening = 1 }: Frame,
  attr: SetPart,
  now: number,
  presetFold = 0,
  bodyY = 0,
  tongueAnchor?: number,
  loafSpread = 0.28
) {
  const move = (part: string, value: string) => attr(part, 'transform', value);
  const show = (part: string, visible: boolean) => {
    attr(part, 'opacity', visible ? '1' : '0');
    attr(part, 'visibility', visible ? 'visible' : 'hidden');
  };
  const fold = mode === 'loaf' || mode === 'wake' ? p : presetFold;
  const weight = smoothStep((fold - 0.25) / 0.75);
  const groom = mode === 'groom';
  const lift = groom ? smoothStep((p - 0.035) / 0.22) * smoothStep((1 - p) / 0.21) : 0;
  const dip = groom ? smoothStep((p - 0.14) / 0.15) * smoothStep((0.89 - p) / 0.13) : 0;
  const stroke = (a: number, b: number) =>
    smoothStep((p - a) / 0.065) * smoothStep((b - p) / 0.085);
  const lick = groom ? stroke(0.26, 0.4) + stroke(0.43, 0.56) + stroke(0.625, 0.785) : 0;
  show('tongue', lick > 0.01);
  if (lick) {
    // 花卷的嘴垫遮住舌根；豆豆则由唇线裁剪，伸缩中心固定在唇峰。
    const origin = tongueAnchor ?? 125;
    const y = tongueAnchor ?? 125 + lick * 2;
    move('tongue', `translate(0 ${y}) scale(1 ${lick}) translate(0 ${-origin})`);
  }

  // 胸毛自下巴后方展开，渐变上缘融入原本的胸口。只在前爪内侧勾出压毛线。
  show('loaf', weight > 0);
  if (weight > 0) {
    const width = 43 + 23 * weight;
    const low = 150 + weight * (72 + Math.sin(now / 800) * 0.65);
    const shoulder = 137 + weight * 49;
    const rim = `M${160 - width} ${shoulder} C${160 - width * 0.48} ${shoulder + 2} 134 ${low} 160 ${low} C186 ${low} ${160 + width * 0.48} ${shoulder + 2} ${160 + width} ${shoulder}`;
    attr(
      'chestTuft',
      'd',
      rim + ` Q${160 + width} 117 160 113 Q${160 - width} 117 ${160 - width} ${shoulder}Z`
    );
    attr('chestRim', 'd', rim);
    attr('chestRim', 'stroke-width', String(1.1 * weight));
  }
  const open = (1 - fold * 0.48) * opening;
  const top = 3 - 27 * open,
    bottom = 4 + 18 * open;
  attr(
    'lidOpening',
    'd',
    `M-28 ${top} Q0 ${top + 6 * (1 - open)} 28 ${top} V${bottom} Q0 ${bottom + 6 * (1 - open)} -28 ${bottom}Z`
  );
  const tilt = 10 * dip + 2 * lick - 1.5 * weight;
  const dy = 23 * weight + 13 * dip + 4 * lick + 3 * Math.sin(fold * Math.PI);
  move(
    'headPose',
    fold || groom ? `translate(${3 * lift - 8 * dip} ${dy}) rotate(${tilt} 160 90)` : ''
  );
  move(
    'seated',
    fold
      ? `translate(160 225) scale(${1 + weight * loafSpread} ${1 - weight * 0.26}) translate(-160 -225)`
      : ''
  );
  const curl = smoothStep(fold * 1.15);
  const twitch = Math.sin(now / 640) * 3 * lift;
  move('tailTurn', curl || bodyY ? `translate(${-10 * curl} ${bodyY})` : '');
  attr(
    'tailSpine',
    'd',
    `M${275 - 22 * curl + twitch} ${97 + 108 * curl} C${251 + 9 * curl} ${103 + 92 * curl} ${246 + 21 * curl} ${122 + 59 * curl} ${263 - 17 * curl} ${149 + 26 * curl} C${280 - 64 * curl} ${176 - 4 * curl} ${271 - 41 * curl} ${226 - 15 * curl} 203 211`
  );
  return { fold, lift, lick, closed: open < 0.1 };
}
