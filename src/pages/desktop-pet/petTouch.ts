const pets = {
  calico: {
    delay: 1.04,
    lean: 8,
    ear: 10,
  },
  ginger: {
    delay: 0.73,
    lean: 6,
    ear: 7,
  },
  doudou: {
    delay: 0.96,
    lean: 6,
    ear: 17,
  },
  dengpao: {
    delay: 0.88,
    lean: 12,
    ear: 8,
  },
  panda: {
    delay: 0.85,
    lean: 9,
    ear: 12,
  },
} as const;
export type Pet = keyof typeof pets;
export function isTouchPet(id: string): id is Pet {
  return Object.prototype.hasOwnProperty.call(pets, id);
}
export const zones = [
  'forehead',
  'leftCheek',
  'rightCheek',
  'leftEar',
  'rightEar',
  'chin',
] as const;
export const bodyZones = [
  'chest',
  'leftFlank',
  'rightFlank',
  'belly',
  'leftPaw',
  'rightPaw',
  'tail',
] as const;
export type BodyZone = (typeof bodyZones)[number];
type Area = Zone | BodyZone | 'head';
const isPaw = (z: Area) => z === 'leftPaw' || z === 'rightPaw';
const isBody = (z: Area) =>
  z === 'chest' || z === 'belly' || z === 'leftFlank' || z === 'rightFlank';
// 一处动作不改变另一处的累计手感。四猫的尾部警觉与全身舒适度分开。
export type Zone = (typeof zones)[number];
// 使用头部局部坐标。栗栗的头包含一层固定缩放，此处已经折算。
export function regions(pet: Pet): Record<Zone, number[]> {
  const panda = pet === 'panda',
    cx = panda ? 153 : 160,
    ey = panda ? 72 : 34,
    ex = panda ? 67 : pet === 'doudou' ? 64 : 60;
  const cy = panda ? 137 : pet === 'dengpao' ? 96 : 101,
    cx2 = panda ? 50 : 48;
  return {
    forehead: [cx, panda ? 88 : 55, panda ? 46 : 49, panda ? 22 : 24],
    leftCheek: [cx - cx2, cy, 25, 24],
    rightCheek: [cx + cx2, cy, 25, 24],
    leftEar: [cx - ex, ey, 18, 23],
    rightEar: [cx + ex, ey, 18, 23],
    chin: [cx, panda ? 157 : pet === 'doudou' ? 129 : 134, 34, 14],
  };
}
// 标记区域只是局部动作的中心；两耳之间、鼻梁和眼周也属于连续的头部。
export function headArea(pet: Pet) {
  return pet === 'panda'
    ? [153, 117, 82, 60]
    : [160, 86, pet === 'dengpao' ? 80 : 75, pet === 'doudou' ? 61 : 64];
}
export function locate(pet: Pet, x: number, y: number) {
  const areas = regions(pet),
    [cx, cy, rx, ry] = headArea(pet);
  const inside = ([a, b, w, h]: number[]) => ((x - a) / w) ** 2 + ((y - b) / h) ** 2 <= 1;
  const hit = zones.find((z) => inside(areas[z]));
  if (hit) return hit;
  if (inside([cx, cy, rx, ry]) || inside([cx, areas.leftEar[1] + 14, rx - 10, 21])) {
    if (y < cy - 8) return 'forehead';
    if (y > cy + 24 && Math.abs(x - cx) < 35) return 'chin';
    return Math.abs(x - cx) < 18 ? 'head' : x < cx ? 'leftCheek' : 'rightCheek';
  }
}
const changesPaw = (a: Area, b: Area) => (isPaw(a) && isBody(b)) || (isBody(a) && isPaw(b));
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
// 抬爪是接触反射，不代表享受。只累计身体上有效的折返或绕圈，静止和单向穿过不计。
class Warmup {
  private dx = 0;
  private dy = 0;
  private distance = 0;
  private strokes = 0;
  private movingMs = 0;
  resetPath() {
    this.dx = this.dy = this.distance = 0;
  }
  advance(dx: number, dy: number, ds: number, dt: number) {
    this.movingMs += Math.min(55, dt, ds * 25);
    this.dx += dx;
    this.dy += dy;
    this.distance += ds;
    // 方向反转后实际路程超过直线位移。每段只记一次，再从当前位置累计下一段。
    if (this.distance - Math.hypot(this.dx, this.dy) >= 13) {
      this.strokes++;
      this.resetPath();
    }
  }
  get target() {
    return Math.min(1, this.movingMs / 1480, this.strokes * 0.25);
  }
}
// 不留轨迹：只持有一个采样点、一段行程及当前往返强度。运动来自真实指针位移，不能用晃动的头自行触发。
export class Touch {
  readonly pet: Pet;
  get active() {
    return (
      !!this.release ||
      !!this.zone ||
      this.level > 0 ||
      this.tail > 0 ||
      this.guard > 0 ||
      this.startled ||
      this.now - this.earAt < 440 ||
      Math.abs(this.angle) + Math.abs(this.side) + Math.abs(this.lift) > 0.02
    );
  }

