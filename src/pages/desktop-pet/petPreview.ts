import { findNatural } from './petNatural';
import { regions, type Touch } from './petTouch';
import type { DesktopPetInputEvent } from '@/domain/desktopPetInput';
import type { MascotIntent, MascotPhase } from '@/domain/mascotEvent';
import type { PetReaction } from '@/domain/petReaction';
import { createDesktopPetRuntime } from '@/domain/desktopPet';
import type { Translator } from '@/i18n';
export type PetPreviewCue = {
  id: number;
  kind: 'life' | 'input' | 'action' | 'message';
  name: string;
  reaction?: PetReaction;
  intent?: MascotIntent;
};
export const scenes = ['waiting', 'done', 'failed', 'thinking', 'sequence'] as const;
export type Sample = (typeof scenes)[number];
export const life = ['idle', 'watch', 'groom', 'loaf', 'sleep', 'wake'] as const;
export const inputs = ['device', 'type', 'follow', 'scroll'] as const;
const offset: Record<string, number> = {
  watch: 3500,
  groom: 7500,
  loaf: 26000,
  sleep: 29200,
  wake: 31500,
  waiting: 31500,
};
const idle = createDesktopPetRuntime();
export function previewIntent(
  name: Sample,
  text: string,
  durationMs: number,
  symbol: boolean
): MascotIntent {
  const phase: MascotPhase = name === 'sequence' ? 'tool' : name;
  return {
    eventId: name,
    internalEvent:
      phase === 'waiting' ? 'agent.waiting_input' : phase === 'done' ? 'agent.completed' : phase,
    phase,
    source: 'studio',
    priority: 60,
    durationMs,
    interruptPolicy: 'interruptible',
    createdAt: '',
    expiresAt: null,
    bubble: { text },
    petReaction: {
      mode: 'smart',
      action: 'auto',
      expression: 'auto',
      messageStyle: symbol ? 'symbol' : phase === 'tool' ? 'strip' : 'auto',
    },
  };
}
export function previewRuntime(cue: PetPreviewCue, step: number, t: Translator) {
  const i =
    cue.name === 'sequence'
      ? previewIntent(
          step === 4 ? 'done' : 'sequence',
          t('pet.studio.step' + step),
          step === 4 ? 2400 : 3840,
          false
        )
      : cue.intent;
  if (!i) return idle;
  const intent = { ...i, eventId: `studio-${cue.id}-${i.phase}` };
  return {
    ...idle,
    phase: intent.phase,
    activeIntent: intent,
    bubble: {
      text: intent.bubble?.text ?? '',
      expiresAt: new Date(Date.now() + (intent.durationMs ?? 3000)).toISOString(),
    },
  };
}
export const touchDemos = [
  'touchHead',
  'touchBelly',
  'touchPaw',
  'touchTail',
  'touchLong',
] as const;
// 用舞台的虚拟时间喂给同一个手势识别器，暂停、慢放和循环不依赖额外定时器。
function touchPreview(name: (typeof touchDemos)[number], time: number, touch: Touch) {
  if (name === 'touchHead' || name === 'touchLong') {
    if (time > (name === 'touchHead' ? 2700 : 6800)) return;
    const [cx, cy] = regions(touch.pet).forehead;
    const x = cx + 29 * Math.sin(time / 140),
      y = cy + 3 * Math.sin(time / 192);
    touch.sample(x, y, x, y, time);
    return;
  }
  if (time > 3000) return;
  const zone = name === 'touchBelly' ? 'belly' : name === 'touchPaw' ? 'leftPaw' : 'tail';
  touch.sample(
    (zone === 'tail' ? 4 : 8) * Math.sin(time / 136),
    9 * Math.cos(time / 136),
    0,
    0,
    time,
    zone
  );
}
// 由正式绘制循环推进；本地输入只经过当前实例，不订阅 Tauri 或 document 键盘事件。
export function previewSession(cue: PetPreviewCue) {
  const name = cue.name;
  const demo = touchDemos.find((id) => id === name);
  const natural = findNatural(name);
  const total = natural
    ? natural.duration + 750
    : demo
      ? demo === 'touchLong'
        ? 10100
        : 5700
      : name === 'sequence'
        ? 6700
        : cue.intent
          ? (cue.intent.durationMs ?? 3000) + 400
          : ['idle', 'follow', 'try'].includes(name)
            ? Infinity
            : name === 'groom'
              ? 6000
              : name === 'sleep'
                ? 5600
                : 4100;
  // 指针频率可能远高于屏幕刷新率，统一在当前帧写入 SVG 前读取一次容器。
  let pointer: { box: HTMLElement; x: number; y: number } | undefined;
  let last = -1,
    zone = 0;
  return {
    offset: offset[name] ?? 0,
    natural,
    autoIdle: name === 'idle',
    allowTouch: name === 'idle' || name === 'sleep' || !!demo,
    sampleTouch: demo ? (g: Touch, time: number) => touchPreview(demo, time, g) : undefined,
    groomTiming: name === 'groom' ? () => 0 : undefined,
    now: 0,
    elapsed: 0,
    total,
    paused: false,
    speed: 1,
    input: (_: DesktopPetInputEvent) => {},
    wake: () => {},
    finished: () => {},
    step: (_: number) => {},
    progress: (_: number) => {},
    tap() {
      if (!this.paused)
        this.input({ type: 'keyboard-regions', held: 0, tapped: zone++ % 2 ? 1 : 8 });
    },
    hover(box: HTMLElement, x: number, y: number) {
      if (!this.paused) pointer = { box, x, y };
    },
    leave() {
      pointer = undefined;
      this.input({ type: 'pointer-reset' });
    },
    pointer(x: number, y: number) {
      if (!this.paused)
        this.input({
          type: 'pointer-target',
          normalizedX: x,
          normalizedY: y,
          monitorId: null,
          occurredAtMs: this.now,
        });
    },
    advance(ms: number) {
      const before = this.elapsed;
      this.elapsed += ms * this.speed;
      this.now += ms * this.speed;
      const at = this.elapsed;
      if (at >= total) {
        this.finished();
        return false;
      }
      if (pointer) {
        const { box, x, y } = pointer;
        pointer = undefined;
        const b = box.getBoundingClientRect();
        if (b.width && b.height)
          this.pointer((2 * (x - b.left)) / b.width - 1, (2 * (y - b.top)) / b.height - 1);
      }
      if (Number.isFinite(total)) this.progress(at / total);
      if (name === 'sequence') {
        const n = Math.min(4, Math.floor(at / 960));
        if (n !== last) {
          last = n;
          this.step(n);
        }
      }
      if (name === 'wake' && before < 450 && at >= 450) this.pointer(0.4, -0.2);
      if (name === 'type' || name === 'device' || name === 'scroll') {
        const n = Math.floor(at / (name === 'device' ? 410 : name === 'scroll' ? 460 : 90));
        if (n !== last) {
          last = n;
          if (name === 'scroll')
            this.input({ type: 'scroll', x: 0, y: n < 4 ? 1 : -1, continuous: false });
          else if (name === 'device' && n > 4) {
            this.pointer(-0.5, 0.6);
            this.input({ type: 'mouse-click', button: n % 2 ? 'left' : 'right' });
          } else this.input({ type: 'keyboard-regions', held: 0, tapped: 1 << ((n * 7) % 12) });
        }
      }
      return true;
    },
  };
}
export type StudioSession = ReturnType<typeof previewSession>;
