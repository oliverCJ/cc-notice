import { CalicoGallery } from './CalicoGallery';
import { isCalico } from '@/domain/calicoPattern';
import { useI18n } from '@/i18n';
import { availableCharacters, useCharacter, type Character } from './characters';
import { interactionKey, readInteraction, type PetReaction } from '@/domain/petReaction';
import { ReactionFields } from './PetReactionFields';
import { useState } from 'react';
import { coats } from './RedPanda';
import { coatOptions, isGingerCoat, isDengpaoCoat, useCoat, type PetCoat } from './petCoat';
import { DesktopPetCanvasRenderer } from './DesktopPetCanvasRenderer';
import { createDesktopPetRuntime } from '@/domain/desktopPet';

function swatch(value: PetCoat) {
  if (isDengpaoCoat(value))
    return value === 'lynx'
      ? 'linear-gradient(135deg,#725849 50%,#dfc9ad 50%)'
      : 'linear-gradient(135deg,#453b43 50%,#fffaf1 50%)';
  if (isGingerCoat(value))
    return value === 'orangeWhite' ? 'linear-gradient(135deg,#eb9949 50%,#fff5dc 50%)' : '#e48d38';
  if (isCalico(value)) return 'linear-gradient(120deg,#443538 33%,#fff6e5 33% 66%,#db8548 66%)';
  return coats[value][1];
}
export function CoatPicker({
  character,
  coat,
  select,
}: {
  character: Character;
  coat: PetCoat;
  select: (value: PetCoat) => void;
}) {
  const t = useI18n();
  return (
    <div className="flex flex-wrap gap-1" aria-label={t('pet.colors')}>
      {coatOptions(character).map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={coat === value}
          className="flex items-center gap-1 rounded-full border border-transparent px-1.5 py-1 text-[11px] hover:bg-slate-400/20 aria-pressed:border-current"
          onClick={() => select(value)}
        >
          <span
            className="h-2 w-2 rounded-full"
            style={{
              background: swatch(value),
            }}
          />
          {t('pet.coat.' + value)}
        </button>
      ))}
    </div>
  );
}
const idle = createDesktopPetRuntime();
export function PetAppearance() {
  const t = useI18n();
  const [character, choose] = useCharacter();
  const [coat, select, library] = useCoat(character);
  const [touch, setTouch] = useState(() => {
    const v = readInteraction();
    return v.action === 'auto'
      ? { ...v, action: 'wave' as const, expression: 'smile' as const }
      : v;
  });
  const [mode, setMode] = useState<'demo' | 'touch'>('demo');
  const [applied, setApplied] = useState(false);
  const [warning, setWarning] = useState(false);
  function change(next: PetReaction) {
    setTouch(next);
    setMode('touch');
    setApplied(false);
  }
  function apply() {
    try {
      localStorage.setItem(interactionKey, JSON.stringify(touch));
      setWarning(false);
      setApplied(true);
    } catch {
      setWarning(true);
    }
  }
  return (
    <section className="grid items-center gap-4 rounded-2xl border bg-gradient-to-br from-amber-50 via-orange-50 to-teal-50 p-4 text-stone-800 dark:from-slate-900 dark:via-slate-900 dark:to-teal-950 dark:text-stone-100 sm:grid-cols-[40%_1fr]">
      <div className="relative mx-auto aspect-square w-full max-w-60">
        <DesktopPetCanvasRenderer
          runtime={idle}
          preview
          coat={coat}
          reaction={mode === 'touch' ? touch : undefined}
        />
      </div>
      <div className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h3 className="text-lg font-bold">
            {t('pet.name.' + character)}{' '}
            <span className="text-xs font-normal opacity-70">{t('pet.species.' + character)}</span>
          </h3>
          <button
            type="button"
            className="text-xs underline underline-offset-4"
            onClick={() => setMode('demo')}
          >
            {t('pet.demo')}
          </button>
        </div>
        <div className="flex flex-wrap gap-2" aria-label={t('pet.choose')}>
          {availableCharacters.map((id) => (
            <button
              type="button"
              key={id}
              aria-pressed={character === id}
              className="rounded-xl border bg-background/70 px-3 py-2 text-xs text-foreground aria-pressed:border-teal-600 aria-pressed:bg-teal-600 aria-pressed:text-white"
              onClick={() => choose(id)}
            >
              {t('pet.species.' + id)} · {t('pet.name.' + id)}
            </button>
          ))}
        </div>
        {character === 'calico' ? (
          <CalicoGallery library={library} />
        ) : (
          coatOptions(character).length > 0 && (
            <CoatPicker character={character} coat={coat} select={select} />
          )
        )}
        <div className="space-y-1.5 rounded-xl bg-background/80 p-3 text-foreground">
          <h4 className="text-sm font-semibold">{t('pet.preview')}</h4>
          <ReactionFields value={touch} change={change} />
          <button
            type="button"
            className="text-xs text-teal-700 dark:text-teal-300"
            onClick={apply}
          >
            {applied ? t('pet.applied') : t('pet.apply')}
          </button>
          {warning && <span role="alert">{t('pet.saveFailed')}</span>}
        </div>
      </div>
    </section>
  );
}
