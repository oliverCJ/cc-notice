import { naturalActions, findNatural } from './petNatural';
import { Switch } from '@/components/ui/switch';
import { setPetTouch, usePetTouch } from './usePetTouch';
import { PetRange } from './PetControls';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Repeat,
  Sun,
  Moon,
  Grid2X2,
  Maximize2,
  Minimize2,
  Timer,
  Heart,
  ZoomIn,
} from 'lucide-react';
import { useI18n } from '@/i18n';
import { allowedFaces, limitBubble, type PetReaction } from '@/domain/petReaction';
import { DesktopPetCanvasRenderer } from './DesktopPetCanvasRenderer';
import type { PetCoat } from './petCoat';
import type { Character } from './characters';
import {
  life,
  touchDemos,
  inputs,
  scenes,
  previewIntent,
  previewRuntime,
  previewSession,
  type PetPreviewCue,
  type Sample,
} from './petPreview';
const chip =
  'rounded-lg border px-2 py-2 text-xs hover:bg-accent aria-pressed:bg-teal-500/15 aria-pressed:border-teal-600';
const backgrounds = [
  'bg-[radial-gradient(ellipse_at_center,#fffdf4,#f5e4c9)]',
  'bg-[radial-gradient(ellipse_at_center,#3c5368,#1c2836)]',
  'bg-[conic-gradient(#dadad6_25%,#f2f1ec_0_50%,#dadad6_0_75%,#f2f1ec_0)] bg-[length:24px_24px]',
];
export function useStudio(character: Character) {
  const t = useI18n();
  const [cue, set] = useState<PetPreviewCue>({ id: 0, kind: 'life', name: 'idle' });
  const play = (name: string, reaction?: PetReaction, intent?: PetPreviewCue['intent']) =>
    set((old) => ({
      id: old.id + 1,
      name,
      reaction,
      intent,
      kind: intent
        ? 'message'
        : reaction
          ? 'action'
          : life.some((n) => n === name) || findNatural(name)
            ? 'life'
            : 'input',
    }));
  const [loop, repeat] = useState(false),
    [speed, rate] = useState(1),
    [reduce, still] = useState(false),
    [zoom, scale] = useState(100),
    [paused, pause] = useState(false);
  const touchEnabled = usePetTouch();
  useEffect(() => {
    if (!touchEnabled && touchDemos.some((id) => id === cue.name)) play('idle');
  }, [touchEnabled, cue]);
  useEffect(() => {
    if (findNatural(cue.name) && !naturalActions(character).some((a) => a.name === cue.name))
      play('idle');
  }, [character, cue]);
  const session = useMemo(() => previewSession(cue), [cue, character]);
  const replay = () => play(cue.name, cue.reaction, cue.intent);
  useEffect(() => {
    pause(false);
  }, [session]);
  useEffect(() => {
    session.paused = paused;
    session.speed = speed;
    session.finished = () => (loop ? replay() : play('idle'));
    if (!paused) session.wake();
  }, [session, paused, speed, loop]);
  const send = (n: Sample, custom = '', ms = 4000, symbol = false) =>
    play(
      n,
      undefined,
      previewIntent(n, custom.trim() || t('pet.studio.' + n + 'Text'), ms, symbol)
    );
  return {
    cue,
    touchEnabled,
    play,
    send,
    session,
    replay,
    character,
    loop,
    repeat,
    speed,
    rate,
    reduce,
    still,
    zoom,
    scale,
    paused,
    pause,
  };
}
type Studio = ReturnType<typeof useStudio>;
export function PetStudioStage({
  focus = false,
  studio: s,
  coat,
  touch,
}: {
  studio: Studio;
  coat: PetCoat;
  touch: PetReaction;
  focus?: boolean;
}) {
  const t = useI18n(),
    [bg, tint] = useState(0),
    [big, grow] = useState(false);
  const { session, cue } = s;
  const live = !Number.isFinite(session.total);
  const bar = useRef<HTMLProgressElement>(null);
  return (
    <>
      <div
        className={
          big
            ? 'fixed inset-[4%] z-50 flex flex-col rounded-2xl border bg-card shadow-[0_0_0_100vmax_#0f242eaa]'
            : 'flex min-h-80 flex-1 flex-col overflow-hidden rounded-2xl border bg-card'
        }
      >
        <div
          className={
            'relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden ' +
            backgrounds[bg]
          }
          style={{ containerType: 'size' }}
          onPointerMove={(e) => {
            if (!live || cue.name === 'try') return;
            session.hover(e.currentTarget, e.clientX, e.clientY);
          }}
          onPointerLeave={() => live && session.leave()}
        >
          <div className="absolute inset-x-3 top-2 z-10 flex items-center justify-between">
            <span className="rounded-full bg-white/85 px-3 py-1 text-xs font-semibold text-stone-700">
              {t(cue.kind === 'action' ? 'pet.action.' + cue.name : 'pet.studio.' + cue.name)}
            </span>
            <div className="flex rounded-full bg-white/85 p-1 text-stone-700">
              {[Sun, Moon, Grid2X2].map((Icon, i) => (
                <button
                  type="button"
                  key={i}
                  aria-label={t('pet.studio.bg' + i)}
                  aria-pressed={bg === i}
                  className="rounded-full p-1.5 aria-pressed:bg-teal-100"
                  onClick={() => tint(i)}
                >
                  <Icon size={15} />
                </button>
              ))}
              <button
                type="button"
                className="p-1.5"
                aria-label={t('pet.studio.' + (big ? 'shrink' : 'grow'))}
                onClick={() => grow(!big)}
              >
                {big ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
              </button>
            </div>
          </div>
          <div
            className={
              focus
                ? 'relative top-5 aspect-[222/192] cursor-pointer'
                : 'relative top-5 aspect-[320/368] cursor-pointer'
            }
            style={{
              width: focus
                ? `calc(min(95%, 111cqh - 60px) * ${s.zoom / 100})`
                : `min(96%,calc(${0.86 * s.zoom}cqh - 40px))`,
            }}
            onClick={(e) => {
              const b = e.currentTarget.getBoundingClientRect(),
                y = (e.clientY - b.top) / b.height;
              if (focus) s.play('pat', { action: 'pat', expression: 'love' });
              else if (y > 0.79) s.play('device');
              else if (y < 0.58) s.play('pat', { action: 'pat', expression: 'love' });
              else s.play(touch.action, touch);
            }}
          >
            <div className="size-full">
              <StudioRenderer
                focus={focus}
                key={cue.id + ':' + s.character}
                studio={s}
                coat={coat}
                bar={bar}
              />
            </div>
          </div>
        </div>
        <div
          role="toolbar"
          aria-label={t('pet.studio.previewTools')}
          className="space-y-1.5 border-t bg-card px-3 py-2 text-xs"
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="p-1"
              aria-label={t('pet.studio.' + (s.paused ? 'resume' : 'pause'))}
              onClick={() => s.pause(!s.paused)}
            >
              {s.paused ? <Play size={16} /> : <Pause size={16} />}
            </button>
            <button type="button" className="p-1" aria-label={t('pet.replay')} onClick={s.replay}>
              <RotateCcw size={16} />
            </button>
            <span className="mx-1 h-4 border-l" />
            <label className="flex min-w-0 flex-1 items-center gap-2" title={t('pet.studio.zoom')}>
              <ZoomIn size={15} className="shrink-0 text-muted-foreground" />
              <span className="hidden whitespace-nowrap xl:inline">{t('pet.studio.zoom')}</span>
              <input
                type="range"
                aria-label={t('pet.studio.zoom')}
                min={60}
                max={100}
                step={5}
                value={s.zoom}
                onChange={(e) => s.scale(+e.target.value)}
                className="min-w-12 flex-1 cursor-pointer accent-teal-700"
              />
              <span className="w-9 text-right tabular-nums">{s.zoom}%</span>
            </label>
            <span className="mx-1 h-4 border-l" />
            <button type="button" onClick={() => s.rate(s.speed === 1 ? 0.5 : 1)}>
              {s.speed}×
            </button>
            <button
              type="button"
              className="rounded-md p-1 aria-pressed:bg-teal-500/20"
              aria-pressed={s.loop}
              aria-label={t('pet.studio.repeat')}
              onClick={() => s.repeat(!s.loop)}
            >
              <Repeat size={16} />
            </button>
          </div>
          <div className="flex items-center justify-between gap-3 text-muted-foreground">
            {live ? (
              <span className="truncate">
                {t(s.touchEnabled ? 'pet.studio.petHint' : 'pet.studio.move')}
              </span>
            ) : (
              <progress className="h-1 min-w-0 flex-1 accent-teal-700" ref={bar} max={1} />
            )}
            <label className="ml-auto flex shrink-0 cursor-pointer items-center gap-1.5">
              <input
                className="accent-teal-700"
                type="checkbox"
                checked={s.reduce}
                onChange={(e) => s.still(e.target.checked)}
              />
              {t('pet.studio.reduce')}
            </label>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
        <strong>{t('pet.preview')}</strong>
        {['pat', 'device', 'sleep', 'waiting'].map((n) => (
          <button
            type="button"
            key={n}
            className={chip}
            onClick={() =>
              n === 'waiting'
                ? s.send('waiting')
                : n === 'pat'
                  ? s.play('pat', { action: 'pat', expression: 'love' })
                  : s.play(n)
            }
          >
            {t(n === 'pat' ? 'pet.action.pat' : 'pet.studio.' + n)}
          </button>
        ))}
      </div>
    </>
  );
}
function StudioRenderer({
  focus,
  studio,
  coat,
  bar,
}: {
  studio: Studio;
  coat: PetCoat;
  bar: React.RefObject<HTMLProgressElement>;
  focus: boolean;
}) {
  const [step, setStep] = useState(0);
  const t = useI18n();
  const { session, cue } = studio;
  useEffect(() => {
    session.step = setStep;
    session.progress = (v) => {
      // 进度条不需要像姿态一样逐帧写入，避免驱动 WebKit 持续刷新表单控件。
      if (bar.current && (v < bar.current.value || v - bar.current.value >= 0.012 || v === 1))
        bar.current.value = v;
    };
  }, [session, bar]);
  const runtime = useMemo(() => previewRuntime(cue, step, t), [cue, step, t]);
  return (
    <DesktopPetCanvasRenderer
      runtime={runtime}
      studio={session}
      facePreview={focus}
      preview
      reducedMotion={studio.reduce}
      reaction={cue.reaction}
      coat={coat}
    />
  );
}
export function TouchControls({ studio: s }: { studio: Studio }) {
  const t = useI18n();
  const [warning, warn] = useState(false);
  return (
    <section className="mb-4 space-y-2 rounded-2xl border bg-muted/30 p-3">
      <div className="flex items-center gap-2">
        <Heart size={16} className="text-teal-700 dark:text-teal-300" />
        <label htmlFor="pet-touch" className="flex-1 cursor-pointer text-sm font-semibold">
          {t('pet.studio.touch')}
        </label>
        <Switch
          id="pet-touch"
          checked={s.touchEnabled}
          onCheckedChange={(v) => warn(!setPetTouch(v))}
        />
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">{t('pet.studio.touchHint')}</p>
      <div className="flex flex-wrap gap-1.5">
        {touchDemos.map((name) => (
          <button
            type="button"
            key={name}
            disabled={!s.touchEnabled}
            aria-pressed={s.cue.name === name}
            className={chip + ' text-xs disabled:cursor-not-allowed disabled:opacity-50'}
            onClick={() => s.play(name)}
          >
            {t('pet.studio.' + name)}
          </button>
        ))}
      </div>
      {warning && (
        <p role="alert" className="text-xs text-destructive">
          {t('pet.saveFailed')}
        </p>
      )}
    </section>
  );
}
export function StudioActions({ studio: s }: { studio: Studio }) {
  const actions = naturalActions(s.character);
  const t = useI18n();
  return (
    <div className="space-y-4">
      {actions.length > 0 && (
        <section>
          <h3 className="mb-2 text-sm font-semibold">{t('pet.studio.natural')}</h3>
          <div className="grid grid-cols-2 gap-2">
            {actions.map(({ name }) => (
              <button
                type="button"
                key={name}
                disabled={s.reduce}
                aria-pressed={s.cue.name === name}
                className={chip + ' disabled:opacity-50'}
                onClick={() => s.play(name)}
              >
                {t('pet.studio.' + name)}
              </button>
            ))}
          </div>
        </section>
      )}
      {[
        life.filter((n) => s.character !== 'panda' || !['groom', 'watch'].includes(n)),
        ['pat', 'wave', 'tilt', 'bounce', 'nod', 'cheer', 'wag', 'sulk', 'call'] as const,
        inputs,
      ].map((group, i) => (
        <section key={i}>
          <h3 className="mb-2 text-sm font-semibold">{t('pet.studio.group' + i)}</h3>
          <div className="grid grid-cols-3 gap-2">
            {group.map((n) => {
              const action = n as PetReaction['action'];
              return (
                <button
                  type="button"
                  className={chip}
                  aria-pressed={s.cue.name === n}
                  key={n}
                  onClick={() =>
                    s.play(
                      n,
                      i === 1
                        ? {
                            action,
                            expression: action === 'pat' ? 'love' : allowedFaces[action][0],
                          }
                        : undefined
                    )
                  }
                >
                  {t((i === 1 ? 'pet.action.' : 'pet.studio.') + n)}
                </button>
              );
            })}
          </div>
        </section>
      ))}
      <button
        type="button"
        className={chip + ' w-full focus:ring-2 focus:ring-teal-600'}
        onFocus={() => s.play('try')}
        onKeyDown={(e) => {
          if (e.key === 'Tab' || e.metaKey || e.ctrlKey || e.altKey) return;
          e.preventDefault();
          if (!e.repeat) s.session.tap();
        }}
        onClick={(e) => e.currentTarget.focus()}
      >
        {t('pet.studio.tryHint')}
      </button>
      <h3 className="text-sm font-semibold">{t('pet.studio.click')}</h3>
    </div>
  );
}
export function StudioMessages({ studio: s }: { studio: Studio }) {
  const t = useI18n();
  const [sample, choose] = useState<Sample>('waiting'),
    [value, write] = useState(''),
    [seconds, set] = useState(4),
    [symbol, hide] = useState(false);
  return (
    <section className="space-y-3">
      <h3 className="font-semibold">{t('pet.studio.local')}</h3>
      <div className="grid grid-cols-3 gap-2">
        {scenes.map((n) => (
          <button
            key={n}
            type="button"
            className={chip}
            aria-pressed={n === sample}
            onClick={() => {
              choose(n);
              s.send(n, value, seconds * 1000, symbol);
            }}
          >
            {t('pet.studio.' + n)}
          </button>
        ))}
      </div>
      {sample !== 'sequence' && (
        <>
          <textarea
            aria-label={t('pet.studio.sample')}
            className="w-full rounded-xl border bg-background p-2 text-sm"
            disabled={symbol}
            placeholder={t('pet.studio.' + sample + 'Text')}
            value={value}
            onChange={(e) => write(limitBubble(e.target.value))}
          />
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={symbol} onChange={(e) => hide(e.target.checked)} />
            {t('pet.style.symbol')}
          </label>
          <PetRange
            icon={Timer}
            label={t('pet.studio.time')}
            min={2}
            max={8}
            step={1}
            value={seconds}
            display={t('pet.seconds', { count: seconds })}
            onChange={(e) => set(Number(e.target.value))}
            resetLabel={t('pet.studio.resetTime')}
            onReset={() => set(4)}
          />
        </>
      )}
      <button
        type="button"
        className="w-full rounded-lg bg-primary p-2 text-sm text-primary-foreground"
        onClick={() => s.send(sample, value, seconds * 1000, symbol)}
      >
        {t('pet.studio.play')}
      </button>
    </section>
  );
}
