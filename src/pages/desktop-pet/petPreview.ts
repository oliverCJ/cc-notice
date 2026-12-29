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
// 由正式绘制循环推进；本地输入只经过当前实例，不订阅 Tauri 或 document 键盘事件。
export function previewSession(cue: PetPreviewCue) {
  const name = cue.name;
  const total =
    name === 'sequence'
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
  let last = -1,
    zone = 0;
  return {
    offset: offset[name] ?? 0,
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
