import { afterEach, expect, it, vi } from 'vitest';
import { Touch } from './petTouch';
import { geometry } from './petTouchGeometry';
afterEach(() => vi.unstubAllGlobals());
it.each(['doudou', 'dengpao', 'ginger', 'calico', 'panda'] as const)(
  '%s 按双侧前肢实际 SVG 轮廓识别，臂爪之间连续，腹部仍可单独命中',
  (pet) => {
    vi.stubGlobal(
      'DOMPoint',
      class {
        constructor(
          public x: number,
          public y: number
        ) {}
        matrixTransform(m: { x: number; y: number }) {
          return new DOMPoint(this.x + m.x, this.y + m.y);
        }
      }
    );
    const wrapper = document.createElement('div');
    wrapper.innerHTML =
      '<svg><g data-part="head"/><g data-part="tail"/><g data-part="torso"/><g data-part="left"/><g data-part="right"/><path data-part="leftArm"/><path data-part="arm"/></svg>';
    const g = new Touch(pet),
      head = wrapper.querySelector<SVGGraphicsElement>('[data-part=head]')!;
    for (const el of wrapper.querySelectorAll('svg,g,path')) {
      const part = el.getAttribute('data-part');
      const x = part === 'leftArm' ? 112 : part === 'arm' ? 212 : 0,
        y = x ? 170 : 0;
      Object.assign(el, {
        getScreenCTM: () => ({ x, y, inverse: () => ({ x: -x, y: -y }) }),
        isPointInFill: (p: DOMPoint) => Math.abs(p.x) < 15 && p.y > 0 && p.y < 52,
      });
    }
    const sample = geometry(head, g);
    let t = 0;
    for (const [x, side] of [
      [112, 'leftPaw'],
      [212, 'rightPaw'],
    ] as const) {
      g.interrupt();
      for (const y of [185, 192, 202, 212, 222, 198, 185]) {
        sample(x, y, (t += 32));
        g.step(t, 32, false, false);
        expect(g.zone).toBe(side);
      }
      for (let j = 0; j < 14; j++) {
        sample(160 + (j % 4), 205, (t += 16));
        g.step(t, 16, false, false);
      }
      expect(g.zone).toBe('belly');
    }
  }
);

it('豆豆抱爪靠近腹部时，沿肚皮中间轻揉不会被内侧爪缘抢走', () => {
  vi.stubGlobal(
    'DOMPoint',
    class {
      constructor(
        public x: number,
        public y: number
      ) {}
      matrixTransform(m: { x: number; y: number }) {
        return new DOMPoint(this.x + m.x, this.y + m.y);
      }
    }
  );
  const box = document.createElement('div');
  box.innerHTML =
    '<svg><g data-part="head"/><g data-part="tail"/><g data-part="torso"/><g data-part="left"/><g data-part="right"/><path data-part="leftArm"/><path data-part="arm"/></svg>';
  const g = new Touch('doudou');
  for (const el of box.querySelectorAll('svg,g,path')) {
    const part = el.getAttribute('data-part');
    const offset = () => {
      const dx = g.belly * 10;
      switch (part) {
        case 'leftArm':
          return [128 + dx, 198];
        case 'arm':
          return [192 - dx, 198];
        case 'left':
          return [16 + dx, -23 * g.belly];
        case 'right':
          return [-20 - dx, -23 * g.belly];
        default:
          return [0, 0];
      }
    };
    Object.assign(el, {
      getScreenCTM: () => {
        const [x, y] = offset();
        return { x, y, inverse: () => ({ x: -x, y: -y }) };
      },
      isPointInFill: (p: DOMPoint) => Math.abs(p.x) < 16 && Math.abs(p.y) < 13,
    });
  }
  const sample = geometry(box.querySelector<SVGGraphicsElement>('[data-part=head]')!, g);
  let t = 0;
  for (let j = 0; j < 190; j++) {
    sample(160 + 10 * Math.sin(j / 8), 203, (t += 16));
    g.step(t, 16, false, false);
    expect(g.zone).toBe('belly');
  }
  expect(g.purr).toBe(true);
  for (let j = 0; j < 52; j++) {
    sample(136 + 3 * Math.sin(j / 8), 201, (t += 16));
    g.step(t, 16, false, false);
  }
  expect(g.zone).toBe('leftPaw');
  expect(g.purr).toBe(false);
});
