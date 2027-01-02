import { createNatural, naturalActions, sampleNatural, stillNatural } from './petNatural';
import { usePetTouch } from './usePetTouch';
import { Touch, isTouchPet } from './petTouch';
import { geometry } from './petTouchGeometry';
import { isCalico } from '@/domain/calicoPattern';
import { tailCoat } from './catTail';
import { PetMessage, type MessageFrame } from './PetMessage';
import { PetEffects, effects } from './PetEffects';
import {
  makeSignal,
  resolveScene,
  canContinue,
  type Signal,
  type PetSituation,
  type MessageAnchor,
} from './petScene';
import { initial, stepNotice, cycle as durations } from './petHandoff';
import { perceive } from './petAttention';
import { smoothStep } from './calicoMotion';
import { createCatMouth } from './catMouth';
import { doudouIdle, paintDoudou, lipY } from './doudouMotion';
import { calicoPreset } from './calicoPreset';
import { calicoArm } from './calicoArm';
import { eventPresets, effectiveReaction } from '@/domain/petReaction';
import { useI18n } from '@/i18n';
import { PetPawContacts } from '@/domain/petPawContacts';
import { createCalicoMotion, calicoLook, paintCalico } from './calicoMotion';
import { DengpaoPet } from './DengpaoPet';
import { DoudouPet } from './DoudouPet';
import { GardenPet } from './GardenPet';
import { useLayoutEffect, useEffect, useMemo, useRef, useState } from 'react';
import { listen } from '@tauri-apps/api/event';

import { Puppy } from './Puppy';
import { characters, useCharacter } from './characters';
import { RedPanda } from './RedPanda';
import { defaultGingerCoat, isDengpaoCoat, isGingerCoat, type PetCoat } from './petCoat';
import type { DesktopPetRuntimeState } from '@/domain/desktopPet';
import { createDesktopPetCanvasPlan } from '@/domain/desktopPetCanvas';
import {
  createDesktopPetGazeState,
  stepDesktopPetGaze,
  type DesktopPetGazeTarget,
} from '@/domain/desktopPetGazeController';
import type { DesktopPetInputEvent } from '@/domain/desktopPetInput';
import {
  createDesktopPetKeyboardActivityState,
  createDesktopPetTypingFrame,
  recordDesktopPetKeyboardActivity,
  tickDesktopPetKeyboardActivity,
} from '@/domain/desktopPetKeyboardActivity';

function inverse(y: number) {
  return 0.5 - Math.sin(Math.asin(1 - 2 * Math.min(1, Math.max(0, y))) / 3);
}
export const DESKTOP_PET_INPUT_EVENT = 'cc-notice://desktop-pet-input';

type CanvasRendererStatus = 'ready' | 'frame-diagnostic' | 'degraded';

import { readInteraction, resolvePetReaction, type PetReaction } from '@/domain/petReaction';

import type { StudioSession } from './petPreview';
type Props = {
  studio?: StudioSession;
  reaction?: PetReaction;
  runtime: DesktopPetRuntimeState;
  coat?: PetCoat;
  preview?: boolean;
  reducedMotion?: boolean;
  forceDrawError?: boolean;
  facePreview?: boolean;
  onStatus?: (status: CanvasRendererStatus, payload: Record<string, unknown>) => void;
  onHitRegion?: (region: 'model-body' | 'transparent') => void;
  onDragStart?: () => void;
};

