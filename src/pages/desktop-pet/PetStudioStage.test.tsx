import { render, screen, fireEvent, act, within } from '@testing-library/react';
import { test, expect, vi, afterEach, beforeEach } from 'vitest';
import { PetAppearance } from './PetAppearance';
const native = vi.hoisted(() => ({ listen: vi.fn(), startDesktopPetTestSession: vi.fn() }));
vi.mock('@tauri-apps/api/event', () => native);
vi.mock('@/api/desktopPetApi', () => native);
beforeEach(() => {
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'setTimeout',
      'clearTimeout',
    ],
  });
});
afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});
const go = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const tab = (name: string) => fireEvent.click(screen.getByRole('tab', { name }));
const panel = () => within(screen.getByRole('tabpanel'));
const click = (name: string) => fireEvent.click(panel().getByRole('button', { name }));
const stage = () => screen.getByTestId('desktop-pet-canvas-renderer');
const part = (n: string) => stage().querySelector(`[data-part=${n}]`)!;
test.each(['calico', 'ginger', 'doudou', 'dengpao', 'panda'])(
  '%s 预览挥手暂停，消息不投递桌面',
  (p) => {
    localStorage.setItem('cc-notice.pet.character', p);
    const { unmount } = render(<PetAppearance />);
    tab('互动');
    expect(!!panel().queryByRole('button', { name: '舔爪' })).toBe(p !== 'panda');
    click('挥手');
    go(600);
    const arm = part('left').getAttribute('transform')!;
    expect(+arm.match(/-?[\d.]+/g)![1]).toBeLessThan(-40);
    fireEvent.click(screen.getByRole('button', { name: '暂停' }));
    go(480);
    expect(part('left')).toHaveAttribute('transform', arm);
    tab('消息');
    click('等待确认');
    go(900);
    expect(stage().querySelector('[data-message]')).toHaveTextContent('需要你确认');
    unmount();
    expect(native.listen).not.toHaveBeenCalled();
    expect(native.startDesktopPetTestSession).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  }
);
test('试打只在专用区域产生短脉冲，换色不重建舞台', () => {
  localStorage.setItem('cc-notice.pet.character', 'ginger');
  render(<PetAppearance />);
  tab('互动');
  const field = panel().getByRole('button', { name: '点这里，再按键试试' });
  fireEvent.focus(field);
  go(80);
  fireEvent.keyDown(window, { key: 'x' });
  go(48);
  expect(stage()).not.toHaveAttribute('data-action', 'typing');
  fireEvent.keyDown(field, { key: 'x' });
  go(32);
  expect(stage()).toHaveAttribute('data-action', 'typing');
  go(700);
  expect(stage()).not.toHaveAttribute('data-action', 'typing');
  click('舔爪');
  go(1750);
  expect(part('pawInFront')).toHaveAttribute('display', 'inline');
  const head = part('head');
  tab('外观');
  click('全橘');
  expect(part('head')).toBe(head);
});
test('只显示符号的思考消息不应变成空白', () => {
  render(<PetAppearance />);
  tab('消息');
  fireEvent.click(panel().getByRole('checkbox'));
  click('正在思考');
  go(640);
  expect(stage().querySelector('[data-message=symbol]')).not.toBeNull();
});
test('快捷工具更新保持原框，暂停时不提前退出，恢复后逐步完成', () => {
  render(<PetAppearance />);
  tab('消息');
  click('连续工具');
  go(580);
  const frame = stage().querySelector('[data-paper]');
  expect(frame).not.toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '暂停' }));
  go(4300);
  expect(stage()).toHaveTextContent('读取文件');
  fireEvent.click(screen.getByRole('button', { name: '继续' }));
  go(710);
  expect(stage().querySelector('[data-paper]')).toBe(frame);
  expect(stage()).toHaveTextContent('分析调用关系');
  go(2800);
  expect(stage()).toHaveTextContent('测试通过');
});

