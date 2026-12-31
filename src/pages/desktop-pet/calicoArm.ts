import { smoothStep } from './calicoMotion';

const round = (n: number) => Math.round(n * 100) / 100;
const point = (x: number, y: number) => `${round(x)} ${round(y)}`;
const shift = (a: number, b: number, t: number) => a + (b - a) * t;
export type CalicoGesture = { fold: number; lift: number; lick: number };

// 前爪始终由肩根、内外肘和同一只手腕构成，趾纹随腕部旋转。
export function calicoArm(
  left: boolean,
  sx: number,
  sy: number,
  px: number,
  py: number,
  gesture: CalicoGesture,
  pat = 0,
  reach = 0,
  groomWristY = 166,
  stretch = 0
) {
  const { fold, lick } = gesture;
  const sign = left ? -1 : 1,
    raise = left ? gesture.lift : 0;
  const tuck = smoothStep((fold - (left ? 0 : 0.15)) / 0.85);
  const settle = smoothStep((fold - 0.28) / 0.72);
  // 先内折腕部，再让肩胛沿身体两侧放平，给颈毛留出空间。
  // 舔爪只轻微转肩。内侧上臂被折回的前臂遮住，不再靠外移肩根为腕部让位。
  sx += sign * 19 * settle - raise;
  // 橘子触鼠时只扩大肩根和肘弧；腕点和趾向保持输入目标。
  const width = 17 + 3.5 * stretch;
  const innerShoulder = width - 12 * raise;
  sy += 15 * settle + 3 * raise;
  px = shift(px, 160 + sign * 28, tuck) + sign * 6 * Math.sin(Math.PI * tuck);
  py = shift(py, 210, tuck) + 7 * Math.sin(Math.PI * tuck);
  // 折肘时肩与腕在正面投影中会接近。用起手方向作为上臂基准，
  // 让腕部先在肘下画弧，再翻向嘴边，避免用短到接近零的向量求角度。
  const startX = px - sx,
    startY = py - sy;
  const arc = 4 * raise * (1 - raise);
  px = shift(px, 143, raise) - 19 * arc * (1 - smoothStep((raise - 0.48) / 0.44));
  py = shift(py, groomWristY - lick * 2, raise) + 11 * arc;
  const a = px - sx,
    b = py - sy;
  const high = smoothStep((36 - startY) / 58) * (1 - raise) * (1 - tuck);
  const axis = Math.atan2(-startX, startY),
    rub = left ? pat : 0;
  const angle = shift(
    shift(Math.atan2(-startX, Math.max(1, startY)) * 0.53, sign * 1.48, tuck),
    -2.28 + 0.12 * lick,
    raise
  );
  const roll = shift(shift(angle, axis - sign * 0.38, high), 3.82, rub);
  const cos = Math.cos(roll),
    sin = Math.sin(roll);
  // 翻掌时前臂遮住内肘，沿爪背收短内侧轮廓，避免掌根卷入肩线。
  const palmInset = 8 * arc;
  const tip = (x: number, y: number) => point(a + cos * x - sin * y, b + sin * x + cos * y);
  const rootAngle = shift(shift(axis * 0.32 * (1 - tuck) * (1 - raise), axis, high), 1.14, rub);
  const base = (x: number, y: number) =>
    point(
      x * Math.cos(rootAngle) - y * Math.sin(rootAngle),
      x * Math.sin(rootAngle) + y * Math.cos(rootAngle)
    );
  // 同一条二次曲线转为等价三次曲线后，独立调节清洁动作的肘部和腕部切线。
  function flank(side: number) {
    const outer = side === sign;
    const cx = shift(
      shift(
        shift(
          a * 0.54 + sign * (5 + (left ? reach * 12 : 0)) + side * 16,
          outer ? sign * 40 : sign * -18,
          tuck
        ),
        a * 0.5 + side * 17 * Math.cos(axis),
        high
      ),
      side > 0 ? -90 : -32,
      rub
    );
    const cy = shift(
      shift(
        shift(b * 0.55 + (left ? reach * 5 : 0), outer ? 55 : 14, tuck),
        b * 0.5 + side * 17 * Math.sin(axis) + 16,
        high
      ),
      side > 0 ? 24 : -12,
      rub
    );
    const shoulderEdge = side > 0 ? innerShoulder : -width;
    const x0 = shoulderEdge * Math.cos(rootAngle),
      y0 = shoulderEdge * Math.sin(rootAngle);
    const edge = side > 0 ? -4 + palmInset : -4;
    const x1 = a + side * 16 * cos - edge * sin,
      y1 = b + side * 16 * sin + edge * cos;
    const elbow = point(
      shift((x0 + 2 * cx) / 3 + (outer ? -2 : 5) * stretch, outer ? -41 : 5, raise) -
        (outer ? 11 : 0) * arc,
      shift((y0 + 2 * cy) / 3 + (outer ? -4 : 4) * stretch, outer ? 46 : 3, raise)
    );
    const wrist = point(
      shift((x1 + 2 * cx) / 3 + (outer ? 2 : -1) * stretch, outer ? -3 : 7, raise) -
        (outer ? 17 : 4) * arc,
      shift((y1 + 2 * cy) / 3 + (outer ? 1 : -2) * stretch, outer ? 46 : -5, raise) +
        (outer ? 10 : 0) * arc
    );
    return side > 0
      ? `C${elbow} ${wrist} ${tip(16, -4 + palmInset)}`
      : `C${wrist} ${elbow} ${base(-width, 0)}`;
  }
  const path = `M${base(-width, 0)} C${base(-16 - 4 * stretch, -19 - 2 * stretch)} ${base(14 + 3 * stretch - 11 * raise, -19 - 2 * stretch)} ${base(innerShoulder, 0)} ${flank(1)} C${tip(20 - 2 * arc, 6 + 3 * arc)} ${tip(13, 14)} ${tip(6, 12)} Q${tip(0, 15)} ${tip(-6, 12)} C${tip(-12, 14)} ${tip(-20, 6)} ${tip(-16, -4)} ${flank(-1)}Z`;
  return {
    path,
    px,
    py,
    // 袖纹从原上臂方向逐渐转到折回的前臂，始终以腕点为末端。
    sleeveAngle: raise ? shift(axis, -2.02, raise * raise) : undefined,
    wristX: a,
    wristY: b,
    root: `translate(${point(sx, sy)})`,
    paw: `translate(${point(px - (left ? 112 : 212), py - 222)})`,
    rotation: `rotate(${round((roll * 180) / Math.PI)})`,
    toes: 1 - tuck,
  };
}