export function DesktopPetCanvasRenderer({
  runtime,
  coat: requestedCoat = 'maple',
  preview = false,
  studio,
  reaction,
  reducedMotion = false,
  forceDrawError = false,
  facePreview = false,
  onStatus,
  onHitRegion,
  onDragStart,
}: Props) {
  const t = useI18n();
  const messageFrame = useRef<MessageFrame | null>(null);
  const restingPose = useRef(false);
  const anchorRef = useRef<MessageAnchor | null>(null);
  // 只有桌宠事件使用场景时钟；普通交互、设置页独立动作与原协议保持原状。
  const intent = runtime.activeIntent;
  const sceneIntent =
    !reaction &&
    intent?.petReaction &&
    (intent.internalEvent || intent.petReaction.mode || intent.source === 'settings-test')
      ? intent
      : null;
  const activeScene = useRef<{
    intent: NonNullable<typeof sceneIntent>;
    event: Signal;
    merged: boolean;
  } | null>(null);
  const lastScene = useRef<string>();

  const [rendererState, setRendererState] = useState<'ready' | 'degraded'>('ready');
  const rootRef = useRef<HTMLDivElement>(null);
  // 面部特写只改变工作台视口，保持当前帧、眼神和已绑定的动画节点。
  const closeup = !!studio && facePreview;
  const focusing = useRef(closeup);
  focusing.current = closeup;
  const body = useRef<SVGPathElement>(null);
  const scene = useRef<SVGGElement>(null);
  const click = useRef({ left: -Infinity, right: -Infinity });
  const scroll = useRef({ x: 0, y: 0, continuous: false, at: -Infinity });
  const held = useRef(false);
  const contacts = useRef(new PetPawContacts());
  const pulseAt = useRef(-Infinity);
  const activeNotice = useRef(false);
  activeNotice.current =
    !sceneIntent && (!!runtime.activeIntent || !!runtime.bubble || !!runtime.reaction);
  const lastPointer = useRef(-Infinity);
  const wake = useRef<() => void>(() => {});
  const hidden = !preview && runtime.visibility !== 'visible';
  const [character] = useCharacter();
  const enabled = usePetTouch();
  const allowTouch = useRef(enabled);
  const touchInput = useRef<{
    move: (x: number, y: number, normalized?: boolean) => void;
    leave: () => void;
    cancel: () => void;
  } | null>(null);
  useLayoutEffect(() => {
    allowTouch.current = enabled;
    if (!enabled) touchInput.current?.cancel();
  }, [enabled]);
  const calicoCoat = isCalico(requestedCoat) ? requestedCoat : 'native';
  const ginger = character === 'ginger';
  const gingerCoat = isGingerCoat(requestedCoat) ? requestedCoat : defaultGingerCoat;
  const dengpao = character === 'dengpao';
  const dengpaoCoat = isDengpaoCoat(requestedCoat) ? requestedCoat : 'lynx';
  const coat =
    isCalico(requestedCoat) || isGingerCoat(requestedCoat) || isDengpaoCoat(requestedCoat)
      ? 'maple'
      : requestedCoat;
  const dog = character === 'corgi' || character === 'yellowDog';
  const doudou = character === 'doudou';
  const cat = character === 'calico' || ginger || doudou || dengpao;
  const compact = dog || cat;
  const model = characters[character];
  const requested = sceneIntent ? undefined : (reaction ?? runtime.activeIntent?.petReaction);
  const mapped = useRef<PetReaction>();
  mapped.current = requested ? resolvePetReaction(requested, model) : undefined;
  const petting = useRef<PetReaction>();
  const affection = useRef(-Infinity);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const [systemReduced, setSystemReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!media) return;
    const update = () => setSystemReduced(media.matches);
    update();
    media.addEventListener?.('change', update);
    return () => media.removeEventListener?.('change', update);
  }, []);
  const still = reducedMotion || systemReduced;
  const eventId = sceneIntent ? undefined : runtime.activeIntent?.eventId;
  useLayoutEffect(() => {
    const previous = activeScene.current;
    if (!sceneIntent || hidden) {
      activeScene.current = null;
      return;
    }
    if (previous?.event.id === sceneIntent.eventId || lastScene.current === sceneIntent.eventId)
      return;
    const event = makeSignal(sceneIntent, studio?.now ?? performance.now(), Date.now());
    lastScene.current = event.id;
    activeScene.current = {
      intent: sceneIntent,
      event,
      merged: !!previous && canContinue(previous.event, event),
    };
    wake.current();
  }, [sceneIntent, hidden]);
  const previousEvent = useRef(eventId);
  const transitionAt = useRef<number>();
  const [settling, setSettling] = useState(false);
  // 只保存当前目标。过渡期间替换目标不重新计时，也不延长通知寿命。
  useLayoutEffect(() => {
    const from = previousEvent.current;
    previousEvent.current = hidden ? undefined : eventId;
    if (hidden || still || !eventId) {
      transitionAt.current = undefined;
      setSettling(false);
    } else if (from && from !== eventId && transitionAt.current === undefined) {
      transitionAt.current = performance.now();
      affection.current = -Infinity;
      setSettling(true);
      wake.current();
    }
  }, [eventId, hidden, still]);
  const gazeTargetRef = useRef<DesktopPetGazeTarget | null>(null);
  const gazeStateRef = useRef(createDesktopPetGazeState());
  const keyboardStateRef = useRef(createDesktopPetKeyboardActivityState(runtime.phase));
  const runtimePhaseRef = useRef(runtime.phase);
  const plan = useMemo(
    () => createDesktopPetCanvasPlan(runtime, { reducedMotion, nowMs: 0 }),
    [runtime, reducedMotion]
  );

  useEffect(() => {
    runtimePhaseRef.current = sceneIntent ? 'idle' : runtime.phase;
    wake.current();
  }, [runtime.phase, runtime.activeIntent, runtime.bubble, runtime.reaction, reaction]);

  useEffect(() => {
    if (preview && !studio) return;
    let disposed = false;
    let unlisten: (() => void) | null = null;
    const consume = (event: { payload: DesktopPetInputEvent }) => {
      if (disposed) return;
      if (event.payload.type === 'local-hover') {
        const { x, y } = event.payload;
        if (!preview && x >= 0 && x < 1 && y >= 0 && y < 1) touchInput.current?.move(x, y, true);
        return;
      }
      if (event.payload.type === 'local-leave') {
        if (!preview) touchInput.current?.leave();
        return;
      }
      wake.current();
      if (event.payload.type === 'scroll') {
        const { x, y, continuous } = event.payload;
        if (!Number.isFinite(x) || !Number.isFinite(y) || (!x && !y)) return;
        lastPointer.current = studio?.now ?? performance.now();
        scroll.current = { x, y, continuous, at: lastPointer.current };
        return;
      }
      if (event.payload.type === 'pointer-reset') {
        scroll.current.at = -Infinity;
        gazeTargetRef.current = null;
        lastPointer.current = -Infinity;
        return;
      }
      if (event.payload.type === 'keyboard-regions') {
        const { held: mask, tapped } = event.payload;
        contacts.current.zones(mask, tapped, studio?.now ?? performance.now());
        held.current = mask !== 0;
        if (tapped) lastPointer.current = -Infinity;
        return;
      }
      if (event.payload.type === 'keyboard-hold') {
        const now = studio?.now ?? performance.now();
        const { active, regular, modifiers } = event.payload;
        if (!active && regular === undefined) contacts.current = new PetPawContacts();
        contacts.current.update(
          active ? (regular ?? 1) : 0,
          active ? (modifiers ?? 0) : 0,
          now,
          now - pulseAt.current < 80
        );
        pulseAt.current = -Infinity;
        held.current = active;
        if (
          !held.current &&
          keyboardStateRef.current.lastActivityAtMs !== null &&
          (studio?.now ?? performance.now()) - keyboardStateRef.current.lastActivityAtMs > 60
        ) {
          keyboardStateRef.current = createDesktopPetKeyboardActivityState(runtimePhaseRef.current);
        }
        return;
      }
      if (event.payload.type === 'mouse-click') {
        lastPointer.current = click.current[event.payload.button] =
          studio?.now ?? performance.now();
        return;
      }
      if (event.payload.type === 'pointer-target') {
        lastPointer.current = studio?.now ?? performance.now();
        gazeTargetRef.current = {
          x: event.payload.normalizedX,
          y: event.payload.normalizedY,
        };
        return;
      }
      if (!event.payload.active || event.payload.intensity <= 0) {
        keyboardStateRef.current = createDesktopPetKeyboardActivityState(runtimePhaseRef.current);
        return;
      }
      // 打字只暂停伸爪，保留最后的注视方向。
      lastPointer.current = -Infinity;

      pulseAt.current = studio?.now ?? performance.now();
      keyboardStateRef.current = recordDesktopPetKeyboardActivity(
        keyboardStateRef.current,
        Math.max(1, Math.round(event.payload.intensity * 5)),
        studio?.now ?? performance.now(),
        runtimePhaseRef.current
      );
    };
    if (studio) {
      studio.input = (payload) => consume({ payload });
      return () => {
        disposed = true;
        studio.input = () => {};
      };
    }
    void listen<DesktopPetInputEvent>(DESKTOP_PET_INPUT_EVENT, consume)
      .then((dispose) => {
        if (disposed) dispose();
        else unlisten = dispose;
      })
      .catch((error) => console.warn('failed to listen for desktop pet input', error));
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, [preview, studio]);

  useEffect(() => {
    const group = scene.current;
    if (!group || hidden) return;
    // 缓存图层。动画帧只修改有变化的属性，不重新渲染整个组件。
    const parts = new Map<string, SVGElement[]>();
    group.querySelectorAll<SVGElement>('[data-part]').forEach((el) => {
      const key = el.dataset.part!;
      if (!parts.has(key)) parts.set(key, []);
      parts.get(key)!.push(el);
    });
    // 环纹与毛流沿同一条尾线；整尾旋转、眨眼和换色无需重新采样。
    const tailLayers = group.querySelector('[data-fur=tail]');
    let lastTail = '';
    let lastFurShape: number[] = [];
    const attr = (name: string, key: string, value: string) =>
      parts.get(name)?.forEach((el) => {
        if (
          tailLayers &&
          key === 'd' &&
          value !== lastTail &&
          (name === 'tailSpine' || name === 'gingerTail' || name === 'silverTail')
        ) {
          lastTail = value;
          // 尾线连续运动；按上次实际绘制的控制点比较，避免四舍五入在边界来回重算细毛。
          const shape = value.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi)?.map(Number) ?? [];
          if (
            shape.length !== lastFurShape.length ||
            shape.some((v, i) => Math.abs(v - lastFurShape[i]) >= 0.4)
          ) {
            lastFurShape = shape;
            tailCoat(value, Number(tailLayers.getAttribute('data-variant'))).forEach((d, i) => {
              const layer = parts.get('nap' + i)?.[0];
              if (layer && layer.getAttribute('d') !== d) layer.setAttribute('d', d);
            });
          }
        }
        if (el.getAttribute(key) !== value) el.setAttribute(key, value);
      });
    const fx = effects(attr);
    const touch = new Touch(isTouchPet(character) ? character : 'panda');
    touch.reduced = still;
    const interactive = (!preview || studio?.allowTouch === true) && isTouchPet(character);
    const head = parts.get('head')?.[0] as SVGGraphicsElement | undefined;
    const sample = interactive && head ? geometry(head, touch) : null;
    let touchedEyes = false;
    const move = (name: string, value: string) => attr(name, 'transform', value);
    const show = (name: string, visible: boolean) => attr(name, 'opacity', visible ? '1' : '0');
    const round = (v: number) => Math.round(v * 100) / 100;
    const xy = (x: number, y: number) => `translate(${round(x)} ${round(y)})`;
    // 复用原胸毛的渐变和支撑侧曲线。抬臂侧的毛缘沿肩窝内收，而不是截在前臂中央。
    const restClip = parts.get('restWindow')?.[0].getAttribute('data-clip');
    function shoulder(side: number, amount: number, fold: number, now: number) {
      const w = smoothStep((fold - 0.25) / 0.75);
      if (restClip) {
        // 常态下让毛尖越过前臂；通知抬爪时才按肩窝的动态路径裁掉抬起侧。
        attr('restWindow', 'clip-path', amount > 0 ? restClip : 'none');
        attr('restFur', 'opacity', String(round(w)));
        if (w > 0)
          move(
            'restFur',
            xy(160, 150 + w * (72 + Math.sin(now / 800) * 0.65)) +
              ` scale(${round(0.68 + 0.32 * w)} ${round(0.66 + 0.34 * w)}) translate(-160 -222)`
          );
      }
      const width = 43 + 23 * w,
        low = 150 + w * (72 + Math.sin(now / 800) * 0.65),
        y = 137 + w * 49;
      attr('shoulderBloom', 'opacity', String(round(amount)));
      if (!amount) return;
      const edge = (sign: number) => {
        const u = sign === side ? amount : 0;
        const x = 160 + sign * (width - 22 * u);
        return [
          x,
          y - 10 * u,
          160 + sign * (width * 0.48 + 20 * u),
          y + 2 + 26 * u,
          160 + sign * (26 + 12 * u),
          low,
        ];
      };
      const l = edge(-1),
        r = edge(1);
      const rim = `M${l[0]} ${l[1]} C${l.slice(2).join(' ')} 160 ${low} C${r[4]} ${low} ${r[2]} ${r[3]} ${r[0]} ${r[1]}`;
      attr('chestTuft', 'd', rim + ` Q${r[0]} 117 160 113 Q${l[0]} 117 ${l[0]} ${l[1]}Z`);
      // 仅保留对侧的压毛线，举爪一侧逐步缩至中央。
      const extent = 1 - amount;
      const x = 160 + side * width * extent;
      const cutY = low + (y - low) * extent;
      const cut = [
        x,
        cutY,
        160 + side * width * 0.48 * extent,
        cutY + 2 * extent,
        160 + side * 26 * extent,
        low,
      ];
      const a = side < 0 ? cut : l,
        b = side > 0 ? cut : r;
      attr(
        'chestRim',
        'd',
        `M${a[0]} ${a[1]} C${a.slice(2).join(' ')} 160 ${low} C${b[4]} ${low} ${b[2]} ${b[3]} ${b[0]} ${b[1]}`
      );
      move('shoulderBloom', xy(side < 0 ? 123 : 197, 169));
    }
    const motion = [
      { x: 0, y: 0, lit: '' },
      { x: 0, y: 0, lit: '' },
    ];
    const natural = createNatural(character);
    const autoIdle = (!preview || studio?.autoIdle === true) && isTouchPet(character);
    const demoAction =
      studio?.natural && naturalActions(character).find((a) => a.name === studio.natural?.name);
    let lagEar = 0,
      lagTail = 0,
      lagShoulder = 0;
    const catMotion = cat ? createCalicoMotion(studio?.groomTiming) : null;
    const catMouth = cat
      ? createCatMouth(dengpao ? 119 : ginger ? 123 : doudou ? lipY : 124)
      : null;
    let lookUp = 0,
      attention = 0;
    let wakePointer: number | undefined;
    const wristRest = dengpao
      ? [122, 198]
      : ginger
        ? [118, 202]
        : catMotion
          ? [128, 192]
          : [112, 212];
    const catPose = catMotion ? calicoPreset('still', 0, 0) : null;
    let catAction: PetReaction['action'] = 'auto',
      catActionAt = 0;
    const resetCatMotion = () => {
      natural.reset();
      lagEar = lagTail = lagShoulder = 0;
      catMouth?.(attr, 'neutral', 0, true);
      if (!catMotion) {
        // 栗栗复用眼睛节点；眨眼时切换减少动态或隐藏不能留下缩放。
        move('openEye', '');
        return;
      }
      catMotion.reset();
      if (doudou) {
        lookUp = attention = 0;
        paintDoudou(attr, 0, 0, 0);
      }
      paintCalico({ mode: 'idle', progress: 0 }, attr, 0);
    };
    const start = studio?.now ?? performance.now();
    let previous = start,
      frame = 0,
      reach = 0,
      deviceX = 0,
      deviceY = 0,
      previousPointer: DesktopPetGazeTarget | null = null,
      swipeX = 0,
      swipeY = 0,
      mouseX = 0,
      mouseY = 0,
      patAmount = 0,
      waveAmount = 0,
      down = 0,
      nod = 0,
      neckX = 0,
      neckY = 0,
      shoulderX = 0,
      shoulderY = 0,
      focusUntil = -Infinity,
      tailPhase = autoIdle ? natural.phase / 730 : 0,
      lean = 0,
      rest = 0,
      phaseAt = start,
      phase = activeScene.current ? 'idle' : runtimePhaseRef.current,
      folded = 0,
      lastAwake = start - (studio?.offset ?? 0);
    let pilot = initial(),
      pointing = 0,
      eyeOpening = 1,
      tapOffset = 0;
    let lastLife: ReturnType<NonNullable<typeof catMotion>['step']> = { mode: 'idle', progress: 0 };
    let wait: number | undefined;
    let suspended = document.hidden;
    const request = () => {
      if (suspended || frame || studio?.paused) return;
      if (wait !== undefined) {
        window.clearTimeout(wait);
        wait = undefined;
      }
      frame = requestAnimationFrame(draw);
    };
    const pause = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      window.clearTimeout(wait);
      wait = undefined;
    };
    // 只保留最新点。WKWebView 在后台不一定发 pointermove；原生局部点与 DOM 共用这一帧。
    let pending: { x: number; y: number; normalized: boolean } | null = null;
    const cancelTouch = () => {
      drag.current = null;
      pending = null;
      touch.interrupt();
      request();
    };
    if (sample) {
      touchInput.current = {
        move: (x, y, normalized = false) => {
          if (
            studio?.paused ||
            suspended ||
            !allowTouch.current ||
            studio?.sampleTouch ||
            drag.current
          )
            return;
          pending = { x, y, normalized };
          request();
        },
        leave: () => {
          pending = null;
          touch.leave();
        },
        cancel: cancelTouch,
      };
      window.addEventListener('blur', cancelTouch);
    }
    function flushTouch(now: number) {
      const point = pending;
      pending = null;
      if (!point || !sample || !allowTouch.current) return;
      if (!point.normalized) {
        sample(point.x, point.y, now);
        return;
      }
      const rect = rootRef.current?.getBoundingClientRect();
      if (rect && rect.width > 0 && rect.height > 0)
        sample(rect.left + point.x * rect.width, rect.top + point.y * rect.height, now);
    }
    const visibility = () => {
      suspended = document.hidden;
      if (suspended) {
        pending = null;
        touch.interrupt();
        pause();
        resetCatMotion();
      } else request();
    };
    let entryAt = -Infinity;
    let emphasis = 0;
    let headAccent = 0;
    let bounce = 0;
    let rightLift = 0;
    let rightSpread = 0;
    let lastWave = 0;
    const smooth = (v: number) => v * v * (3 - 2 * v);
    let studioPrevious = performance.now();
    const draw = (now: number) => {
      frame = 0;
      if (studio) {
        if (studio.paused) return;
        const ms = Math.max(0, Math.min(80, now - studioPrevious));
        studioPrevious = now;
        if (!studio.advance(ms)) return;
        now = studio.now;
      }
      // 在 SVG 写入前集中读布局，避免一帧内来回强制布局。
      flushTouch(now);
      const dt = Math.max(0, Math.min(now - previous, 60));
      previous = now;
      const from = transitionAt.current;
      const closing = from !== undefined && now < from + 150;
      if (from !== undefined && !closing) {
        transitionAt.current = undefined;
        entryAt = phaseAt = now;
        setSettling(false);
      }
      // 按剩余曲线比例收回当前姿势，避免把爪子或头部瞬移到默认点。
      const remaining = (at: number) =>
        smooth(Math.min(1, Math.max(0, 1 - (at - (from ?? 0)) / 150)));
      const retain =
        from === undefined ? 1 : remaining(now) / Math.max(0.000001, remaining(now - dt));
      const entry = smooth(Math.min(1, (now - entryAt) / 100));
      const blend = closing ? 1 - retain : 1 - Math.exp(-dt / 85);
      if (from !== undefined && !closing) {
        waveAmount = patAmount = rest = down = lean = nod = reach = 0;
      }

      messageFrame.current?.(now);
      const live = activeScene.current;
      const event = live && live.event.until > now ? live.event : null;
      if (live && !event) activeScene.current = null;
      const managed =
        !!live || !!pilot.id || pilot.stage === 'release' || pilot.stage === 'return' || !!pointing;
      const nextPhase = managed ? 'idle' : runtimePhaseRef.current;
      if (phase !== nextPhase) {
        phase = nextPhase;
        phaseAt = lastAwake = now;
      }
      const elapsed = now - phaseAt;
      const t = still ? 0 : now - start;
      const enter = still || studio ? 1 : Math.min(1, t / 460);
      const spring = 1 - Math.pow(1 - enter, 3) * Math.cos(enter * 6);
      if (enter < 1 || group.hasAttribute('opacity')) {
        group.setAttribute('transform', xy(0, (1 - spring) * 28));
        if (enter < 1) group.setAttribute('opacity', String(Math.min(1, enter * 4)));
        else group.removeAttribute('opacity');
      }
      const demo = preview && !studio && !live && !mapped.current ? t % 9800 : -1;
      const pointerAge = now - lastPointer.current;
      const target =
        preview && !studio
          ? demo > 2400 && demo < 4900
            ? { x: Math.sin(demo / 410), y: Math.cos(demo / 500) * 0.5 }
            : null
          : gazeTargetRef.current;
      const keys = (keyboardStateRef.current = tickDesktopPetKeyboardActivity(
        keyboardStateRef.current,
        now,
        phase
      ));
      const urgent = ['failed', 'waiting', 'asking', 'done', 'helper'].includes(phase);
      const happy =
        !closing && !urgent && (now - affection.current < 1100 || (demo > 7800 && demo < 9000));
      const response = happy ? petting.current : mapped.current;
      const resolved = response ? effectiveReaction(response, phase) : undefined;
      let pose = closing
        ? 'still'
        : (resolved?.action ?? (phase === 'idle' || happy ? 'auto' : eventPresets[phase].action));
      const allowInput = !closing && (pose === 'auto' || (!resolved && phase === 'tool'));
      let face = closing
        ? 'auto'
        : (resolved?.expression ?? (happy ? 'love' : eventPresets[phase].expression));
      const leftCap = contacts.current.get(0, now),
        rightCap = contacts.current.get(1, now);
      let typing =
        allowInput &&
        !urgent &&
        !happy &&
        (!!leftCap || !!rightCap || held.current || keys.active || (demo > 5200 && demo < 7500));
      const demoLeft = demo > 3300 && demo < 3510,
        demoRight = demo > 4230 && demo < 4440;
      const leftAge = demoLeft ? demo - 3300 : now - click.current.left;
      const rightAge = demoRight ? demo - 4230 : now - click.current.right;
      const clicked = Math.min(leftAge, rightAge) < 220;
      const wheel = scroll.current;
      const scrollAge = now - wheel.at;
      const scrolling = scrollAge >= 0 && scrollAge < (wheel.continuous ? 340 : 280);
      let mouse =
        allowInput &&
        !typing &&
        !happy &&
        !urgent &&
        (!!target || clicked || scrolling) &&
        (!catMotion || clicked || scrolling || lastPointer.current !== wakePointer) &&
        ((preview && !studio) || pointerAge < 800);
      // 眼睛先切换目标，颈部稍后跟随。停键后的短暂停留不会继续触发敲击。
      if (typing) focusUntil = now + 280;
      const onKeys = typing || (now < focusUntil && pointerAge > now - (focusUntil - 280));
      let look = closing
        ? null
        : onKeys
          ? { x: 0.12, y: 0.74 }
          : target
            ? { x: Math.tanh(target.x * 1.75), y: Math.tanh(target.y * 1.55) }
            : clicked
              ? { x: -0.65, y: 0.55 }
              : null;
      const engaged =
        phase !== 'idle' ||
        (!managed && activeNotice.current) ||
        !!mapped.current ||
        typing ||
        happy;
      if (engaged) lastAwake = now;
      // 视线输入只给方向，不当作抚摸；熟睡时局部轻抚不强制起身。
      if (allowTouch.current && interactive) studio?.sampleTouch?.(touch, now);
      const localHover = touch.active;
      const sleepingTouch =
        localHover && now - lastAwake >= 30000 && !engaged && !clicked && !scrolling;
      if (!sleepingTouch) lastAwake = Math.max(lastAwake, lastPointer.current);
      if (localHover && !sleepingTouch && touch.zone) lastAwake = now;
      if (localHover && !typing && !clicked && !scrolling) {
        mouse = false;
        look = null;
      }
      if (focusing.current && studio?.autoIdle) lastAwake = now;
      const quiet = now - lastAwake;
      let sleep = quiet >= 30000 && (!preview || !!studio);
      let life = catMotion?.step({
        now,
        quiet,
        sleep,
        pointer: !localHover && !!target && pointerAge < 800,
        blocked:
          (preview && !studio) ||
          engaged ||
          clicked ||
          scrolling ||
          closing ||
          (localHover && !sleep),
        still,
      });
      // 无猫科动作的模型以自身实际俯身量提供同样的姿态输入。
      const naturalSleep = sleep;
      // 自然巡视由独立节奏取代；保留豆豆的第一次仰望和手动巡视预览。
      if (autoIdle && life?.mode === 'watch' && !(doudou && quiet < 7000))
        life = { mode: 'idle', progress: 0 };
      const unavailable =
        still ||
        sleep ||
        managed ||
        engaged ||
        clicked ||
        scrolling ||
        closing ||
        localHover ||
        mouse ||
        onKeys ||
        !!drag.current ||
        (!!life && life.mode !== 'idle');
      const spontaneous = autoIdle
        ? natural.step(quiet, unavailable, catMotion?.nextGroom)
        : stillNatural;
      const micro =
        demoAction && studio && !unavailable
          ? sampleNatural(demoAction, studio.elapsed - 290, 1)
          : spontaneous.pose;
      // 即使爪子已离开鼠标，静止指针仍然是有效的注视目标。
      if (!look && (micro.x || micro.y)) look = { x: micro.x, y: micro.y };
      const restingBody = catMotion ? 0 : smoothStep((quiet - 26200) / 2700);
      const situation: PetSituation = {
        cat: character,
        input: typing
          ? 'typing'
          : mouse
            ? scrolling
              ? 'scroll'
              : 'mouse'
            : happy
              ? 'pet'
              : 'none',
        reduced: still,
        life: sleep
          ? 'sleep'
          : life?.mode === 'loaf' || restingBody > 0
            ? 'loaf'
            : life?.mode === 'groom'
              ? 'groom'
              : life?.mode === 'watch'
                ? 'watch'
                : 'sit',
      };
      const goal = event && live ? resolveScene(live.intent, situation) : null;
      let noticeWeight = 0;
      if (managed) {
        const interrupt =
          lastLife.mode === 'groom' && life?.mode !== 'groom' && (mouse || typing || happy);
        const source = interrupt ? lastLife : life;
        const current = source
          ? paintCalico(source, () => {}, now)
          : { fold: restingBody, lift: 0, lick: 0 };
        const busy = typing || mouse || happy;
        const oldNotice = pilot.notice;
        const requested =
          goal && !goal.explicit && goal.action === 'call' && event && event.text
            ? { ...goal, action: 'auto' as const }
            : goal;
        pilot = stepNotice(pilot, {
          now,
          dt,
          state: situation,
          signal: event,
          goal: requested,
          fold: current.fold,
          lift: current.lift,
          lick: current.lick,
          leftBusy: busy,
          rightBusy: typing,
          airborne: catAction === 'bounce' && pilot.age < 780,
        });
        pilot.notice = perceive(
          oldNotice,
          event,
          goal,
          situation,
          now,
          live?.merged ?? false,
          pilot.lift > 0.01 || pilot.stage === 'release' || pilot.action === 'bounce' || happy,
          eyeOpening,
          anchorRef.current?.id === event?.id ? anchorRef.current?.side : undefined
        );
        const cue = pilot.notice;
        if (sleep && pilot.stage !== 'release') pilot.opening = cue.opening;
        if (pilot.stage === 'release' && pilot.fromFold > 0 && cue.active)
          pilot.opening = cue.opening;

        if (pilot.awake) {
          lastAwake = now;
          catMotion?.reset();
          life = { mode: 'idle', progress: 0 };
          sleep = false;
          pilot.awake = false;
        }
        if (pilot.stage === 'release') {
          sleep = false;
          typing = mouse = false;
          life = pilot.fold
            ? { mode: 'wake', progress: pilot.fold, opening: pilot.opening }
            : { mode: 'groom', progress: 1 - 0.21 * inverse(pilot.lift) };
        } else if (sleep && pilot.opening > 0) {
          life = { mode: 'wake', progress: pilot.fold, opening: pilot.opening };
          sleep = false;
        }
        if (pilot.action !== 'auto' || pilot.stage === 'release') {
          pose = pilot.action;
          typing = mouse = false;
          lastAwake = now;
          if (pilot.stage !== 'release') {
            life = { mode: 'idle', progress: 0 };
            sleep = false;
          }
        }
        if (goal && event && !still) {
          const age = now - event.at;
          noticeWeight =
            live?.merged || goal.strength === 0 || goal.action === 'still'
              ? 0
              : smoothStep(age / 180) *
                (1 - smoothStep((age - (goal.attention === 'high' ? 1340 : 560)) / 430)) *
                goal.strength;
          if (noticeWeight && !sleep && !pilot.lift)
            look = { x: 0, y: goal.attention === 'low' ? 0.6 : -0.65 };
          if (!happy && !pilot.lift && !sleep && age > 115) {
            const autoFace =
              goal.action === 'rest'
                ? 'sleepy'
                : goal.action === 'call' || goal.action === 'tilt'
                  ? 'curious'
                  : goal.action === 'sulk'
                    ? 'worried'
                    : ['wave', 'bounce', 'cheer'].includes(goal.action)
                      ? 'smile'
                      : goal.action === 'pat'
                        ? 'love'
                        : 'auto';
            if (
              pilot.action !== 'auto' ||
              age < 1300 ||
              goal.attention === 'high' ||
              goal.action === 'still'
            )
              face = goal.expression === 'auto' ? autoFace : goal.expression;
          }
        }
        // 只在重要提醒已接稳时维持关注，低优先级消息不重置空闲计时。
        if (goal?.attention === 'high' && pilot.stage !== 'release' && !pilot.fold && !pilot.lift)
          lastAwake = now;
        if (pilot.action === 'still') look = null;
        lastLife = life ?? { mode: 'idle', progress: 0 };
      }
      const cue = pilot.notice;
      // 一旦中途变更目标或输入，先收回上一侧的腕点，不把方向瞬间翻转。
      const desiredPoint = cue.side * cue.point;
      pointing = still
        ? 0
        : pointing + Math.max(-dt / 280, Math.min(dt / 280, desiredPoint - pointing));
      const looking =
        managed &&
        cue.active &&
        !pilot.lick &&
        !pilot.lift &&
        pilot.stage !== 'release' &&
        pilot.action !== 'bounce';
      const anchor = anchorRef.current?.id === cue.id ? anchorRef.current : null;
      tapOffset = still
        ? 0
        : tapOffset + Math.max(-dt / 115, Math.min(dt / 115, cue.tap - tapOffset));
      // 猫咪共用关节和预设。通知退出复用共享 150ms 剩余曲线，动作结束时关节缓慢归位。
      if (catPose) {
        if (catAction !== pose) {
          catAction = pose;
          catActionAt = now;
        }
        const age = managed && pilot.action !== 'auto' ? pilot.age : now - catActionAt;
        const duration = durations[pose];
        const envelope =
          managed &&
          pilot.action !== 'auto' &&
          pose !== 'bounce' &&
          pose !== 'pat' &&
          pose !== 'rest'
            ? smoothStep(age / 200) * (1 - smoothStep((age - duration + 280) / 280))
            : 1;
        const desired = calicoPreset(pose, age, still ? 0 : envelope);
        if (managed && goal) {
          desired.ears += noticeWeight * (character === 'calico' ? 10 : 5);
          desired.tail += noticeWeight * (character === 'ginger' ? 6 : 3);
          if (!sleep && !pilot.lift) {
            desired.nod -= noticeWeight * (doudou ? 6 : 3);
            desired.tilt += noticeWeight * (doudou ? -5 : ginger ? -2 : 1);
          }
          if (pose === 'wag') desired.tail = 12 * Math.sin(age / 210) * envelope;
          if (pose === 'wave' || pose === 'call' || pose === 'cheer') {
            desired.leftY *= 0.86 + 0.14 * goal.strength;
            desired.rightY *= 0.86 + 0.14 * goal.strength;
          }
        }
        // 花卷的腹缘较低，庆祝高点多抬约 3 个单位，避免肚皮遮住趾尖。
        if (character === 'calico' && pose === 'cheer') desired.bodyY *= 1.4;
        // 橘子的脸颊比花卷宽，挥手和呼叫需向外让出掌心的位置。
        if (ginger && (pose === 'wave' || pose === 'call' || pose === 'cheer'))
          desired.leftX -= 14 * desired.pad;
        // 灯泡的长围脖比脸宽：露掌绕到两侧，减轻歪头和摆尾，不改变脚底时序。
        if (dengpao) {
          desired.leftX -= 15 * desired.pad;
          if (pose === 'cheer') desired.rightX += 15 * desired.pad;
          desired.tail *= 0.55;
          desired.tilt *= 0.76;
        }
        // 蹬地与落地有明确接触时刻，不能再用通用阻尼把脚掌拖在半空。
        const follow = pose === 'bounce' ? Math.min(1, (now - catActionAt) / 120) : blend;
        for (const key of Object.keys(catPose) as (keyof typeof catPose)[]) {
          const value = closing
            ? catPose[key] * retain
            : catPose[key] + (desired[key] - catPose[key]) * follow;
          catPose[key] = Math.abs(value - desired[key]) < 0.001 ? desired[key] : value;
        }
      }
      const waking = life?.mode === 'wake';
      // 起身结束时不重用尚未过期的唤醒事件，下一次移动仍立即跟随。
      if (waking) wakePointer = lastPointer.current;
      const grooming = life?.mode === 'groom';
      const restingCat = life?.mode === 'loaf';
      // 生活姿态不改写用户的通知映射，打断时只短暂收回头部偏移。
      const observing = doudou && life?.mode === 'watch' && quiet < 7000;
      if (doudou) {
        if (observing) {
          ({ lookUp, attention } = doudouIdle(quiet));
        } else {
          const release = still ? 1 : dt / 180;
          lookUp = Math.max(0, lookUp - release);
          attention = Math.max(0, attention - release);
        }
      }
      const gaze = (gazeStateRef.current = stepDesktopPetGaze(
        gazeStateRef.current,
        looking
          ? {
              x: cue.gaze * (anchor ? anchor.x : cue.side * 0.83),
              y: cue.gaze * (anchor ? anchor.y : -0.97) - 0.07,
            }
          : still || sleep || waking || restingCat || observing
            ? null
            : (life && calicoLook(life)) || look,
        dt
      ));
      // 视线先锁定，颈部和肩膀依次跟进，急转时不直接翻转身体。
      const followNeck = 1 - Math.exp(-dt / (dengpao ? 230 : doudou ? 152 : 78)),
        followShoulders = 1 - Math.exp(-dt / 114);
      neckX += (gaze.x - neckX) * followNeck;
      neckY += (gaze.y - neckY) * followNeck;
      shoulderX += (neckX - shoulderX) * followShoulders;
      shoulderY += (neckY - shoulderY) * followShoulders;
      if (from !== undefined) {
        neckX *= retain;
        neckY *= retain;
        shoulderX *= retain;
        shoulderY *= retain;
      }
      const waitingForWork =
        !catMotion && !engaged && (!managed || pose === 'auto') && !mouse && quiet > 620;
      folded +=
        ((waitingForWork ? 1 : 0) - folded) * (1 - Math.exp(-dt / (waitingForWork ? 150 : 40)));
      if (folded < 0.001) folded = 0;
      const doze = sleep && !still ? Math.sin((quiet - 30000) / 820) : 0;
      if (closing) down *= retain;
      else
        down +=
          ((!catMotion && !still
            ? pose === 'rest'
              ? 1
              : managed
                ? pilot.fold
                : sleep && !restingCat
                  ? 1
                  : 0
            : 0) -
            down) *
          (1 - Math.exp(-dt / 155));
      nod +=
        ((!catMotion && pose === 'nod' && !typing && !mouse && !still
          ? (1 - Math.cos(t / 162)) / 2
          : 0) -
          nod) *
        blend;
      const action = closing
        ? 'transition'
        : happy
          ? 'pet'
          : sleep
            ? 'sleep'
            : typing
              ? 'typing'
              : mouse && scrolling
                ? wheel.continuous
                  ? 'glide'
                  : 'scroll'
                : mouse
                  ? 'mouse'
                  : phase;
      if (rootRef.current && rootRef.current.dataset.action !== action) {
        rootRef.current.dataset.action = action;
        rootRef.current.dataset.inputBehavior = typing ? 'typing' : keys.behaviorId;
        rootRef.current.dataset.keyboardActive = String(typing);
      }
      // 动作自身的节拍和表情选择独立，用户仍可覆盖默认情绪。
      if (interactive) {
        touch.step(
          now,
          dt,
          sleep,
          managed || engaged || clicked || scrolling || closing || waking || grooming,
          managed || urgent || activeNotice.current
        );
        if (!sleep && touch.active) {
          if (touch.wary > 0.34 || (touch.watchingPaw && touch.level > 0.45))
            face = ginger || dengpao ? 'auto' : 'curious';
          else if (
            touch.startled ||
            (touch.eyeRelax < 0.3 && touch.warmth > 0.66 && !touch.tailGuard)
          )
            face = 'curious';
          else if (touch.purr) face = 'love';
        }
      }
      const upbeat = pose === 'cheer';
      const calling = pose === 'call';
      const sad = pose === 'sulk';
      const cycle = still ? 0 : Math.sin(t / 115);
      for (const part of ['wag', 'call', 'sulk']) show(part, pose === part);
      move(
        'wag',
        doudou ? `translate(306 ${round(29 - cycle * 4)}) scale(-1 1)` : xy(cycle * 5, -cycle * 4)
      );
      move('cheer', xy(0, cycle * 7));
      move('call', xy(6 * cycle, 2 * cycle - (ginger ? 32 : 0)));
      move('sulk', xy(0, still ? 6 : (t % 1150) / 62));
      patAmount += ((!catMotion && pose === 'pat' ? 1 : 0) - patAmount) * blend;
      move('pat', xy(cycle * 6, 6 + cycle * 4));
      const positive = happy;
      const joy = face === 'love' || face === 'smile';
      const waving = upbeat || calling || pose === 'wave' || (pose === 'auto' && positive);
      waveAmount += ((!catMotion && waving ? 1 : 0) - waveAmount) * blend;
      tailPhase += dt / (dog ? (joy ? 90 : 350) : joy ? 200 : 720);
      if (dog) {
        move('dogTongue', xy(0, still ? 0 : Math.sin(t / 116) * 2));
      }
      const waiting = phase === 'waiting' || phase === 'asking';
      const thought = phase === 'thinking' || phase === 'queued';
      const working = phase === 'tool' && !mouse && !typing && !happy;
      const pulse = still
        ? 0
        : autoIdle
          ? Math.sin((t + natural.phase) / natural.breath)
          : Math.sin(t / 520);
      reach += ((mouse && !waking && !still ? 1 : 0) - reach) * blend;
      rest +=
        ((((sleep && !restingCat) || sad || pose === 'pat' || pose === 'rest') &&
        !catMotion &&
        !still
          ? 1
          : 0) -
          rest) *
        blend;
      lean +=
        ((still || catMotion
          ? 0
          : pose === 'tilt'
            ? -10
            : pose !== 'auto'
              ? 0
              : waiting
                ? -8
                : thought
                  ? 5
                  : phase === 'failed'
                    ? -5
                    : joy
                      ? -4
                      : 0) -
          lean) *
        blend;
      const beat = createDesktopPetTypingFrame(
        preview && !studio && typing
          ? {
              ...keys,
              active: true,
              intensity: 0.9,
              side: Math.floor(t / 156) % 2 ? 1 : -1,
              lastActivityAtMs: t - (t % 156),
            }
          : keys,
        preview && !studio ? t : now,
        still || !typing
      );
      if ((leftCap || rightCap) && typing) {
        beat.leftPawOffset = beat.rightPawOffset = beat.bodyRotation = 0;
      }
      // 键盘朝向角色，起点为工作台的平移，爪尖比腕部低约 10 个单位。
      for (let i = 0; i < 2; i++) {
        const cap = typing && !still ? (i === 0 ? leftCap : rightCap) : undefined;
        const m = motion[i];
        const k = still ? 1 : 1 - Math.exp(-dt / (cap ? 24 : 42));
        const wristHome = wristRest[i];
        m.x += ((cap ? 45 + cap.x + cap.width / 2 - wristHome : 0) - m.x) * k;
        m.y += ((cap ? cap.y - 229 + contacts.current.pressure(i, now) : 0) - m.y) * k;
        const lit = cap ? 'cap-' + cap.name : '';
        if (m.lit !== lit) {
          if (m.lit) {
            move(m.lit, xy(0, 0));
            attr(m.lit, 'fill', '#fff5dc');
          }
          if (lit) {
            move(lit, xy(0, 2));
            attr(lit, 'fill', '#ff9666');
          }
          m.lit = lit;
        }
      }
      if (from !== undefined) {
        emphasis *= retain;
        headAccent *= retain;
        bounce *= retain;
        rightLift *= retain;
        rightSpread *= retain;
      } else {
        emphasis = !catMotion && upbeat ? Math.abs(cycle) * entry : 0;
        headAccent =
          catPose?.tilt ?? (sad ? -9 : calling ? cycle * 6 : upbeat ? cycle * 4 : 0) * entry;
        bounce = !catMotion && pose === 'bounce' ? -Math.abs(Math.sin(t / 200)) * 15 * entry : 0;
        rightLift = !catMotion && upbeat ? (50 + cycle * 14) * entry : 0;
        rightSpread = !catMotion && upbeat ? (compact ? 34 : 20) * entry : 0;
      }
      const bob = still
        ? 0
        : pulse * 1.9 +
          rest * 12 +
          doze * 2 +
          (pose === 'nod'
            ? nod * 5
            : pose !== 'auto'
              ? 0
              : joy
                ? -Math.abs(Math.sin(t / 180)) * 7
                : working
                  ? Math.sin(t / 170) * 2
                  : 0);
      let gesture =
        catMotion && life
          ? paintCalico(
              life,
              attr,
              now,
              catPose?.fold,
              catPose?.bodyY,
              dengpao ? 119 : ginger ? 123 : doudou ? lipY : undefined,
              dengpao ? 0.12 : ginger ? 0.14 : undefined
            )
          : null;
      if (managed && pilot.stage === 'release' && gesture && pilot.lift) {
        gesture = { ...gesture, lift: pilot.lift, lick: pilot.lick };
        const anchor = dengpao ? 119 : ginger ? 123 : doudou ? lipY : 125;
        attr('tongue', 'visibility', pilot.lick > 0.01 ? 'visible' : 'hidden');
        show('tongue', pilot.lick > 0.01);
        move('tongue', `translate(0 ${anchor}) scale(1 ${pilot.lick}) translate(0 ${-anchor})`);
      }
      // 灯泡将歪头和点头的一部分分给肩胸。上身以坐姿底部为支点，
      // 头部只补剩余转角和位移，避免抚摸、舔爪时口鼻偏离腕点。
      const chestTurn = dengpao ? headAccent * 0.36 : 0;
      const chestDip = dengpao
        ? (catPose?.nod ?? 0) * 0.48 + shoulderY * 3 + (gesture?.lift ?? 0) * 4
        : 0;
      // 躯干以坐姿底部为支点，肩关节应用同一变换，工作台保持静止。
      const swing = still ? 0 : Math.sin(t / 145);
      const bodyLook = shoulderX * (1 - down) * (compact ? 1 : 0.45);
      const bendX =
        touch.flank +
        (catPose?.shift ?? 0) -
        (catMotion ? 5 : 10) * reach -
        6 * patAmount -
        3 * waveAmount +
        shoulderX * 2 +
        bodyLook * 1.5;
      const bendY =
        (catPose?.bodyY ?? 0) + nod * 3 + down * 5 + shoulderY * 2 + patAmount * 3 - emphasis * 6;
      const bodyAngle =
        touch.flank * 0.2 +
        (catMotion ? -2.5 : -7) * reach -
        5 * patAmount +
        waveAmount * swing * 3 +
        lean * 0.26 +
        beat.bodyRotation +
        bodyLook * 4 +
        chestTurn;
      const squat = catPose?.squat ?? 0;
      // 局部滞后只作用于姿态，不移动腕点目标，也不参与输入和提醒的判定。
      const inert =
        !still &&
        !managed &&
        !sleep &&
        !restingCat &&
        !waking &&
        !grooming &&
        !touch.active &&
        !closing &&
        (autoIdle || !!studio) &&
        (!engaged || pose === 'bounce' || pose === 'cheer');
      const damp = (v: number, target: number, ms: number) =>
        inert ? v + (target - v) * (1 - Math.exp(-dt / ms)) : target;
      lagShoulder = damp(lagShoulder, bodyAngle, 110);
      const landing =
        inert && pose === 'bounce' && catMotion
          ? Math.sin(
              Math.PI * Math.max(0, Math.min(1, (((now - catActionAt) % 1450) - 680) / 320))
            ) ** 2
          : 0;
      const scaleX = 1 + touch.belly * 0.046 + 0.12 * down + nod * 0.025 + 0.065 * squat;
      const scaleY =
        micro.breath -
        landing * 0.032 +
        touch.chest * 0.062 -
        touch.belly * 0.036 +
        1 -
        chestDip / 106 -
        0.135 * squat -
        0.39 * down -
        0.085 * nod -
        (catMotion ? 0.012 : 0.045) * reach +
        0.012 * pulse;
      move(
        'torso',
        xy(bendX, bendY) +
          ` translate(155 236) rotate(${round(bodyAngle)}) scale(${scaleX.toFixed(3)} ${scaleY.toFixed(3)}) translate(-155 -236)`
      );
      const tilt =
        micro.tilt +
        Math.max(-3, Math.min(3, (lagShoulder - bodyAngle) * 0.45)) +
        (bodyAngle - chestTurn) * 0.65 +
        headAccent +
        lean +
        neckX * 5 +
        (neckX - shoulderX) * 3;
      if (compact) {
        // 麦麦的下巴位于 (155,130)，随躯干底部支点一起变换，再小幅转头。
        const rad = (bodyAngle * Math.PI) / 180;
        const neckLength = (236 - 130) * scaleY;
        const collarX = bendX + neckLength * Math.sin(rad);
        const collarY = bendY + 106 - neckLength * Math.cos(rad);
        const lift =
          (catPose?.nod ?? 0) -
          chestDip +
          bob -
          (catMotion && !ginger && !dengpao ? 5 : 0) -
          down * 7 +
          patAmount * 9 -
          emphasis * 5;
        move(
          'head',
          xy(
            collarX + neckX * 2.5 + micro.dx,
            collarY + lift + micro.dy + landing * 2 + neckY * 3 - (looking ? cue.lift : 0)
          ) + ` rotate(${round(tilt - neckX * 3)} 155 130)`
        );
      } else {
        move(
          'head',
          xy(
            neckX * 11 - 15 * patAmount - 12 * reach + micro.dx,
            bob +
              micro.dy -
              (looking ? cue.lift : 0) +
              neckY * 10 +
              patAmount * 22 +
              reach * 6 +
              down * 34 +
              nod * 7 -
              emphasis * 15
          ) + ` rotate(${round(tilt)} 150 174)`
        );
      }
      // 与正式肩颈同一坐标系叠加，下一帧总从基础姿态开始，不累加变换。
      if (head && touch.active) {
        const buzz = touch.purr && !still ? Math.sin(now / 47) * 0.38 : 0;
        move(
          'head',
          xy(touch.side + buzz, touch.lift) +
            ' rotate(' +
            round(touch.angle) +
            ' 157 ' +
            (cat ? 130 : 163) +
            ') ' +
            (head.getAttribute('transform') ?? '')
        );
      }
      attr('purr', 'opacity', String(round(touch.purrOpacity)));
      if (touch.purrOpacity > 0 && head)
        move(
          'purr',
          (head.getAttribute('transform') ?? '') +
            xy(cat ? 160 : 150, (cat ? 95 : 122) + (still ? 0 : Math.sin(now / 65) * 1.4))
        );
      // 围绕眼线投影。口鼻在最前，花纹贴着头骨，耳根在眼线后面。
      const cx = compact ? 155 : 150,
        cy = compact ? (dog ? 86 : 88) : 136;
      const yaw = Math.max(-1, Math.min(1, touch.glance * 0.78 + (dengpao ? neckX * 0.84 : neckX))),
        pitch = neckY;
      const squash = 1 - 0.085 * yaw * yaw;
      const plane =
        xy(cx, cy) +
        ` skewY(${round(-3.5 * yaw * pitch)}) scale(${squash.toFixed(3)} ${(1 - 0.09 * pitch * pitch).toFixed(3)})` +
        xy(-cx, -cy);
      move('face', xy(yaw * (compact ? 11 : 14), pitch * (compact ? 8 : 10)) + plane);
      move('markings', xy(yaw * (compact ? 7 : 10), pitch * 5) + plane);
      move(
        'muzzle',
        xy(yaw * (cat ? 4 : 6), pitch * (cat ? 3 : 4) - micro.sniff * 2.6) +
          (micro.sniff
            ? ` translate(150 150) scale(${round(1 + 0.055 * micro.sniff)}) translate(-150 -150)`
            : '')
      );
      for (const side of [-1, 1]) {
        const far = side * yaw;
        const width =
          (face === 'curious' ? 1.07 : 1) - 0.125 * Math.max(0, far) + 0.025 * Math.max(0, -far);
        move(
          side < 0 ? 'eyeL' : 'eyeR',
          xy(-side * yaw * yaw, far * pitch * 1.5) +
            ` scale(${width.toFixed(3)} ${(1 - 0.04 * far).toFixed(3)})`
        );
      }
      move(
        'pupil',
        xy((gaze.x + touch.glance * 0.87) * (dengpao ? 3.8 : 5.6), gaze.y * (dengpao ? 2.8 : 5))
      );
      lagEar = damp(lagEar, tilt, 108);
      const flick =
        still || autoIdle || demoAction ? 0 : Math.pow(Math.max(0, Math.sin(t / 630)), 16) * 10;
      const earX = compact ? 100 : 80,
        earY = compact ? 67 : 110;
      for (const side of [-1, 1]) {
        // 右耳的父图层已镜像，因此两个耳根采用相反的局部横移。
        const depth = side * yaw;
        const angle =
          (catPose?.ears ?? 0) +
          (side < 0 ? micro.earL : micro.earR) +
          side * Math.max(-6, Math.min(6, (lagEar - tilt) * 0.92)) +
          cue.ear +
          touch.ear(side) +
          (side < 0 ? 1 : 0.62) * flick +
          depth * 4 +
          pitch * 3 +
          side * (neckX - shoulderX) * 7;
        move(
          side < 0 ? 'earL' : 'earR',
          xy(earX + depth * 5, earY - 4 * pitch) +
            ` rotate(${round(angle)}) scale(${(1 - depth * 0.1).toFixed(3)} ${(1 - depth * 0.055).toFixed(3)})` +
            xy(-earX, -earY)
        );
      }
      const tailGoal = micro.tail + (catPose?.tail ?? 0);
      lagTail = damp(lagTail, tailGoal, 157);
      const tailFollow = micro.tail + 0.42 * (lagTail - tailGoal);
      if (doudou && catPose) {
        paintDoudou(
          attr,
          lookUp,
          attention,
          still ? 0 : tailFollow + catPose.tail + Math.sin(tailPhase) * 2 + touch.tailSwing * 2
        );
      } else {
        const rotation = still
          ? 0
          : catPose
            ? catPose.tail + Math.sin(tailPhase) * 3
            : pose === 'wag'
              ? cycle * 10 - 4
              : Math.sin(tailPhase) * (dog ? 9 : 5);
        // 橘子尾尖更靠右，给 16 单位的描边半径留出余量。
        const angle = ginger ? rotation * 0.84 : rotation - rest * 5;
        move(
          'tail',
          `rotate(${round(angle + tailFollow + touch.tailSwing + (character === 'panda' && !still && !sleep ? touch.level * 7 * Math.sin(now / 165) : 0))} 214 220)`
        );
      }
      const blink =
        (!autoIdle || engaged) &&
        !demoAction &&
        !still &&
        !dengpao &&
        ((t % 4760 < 145 && t > 200) || t % 8230 > 8030);
      if (ginger && gesture) {
        // 环纹与尾尖跟随同一条尾巴，趴卧时沿身体右侧放下，给睡眠气泡留出空间。
        const f = gesture.fold;
        attr(
          'gingerTail',
          'd',
          `M200 206C257 232 289 ${194 + 39 * f} ${275 + 17 * f} ${164 + 35 * f}C${267 + 26 * f} ${143 + 42 * f} ${250 + 17 * f} ${131 + 45 * f} ${264 + 11 * f} ${110 + 58 * f}Q${269 + 10 * f} ${102 + 60 * f} ${277 + 10 * f} ${100 + 61 * f}`
        );
        move('gingerTip', xy(10 * f, 61 * f));
      }
      // 慢眨眼只收眼睑，不重置跟随中的瞳孔或嘴部表情。
      const slowTime = autoIdle ? quiet - 4760 : (t % 6200) - 4760;
      const slowBlink = dengpao && !demoAction && !unavailable && slowTime >= 0 && slowTime < 660;
      if (dengpao && gesture && catPose) {
        const f = gesture.fold;
        const lid = slowBlink
          ? slowTime < 170
            ? 0.5 + 0.5 * Math.cos((Math.PI * slowTime) / 170)
            : slowTime < 325
              ? 0
              : 0.5 - 0.5 * Math.cos((Math.PI * (slowTime - 325)) / 335)
          : 1;
        move('slowLid', lid === 1 ? '' : `scale(1 ${Math.max(0.04, lid)})`);
        move('tailTurn', xy(f, 13 * f + catPose.bodyY) + ` rotate(${7 * f} 244 171)`);
        // 转动、呼吸、蹬地和趴卧均继承躯干。这里只让长毛在折腕时垂落。
        move('ruff', `translate(0 ${round(-8 + 24 * f)}) scale(1 .89)`);
      }

      let closed =
        (slowBlink && slowTime > 135 && slowTime < 390) ||
        sleep ||
        (waking && (gesture?.closed === true || pilot.opening < 0.1)) ||
        (catPose?.pat ?? 0) > 0.6 ||
        (life?.mode === 'groom' && life.progress > 0.14 && life.progress < 0.86) ||
        (blink && !waking && !looking) ||
        (face === 'smile' &&
          !looking &&
          !ginger &&
          !dengpao &&
          !(
            catMotion &&
            (pose === 'wave' || pose === 'wag' || pose === 'cheer' || pose === 'bounce')
          )) ||
        face === 'sleepy';
      // 表情从上一帧实际透明度回落到自然脸，支持入场尚未结束时再次打断。
      const expression = (name: string, visible: boolean, neutral = false) => {
        if (closing) {
          const previousOpacity = Number(parts.get(name)?.[0]?.getAttribute('opacity') ?? 0);
          attr(
            name,
            'opacity',
            String(round(Number(neutral) + (previousOpacity - Number(neutral)) * retain))
          );
        } else if (entry < 1) {
          attr(
            name,
            'opacity',
            String(round(Number(neutral) + (Number(visible) - Number(neutral)) * entry))
          );
        } else show(name, visible);
      };
      // 睡着时猫科折腕会额外收窄眼睛。通知期间只保留一层开度，避免半睁被重复裁剪。
      const receiving = cue.active && !grooming && !catPose?.pat && face !== 'sleepy';
      if (receiving) {
        eyeOpening =
          naturalSleep && pilot.stage !== 'release'
            ? cue.opening
            : Math.max(eyeOpening, cue.opening);
        closed = eyeOpening < 0.045;
        if (dengpao) move('slowLid', '');
      } else eyeOpening = closed ? 0 : 1;
      const touchEyes =
        touch.active && !sleep && (touch.sensitive || touch.level > 0.04 || touch.startled);
      if (touchEyes) {
        eyeOpening = 1 - touch.eyeRelax;
        closed = eyeOpening < 0.09;
        if (dengpao) move('slowLid', '');
      }
      const idleLid = micro.lid > 0 && !slowBlink && !receiving && !touchEyes;
      if (idleLid) {
        eyeOpening = 1 - micro.lid;
        closed = eyeOpening < 0.12;
      }
      if (touchedEyes && !touchEyes && !idleLid && !receiving) {
        if (catMotion) attr('lidOpening', 'd', 'M-28 -24H28V22H-28Z');
        else move('openEye', '');
      }
      touchedEyes = touchEyes || idleLid;
      if (managed || touchedEyes) {
        if ((receiving || touchedEyes) && catMotion) {
          const h = eyeOpening;
          const top = 3 - 27 * h,
            bottom = 4 + 18 * h;
          attr(
            'lidOpening',
            'd',
            `M-28 ${top} Q0 ${top + 6 * (1 - h)} 28 ${top} V${bottom} Q0 ${bottom + 6 * (1 - h)} -28 ${bottom}Z`
          );
        } else if (!catMotion)
          move(
            'openEye',
            (receiving || touchedEyes) && eyeOpening < 1
              ? `scale(1 ${Math.max(0.045, eyeOpening)})`
              : ''
          );
      }

      if (ginger && micro.lick > 0) {
        show('tongue', true);
        attr('tongue', 'visibility', 'visible');
        move('tongue', `translate(0 123) scale(1 ${round(0.59 * micro.lick)}) translate(0 -123)`);
      }
      expression('openEye', !closed, true);
      expression('closedEye', closed);
      expression('brow', face === 'worried' || face === 'curious');
      if (catMouth) {
        const targetMouth =
          sleep || closing || grooming
            ? 'neutral'
            : joy
              ? 'smile'
              : face === 'curious'
                ? 'wonder'
                : face === 'worried'
                  ? 'concern'
                  : 'neutral';
        catMouth(attr, targetMouth, dt, still);
      } else {
        expression('mouth', !joy && face !== 'worried' && face !== 'curious', true);
        expression('smile', joy && !sleep);
        expression('concern', face === 'worried' && !sleep);
        expression('wonder', face === 'curious' && !sleep);
      }
      expression('blush', face === 'love' && !sleep);
      if (!sleep && touch.level > 0.01)
        attr('blush', 'opacity', String(round(touch.eyeRelax * 0.96)));
      move('brow', xy(0, face === 'curious' ? -3 : 1));
      const mark = sleep
        ? 'z'
        : face === 'worried'
          ? '!'
          : face === 'curious'
            ? '?'
            : face === 'love'
              ? '♥'
              : face === 'sleepy'
                ? 'z'
                : upbeat
                  ? '★'
                  : '';
      const label = parts.get('mark')?.[0];
      if (label && label.textContent !== mark) label.textContent = mark;
      restingPose.current = naturalSleep || folded > 0.65 || life?.mode === 'loaf';
      const effect = sleep
        ? 'sleep'
        : face === 'love' || pose === 'pat'
          ? 'heart'
          : upbeat || (event?.phase === 'done' && goal?.strength && !goal.explicit)
            ? 'star'
            : '';
      fx.draw(effect, event?.id ?? '', now, still);
      show('emotion', !effect && !!mark && (!managed || !event));
      move('emotion', xy(0, pulse * 3));
      // 设备在独立的小范围内跟踪原始目标，短划也能看见，不受瞳孔死区影响。
      const follow = 1 - Math.exp(-dt / 32);
      if (target && previousPointer) {
        deviceX = Math.max(-7, Math.min(7, deviceX + (target.x - previousPointer.x) * 110));
        deviceY = Math.max(-14, Math.min(14, deviceY + (target.y - previousPointer.y) * 90));
      } else if (!target) {
        deviceX = deviceY = 0;
      }
      previousPointer = target;
      mouseX += (deviceX - mouseX) * follow;
      mouseY += (deviceY - mouseY) * follow;
      const mx = reach * mouseX,
        my = reach * mouseY;
      move('mouse', xy(mx, my));
      // 离散滚动短促拨轮，连续滑动沿两个轴平滑跟进，再随惯性回位。
      const activeScroll = mouse && scrolling;
      const amount =
        activeScroll && !still
          ? wheel.continuous
            ? Math.exp(-scrollAge / 145)
            : Math.sin((Math.PI * scrollAge) / 280)
          : 0;
      const ease = 1 - Math.exp(-dt / (wheel.continuous ? 48 : 28));
      const length = Math.hypot(wheel.x, wheel.y) || 1;
      const strength = Math.min(1, Math.sqrt(length));
      swipeX += ((amount * strength * wheel.x) / length - swipeX) * ease;
      swipeY += ((amount * strength * wheel.y) / length - swipeY) * ease;
      move('wheel-tread', xy(swipeX * 1.4, swipeY * 3));
      show('scroll-arrow', activeScroll);
      if (activeScroll)
        move(
          'scroll-arrow',
          xy(271 + swipeX * 3, 266 + swipeY * 2) +
            ` rotate(${round((Math.atan2(wheel.x, -wheel.y) * 180) / Math.PI)})`
        );
      show('click-left', leftAge < 210);
      show('click-right', rightAge < 210);
      const press =
        clicked && !still
          ? Math.sin((Math.max(0, Math.min(leftAge, rightAge)) * Math.PI) / 220)
          : 0;
      const left = beat.leftPawOffset;
      const right = beat.rightPawOffset;
      // 画面左侧是角色右手。两条手臂均从肩部连续连接到现有爪子。
      if (!closing) lastWave = still ? 0 : Math.sin(t / (calling ? 95 : 155));
      const wave = lastWave;
      const rub = still ? 0 : Math.sin(t / 175);
      const lx =
        (-82 + swipeX * 7) * reach +
        mx +
        ((compact ? -43 : -48) + wave * 5) * waveAmount +
        patAmount * ((compact ? -53 : -77) + rub * 3) -
        Math.sin(patAmount * Math.PI) * 28 -
        10 * down +
        folded * (24 + down * 6);
      const ly =
        left +
        reach * (9 + 7 * press + swipeY * 6) +
        my -
        15 * Math.sin(reach * Math.PI) +
        ((compact ? -96 : -76) + wave * 3) * waveAmount +
        patAmount * ((compact ? -130 : -118) + rub * 4) +
        down * 6 -
        folded * (20 - down * 14);
      // 使用原有伸手进度；退回键盘或消息接管时肩肘一起收回。
      const stretch = ginger && !still ? smoothStep(reach) : 0;
      const dx = -6 * stretch + rightSpread + down * 10 - folded * (35 + down * 6);
      const dy = -4 * stretch + right - rightLift + down * 6 - folded * (20 - down * 14);
      // 按肩膀和趾端建立局部坐标。弯曲只影响轮廓中段，腕部没有独立描边。

      if (catPose) {
        attr(
          'pawInFront',
          'display',
          catPose.pat > 0.12 || (gesture?.lift ?? 0) > 0.25 ? 'inline' : 'none'
        );
        const { jump, hindLift, hindTuck, bodyY } = catPose;
        // 后爪锚点与 122/198 的肩根对齐。收腿时趾尖向内，落地前回到支撑点。
        // 庆祝时仅身体起伏，后爪留在键盘后沿；跳跃时扣除脚掌自身的抬升。
        const peeking = -bodyY - hindLift > 2;
        attr('hindLegs', 'visibility', peeking ? 'visible' : 'hidden');
        if (peeking) move('hindPaw', xy(122 + 5 * hindTuck, 217 - hindLift));
        attr('jumpShadow', 'rx', String(round(67 - hindLift)));
        attr('jumpShadow', 'opacity', String(round(jump * (0.2 - 0.005 * hindLift))));
      }
      const pad = catPose ? catPose.pad > 0.52 : waveAmount > 0.52;
      const rightPad = !!catPose && pad && catPose.rightY < -38;
      function limb(side: 'left' | 'right', x: number, y: number) {
        const l = side === 'left';
        const rad = (bodyAngle * Math.PI) / 180;
        // 肩根固定在胸廓外侧。触鼠向外送肘，肩点随胸廓转动，不随腕部抬高。
        const ax =
          (dengpao
            ? l
              ? -36 - 9 * reach
              : 46
            : ginger
              ? l
                ? -38 - 8 * reach
                : 49
              : catMotion
                ? (l ? -33 - 13 * reach : 43 + 5 * reach) +
                  (doudou ? (l ? 2 : -2) * (1 - reach) : 0)
                : l
                  ? compact
                    ? -39 - 6 * reach
                    : -54
                  : compact
                    ? 39
                    : 51) * scaleX;
        const ay =
          (dengpao
            ? -61 - (l ? 9 * reach : 0)
            : ginger
              ? -64
              : catMotion
                ? -69 + (doudou ? 8 * (1 - reach) : 0) + (l ? 3 * reach : 0)
                : compact
                  ? -79 + (l ? 15 * reach : 0)
                  : l
                    ? -55
                    : -56) * scaleY;
        const sx = (l ? -3 : -1) * stretch + 155 + bendX + ax * Math.cos(rad) - ay * Math.sin(rad);
        const sy = (l ? 3 : 0) * stretch + 236 + bendY + ax * Math.sin(rad) + ay * Math.cos(rad);
        // 收拢自然垂放的位置；触键和触鼠仍须落在物理输入目标上。
        const inset = catPose
          ? (l ? (wristRest[0] - 112) * (1 - reach) : wristRest[1] - 212) *
            (1 - Math.min(1, Math.abs(l ? catPose.leftY : catPose.rightY) / 34))
          : 0;
        // 只让空闲侧沿短弧指向气泡，趴卧时另一爪保持折腕。
        const indicate = Math.max(0, (l ? -1 : 1) * pointing);
        const baseX = l ? 112 : 212;
        const px =
            (l ? 112 : 212) + x + inset + (catPose ? (l ? catPose.leftX : catPose.rightX) : 0),
          py =
            222 +
            y +
            (catPose ? (l ? catPose.leftY : catPose.rightY) : 0) +
            (ginger && !typing ? 3 * (1 - reach) : 0);
        // 用气泡中心到腕点的方向做小幅探出，限制横向变化，避免像挥手。
        const tap = indicate > 0 ? tapOffset : 0;
        const aimX = anchor ? (anchor.x * 320) / 2.8 + 160 : l ? 62 : 258;
        const targetX =
          tap * Math.max(-4, Math.min(4, (aimX - (l ? 34 : 285)) * 0.053)) +
          px +
          ((l ? 34 : 285) - px) * indicate -
          (l ? 1 : -1) * 11 * Math.sin(Math.PI * indicate);
        const targetY =
          py +
          ((cat ? 110 : 125) + 19 * pilot.fold - py) * indicate +
          9 * Math.sin(Math.PI * indicate) -
          14 * tap;
        if (gesture) {
          const arm = calicoArm(
            l,
            sx,
            sy,
            targetX,
            targetY,
            indicate
              ? { ...gesture, fold: gesture.fold * (1 - smoothStep(indicate / 0.72)) }
              : gesture,
            catPose?.pat,
            reach,
            dengpao ? 170 : ginger ? 174 : undefined,
            l ? stretch : 0
          );
          if (ginger || dengpao || character === 'calico') {
            // 条纹方向取肩到腕的局部向量，腕端保持袜色；折腕时限制最小渐变跨度。
            const sleeve = l ? 'sleeveL' : 'sleeveR';
            const span = Math.max(1, Math.hypot(arm.wristX, arm.wristY));
            const start = dengpao ? 0 : 1 - Math.max(48, span + 10) / span;
            const angle = arm.sleeveAngle;
            const length = Math.max(span, 36) + (ginger ? 10 : 0);
            const x1 =
              angle === undefined ? arm.wristX * start : arm.wristX + length * Math.sin(angle);
            const y1 =
              angle === undefined ? arm.wristY * start : arm.wristY - length * Math.cos(angle);
            attr(sleeve, 'x1', String(round(x1)));
            attr(sleeve, 'y1', String(round(y1)));
            attr(sleeve, 'x2', String(round(arm.wristX)));
            attr(sleeve, 'y2', String(round(arm.wristY)));
          }
          if (l && (gesture.lift || catPose?.pat)) {
            // 舔爪只覆盖腕端；蹭耳时覆盖到肘部，避免裁切边缘穿过低下的脸颊。
            const rub = catPose?.pat ?? 0;
            move(
              'wristClip',
              xy(arm.px, arm.py + (sy - arm.py) * 0.45 * rub) + ` scale(${1 + 1.62 * rub})`
            );
          }
          const name = l ? 'leftArm' : 'arm';
          attr(name, 'd', arm.path);
          move(name, arm.root);
          move(side, arm.paw);
          const toes = l ? 'toesL' : 'toesR';
          move(toes, arm.rotation);
          attr(toes, 'opacity', String((l ? pad : rightPad) ? 0 : round(arm.toes)));
          move(l ? 'pad' : 'padR', arm.rotation);
          return;
        }
        const len = Math.hypot(targetX - sx, targetY - sy);
        const angle = (Math.atan2(sx - targetX, targetY - sy) * 180) / Math.PI;
        // 腕部以独立切线收口，挥手时掌心朝外，摸头时趾尖指向耳根。
        const bend = l ? -5 - 7 * reach + 21 * patAmount + 15 * waveAmount : 6;
        const wrist = l ? 48 * patAmount + waveAmount * (wave * 20 + 14) + reach * 26 : 0;
        const a = (wrist * Math.PI) / 180;
        const tip = (u: number, v: number) =>
          `${round(u * Math.cos(a) - v * Math.sin(a))} ${round(len + u * Math.sin(a) + v * Math.cos(a))}`;
        const part = l ? 'leftArm' : 'arm';
        const mid = round(len * 0.48);
        attr(
          part,
          'd',
          `M-18 0 C-19 -21 19 -21 18 0 C${round(17 + bend)} ${mid} ${tip(15, -17)} ${tip(16, -4)} C${tip(18, 16)} ${tip(-17, 16)} ${tip(-16, -4)} C${tip(-15, -17)} ${round(-17 + bend)} ${mid} -18 0Z`
        );
        move(part, xy(sx, sy) + ` rotate(${round(angle)})`);
        move(side, indicate ? xy(targetX - baseX, targetY - 222) : xy(x, y));
        const rotation = `rotate(${round(angle + wrist)})`;
        move(l ? 'toesL' : 'toesR', rotation);
        if (l) move('pad', rotation);
      }
      show('pad', pad);
      if (gesture) show('padR', rightPad);
      if (!gesture) show('toesL', waveAmount <= 0.52);
      if (touch.active) {
        const [liftL, spreadL] = touch.wrist(true),
          [liftR, spreadR] = touch.wrist(false);
        limb('left', lx + motion[0].x - spreadL, ly + motion[0].y - liftL);
        limb('right', dx + motion[1].x + spreadR, dy + motion[1].y - liftR);
      } else {
        limb('left', lx + motion[0].x, ly + motion[0].y);
        limb('right', dx + motion[1].x, dy + motion[1].y);
      }
      if (parts.has('loaf') && gesture) {
        const amount =
          smoothStep(Math.abs(pointing) / 0.34) * smoothStep((gesture.fold - 0.25) / 0.45);
        shoulder(Math.sign(pointing), amount, gesture.fold, now);
      }
      for (const [i, key] of [leftCap, rightCap].entries()) {
        fx.hit(
          i,
          typing && (!!key || (i ? right : left) > 5),
          key ? 45 + key.x + key.width / 2 : wristRest[i],
          key ? key.y - 8 : 219,
          now,
          still
        );
      }
      fx.hit(2, clicked && mouse, 30 + mx + (leftAge < rightAge ? 8 : -8), 242 + my, now, still);

      // 设置页预览使用离线演示节拍。
      if (preview && !studio) {
        for (const [key, offset] of [
          ['cap-K', left],
          ['cap-D', right],
        ] as const) {
          move(key, xy(0, offset > 4 ? 2 : 0));
          attr(key, 'fill', offset > 4 ? '#ff9666' : '#fff5dc');
        }
      }
      const lifecycle = closing ? 'transition' : elapsed < 250 ? 'enter' : 'active-loop';
      if (rootRef.current && rootRef.current.dataset.behaviorLifecycle !== lifecycle)
        rootRef.current.dataset.behaviorLifecycle = lifecycle;
      // 繁忙动画跟随屏幕刷新，稳定后让出帧；输入可立即取消等待。
      const resting =
        !touch.active &&
        !preview &&
        !managed &&
        !engaged &&
        !waking &&
        !grooming &&
        !observing &&
        !slowBlink &&
        quiet > 1800;
      const delay = resting ? (sleep && quiet > 31200 ? 120 : 60) : 0;
      if (delay) wait = window.setTimeout(request, delay);
      else request();
    };
    if (studio)
      studio.wake = () => {
        studioPrevious = performance.now();
        request();
      };
    wake.current = request;
    document.addEventListener('visibilitychange', visibility);
    request();
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      touchInput.current = null;
      window.removeEventListener('blur', cancelTouch);
      if (studio) studio.wake = () => {};
      wake.current = () => {};
      pause();
      resetCatMotion();
    };
  }, [still, preview, character, hidden, studio]);

  useEffect(() => {
    if (forceDrawError) {
      setRendererState('degraded');
      onStatus?.('degraded', { renderer: 'canvas-procedural', code: 'CANVAS_DRAW_FAILED' });
      return;
    }
    setRendererState('ready');
    onStatus?.('ready', { renderer: 'canvas-procedural' });
  }, [forceDrawError, onStatus]);

  return (
    <div
      ref={rootRef}
      data-testid="desktop-pet-canvas-renderer"
      data-renderer-mode="canvas-procedural"
      data-renderer-state={rendererState}
      data-behavior-id={plan.behaviorId}
      data-behavior-lifecycle={plan.behaviorLifecycle}
      data-input-behavior={keyboardStateRef.current.behaviorId}
      data-coat={
        character === 'calico' ? calicoCoat : dengpao ? dengpaoCoat : ginger ? gingerCoat : coat
      }
      style={{ containerType: 'inline-size' }}
      className="relative h-full w-full select-none overflow-hidden bg-transparent"
      onPointerMove={(e) => {
        if (e.buttons === 0 && e.pointerType !== 'touch')
          touchInput.current?.move(e.clientX, e.clientY);
      }}
      onPointerDownCapture={() => touchInput.current?.cancel()}
      onContextMenu={() => touchInput.current?.cancel()}
      onPointerCancel={() => touchInput.current?.cancel()}
      onMouseLeave={() => {
        touchInput.current?.leave();
        drag.current = null;
        onHitRegion?.('transparent');
      }}
    >
      <svg
        viewBox={closeup ? '49 -18 222 192' : '0 -68 320 368'}
        preserveAspectRatio="xMidYMax meet"
        className={
          closeup
            ? 'h-full w-full [mask-image:linear-gradient(black_91%,transparent)] [&_[data-part=tail]]:invisible'
            : 'h-full w-full'
        }
        aria-label={`${t('pet.species.' + character)} · ${t('pet.name.' + character)}`}
      >
        <g
          ref={scene}
          key={character}
          style={{ cursor: preview ? 'pointer' : 'grab' }}
          onMouseEnter={() => onHitRegion?.('model-body')}
          onMouseDown={(e) => {
            touchInput.current?.cancel();
            if (studio || e.button !== 0) return;
            if (e.target === body.current && !preview) {
              onDragStart?.();
              return;
            }
            drag.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerMove={(e) => {
            const from = drag.current;
            if (
              !preview &&
              from &&
              e.buttons === 1 &&
              Math.hypot(e.clientX - from.x, e.clientY - from.y) > 3
            ) {
              drag.current = null;
              onDragStart?.();
            }
          }}
          onMouseUp={(e) => {
            if (studio) return;
            if (e.button === 0 && drag.current) {
              petting.current = resolvePetReaction(readInteraction(), model);
              affection.current = performance.now();
              wake.current();
            }
            drag.current = null;
          }}
        >
          {character === 'corgi' || character === 'yellowDog' ? (
            <Puppy breed={character} body={body} />
          ) : character === 'panda' ? (
            <RedPanda coat={coat} body={body} />
          ) : dengpao ? (
            <DengpaoPet coat={dengpaoCoat} body={body} />
          ) : doudou ? (
            <DoudouPet shoulder body={body} />
          ) : (
            <GardenPet
              calico={calicoCoat}
              shoulder
              breed={character}
              body={body}
              coat={gingerCoat}
            />
          )}
          <PetEffects character={character} />
        </g>
      </svg>
      <span className="sr-only" data-testid="desktop-pet-canvas-phase">
        {plan.phase}
      </span>
      {sceneIntent && !hidden && (
        <PetMessage
          studio={studio}
          key={
            sceneIntent.phase === 'tool' && sceneIntent.petReaction?.mode === 'smart'
              ? `tool:${sceneIntent.source}:${sceneIntent.internalEvent}:${sceneIntent.petReaction.messageStyle}:${sceneIntent.petReaction.showText}`
              : sceneIntent.eventId
          }
          folded={restingPose.current || studio?.offset === 31500}
          frame={messageFrame}
          still={still}
          intent={sceneIntent}
          text={runtime.bubble?.text ?? ''}
          character={character}
          mouse={
            performance.now() - lastPointer.current < 800 ||
            performance.now() - scroll.current.at < 340
          }
          anchor={anchorRef}
        />
      )}
      {!sceneIntent && !settling && !hidden && plan.bubbleText && (
        <PetMessage
          key={intent?.eventId ?? plan.bubbleText}
          intent={
            intent ?? {
              eventId: 'local',
              source: 'canvas',
              phase: plan.phase,
              priority: 0,
              createdAt: '',
              expiresAt: runtime.bubble?.expiresAt || null,
              durationMs: 3000,
              interruptPolicy: 'interruptible',
            }
          }
          text={plan.bubbleText}
          character={character}
          anchor={anchorRef}
          mouse={false}
          still={still}
          frame={messageFrame}
          folded={restingPose.current}
        />
      )}
    </div>
  );
}