  reduced = false;
  zone: Zone | BodyZone | 'head' | undefined;
  lastZone: Zone | BodyZone | 'head' = 'forehead';
  chest = 0;
  belly = 0;
  left = 0;
  right = 0;
  flank = 0;
  tail = 0;
  // 只记本轮接触的时间和离开方向。沿用舞台时间，不另开定时器。
  touches = 0;
  private tailSeen = -Infinity;
  private counted = false;

  private tailEntry = -Infinity;
  private tailSample = -Infinity;
  private tailOrigin = 0;
  private tailPath = 0;
  private tailX = 0;
  private tailY = 0;
  private watchAt = -Infinity;
  private lid = 0;
  private guardAt = -Infinity;
  // 过境不改变原先的接触区。用真实采样跨度而不是绘制时间，避免刚划过就被算作停留。
  private acceptTail(x: number, y: number, now: number) {
    if (now - this.tailSample > 155) {
      this.tailEntry = now;
      this.tailOrigin = x;
      this.tailPath = 0;
      this.tailX = x;
      this.tailY = y;
    }
    this.tailPath += Math.hypot(x - this.tailX, y - this.tailY);
    this.tailX = x;
    this.tailY = y;
    this.tailSample = now;
    const age = now - this.tailEntry;
    return (
      this.sensitive ||
      (age >= 180 && this.tailPath >= 3 && (Math.abs(x - this.tailOrigin) < 25 || age >= 310))
    );
  }
  private gentleRestart = -Infinity;
  private began = -Infinity;
  private replyAt = -Infinity;
  private endAt = -Infinity;
  private lastGentle = -Infinity;
  private ready = false;
  private nextReply = Infinity;
  toward = 1;
  nudge = 0;
  after = 0;
  guard = 0;
  private resetDetails() {
    this.guardAt = this.gentleRestart = -Infinity;
    this.touches = this.nudge = this.after = this.guard = 0;
    this.tailSeen = this.began = this.replyAt = this.endAt = this.lastGentle = -Infinity;
    this.ready = this.counted = false;
    this.nextReply = Infinity;
  }
  private details(dt: number) {
    const now = this.now;
    if (this.sleep || this.reduced) {
      this.resetDetails();
      return;
    }
    const pulse = (age: number, len: number) =>
      age >= 0 && age < len ? Math.sin((Math.PI * age) / len) ** 2 : 0;
    // 同一段揉动只算一次。尾尖自身摆出又摆入时不叠加；短掠过不计数。
    if (now - this.tailSeen > 5000) this.touches = 0;
    if (this.sensitive) {
      if (!this.counted) {
        if (this.tailEntry - this.tailSeen >= 400) {
          this.touches = Math.min(3, this.touches + 1);
          if (this.touches === 3 && now - this.guardAt > 1750) this.guardAt = now;
        }
        this.counted = true;
      }
      if (this.counted) this.tailSeen = this.last;
    } else this.counted = false;
    // 抬爪、停留、回落使用独立的动作时钟；移出尾部不撤销进行中的动作。
    const age = now - this.guardAt;
    const [rise, hold, fall] = this.pet === 'ginger' ? [610, 210, 760] : [460, 165, 590];
    this.guard = ease(age / rise) * (1 - ease((age - rise - hold) / fall));
    if (
      this.tailGuard ||
      this.pawGuard ||
      this.startled ||
      (this.zone && this.eyeRelax < 0.35 && this.level > 0.67)
    ) {
      if (this.pawGuard) this.gentleRestart = now;
      this.ready = false;
      this.began = this.endAt = this.replyAt = this.lastGentle = -Infinity;
    } else if (this.zone && now - this.activeAt < 210) {
      if (now - this.lastGentle > 380) {
        this.began = Math.max(this.onset, this.gentleRestart);
        this.nextReply = Math.max(this.began + 5100, this.replyAt + 8300);
      }
      if (this.activeAt > this.endAt) this.endAt = -Infinity;
      this.lastGentle = this.activeAt;
      this.ready = this.purr && this.level > 0.76;
      if (this.ready && now >= this.nextReply) {
        this.replyAt = now;
        this.nextReply = now + 9100;
      }
    }
    if (this.ready && now - this.lastGentle >= 350) {
      this.endAt = now;
      this.ready = false;
      this.replyAt = -Infinity;
    }
    // 正在伸展时碰到爪子，先把原来的伸展柔和收回，不能直接撤掉腕部偏移。
    this.nudge =
      this.replyAt === -Infinity && this.nudge > 0
        ? Math.max(0, this.nudge - dt / 290)
        : this.zone
          ? pulse(now - this.replyAt, 1150)
          : 0;
    this.after = pulse(now - this.endAt, this.pet === 'ginger' ? 1600 : 1200);
  }
  tailGuard = false;
  // 前爪保留角色自己的抬腕方式，但不进入摸头时的闭眼、呼噜或停手余韵。
  private pawGuard = false;
  private warmup?: Warmup;
  private warmthCap = 1;
  // level 只描述动作力度。前肢可抬到足够高，但不能提前积满眯眼进度。
  get warmth() {
    return Math.min(this.level, this.warmthCap);
  }
  private contact(area: Area) {
    if (this.pet === 'panda') return;
    const paw = isPaw(area);
    if (paw && !this.pawGuard) {
      this.warmup = new Warmup();
      this.warmthCap = this.warmth;
    } else if (!this.warmup && isBody(area) && this.level < 0.03) {
      this.warmup = new Warmup();
      this.warmthCap = 0;
    }
    if (this.pawGuard !== paw) {
      this.warmup?.resetPath();
      this.gentleRestart = this.now;
    }
    this.pawGuard = paw;
  }
  purrOpacity = 0;
  get watchingPaw() {
    return this.pawGuard && !this.startled && this.lid > 0.48;
  }
  get sensitive() {
    return this.pet !== 'panda' && this.zone === 'tail';
  }
  get wary() {
    return this.pet === 'panda' ? 0 : this.tail;
  }
  get eyeRelax() {
    return this.baseRelax * (1 - ease(this.lid));
  }
  private get baseRelax() {
    const watch =
      this.pet === 'calico'
        ? this.belly + Math.abs(this.flank) * 0.09 + this.chest * 0.38
        : this.pet === 'doudou'
          ? 0.82 * this.chest + Math.abs(this.flank) * 0.11
          : 0;
    const relax = this.warmth * (1 - clamp(watch));
    if (this.pet === 'calico' && Number.isFinite(this.endAt))
      return relax * (1 - 0.82 * ease((this.now - this.endAt) / 630));
    if (this.pet === 'ginger') return relax + (1 - relax) * this.after;
    return relax;
  }
  // 换部位不能把踩奶、伸爪的相位重置到零。只有开始新一轮动作才重置。
  private rhythmAt = 0;
  private pendingPaw?: { area: Area; since: number };
  private crossing?: {
    at: number;
    belly: number;
    chest: number;
    left: number;
    right: number;
    flank: number;
    direction: number;
  };
  private direction = 0;
  private stabilize(next: Area, now: number): Area {
    const from = this.zone;
    if (from && changesPaw(from, next)) {
      if (this.pendingPaw?.area !== next) this.pendingPaw = { area: next, since: now };
      // 前爪会随动作缩回，离开时多给一点余量。等待期间仍用原部位累计舒适度。
      if (now - this.pendingPaw.since < (isPaw(next) ? 110 : 140)) return from;
    }
    this.pendingPaw = undefined;
    return next;
  }
  private beginCrossing(now: number) {
    this.crossing = {
      at: now,
      chest: this.chest,
      belly: this.belly,
      left: this.left,
      right: this.right,
      flank: this.flank,
      direction: this.direction,
    };
  }

