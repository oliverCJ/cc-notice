import { type BodyZone, locate, type Touch } from './petTouch';
// 将倾斜、呼吸、腕部回缩和睡姿下的局部几何投回同一画布。只在当前窗口有局部指针输入时读取。
export function geometry(head: SVGGraphicsElement, touch: Touch) {
  const svg = head.ownerSVGElement!;
  const get = (n: string) => svg.querySelector<SVGGraphicsElement>(`[data-part="${n}"]`)!;
  const torso = get('torso'),
    left = get('left'),
    right = get('right'),
    leftArm = svg.querySelector<SVGPathElement>('[data-part=leftArm]'),
    rightArm = svg.querySelector<SVGPathElement>('[data-part=arm]'),
    tail = get('tail'),
    pet = touch.pet;
  const fur = svg.querySelector<SVGPathElement>('[data-testid=desktop-pet-canvas-body]');
  const spine = svg.querySelector<SVGPathElement>(
    '[data-part=gingerTail],[data-part=silverTail],[data-part=tailSpine]'
  );
  const plume = tail.querySelector<SVGPathElement>('path');
  const panda = pet === 'panda';
  const radius = pet === 'ginger' ? 16 : 14;
  const home =
    pet === 'ginger'
      ? [118, 202]
      : pet === 'dengpao'
        ? [122, 198]
        : panda
          ? [112, 212]
          : [128, 192];
  // 护肚、踩奶时的实际腕点不一定在键盘上。把进入瞬间的腕点保留到本次接触结束。
  let anchor: { x: number; y: number; side: 'leftPaw' | 'rightPaw'; at: number } | undefined;
  function hit(cursor: DOMPoint, p: DOMPoint, q: DOMPoint): BodyZone | undefined {
    if (locate(pet, q.x, q.y)) return;
    const local = (node: SVGGraphicsElement) => {
      const m = node.getScreenCTM?.();
      return m ? cursor.matrixTransform(m.inverse()) : p;
    };
    // 前肢是从肩根到趾尖的一条动态 SVG 轮廓，覆盖在躯干上。先判真实前肢，再兜底腕点。
    // 豆豆抱爪时爪缘会主动移到腹部。已在揉肚子时，只有越过内侧边缘才交给前肢。
    const rubbing = touch.zone === 'belly' || touch.zone === 'chest';
    for (const [arm, node, x, z] of [
      [leftArm, left, 112, 'leftPaw'],
      [rightArm, right, 212, 'rightPaw'],
    ] as const) {
      const wrist = local(node);
      const inward = z === 'leftPaw' ? 1 : -1;
      const atInnerEdge = rubbing && (wrist.x - x) * inward > 0;
      if (arm?.isPointInFill) {
        const point = local(arm);
        if (
          arm.isPointInFill(point) &&
          (!atInnerEdge || arm.isPointInFill(new DOMPoint(point.x + inward * 6, point.y)))
        )
          return z;
      }
      if (((wrist.x - x) / (atInnerEdge ? 10 : 18)) ** 2 + ((wrist.y - 221) / 16) ** 2 <= 1)
        return z;
    }
    // 抬爪会使原触点落到腹部。已接触的这一侧允许沿收爪行程续摸，不扩大首次命中。
    if (!touch.sleep && (touch.zone === 'leftPaw' || touch.zone === 'rightPaw')) {
      if (
        anchor?.side === touch.zone &&
        anchor.at === touch.zoneAt &&
        ((p.x - anchor.x) / 18) ** 2 + ((p.y - anchor.y) / 16) ** 2 <= 1
      )
        return touch.zone;
      const i = touch.zone === 'leftPaw' ? 0 : 1;
      if (((p.x - home[i]) / 18) ** 2 + ((p.y - (pet === 'ginger' ? 224 : 221)) / 16) ** 2 <= 1)
        return touch.zone;
    }
    // 工作台与尾巴后方的透明区域不参与手势。仅指尖真正覆盖键盘时以上方的爪子优先。
    if (p.y >= 226 || p.y < 50) return;
    const b = local(torso);
    const onBody = fur?.isPointInFill
      ? fur.isPointInFill(local(fur))
      : b.x >= 90 && b.x <= 230 && b.y >= 141 && b.y <= 225;
    if (onBody) {
      const mid = panda ? 154 : 160;
      if (Math.abs(b.x - mid) > 44) return b.x < mid ? 'leftFlank' : 'rightFlank';
      return b.y < (panda ? 197 : 187) ? 'chest' : 'belly';
    }
    if (pet === 'doudou' ? p.x > 115 : p.x < 194) return;
    const point = local(tail);
    if (spine?.getTotalLength) {
      const len = spine.getTotalLength();
      for (let j = 0; j <= 30; j++) {
        const c = spine.getPointAtLength((len * j) / 30);
        if (Math.hypot(point.x - c.x, point.y - c.y) <= radius) return 'tail';
      }
    } else if (plume?.isPointInFill?.(point)) return 'tail';
  }
  return (clientX: number, clientY: number, now: number) => {
    const root = svg.getScreenCTM?.(),
      matrix = head.getScreenCTM?.();
    if (!root || !matrix || typeof DOMPoint === 'undefined') return;
    const cursor = new DOMPoint(clientX, clientY),
      p = cursor.matrixTransform(root.inverse()),
      q = cursor.matrixTransform(matrix.inverse());
    if (![p.x, p.y, q.x, q.y].every(Number.isFinite)) return;
    const before = touch.zone;
    touch.sample(p.x, p.y, q.x, q.y, now, hit(cursor, p, q));
    if (before !== touch.zone) {
      anchor = undefined;
      if (touch.zone === 'leftPaw' || touch.zone === 'rightPaw') {
        const isLeft = touch.zone === 'leftPaw';
        const m = (isLeft ? left : right).getScreenCTM?.();
        if (!m) return;
        const wrist = new DOMPoint(isLeft ? 112 : 212, 221)
          .matrixTransform(m)
          .matrixTransform(root.inverse());
        anchor = { x: wrist.x, y: wrist.y, side: touch.zone, at: touch.zoneAt };
      }
    }
  };
}