test('试播时长在二到八秒之间可调，重置到四秒且不会发送真实消息', () => {
  render(<PetAppearance />);
  tab('消息');
  const slider = panel().getByRole('slider', { name: '试播时长' });
  expect(slider).toHaveValue('4');
  expect(slider).toHaveAttribute('min', '2');
  expect(slider).toHaveAttribute('max', '8');
  fireEvent.change(slider, { target: { value: '2' } });
  expect(slider).toHaveAttribute('aria-valuetext', '2 秒');
  click('试播消息');
  go(1000);
  expect(stage().querySelector('[data-message]')).toBeTruthy();
  go(1100);
  expect(stage().querySelector('[data-message]')).toBeNull();
  click('重置试播时长');
  expect(slider).toHaveValue('4');
  expect(native.startDesktopPetTestSession).not.toHaveBeenCalled();
});

test('五项抚摸示范只推动正式舞台，暂停、关闭和消息抢占时收尾', () => {
  localStorage.setItem('cc-notice.pet.character', 'ginger');
  render(<PetAppearance />);
  tab('互动');
  const warm = () => Number(part('purr')?.getAttribute('opacity') ?? 0);
  click('摸摸头');
  go(1980);
  expect(warm()).toBeGreaterThan(0.8);
  fireEvent.click(screen.getByRole('button', { name: '暂停' }));
  go(4500);
  expect(warm()).toBeGreaterThan(0.8);
  click('揉肚子');
  go(1890);
  expect(part('left').getAttribute('transform')).not.toEqual(
    part('right').getAttribute('transform')
  );
  click('碰前爪');
  go(1960);
  expect(
    +part('left')
      .getAttribute('transform')!
      .match(/-?[\d.]+/g)![1]
  ).toBeLessThan(-7);
  click('摸尾巴');
  go(2200);
  expect(warm()).toBe(0);
  expect(part('openEye')).toHaveAttribute('opacity', '1');
  click('持续抚摸');
  go(5670);
  expect(warm()).toBeGreaterThan(0.8);
  fireEvent.click(panel().getByRole('switch', { name: '抚摸互动' }));
  go(100);
  expect(warm()).toBe(0);
  expect(native.listen).not.toHaveBeenCalled();
  expect(native.startDesktopPetTestSession).not.toHaveBeenCalled();
});
test('预览局部悬停命中缩放后的头部，真实消息和舞台命令不互串', () => {
  localStorage.setItem('cc-notice.pet.character', 'calico');
  vi.stubGlobal('PointerEvent', MouseEvent);
  vi.stubGlobal(
    'DOMPoint',
    class {
      constructor(
        public x: number,
        public y: number
      ) {}
      matrixTransform() {
        return { x: this.x / 2, y: this.y / 2 };
      }
    }
  );
  try {
    render(<PetAppearance />);
    const rub = () => {
      for (const el of [part('head'), stage().querySelector('svg')!])
        Object.assign(el, { getScreenCTM: () => ({ inverse: () => ({}) }) });
      for (let i = 0; i < 125; i++) {
        fireEvent.pointerMove(stage(), {
          clientX: 320 + 40 * Math.sin(i / 9),
          clientY: 110,
          buttons: 0,
        });
        go(16);
      }
    };
    rub();
    expect(Number(part('purr')?.getAttribute('opacity'))).toBeGreaterThan(0.8);
    tab('消息');
    click('等待确认');
    go(500);
    rub();
    expect(part('purr')).toHaveAttribute('opacity', '0');
    expect(stage().querySelector('[data-message]')).toBeTruthy();
    expect(native.listen).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});

test('一帧内大量鼠标移动只读取一次舞台尺寸和一组模型矩阵', () => {
  localStorage.setItem('cc-notice.pet.character', 'ginger');
  vi.stubGlobal('PointerEvent', MouseEvent);
  vi.stubGlobal(
    'DOMPoint',
    class {
      constructor(
        public x: number,
        public y: number
      ) {}
      matrixTransform() {
        return this;
      }
    }
  );
  const v = render(<PetAppearance />);
  try {
    go(100);
    const rect = vi.spyOn(Element.prototype, 'getBoundingClientRect');
    const ctm = vi.fn(() => ({ inverse: () => ({}) }));
    for (const el of [part('head'), stage().querySelector('svg')!])
      Object.assign(el, { getScreenCTM: ctm });
    for (let j = 0; j < 24; j++)
      fireEvent.pointerMove(stage(), { clientX: 145 + j, clientY: 55, buttons: 0 });
    go(16);
    console.info('24 moves: rect / ctm', rect.mock.calls.length, ctm.mock.calls.length);
    expect(ctm.mock.calls.length).toBe(2);
    expect(rect.mock.calls.length).toBeLessThanOrEqual(1);
  } finally {
    v.unmount();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  }
});

test('豆豆挥手时保留连续尾尖变化，避免每帧重写六条完整毛纹', () => {
  localStorage.setItem('cc-notice.pet.character', 'doudou');
  render(<PetAppearance />);
  tab('互动');
  click('挥手');
  go(80);
  const spine = vi.spyOn(part('silverTail'), 'setAttribute'),
    coat = vi.spyOn(part('nap0'), 'setAttribute');
  try {
    go(2400);
    expect(spine.mock.calls.length).toBeGreaterThan(120);
    expect(coat.mock.calls.length).toBeLessThan(75);
    expect(coat.mock.calls.length).toBeGreaterThan(1);
  } finally {
    spine.mockRestore();
    coat.mockRestore();
  }
});

test.each(['calico', 'ginger', 'doudou', 'dengpao'])('%s 预览前爪保持清醒不出现享受特效', (id) => {
  localStorage.setItem('cc-notice.pet.character', id);
  render(<PetAppearance />);
  tab('互动');
  click('碰前爪');
  go(1960);
  expect(part('openEye')).toHaveAttribute('opacity', '1');
  expect(part('closedEye')).toHaveAttribute('opacity', '0');
  expect(part('purr')).toHaveAttribute('opacity', '0');
  expect(part('pat')).toHaveAttribute('opacity', '0');
  if (id === 'ginger' || id === 'dengpao') expect(part('emotion')).toHaveAttribute('opacity', '0');
  expect(
    +part('left')
      .getAttribute('transform')!
      .match(/-?[\d.]+/g)![1]
  ).toBeLessThan(-7);
  go(1500);
  expect(part('purr')).toHaveAttribute('opacity', '0');
  click('摸摸头');
  go(2200);
  expect(Number(part('purr').getAttribute('opacity'))).toBeGreaterThan(0.8);
});

test('花卷护肚时摸到抬起的爪子，爪子移走不误回身体，移回腹部再接续', () => {
  localStorage.setItem('cc-notice.pet.character', 'calico');
  vi.stubGlobal('PointerEvent', MouseEvent);
  vi.stubGlobal(
    'DOMPoint',
    class {
      constructor(
        public x: number,
        public y: number
      ) {}
      matrixTransform(m: { x: number; y: number }) {
        return new DOMPoint(this.x - m.x, this.y - m.y);
      }
    }
  );
  const v = render(<PetAppearance />);
  try {
    const paw = part('left');
    let px = 16,
      py = 0;
    for (const el of [stage().querySelector('svg')!, part('head'), paw])
      Object.assign(el, {
        getScreenCTM: () => ({
          x: el === paw ? -px : 0,
          y: el === paw ? -py : 0,
          inverse: () => (el === paw ? { x: px, y: py } : { x: 0, y: 0 }),
        }),
      });
    function move(x: number, y: number, frames: number) {
      for (let i = 0; i < frames; i++) {
        fireEvent.pointerMove(stage(), {
          clientX: x + 6 * Math.sin(i / 4),
          clientY: y,
          buttons: 0,
        });
        go(16);
      }
    }
    const wristX = () => Number(paw.getAttribute('transform')!.match(/-?[\d.]+/g)![0]);
    move(164, 196, 142);
    expect(wristX()).toBeGreaterThan(27);
    px = 32;
    py = -28;
    move(144, 194, 13);
    px = 12;
    py = -22;
    move(144, 194, 60);
    expect(wristX()).toBeLessThan(18);
    move(169, 199, 72);
    expect(wristX()).toBeGreaterThan(27);
  } finally {
    v.unmount();
    vi.unstubAllGlobals();
  }
});
test.each(['doudou', 'dengpao'])(
  '%s 身体与前肢往返：确认前不闪断，回到肚皮要继续揉动才恢复呼噜',
  (id) => {
    localStorage.setItem('cc-notice.pet.character', id);
    vi.stubGlobal('PointerEvent', MouseEvent);
    vi.stubGlobal(
      'DOMPoint',
      class {
        constructor(
          public x: number,
          public y: number
        ) {}
        matrixTransform() {
          return this;
        }
      }
    );
    const v = render(<PetAppearance />);
    try {
      for (const el of [stage().querySelector('svg')!, part('head')])
        Object.assign(el, { getScreenCTM: () => ({ inverse: () => ({}) }) });
      function sweep(x: number, y: number, n: number) {
        const vals = [];
        for (let i = 0; i < n; i++) {
          fireEvent.pointerMove(stage(), {
            clientX: x + 10 * Math.sin(i / 5),
            clientY: y,
            buttons: 0,
          });
          go(16);
          vals.push(Number(part('purr').getAttribute('opacity')));
        }
        return vals;
      }
      const vals = [
        ...sweep(158, 199, 140).slice(-1),
        ...sweep(112, 221, 55),
        ...sweep(158, 199, 61),
      ];
      expect(vals[0]).toBeGreaterThan(0.9);
      expect(vals[5]).toBeGreaterThan(0.9);
      expect(vals[55]).toBe(0);
      expect(vals[vals.length - 1]).toBe(0);
      expect(part('closedEye')).toHaveAttribute('opacity', '0');
      vals.push(...sweep(158, 199, 99));
      expect(vals[vals.length - 1]).toBeGreaterThan(0.9);
      expect(part('closedEye')).toHaveAttribute('opacity', '1');
      expect(Math.max(...vals.slice(1).map((v, i) => Math.abs(v - vals[i])))).toBeLessThan(0.16);
    } finally {
      v.unmount();
      vi.unstubAllGlobals();
    }
  }
);

test.each([
  ['calico', '转耳巡视', '尾尖轻弹'],
  ['ginger', '慢眨舔嘴', '困倦点头'],
  ['doudou', '探头竖耳', '歪头寻声'],
  ['dengpao', '羽尾轻扫', '仰头慢眨'],
  ['panda', '鼻尖嗅闻', '抖耳张望'],
])('%s 专属自然动作仅在本地播放，可暂停和回正', (id, a, b) => {
  localStorage.setItem('cc-notice.pet.character', id);
  const { unmount } = render(<PetAppearance />);
  tab('互动');
  expect(panel().getByText('专属小动作')).toBeVisible();
  for (const name of [a, b]) {
    click(name);
    go(900);
    const head = part('head').getAttribute('transform');
    expect(head).not.toMatch(/NaN|Infinity/);
    if (name === '慢眨舔嘴') {
      go(690);
      expect(part('tongue')).toHaveAttribute('opacity', '1');
    }
    fireEvent.click(screen.getByRole('button', { name: '暂停' }));
    const pose = part('head').getAttribute('transform');
    go(380);
    expect(part('head')).toHaveAttribute('transform', pose);
    fireEvent.click(screen.getByRole('button', { name: '继续' }));
    go(3400);
    expect(panel().getByRole('button', { name })).toHaveAttribute('aria-pressed', 'false');
  }
  unmount();
  expect(native.startDesktopPetTestSession).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
});

test('橘子手动巡视保留左右看，独立于自动的慢眨和点头', () => {
  localStorage.setItem('cc-notice.pet.character', 'ginger');
  render(<PetAppearance />);
  tab('互动');
  click('巡视');
  const x = () =>
    Number(
      part('pupil')
        .getAttribute('transform')!
        .match(/-?[\d.]+/g)![0]
    );
  go(1100);
  expect(x()).toBeGreaterThan(2);
  go(1600);
  expect(x()).toBeLessThan(-2);
});