  get beat() {
    return this.reduced ? 0 : Math.sin((this.now - this.rhythmAt) / 145);
  }
  get glance() {
    if (this.pet === 'panda') return 0;
    const tail =
      this.wary *
      (this.pet === 'doudou'
        ? -1
        : this.pet === 'ginger'
          ? 0.58
          : this.pet === 'dengpao'
            ? 0.83
            : 1);
    const other =
      this.pet === 'doudou'
        ? (this.right - this.left) * 0.86 - this.flank * 0.07
        : this.pet === 'calico'
          ? -0.54 * this.belly + (this.right - this.left) * 0.62
          : 0;
    return Math.max(
      -1,
      Math.min(1, tail + other + (this.pet === 'calico' ? this.toward * this.after * 0.78 : 0))
    );
  }
  get tailSwing() {
    if (this.reduced) return 0;
    const t = Number.isFinite(this.watchAt) ? this.now - this.watchAt : 0;
    const flick = this.touches >= 2 ? this.tail * Math.sin(t / 75) * 3 : 0;
    switch (this.pet) {
      case 'calico':
        return flick + this.tail * (-4 + 7 * Math.sin(t / 83));
      case 'ginger':
        return flick + this.tail * (-8 + 1.4 * Math.cos(t / 310));
      case 'doudou':
        return flick + this.tail * (-3 + 4 * Math.sin(t / 85));
      case 'dengpao':
        return flick + this.tail * (-5 + 3 * Math.sin(t / 250));
      default:
        return (
          (this.after ? this.after * 7 * Math.sin((this.now - this.endAt) / 132) : 0) +
          this.tail * 6 * (Math.sin(this.now / 185) - 0.35)
        );
    }
  }
  // 返回腕部抬升量、向外伸出量；左右相反的节拍才是踩奶。
  private release?: {
    start: number;
    left: number[];
    right: number[];
    side: number;
    lift: number;
    angle: number;
  };
  private get remaining() {
    return this.release ? 1 - ease((this.now - this.release.start) / 150) : 0;
  }
  wrist(left: boolean) {
    if (this.release) {
      const [up, out] = left ? this.release.left : this.release.right;
      return [up * this.remaining, out * this.remaining];
    }
    const [up, out] = this.baseWrist(left);
    const stop = left === (this.pet === 'doudou') ? this.guard : 0;
    const stretch = this.pet === 'ginger' ? this.nudge : 0;
    return [up + stop * 35 + stretch * 6, out + stop * 13 + stretch * 7];
  }
  private baseWrist(left: boolean) {
    const side = left ? -1 : 1,
      hand = left ? this.left : this.right,
      belly = this.belly,
      b = this.beat;
    switch (this.pet) {
      case 'calico':
        return [
          hand * 22 + (left ? 28 : 1) * belly + this.chest * (left ? 10 : 0),
          hand * (10 + 5 * b) - (left ? 16 : 0) * belly,
        ];
      case 'ginger':
        return [
          hand * (16 + 4 * b) + belly * (14 + side * 11 * b) + 6 * this.chest,
          hand * 10 - belly * 5,
        ];
      case 'doudou':
        return [
          hand * 31 + belly * 23 + Math.abs(this.flank) * (side * this.flank < 0 ? 3 : 0),
          -hand * 8 - belly * 10,
        ];
      case 'dengpao':
        return [hand * (18 + 4 * b) + this.chest * 2, hand * 15 + belly * 7 + this.chest * 4];
      default:
        return [
          hand * 21 * (0.88 + 0.12 * Math.cos(this.now / 160)) + belly * 7,
          hand * 12 - belly * 6,
        ];
    }
  }
  activeAt = -Infinity;
  mixedUntil = -Infinity;
  zoneAt = -Infinity;
  localWeight = 0;
  get broad() {
    return this.now < this.mixedUntil && this.level > 0.06;
  }
  x = 0;
  y = 0;
  last = -Infinity;
  onset = 0;
  pathLength = 0;
  dx = 0;
  dy = 0;
  dir = 0;
  axis = 0;
  travel = 0;
  turns = 0;
  charge = 0;
  surprise = -Infinity;
  cool = -Infinity;
  lastTurn = -Infinity;
  earAt = -Infinity;
  earSide = 0;
  level = 0;
  side = 0;
  lift = 0;
  angle = 0;
  speed = 0;
  now = 0;
  sleep = false;
  blocked = false;
  outside = -Infinity;
  constructor(p: Pet) {
    this.pet = p;
  }
  private clear() {
    // 半程松手时，以正在显示的姿态为起点退回，不把旧过渡的终点突然换成零。
    if (this.zone && this.crossing) this.beginCrossing(this.now);
    this.pendingPaw = undefined;
    this.warmup?.resetPath();
    this.x = this.y = 0;
    this.last = this.lastTurn = -Infinity;
    this.zone = undefined;
    this.pathLength = this.dx = this.dy = this.dir = this.travel = this.turns = this.speed = 0;
    this.axis = 0;
    this.outside = -Infinity;
  }
  leave() {
    this.tailSample = -Infinity;
    this.clear();
    this.surprise = this.earAt = -Infinity;
  }
  interrupt() {
    this.release = this.crossing = undefined;
    this.direction = 0;
    this.resetDetails();
    this.leave();
    this.x = this.y = 0;
    this.watchAt = this.tailSample = -Infinity;
    this.lid = 0;
    this.purrOpacity = 0;
    this.tailGuard = this.pawGuard = false;
    this.warmup = undefined;
    this.warmthCap = 1;
    this.chest = this.belly = this.left = this.right = this.flank = this.tail = 0;
    this.level = this.side = this.lift = this.angle = this.charge = this.localWeight = 0;
    this.activeAt = this.zoneAt = this.mixedUntil = this.cool = -Infinity;
  }
  sample(x: number, y: number, localX: number, localY: number, now: number, part?: BodyZone) {
    if (this.blocked) return;
    const hit = part ?? locate(this.pet, localX, localY);
    if (!hit) this.pendingPaw = undefined;
    const z = hit ? this.stabilize(hit, now) : undefined;
    const felineTail = z === 'tail' && this.pet !== 'panda';
    if (felineTail) {
      if (!this.acceptTail(x, y, now)) return;
    } else this.tailSample = -Infinity;
    if (!part && (z || this.zone) && Math.abs(localX - 158) > 10)
      this.toward = localX < 158 ? -1 : 1;
    if (!z) {
      if (!Number.isFinite(this.outside)) this.outside = now;
      if (now - this.outside > 90) this.clear();
      return;
    }
    this.outside = -Infinity;

    const delay = now - this.last;
    if (felineTail && !this.sensitive) {
      this.pawGuard = false;
      this.crossing = undefined;
      this.tailGuard = true;
      this.watchAt = now;
      // 切换时重建位移起点，不能把跨越身体的整段距离当作尾部快晃。
      this.last = now;
      this.zone = this.lastZone = 'tail';
      this.zoneAt = now;
      this.x = x;
      this.y = y;
      this.activeAt = now;
      this.outside = -Infinity;
      return;
    }
    if (delay > 350) {
      this.clear();
      this.last = now;
      this.zone = this.lastZone = z;
      this.zoneAt = now;
      this.x = x;
      this.y = y;
      if (this.level < 0.03) this.rhythmAt = now;
      this.contact(z);
      this.onset = now;
      return;
    }
    const dx = x - this.x,
      dy = y - this.y,
      ds = Math.hypot(dx, dy);
    // 换区已稳定时，即便手在换向点短暂停顿也应接续，不重新等待下一轮。
    const handoff = this.zone && changesPaw(this.zone, z);
    if (!handoff && (delay < 7 || ds < 1.25)) return;
    if (this.pendingPaw) {
      // 越过边界时不把横跨身体的位移当作一次原地快晃。
      this.last = now;
      this.x = x;
      this.y = y;
      this.lastTurn = -Infinity;
      this.travel = this.dir = 0;
      if (this.charge > 0.025) this.activeAt = now;
      return;
    }
    const changed = z !== this.zone;
    if (changed) {
      // 从一处转到另一处不是原地快晃，不沿用上一段的换向间隔。
      if (part || bodyZones.some((b) => b === this.zone)) {
        this.lastTurn = -Infinity;
        this.travel = 0;
        this.dir = 0;
        this.speed = 0;
      }

      // 短时间扫过多个部位时抑制左右追逐，局部停留后再逐渐靠近。
      if (handoff) this.beginCrossing(now);
      else this.crossing = undefined;
      this.contact(z);
      if (!handoff && now - this.zoneAt < 500) this.mixedUntil = now + 430;
      this.zoneAt = now;
      this.zone = this.lastZone = z;
    }
    this.last = now;
    this.x = x;
    this.y = y;
    if (ds > 64) {
      this.clear();
      return;
    }
    if (this.sensitive) {
      this.activeAt = now;
      return;
    }
    if (this.tailGuard && now - this.zoneAt > 90) this.tailGuard = false;
    this.speed = this.speed * 0.52 + (ds / delay) * 1000 * 0.48;
    if (
      this.warmup &&
      !changed &&
      !this.pawGuard &&
      !this.tailGuard &&
      !this.startled &&
      this.speed < 490 &&
      ds / delay < 0.6
    ) {
      this.warmup.advance(dx, dy, ds, delay);
    }
    // 整脸打圈没有固定的往返轴。累计行程显著大于净位移才视为揉动，避免单程斜划触发。
    this.pathLength += ds;
    this.dx += dx;
    this.dy += dy;
    if (
      !this.turns &&
      now - this.onset >= 360 &&
      this.pathLength >= (part ? 34 : 50) &&
      Math.hypot(this.dx, this.dy) < this.pathLength * 0.72 &&
      this.speed < 380
    )
      this.turns = 1;
    if (this.axis === 0) {
      if (Math.hypot(this.dx, this.dy) < 5) return;
      this.axis = Math.abs(this.dx) >= Math.abs(this.dy) ? 1 : 2;
    }
    const delta = this.axis === 1 ? dx : dy;
    // 折弯后允许顺着新方向走，不把横向轨迹锁死到抬手为止。
    if (Math.abs(delta) < 0.6) {
      this.axis = this.axis === 1 ? 2 : 1;
      this.travel = 0;
      this.dir = 0;
    }

    const along = this.axis === 1 ? dx : dy;
    const sign = Math.sign(along);
    if (sign === this.dir || !this.dir) {
      this.travel += Math.abs(along);
      this.dir = sign;
    } else {
      if (this.travel >= (z.endsWith('Ear') || part ? 8 : 12)) {
        this.turns++;
        // 耳朵的横向行程比额头短，用完整行程的换向节拍判断，不取端点瞬时速度。
        const rapid = now - this.lastTurn < 165;
        this.lastTurn = now;

        if (rapid && this.turns >= 2 && now > this.cool) {
          this.surprise = now;
          this.cool = now + 1550;
          this.charge *= 0.48;
          this.turns = 0;
        }
      }
      this.dir = sign;
      this.travel = Math.abs(along);
    }
    if (z.endsWith('Ear') && this.travel > 5 && now - this.earAt > 550) {
      this.earAt = now;
      this.earSide = z === 'leftEar' ? -1 : 1;
    }
    if (
      (this.turns > 0 || this.charge > 0.025) &&
      this.speed < 490 &&
      now - this.onset > (this.charge > 0 ? 40 : 130) &&
      now - this.surprise > 900
    ) {
      this.activeAt = now;
      this.charge = clamp(
        this.charge + (Math.min(delay, 55) + Math.min(ds, 9) * 2.6) / (1140 * pets[this.pet].delay)
      );
    }
  }
  step(now: number, dt: number, sleep: boolean, blocked: boolean, smoothHandoff = true) {
    // 提醒立即接管语义，头颈和腕点仅保留 150ms 姿态余量，不再执行原动作。
    if (blocked && !this.blocked) {
      const release =
        smoothHandoff && !this.reduced && this.active
          ? {
              start: this.now,
              left: this.wrist(true),
              right: this.wrist(false),
              side: this.side,
              lift: this.lift,
              angle: this.angle,
            }
          : undefined;
      this.interrupt();
      this.release = release;
    }
    this.now = now;
    this.sleep = sleep;
    this.blocked = blocked;
    if (this.release) {
      const r = this.remaining;
      this.side = this.release.side * r;
      this.lift = this.release.lift * r;
      this.angle = this.release.angle * r;
      if (!r || !blocked) this.release = undefined;
    }
    if (blocked) return;
    if (now - this.last > 330 || (now - this.outside > 90 && Number.isFinite(this.outside)))
      this.clear();
    const p = pets[this.pet],
      z = this.lastZone;
    // 离开、停止或在无效区移动只释放手势，不清零舒适度。停手约 0.3 秒后缓降。
    const idle = now - this.activeAt;
    if (idle > 320)
      this.charge = Math.max(
        0,
        Math.min(0.78, this.charge) - dt / (this.pet === 'dengpao' ? 3650 : 3200)
      );
    const target = ease(this.charge * 1.28);
    const k = (ms: number) => 1 - Math.exp(-dt / ms);
    this.level +=
      (target - this.level) * k(target > this.level ? 145 : this.pet === 'dengpao' ? 205 : 155);
    if (this.level < 0.002 && target === 0) this.level = 0;
    if (this.warmup) {
      const cap = this.pawGuard ? 0 : this.warmup.target;
      this.warmthCap += Math.max(-dt / 310, Math.min(dt / 470, cap - this.warmthCap));
      if (this.warmthCap >= 1 || (!this.zone && !this.level && !this.charge)) {
        this.warmup = undefined;
        this.warmthCap = 1;
      }
    }
    // 眼睑先松开，视线和头颈稍后跟随；反向也从当下开度续接。
    const alert = this.tailGuard || this.pawGuard;
    const speed = alert ? 310 : 350;
    this.lid = clamp(this.lid + ((alert ? 1 : -1) * dt) / speed);
    this.details(dt);
    const opacity = this.purr ? clamp((this.eyeRelax - 0.64) * 3) : 0;
    // 先交接情绪，再让呼噜线渐隐；告警和其他输入仍然立即抢占。
    this.purrOpacity =
      this.crossing && !sleep && !this.startled && !this.reduced
        ? this.purrOpacity + Math.max(-dt / 175, Math.min(dt / 175, opacity - this.purrOpacity))
        : opacity;
    const w = this.level * (sleep ? 0.28 : 1) * (this.reduced ? 0.22 : 1);
    const cross = this.crossing;
    const mix = cross ? ease((now - cross.at) / 380) : 1;
    if (mix === 1) this.crossing = undefined;
    const focus =
      cross && this.zone
        ? 1
        : this.zone
          ? (0.2 + 0.8 * ease((now - this.zoneAt - 55) / 350)) * (this.broad ? 0.46 : 1)
          : 0;
    this.localWeight += (focus - this.localWeight) * k(130);
    // 保存的是切换瞬间的局部权重，不复制模型。中途反向时从当前权重重新接续。
    const blend = (v: number, goal: number, from: number, ms = 125) =>
      cross ? from + (goal - from) * mix : v + (goal - v) * k(ms);
    const local = (v: number, name: BodyZone, from = v) =>
      blend(v, this.zone === name ? this.localWeight * w : 0, from);
    this.chest = local(this.chest, 'chest', cross?.chest);
    this.belly = local(this.belly, 'belly', cross?.belly);
    this.left = local(this.left, 'leftPaw', cross?.left);
    this.right = local(this.right, 'rightPaw', cross?.right);
    if (this.pet === 'panda') this.tail = local(this.tail, 'tail');
    else {
      const attention = this.sensitive
        ? ease((now - this.watchAt - 105) / 380) * (sleep ? 0.16 : this.reduced ? 0.22 : 1)
        : 0;
      this.tail += (attention - this.tail) * k(attention > this.tail ? 85 : 235);
    }
    // 插值残量不能阻止栗栗和猫咪回到低频空闲。
    if (this.tail < 0.001 && this.zone !== 'tail') this.tail = 0;
    const lean = this.zone === 'leftFlank' ? -1 : this.zone === 'rightFlank' ? 1 : 0;
    this.flank = blend(
      this.flank,
      lean *
        w *
        this.localWeight *
        { calico: -6, ginger: 4, doudou: -8, dengpao: 11, panda: 8 }[this.pet],
      cross?.flank ?? 0,
      180
    );
    const targetDirection =
      (z.startsWith('left') ? -1 : z.startsWith('right') ? 1 : 0) * this.localWeight;
    const direction = (this.direction = cross
      ? cross.direction + (targetDirection - cross.direction) * mix
      : targetDirection);
    const sway = this.reduced ? 0 : Math.sin(now / (this.pet === 'panda' ? 137 : 326));
    const f = this.flank,
      b = this.belly,
      c = this.chest,
      hand = this.left + this.right;
    // 花卷偏身护肚；年糕交替抬爪；豆豆收肩低头；灯泡主动把脸贴上来。
    const [dx, dy, roll] =
      this.pet === 'calico'
        ? [b * 6 + f, 4 * b - 4 * c, 7 * b + f * 0.75]
        : this.pet === 'ginger'
          ? [this.beat * b * 3, 5 * b - 9 * c + Math.abs(f), -9 * c + this.beat * b * 4 + f * 2]
          : this.pet === 'doudou'
            ? [f * 0.65, 7 * c + 9 * b + hand * 8, 11 * c + f * 1.6]
            : this.pet === 'dengpao'
              ? [b * 10 + f * 0.52, -10 * c - 3 * b, 12 * b + f * 0.48 - 4 * c]
              : [0, 2 * b - 6 * c, 0];
    // 尾巴保持独立警觉动作：年糕缩身，豆豆抬头，灯泡朝反方向退让。
    const leanIn =
      this.pet === 'dengpao'
        ? this.toward * (9 * this.nudge + 12 * this.after)
        : this.pet === 'doudou'
          ? this.nudge * 5
          : 0;
    const top = this.nudge * { calico: 10, ginger: 12, doudou: 7, dengpao: 6, panda: -7 }[this.pet];
    const wary = this.wary;
    const evade = this.pet === 'dengpao' ? -17 * wary : 0;
    const tailPitch = (this.pet === 'doudou' ? -8 : this.pet === 'ginger' ? 7 : 0) * wary;
    this.side +=
      ((direction * p.lean + sway * 2) * w + this.glance * 9 + dx + evade + leanIn - this.side) *
      k(165);
    this.lift +=
      ((1.8 +
        this.localWeight *
          (z === 'chin' ? (this.pet === 'ginger' ? -11.8 : -8.8) : z === 'forehead' ? 3.2 : 0)) *
        w +
        dy +
        tailPitch -
        top -
        this.lift) *
      k(140);
    const startled =
      this.startled && !sleep && !this.reduced
        ? Math.sin((Math.PI * (now - this.surprise)) / 850)
        : 0;
    this.angle +=
      ((direction * 5 + sway * 1.3) * w +
        startled * 8 +
        this.glance * 7 +
        roll +
        leanIn * 0.56 +
        evade * 0.9 -
        this.angle) *
      k(80);
  }
  get startled() {
    return this.now - this.surprise < 850;
  }
  get purr() {
    return !this.sleep && !this.pawGuard && this.eyeRelax > 0.64 && !this.startled;
  }
  ear(side: number) {
    if (this.reduced) return 0;
    const flick =
      side === this.earSide ? Math.sin(clamp((this.now - this.earAt) / 340) * Math.PI) : 0;
    const pinned = this.pet === 'dengpao' ? 20 : this.pet === 'ginger' ? 15 : 10;
    return (
      -this.wary * (pinned + (this.touches >= 2 ? 8 : 0)) -
      (this.pet === 'doudou' && side === this.toward
        ? this.after *
          12 *
          Math.sin((this.now - (Number.isFinite(this.endAt) ? this.endAt : 0)) / 100)
        : 0) -
      pets[this.pet].ear * (this.level * (this.sleep ? 0.19 : 0.42) + flick * 0.8)
    );
  }
}
