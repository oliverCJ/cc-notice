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
  effectiveReaction,
  type PetReaction,
  defaultReaction,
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
  return (
    <div className="grid grid-cols-2 gap-2">
      <label className="grid gap-1 text-xs">
        {t('pet.motion')}
        <select
          className={field}
          value={value.action}
          onChange={(e) => {
            const action = e.target.value as PetReaction['action'];
            change({ ...value, action, expression: allowedFaces[action][0] });
          }}
        >
          {Object.keys(petActions)
            .filter((id) => events || id !== 'auto')
            .filter((id) => supportsAction(id as PetReaction['action'], characters[character].kind))
            .map((id) => (
              <option key={id} value={id}>
                {t('pet.action.' + id)}
              </option>
            ))}
        </select>
      </label>
      <label className="grid gap-1 text-xs">
        {t('pet.expression')}
        <select
          className={field}
          disabled={value.action === 'auto'}
          value={
            allowedFaces[value.action].includes(value.expression)
              ? value.expression
              : allowedFaces[value.action][0]
          }
          onChange={(e) =>
            change({ ...value, expression: e.target.value as PetReaction['expression'] })
          }
        >
          {allowedFaces[value.action].map((id) => (
            <option key={id} value={id}>
              {value.action === 'auto' ? t('pet.autoFace') : t('pet.face.' + id)}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
export function PetOutputFields({
  internalEvent = '',
  value = defaultReaction,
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
  return (
    <section className="col-span-full grid items-center gap-4 rounded-2xl border bg-muted/30 p-4 sm:grid-cols-[160px_1fr]">
      <div className="mx-auto h-36 w-40">
        <DesktopPetCanvasRenderer
          runtime={{
            ...idle,
            phase,
            bubble: value.bubbleText?.trim()
              ? { text: value.bubbleText.trim(), expiresAt: '' }
              : null,
          }}
          coat={coat}
          preview
          reaction={effectiveReaction(value, phase)}
        />
      </div>
      <div className="space-y-3">
        <ReactionFields events value={value} change={change} />
        {value.action === 'auto' && <PresetInfo phase={phase} />}
        <div className="flex flex-wrap gap-2">
          {(
            [
              [t('pet.complete'), 'cheer', 'smile'],
              [t('pet.wait'), 'call', 'curious'],
              [t('pet.failed'), 'sulk', 'worried'],
            ] as const
          ).map(([title, action, expression]) => (
            <button
              key={title}
              type="button"
              className="rounded-full border bg-background px-3 py-1 text-xs hover:border-primary"
              onClick={() => change({ ...value, action, expression })}
            >
              {title}
            </button>
          ))}
        </div>
        <label className="grid gap-1 text-xs">
          <span>
            {t('pet.bubble')} · {Array.from(value.bubbleText ?? '').length}/{bubbleLimit}
          </span>
          <input
            className={field}
            aria-label={t('pet.bubble')}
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
            value={duration ?? 3000}
            onChange={(e) => onDuration(Number(e.target.value))}
          >
            {[1000, 2000, 3000, 5000, 10000, 15000].map((ms) => (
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
