import { PetSelect } from './PetControls';
import { useState } from 'react';
import { cycle } from './petHandoff';
import { useI18n } from '@/i18n';
import { characters, useCharacter } from './characters';
import { supportsAction } from '@/domain/petReaction';
import {
  petActions,
  allowedFaces,
  eventPresets,
  phaseForEvent,
  bubbleLimit,
  limitBubble,
  petIntents,
  normalizePetReaction,
  type PetReaction,
} from '@/domain/petReaction';
import { createDesktopPetRuntime } from '@/domain/desktopPet';
import { DesktopPetCanvasRenderer } from './DesktopPetCanvasRenderer';
import { useCoat } from './petCoat';

const idle = createDesktopPetRuntime();
const field =
  'h-8 min-w-0 rounded-lg border bg-background px-2 text-xs font-medium text-foreground';
export function ReactionFields({
  events = false,
  value,
  change,
}: {
  events?: boolean;
  value: PetReaction;
  change: (value: PetReaction) => void;
}) {
  const t = useI18n();
  const [character] = useCharacter();
  const actions = (Object.keys(petActions) as PetReaction['action'][])
    .filter((id) => id !== 'auto' && supportsAction(id, characters[character].kind))
    .map((id) => ({ value: id, label: t('pet.action.' + id) }));
  const supported = allowedFaces[value.action];
  const expressions: PetReaction['expression'][] =
    events && !supported.includes('auto') ? ['auto', ...supported] : [...supported];
  const faces = expressions.map((id) => ({
    value: id,
    label: value.action === 'auto' ? t('pet.autoFace') : t('pet.face.' + id),
  }));
  const face = expressions.includes(value.expression) ? value.expression : supported[0];
  const setAction = (action: PetReaction['action']) =>
    change({ ...value, action, expression: allowedFaces[action][0] });
  const setFace = (expression: PetReaction['expression']) => change({ ...value, expression });
  if (!events)
    return (
      <div className="grid grid-cols-2 gap-2">
        <PetSelect
          label={t('pet.motion')}
          options={actions}
          value={value.action}
          onSelect={setAction}
        />
        <PetSelect
          label={t('pet.expression')}
          options={faces}
          disabled={value.action === 'auto'}
          value={face}
          onSelect={setFace}
        />
      </div>
    );
  // 规则弹窗保留原生字段，复用相同的动作和表情约束。
  return (
    <div className="grid grid-cols-2 gap-2">
      <label className="grid gap-1 text-xs">
        {t('pet.motion')}
        <select
          className={field}
          value={value.action}
          onChange={(e) => setAction(e.target.value as PetReaction['action'])}
        >
          {actions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-xs">
        {t('pet.expression')}
        <select
          className={field}
          disabled={value.action === 'auto'}
          value={face}
          onChange={(e) => setFace(e.target.value as PetReaction['expression'])}
        >
          {faces.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
export function PetOutputFields({
  internalEvent = '',
  value = { mode: 'smart', action: 'auto', expression: 'auto' },
  change,
  duration,
  onDuration,
}: {
  internalEvent?: string;
  value?: PetReaction;
  duration?: number | null;
  onDuration: (ms: number) => void;
  change: (next: PetReaction) => void;
}) {
  const t = useI18n();
  const [character] = useCharacter();
  const [coat] = useCoat(character);
  const phase = phaseForEvent(internalEvent);
  const { mode, play } = normalizePetReaction(value);
  const [revision, replay] = useState(0);
  const ms = duration ?? 3000;
  const show = value.showText !== false && value.messageStyle !== 'symbol';
  const text = show ? value.bubbleText?.trim() : undefined;
  const mood =
    mode === 'custom' ? value.action : mode === 'intent' ? (value.intent ?? 'notify') : '';
  const conflict =
    (phase === 'failed' && ['joy', 'cheer', 'bounce', 'affection'].includes(mood)) ||
    (phase === 'done' && ['concern', 'sulk'].includes(mood)) ||
    (phase === 'waiting' && ['quiet', 'rest'].includes(mood));
  // 预览只向本地渲染器传入草稿，不向桌宠窗口发送测试事件。
  const previewId = JSON.stringify([revision, internalEvent, ms, value]);
  function selectMode(next: NonNullable<PetReaction['mode']>) {
    if (next === mode) return;
    const base: PetReaction = {
      action: 'auto',
      expression: 'auto',
      mode: next,
      bubbleText: value.bubbleText,
      showText: value.showText,
      messageStyle: value.messageStyle,
    };
    if (next === 'custom') change({ ...base, ...eventPresets[phase], play: 'once' });
    else if (next === 'intent')
      change({
        ...base,
        intent:
          phase === 'failed'
            ? 'concern'
            : phase === 'done'
              ? 'joy'
              : phase === 'waiting'
                ? 'help'
                : 'notify',
        level: 'normal',
      });
    else change(base);
  }
  function select<T extends string>(
    name: string,
    group: string,
    options: readonly T[],
    current: T,
    set: (key: T) => void
  ) {
    return (
      <label className="grid gap-1 text-xs">
        <span>{t('pet.' + name)}</span>
        <select
          className={field}
          aria-label={t('pet.' + name)}
          value={current}
          onChange={(e) => set(e.target.value as T)}
        >
          {options.map((k) => (
            <option key={k} value={k}>
              {t('pet.' + group + '.' + k)}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <section className="col-span-full grid items-center gap-4 rounded-2xl border bg-muted/30 p-4 sm:grid-cols-[180px_1fr]">
      <div className="mx-auto w-full max-w-[200px] text-center">
        <div className="aspect-[320/368]">
          <DesktopPetCanvasRenderer
            runtime={{
              ...idle,
              phase,
              activeIntent: {
                eventId: previewId,
                internalEvent,
                phase,
                source: 'rule-preview',
                priority: 0,
                createdAt: '',
                expiresAt: null,
                durationMs: ms,
                interruptPolicy: 'interruptible',
                petReaction: value,
                bubble: text ? { text } : undefined,
              },
              bubble: text ? { text, expiresAt: '' } : null,
            }}
            coat={coat}
            preview
          />
        </div>
        <button type="button" className="text-xs text-primary" onClick={() => replay((v) => v + 1)}>
          {t('pet.replay')}
        </button>
      </div>
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap gap-1 rounded-lg bg-background p-1">
          {(['smart', 'intent', 'custom'] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => selectMode(m)}
              className="flex-1 rounded-md px-2 py-1.5 text-xs font-medium aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              {t('pet.mode.' + m)}
            </button>
          ))}
        </div>
        {mode === 'smart' && <p className="text-xs text-muted-foreground">{t('pet.smartHint')}</p>}
        {mode === 'intent' && (
          <div className="grid grid-cols-2 gap-2">
            {select('aimLabel', 'aim', petIntents, value.intent ?? 'notify', (intent) =>
              change({ ...value, intent })
            )}
            {select(
              'levelLabel',
              'level',
              ['quiet', 'normal', 'warm'] as const,
              value.level ?? 'normal',
              (level) => change({ ...value, level })
            )}
          </div>
        )}
        {mode === 'custom' && (
          <>
            <ReactionFields events value={value} change={change} />
            {select('playLabel', 'play', ['once', 'repeat'] as const, play, (play) =>
              change({ ...value, play })
            )}
            {ms < cycle[value.action] + 160 && (
              <p className="text-xs text-muted-foreground">{t('pet.shortHint')}</p>
            )}
          </>
        )}
        {conflict && (
          <p role="status" className="text-xs text-amber-700 dark:text-amber-300">
            {t('pet.conflict')}
          </p>
        )}
        <div className="grid grid-cols-2 items-end gap-2">
          {select(
            'styleLabel',
            'style',
            ['auto', 'bubble', 'strip', 'symbol'] as const,
            value.messageStyle ?? 'auto',
            (messageStyle) => change({ ...value, messageStyle })
          )}
          <label className="flex h-8 items-center gap-2 text-xs">
            <input
              type="checkbox"
              disabled={value.messageStyle === 'symbol'}
              checked={show}
              onChange={(e) => change({ ...value, showText: e.target.checked })}
            />
            {t('pet.showText')}
          </label>
        </div>
        <label className="grid gap-1 text-xs">
          <span>
            {t('pet.bubble')} · {Array.from(value.bubbleText ?? '').length}/{bubbleLimit}
          </span>
          <input
            className={field}
            aria-label={t('pet.bubble')}
            disabled={!show}
            placeholder={t('pet.example')}

            value={value.bubbleText ?? ''}
            onChange={(e) =>
              change({ ...value, bubbleText: limitBubble(e.target.value) || undefined })
            }
          />
        </label>
        <label className="flex items-center gap-2 text-xs">
          {t('pet.playTime')}
          <select
            className={field}
            aria-label={t('pet.playTime')}
            value={ms}
            onChange={(e) => onDuration(Number(e.target.value))}
          >
            {Array.from(new Set([500, 1000, 2000, 3000, 5000, 10000, 15000, ms]))
              .sort((a, b) => a - b)
              .map((ms) => (
                <option key={ms} value={ms}>
                  {t('pet.seconds', { count: ms / 1000 })}
                </option>
              ))}
          </select>
        </label>
        <p className="text-xs text-muted-foreground">{t('pet.ruleHint')}</p>
      </div>
    </section>
  );
}

export function PresetInfo({ phase }: { phase: keyof typeof eventPresets }) {
  const t = useI18n();
  const describe = (p: keyof typeof eventPresets) =>
    `${t('pet.phase.' + p)} → ${t('pet.action.' + eventPresets[p].action)} · ${t('pet.face.' + eventPresets[p].expression)}`;
  return (
    <details className="text-xs leading-5 text-muted-foreground">
      <summary className="cursor-pointer">
        {describe(phase)} · {t('pet.presetHelp')}
      </summary>
      <p>{t('pet.presetNote')}</p>
      {(Object.keys(eventPresets) as (keyof typeof eventPresets)[]).map((p) => (
        <div key={p}>{describe(p)}</div>
      ))}
    </details>
  );
}
